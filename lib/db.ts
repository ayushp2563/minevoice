import mysql from "mysql2/promise";

const globalForMysql = globalThis as typeof globalThis & {
  mysqlPool?: mysql.Pool;
};

function createPool() {
  const { TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD, TIDB_DB } =
    process.env;

  if (!TIDB_HOST || !TIDB_USER) {
    throw new Error("Missing TIDB_HOST or TIDB_USER in environment");
  }

  return mysql.createPool({
    host: TIDB_HOST,
    port: Number(TIDB_PORT) || 4000,
    user: TIDB_USER,
    password: TIDB_PASSWORD,
    database: TIDB_DB || "mineVoice",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ssl: { rejectUnauthorized: true },
  });
}

export const db = globalForMysql.mysqlPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForMysql.mysqlPool = db;
}

export default db;
