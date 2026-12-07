import { readFile } from 'node:fs/promises';
import { connect,database } from '../src/db.js';
import { hashPassword } from '../src/auth.js';
import { password,text,username } from '../src/rules.js';

let pool;
try {
  const params = {name:text(process.env.ADMIN_NAME,100,'نام مدیر'), username:username(process.env.ADMIN_USERNAME), hash:await hashPassword(password(process.env.ADMIN_PASSWORD))};
  pool = await connect(process.env,true);
  const db = database(pool);
  await pool.request().batch(await readFile(new URL('./schema.sql',import.meta.url),'utf8'));
  await db.query(`IF NOT EXISTS (SELECT 1 FROM dbo.WL_Users WHERE role='admin')
    INSERT dbo.WL_Users(name,username,role,passwordHash) VALUES(@name,@username,'admin',@hash);`,params);
  console.log('Schema ready. An existing organization administrator was not changed.');
} catch (err) {
  console.error(`Initialization failed: ${err.code ?? err.message} ${err.number ?? ''}`);
  process.exitCode = 1;
} finally { if (pool) await pool.close(); }
