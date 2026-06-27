import { NextResponse } from "next/server";

const DEFAULT_VALSEA_BASE_URL = "https://api.valsea.ai";
const VALSEA_TRANSCRIBE_MODEL = "valsea-transcribe";
const MOCK_TRANSCRIPTION =
  "Loose rock near North Drift A after blasting. Request inspection before crews re-enter.";

export async function POST(request: Request) {
  const apiKey = process.env.VALSEA_API_KEY;

  if (!apiKey || apiKey === "your_key_here") {
    return mockTranscription();
  }

  let input: FormData;
  try {
    input = await request.formData();
  } catch {
    if (process.env.NODE_ENV === "development") {
      return mockTranscription();
    }

    return NextResponse.json(
      { error: "multipart audio upload is required" },
      { status: 400 },
    );
  }

  const audio = input.get("audio");

  if (!(audio instanceof Blob)) {
    if (process.env.NODE_ENV === "development") {
      return mockTranscription();
    }

    return NextResponse.json(
      { error: "audio file is required" },
      { status: 400 },
    );
  }

  const formData = new FormData();
  formData.append("file", audio, `hazard-report.${extensionForMime(audio.type)}`);
  formData.append("model", VALSEA_TRANSCRIBE_MODEL);

  const language = process.env.VALSEA_LANGUAGE ?? "english";
  if (language) {
    formData.append("language", language);
  }

  const baseUrl = process.env.VALSEA_API_BASE_URL ?? DEFAULT_VALSEA_BASE_URL;
  const response = await fetch(`${baseUrl}/v1/audio/transcriptions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const details = await response.text();
    return NextResponse.json(
      { error: "Valsea transcription failed", details },
      { status: response.status },
    );
  }

  const data = (await response.json()) as { text?: string; transcription?: string };

  return NextResponse.json({
    text: data.text ?? data.transcription ?? "",
    source: "valsea",
  });
}

function mockTranscription() {
  return NextResponse.json({
    text: MOCK_TRANSCRIPTION,
    source: "mock",
  });
}

function extensionForMime(mimeType: string) {
  if (mimeType.includes("wav")) {
    return "wav";
  }

  if (mimeType.includes("mp4")) {
    return "mp4";
  }

  return "webm";
}
