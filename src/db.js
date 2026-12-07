import sql from 'mssql';

export async function connect(env = process.env, init = false) {
  const user = init ? (env.DB_INIT_USER || env.DB_USER) : env.DB_USER;
  const password = init && env.DB_INIT_USER ? env.DB_INIT_PASSWORD : env.DB_PASSWORD;
  if (![env.DB_HOST, env.DB_NAME, user, password].every(Boolean)) throw new Error('DB_HOST, DB_NAME, DB_USER and DB_PASSWORD are required.');
  const port = Number(env.DB_PORT || 1433);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid DB_PORT.');
  const pool = new sql.ConnectionPool({
    server: env.DB_HOST, port, database: env.DB_NAME, user, password,
    options: { encrypt: env.DB_ENCRYPT !== 'false', trustServerCertificate: env.DB_TRUST_SERVER_CERTIFICATE === 'true', useUTC: true },
    pool: { max: 12, min: 0, idleTimeoutMillis: 30000 }, connectionTimeout: 8000, requestTimeout: 15000
  });
  pool.on('error', error => console.error('SQL pool error:', error.code));
  return pool.connect();
}

export function database(pool) {
  return {
    async query(text, params = {}, parent = pool) {
      const request = new sql.Request(parent);
      for (const [key, value] of Object.entries(params)) request.input(key, value);
      return request.query(text);
    },
    async transaction(fn) {
      const tx = new sql.Transaction(pool);
      await tx.begin();
      try { const result = await fn(tx); await tx.commit(); return result; }
      catch (error) { await tx.rollback().catch(() => {}); throw error; }
    }
  };
}
