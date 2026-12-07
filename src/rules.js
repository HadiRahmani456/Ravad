export function fail(status, message) { throw Object.assign(new Error(message), { status, public: true }); }
export function text(v, max, label, optional = false) {
  if (optional && (v === undefined || v === null)) return '';
  if (typeof v !== 'string' || (!optional && !v.trim()) || v.trim().length > max) fail(400, `${label} معتبر نیست.`);
  return v.trim();
}
export function id(v) {
  const n = Number(v);
  if (!['number','string'].includes(typeof v) || !/^\d+$/.test(String(v)) || !Number.isInteger(n) || n < 1 || n > 2147483647) fail(400, 'شناسه معتبر نیست.');
  return n;
}
export function day(v) {
  if (typeof v !== 'string' || !/^(19|20)\d{2}-\d{2}-\d{2}$/.test(v)) fail(400,'تاریخ معتبر نیست.');
  const d = new Date(`${v}T00:00:00Z`);
  if (isNaN(d) || d.toISOString().slice(0,10) !== v) fail(400,'تاریخ معتبر نیست.');
  return v;
}
export function dayInTehran(at = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{ timeZone:'Asia/Tehran', year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(at).map(p => [p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function choice(v, values, label) {
  if (!values.includes(v)) fail(400, `${label} معتبر نیست.`);
  return v;
}
export function username(v) {
  const u = text(v, 64, 'نام کاربری').toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(u)) fail(400,'نام کاربری باید ۳ تا ۶۴ نویسهٔ انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.');
  return u;
}
export function password(v) {
  if (typeof v !== 'string' || v.length < 12 || v.length > 128) fail(400,'رمز عبور باید ۱۲ تا ۱۲۸ نویسه باشد.');
  return v;
}
export const allow = (...roles) => (req, _, next) => {
  if (!roles.includes(req.user.role)) return next(Object.assign(new Error('به این بخش دسترسی ندارید.'), { status:403, public:true }));
  next();
};
// Aliases are internal constants. All user values are SQL parameters.
export function projectScope(role, alias = 'p') {
  if (role === 'admin') return '1=1';
  if (role === 'manager') return `${alias}.managerId=@me`;
  if (role === 'employee') return `EXISTS (SELECT 1 FROM dbo.WL_Members m WHERE m.projectId=${alias}.id AND m.userId=@me)`;
  throw new Error('Unknown role');
}
