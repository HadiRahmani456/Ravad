import { Router } from 'express';
import { allow, choice, fail, id, password, text, username } from '../rules.js';
import { hashPassword } from '../auth.js';

export default function adminRoutes(db) {
  const router = Router();
  router.use('/admin',allow('admin'));
  router.get('/admin/users', async (_,res) => {
    const {recordset} = await db.query('SELECT id,name,username,role FROM dbo.WL_Users ORDER BY name,id');
    res.json(recordset);
  });
  router.post('/admin/users', async (req,res) => {
    const b = req.body ?? {};
    const params = { name:text(b.name,100,'نام'), username:username(b.username), role:choice(b.role,['manager','employee'],'نقش'), hash:await hashPassword(password(b.password)) };
    const {recordset:[created]} = await db.query(`INSERT dbo.WL_Users(name,username,role,passwordHash)
      OUTPUT inserted.id VALUES(@name,@username,@role,@hash)`,params);
    res.status(201).json(created);
  });
  router.post('/admin/projects', async (req,res) => {
    const b = req.body ?? {};
    const name = text(b.name,120,'نام پروژه');
    const managerId = id(b.managerId);
    if (!Array.isArray(b.members) || b.members.length > 100) fail(400,'حداکثر ۱۰۰ همکار در هر درخواست اضافه کنید.');
    const members = [...new Set(b.members.map(id))];
    const created = await db.transaction(async tx => {
      const {recordset:[project]} = await db.query(`INSERT dbo.WL_Projects(name,managerId) OUTPUT inserted.id
        SELECT @name,id FROM dbo.WL_Users WHERE id=@managerId AND role='manager'`,{name,managerId},tx);
      if (!project) fail(400,'مدیر پروژه معتبر نیست.');
      for (const member of members) await addMember(db,project.id,member,tx);
      return project;
    });
    res.status(201).json(created);
  });
  router.post('/admin/projects/:projectId/members', async (req,res) => {
    await addMember(db,id(req.params.projectId),id(req.body?.userId));
    res.status(201).json({ok:true});
  });
  return router;
}
async function addMember(db,projectId,userId,tx) {
  const {rowsAffected:[count]} = await db.query(`INSERT dbo.WL_Members(projectId,userId)
    SELECT p.id,u.id FROM dbo.WL_Projects p CROSS JOIN dbo.WL_Users u WHERE p.id=@projectId AND u.id=@userId AND u.role='employee'`,{projectId,userId},tx);
  if (!count) fail(400,'پروژه یا کارمند معتبر نیست.');
}
