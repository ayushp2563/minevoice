import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";

import db from "@/lib/db";

type EvacuateRequest = {
  worker_id?: string;
};

type WorkerRow = {
  worker_id: string;
  name: string;
  level: string;
  zone: string;
  is_deaf: boolean | number;
  status: string;
} & RowDataPacket;

export async function POST(request: Request) {
  const { worker_id } = (await request.json()) as EvacuateRequest;

  if (!worker_id?.trim()) {
    return NextResponse.json(
      { error: "worker_id is required" },
      { status: 400 },
    );
  }

  try {
    await db.query(
      "UPDATE workers_underground SET status = 'evacuated' WHERE worker_id = ?",
      [worker_id],
    );
    const [workers] = await db.query<WorkerRow[]>(
      `SELECT worker_id, name, level, zone, is_deaf, status
       FROM workers_underground
       WHERE worker_id = ?
       LIMIT 1`,
      [worker_id],
    );

    return NextResponse.json({
      success: true,
      worker: workers[0] ? normalizeWorker(workers[0]) : null,
    });
  } catch (error) {
    console.error("Failed to mark worker evacuated", error);
    return NextResponse.json(
      { error: "Unable to mark worker evacuated" },
      { status: 500 },
    );
  }
}

function normalizeWorker(worker: WorkerRow) {
  return {
    worker_id: worker.worker_id,
    name: worker.name,
    level: worker.level,
    zone: worker.zone,
    is_deaf: worker.is_deaf === true || worker.is_deaf === 1,
    status: worker.status,
  };
}
