import type { RowDataPacket } from "mysql2";

import db from "@/lib/db";

let initialized = false;

const sampleIncidents = [
  [
    "worker-104",
    "North Drift A",
    "Loose rock observed above the bolter station after blasting.",
    4,
    "Barricade the area, notify ground control, and inspect before re-entry.",
    "open",
  ],
  [
    "worker-219",
    "Shaft 2 Pump Bay",
    "Standing water near an electrical junction box.",
    5,
    "Cut power if safe, isolate the area, and dispatch electrical and dewatering teams.",
    "in_progress",
  ],
  [
    "worker-087",
    "Crusher Transfer Point",
    "Dust collector appears offline and visibility is reduced.",
    3,
    "Pause work, restore ventilation and dust suppression, then verify air quality.",
    "open",
  ],
  [
    "worker-311",
    "West Ramp Level 3",
    "Haul truck has a backup alarm that sounds intermittent.",
    3,
    "Tag the vehicle out of service until maintenance confirms alarm operation.",
    "resolved",
  ],
  [
    "worker-156",
    "Refuge Station 4",
    "Emergency eyewash station has low pressure.",
    2,
    "Log maintenance request and provide alternate eyewash access until repaired.",
    "open",
  ],
];

const sampleProtocols = [
  ["ground control", "Restrict access, scale loose material, and obtain supervisor clearance before work resumes.", "OHSA Reg. 854 s.66"],
  ["electrical", "De-energize affected equipment where safe and assign a qualified electrician for inspection.", "OHSA Reg. 854 s.155"],
  ["water ingress", "Stop nearby work, evaluate pump capacity, and verify electrical isolation in wet areas.", "OHSA Reg. 854 s.46"],
  ["ventilation", "Withdraw workers if air quality is uncertain and restore ventilation before re-entry.", "OHSA Reg. 854 s.253"],
  ["dust", "Use dust suppression, respiratory protection, and inspect collection systems before restarting.", "OHSA Reg. 854 s.183"],
  ["mobile equipment", "Tag defective vehicles out of service and confirm alarms, brakes, and lights before use.", "OHSA Reg. 854 s.105"],
  ["fire", "Activate emergency response, isolate fuel sources, and verify suppression equipment readiness.", "OHSA Reg. 854 s.26"],
  ["explosives", "Secure the blast area and involve authorized blasting personnel only.", "OHSA Reg. 854 s.121"],
  ["fall hazard", "Install barriers or fall protection before workers enter exposed areas.", "OHSA Reg. 854 s.14"],
  ["emergency equipment", "Restore emergency equipment immediately and provide a temporary equivalent control.", "OHSA Reg. 854 s.17"],
];

export async function ensureDatabase() {
  if (initialized) {
    return;
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS incidents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      worker_id VARCHAR(50),
      location VARCHAR(100),
      description TEXT,
      severity INT,
      ai_recommendation TEXT,
      status ENUM('open','in_progress','resolved') DEFAULT 'open',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS safety_protocols (
      id INT AUTO_INCREMENT PRIMARY KEY,
      hazard_type VARCHAR(100),
      protocol TEXT,
      regulation_ref VARCHAR(100)
    )
  `);

  const [incidentCount] = await db.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM incidents",
  );
  if (incidentCount[0]?.count === 0) {
    await db.query(
      `INSERT INTO incidents
        (worker_id, location, description, severity, ai_recommendation, status)
       VALUES ?`,
      [sampleIncidents],
    );
  }

  const [protocolCount] = await db.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM safety_protocols",
  );
  if (protocolCount[0]?.count === 0) {
    await db.query(
      `INSERT INTO safety_protocols
        (hazard_type, protocol, regulation_ref)
       VALUES ?`,
      [sampleProtocols],
    );
  }

  initialized = true;
}
