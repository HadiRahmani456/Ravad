import { connect,database } from './db.js';
import { createApp } from './app.js';

let pool;
try {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !Number.isInteger(proxyHops) || proxyHops < 0) throw new Error('Invalid PORT or TRUST_PROXY_HOPS.');
  pool = await connect();
  await database(pool).query('SELECT TOP (0) id FROM dbo.WL_Users;');
  const server = createApp(database(pool), {secure:process.env.COOKIE_SECURE === 'true',proxyHops}).listen(port,host);
  server.on('listening',() => console.log(`Worklog listening at http://${host}:${port}`));
  server.on('error',async error => { console.error('HTTP:',error.code); await pool.close(); process.exitCode=1; });
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal,() => server.close(async () => { await pool.close(); }));
} catch (error) {
  console.error(`Startup failed: ${error.code ?? error.message} ${error.number ?? ''}. Check .env and run npm run db:init.`);
  if (pool) await pool.close();
  process.exitCode = 1;
}
