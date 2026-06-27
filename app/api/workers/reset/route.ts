import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";

import db from "@/lib/db";

type WorkerRow = {
  worker_id: string;
  name: string;
  level: string;
  zone: string;
  is_deaf: boolean | number;
  status: string;
} & RowDataPacket;

export async function POST() {
  try {
    await db.query("UPDATE workers_underground SET status = 'underground'");
    const [workers] = await db.query<WorkerRow[]>(
      `SELECT worker_id, name, level, zone, is_deaf, status
       FROM workers_underground
       WHERE status = 'underground'
       ORDER BY level, zone, name`,
    );

    const normalizedWorkers = workers.map(normalizeWorker);

    return NextResponse.json({
      success: true,
      workers: normalizedWorkers,
      count: normalizedWorkers.length,
    });
  } catch (error) {
    console.error("Failed to reset underground workers", error);
    return NextResponse.json(
      { error: "Unable to reset underground workers" },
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
