import pool from './src/lib/db';

pool.getConnection()
  .then(conn => { console.log('TiDB connected ✅'); conn.release(); })
  .catch(err => console.error('TiDB connection failed ❌', err.message));
