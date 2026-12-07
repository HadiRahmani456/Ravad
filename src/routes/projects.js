import { Router } from 'express';
import { allow, choice, day, fail, id, projectScope, text } from '../rules.js';

export default function projectRoutes(db) {
  const router = Router();
  const manage = allow('admin','manager');
  router.get('/workspace',async (req,res) => {
    const {id:me,role} = req.user;
    const scope = projectScope(role);
    const [projects,topics,tasks,members] = await Promise.all([
      db.query(`SELECT p.id,p.name,u.name AS manager FROM dbo.WL_Projects p JOIN dbo.WL_Users u ON p.managerId=u.id WHERE ${scope} ORDER BY p.name`,{me}),
      db.query(`SELECT t.id,t.name,t.projectId FROM dbo.WL_Topics t JOIN dbo.WL_Projects p ON t.projectId=p.id WHERE ${scope} ORDER BY t.name`,{me}),
      db.query(`SELECT k.id,k.title,k.description,k.priority,CONVERT(char(10),k.dueDate,23) AS dueDate,k.completedAt,k.topicId,p.id AS projectId,p.name AS project,t.name AS topic,
      k.assigneeId,a.name AS assignee,c.name AS creator FROM dbo.WL_Tasks k JOIN dbo.WL_Topics t ON k.topicId=t.id JOIN dbo.WL_Projects p ON t.projectId=p.id
      JOIN dbo.WL_Users a ON k.assigneeId=a.id JOIN dbo.WL_Users c ON k.creatorId=c.id WHERE ${scope} ${role === 'employee' ? 'AND k.assigneeId=@me' : ''}
      ORDER BY CASE WHEN k.completedAt IS NULL THEN 0 ELSE 1 END,CASE k.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END,k.dueDate,k.id DESC`,{me}),
      role === 'employee' ? {recordset:[]} : db.query(`SELECT m.projectId,u.id,u.name FROM dbo.WL_Members m JOIN dbo.WL_Projects p ON m.projectId=p.id JOIN dbo.WL_Users u ON m.userId=u.id WHERE ${scope} ORDER BY u.name`,{me})
    ]);
    res.json({projects:projects.recordset,topics:topics.recordset,tasks:tasks.recordset,members:members.recordset});
  });
  router.post('/topics',manage,async (req,res) => {
    const {id:me,role} = req.user;
    const params = { me, projectId:id(req.body?.projectId), name:text(req.body?.name,120,'موضوع') };
    const {recordset:[topic]} = await db.query(`INSERT dbo.WL_Topics(projectId,name) OUTPUT inserted.id SELECT p.id,@name FROM dbo.WL_Projects p WHERE p.id=@projectId AND ${projectScope(role)}`,params);
    if (!topic) fail(404,'پروژه در دسترس نیست.');
    res.status(201).json(topic);
  });
  router.post('/tasks',manage,async (req,res) => {
    const {id:me,role} = req.user;
    const b = req.body ?? {};
    const params = {me,topicId:id(b.topicId),assigneeId:id(b.assigneeId),title:text(b.title,160,'عنوان کار'),description:text(b.description,2000,'توضیحات',true),priority:choice(b.priority,['normal','high','urgent'],'اولویت'),dueDate:day(b.dueDate)};
    const {recordset:[task]} = await db.query(`INSERT dbo.WL_Tasks(topicId,title,description,assigneeId,creatorId,priority,dueDate) OUTPUT inserted.id
      SELECT t.id,@title,@description,m.userId,@me,@priority,CONVERT(date,@dueDate,23) FROM dbo.WL_Topics t JOIN dbo.WL_Projects p ON t.projectId=p.id
      JOIN dbo.WL_Members m ON m.projectId=p.id AND m.userId=@assigneeId WHERE t.id=@topicId AND ${projectScope(role)}`,params);
    if (!task) fail(400,'موضوع یا کارمند در پروژهٔ شما در دسترس نیست.');
    res.status(201).json(task);
  });
  return router;
}
