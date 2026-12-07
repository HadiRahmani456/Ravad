import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { fail } from './rules.js';

const stretch = promisify(scrypt);
const SESSION_COOKIE = 'worklog_session';
const AGE = 12 * 60 * 60 * 1000;
const dummy = `${'0'.repeat(32)}:${'0'.repeat(128)}`;
const digest = value => createHash('sha256').update(value).digest('hex');
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await stretch(password,salt,64)).toString('hex')}`;
}
export async function checkPassword(password, encoded) {
  const [salt, hash] = encoded.split(':');
  return timingSafeEqual(await stretch(password,salt,64), Buffer.from(hash,'hex'));
}
function tokenOf(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)worklog_session=([a-f0-9]{64})(?=;|$)/)?.[1];
  return token ? digest(token) : null;
}
export const authenticate = db => async (req, _, next) => {
  const token = tokenOf(req);
  if (!token) fail(401,'لطفاً وارد حساب شوید.');
  const {recordset:[user]} = await db.query(`SELECT u.id,u.name,u.username,u.role FROM dbo.WL_Sessions s
    JOIN dbo.WL_Users u ON u.id=s.userId WHERE s.tokenHash=@token AND s.expiresAt>SYSUTCDATETIME()`,{token});
  if (!user) fail(401,'نشست شما معتبر نیست. دوباره وارد شوید.');
  req.user = user;
  next();
};
export function authRoutes(db, { secure }) {
  const router = Router();
  const cookie = { path:'/', httpOnly:true, sameSite:'lax', secure };
  router.post('/login', rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:'draft-8',legacyHeaders:false, message:{error:'تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید.'}}), async (req,res) => {
    const {username,password} = req.body ?? {};
    const name = typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(name) || typeof password !== 'string' || password.length > 128 || !password) fail(401,'نام کاربری یا رمز عبور اشتباه است.');
    const {recordset:[row]} = await db.query('SELECT id,name,username,role,passwordHash FROM dbo.WL_Users WHERE username=@name',{name});
    const valid = await checkPassword(password,row?.passwordHash ?? dummy);
    if (!row || !valid) fail(401,'نام کاربری یا رمز عبور اشتباه است.');
    const { passwordHash, ...user } = row;
    const token = randomBytes(32).toString('hex');
    await db.query(`DELETE FROM dbo.WL_Sessions WHERE expiresAt<=SYSUTCDATETIME() OR tokenHash=@old;
      INSERT dbo.WL_Sessions(tokenHash,userId,expiresAt) VALUES(@token,@id,DATEADD(hour,12,SYSUTCDATETIME()));`,{token:digest(token),id:user.id,old:tokenOf(req)});
    res.cookie(SESSION_COOKIE,token,{...cookie,maxAge:AGE}).json(user);
  });
  router.get('/me', authenticate(db), (req,res) => res.json(req.user));
  router.post('/logout', async (req,res) => {
    const token = tokenOf(req);
    if (token) await db.query('DELETE dbo.WL_Sessions WHERE tokenHash=@token',{token});
    res.clearCookie(SESSION_COOKIE,cookie).json({ok:true});
  });
  return router;
}
