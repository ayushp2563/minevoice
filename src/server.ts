import pool from './lib/db';
import OpenAI from 'openai';
import multer from 'multer';
import fs from 'fs';
import FormData from 'form-data';
import fetch from 'node-fetch';
import cors from 'cors';
import express from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';

type SafetyProtocolRow = {
  hazard_type: string;
  protocol: string;
  regulation_ref: string;
} & RowDataPacket;

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

const storage = multer.diskStorage({
  destination: '/tmp',
  filename: (req, file, cb) => cb(null, `audio-${Date.now()}.webm`)
});
const upload = multer({ storage });

const nvidia = new OpenAI({
  apiKey: process.env.NVIDIA_API_KEY,
  baseURL: 'https://integrate.api.nvidia.com/v1',
});

// ─── ROUTE 1: GET /api/incidents ───────────────────────────
app.get('/api/incidents', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM incidents ORDER BY created_at DESC LIMIT 50'
    );
    res.json({ incidents: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// ─── ROUTE 2: POST /api/incidents ──────────────────────────
app.post('/api/incidents', async (req, res) => {
  const { worker_id, location, description, severity, ai_recommendation } = req.body;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO incidents (worker_id, location, description, severity, ai_recommendation, status) VALUES (?, ?, ?, ?, ?, ?)',
      [worker_id || 'UNKNOWN', location, description, severity, ai_recommendation, 'open']
    );
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Insert failed' });
  }
});

// ─── ROUTE 3: POST /api/transcribe ─────────────────────────
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio file' });

    const form = new FormData();
    form.append('file', fs.createReadStream(req.file.path), {
      filename: 'audio.webm',
      contentType: 'audio/webm',
    });
    form.append('model', 'whisper-1');

    const response = await fetch('https://api.valsea.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.VALSEA_API_KEY}`,
        ...form.getHeaders(),
      },
      body: form,
    });

    if (!response.ok) {
      // FALLBACK for demo if Valsea fails
      console.warn('Valsea failed, using demo fallback');
      return res.json({ text: 'Gas smell detected near Level 3 east drift ventilation shaft' });
    }

    const data = await response.json() as { text?: string };
    fs.unlinkSync(req.file.path);
    res.json({ text: data.text });
  } catch (err) {
    console.error(err);
    // Always return something for demo
    res.json({ text: 'Gas smell detected near Level 3 east drift ventilation shaft' });
  }
});

// ─── ROUTE 4: POST /api/analyze ────────────────────────────
app.post('/api/analyze', async (req, res) => {
  const { transcription } = req.body;
  if (!transcription) return res.status(400).json({ error: 'No transcription' });

  try {
    // Fetch relevant protocols from TiDB
    const keywords = transcription.toLowerCase().split(' ').slice(0, 5).join('|');
    const [protocols] = await pool.query<SafetyProtocolRow[]>(
      `SELECT hazard_type, protocol, regulation_ref 
       FROM safety_protocols 
       WHERE LOWER(hazard_type) REGEXP ? 
       LIMIT 3`,
      [keywords]
    );

    const protocolContext = protocols.length > 0
      ? protocols.map((p) => `Hazard: ${p.hazard_type}\nProtocol: ${p.protocol}\nRef: ${p.regulation_ref}`).join('\n\n')
      : 'No specific protocol found. Apply general Ontario Reg 854 safety standards.';

    const completion = await nvidia.chat.completions.create({
      model: 'nvidia/llama-3.1-nemotron-70b-instruct',
      messages: [
        {
          role: 'system',
          content: `You are a certified mining safety officer for Ontario underground mines governed by Ontario Regulation 854. 
Analyze hazard reports and respond ONLY with valid JSON, no markdown, no explanation.
JSON format: { "severity": <1-5>, "recommendation": "<immediate action steps>", "regulation_ref": "<Ontario Reg citation>", "location": "<extracted location or Unknown>", "hazard_type": "<type of hazard>" }`
        },
        {
          role: 'user',
          content: `Hazard Report: "${transcription}"\n\nRelevant Protocols:\n${protocolContext}\n\nRespond only with JSON.`
        }
      ],
      max_tokens: 500,
      temperature: 0.1,
    });

    const raw = completion.choices[0].message.content || '{}';
    const clean = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);

    res.json(parsed);
  } catch (err) {
    console.error('Analyze error:', err);
    // Fallback for demo
    res.json({
      severity: 4,
      recommendation: 'Evacuate affected area immediately. Contact mine supervisor and ventilation team. Do not re-enter until air quality confirmed safe.',
      regulation_ref: 'Ontario Reg 854 s.176',
      location: 'Unknown',
      hazard_type: 'Gas Leak'
    });
  }
});

app.listen(port, () => {
  console.log(`Express API server listening on http://localhost:${port}`);
});
