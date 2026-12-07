import { Router } from 'express';
import { day, dayInTehran, fail, id, projectScope } from '../rules.js';

export default function reportRoutes(db) {
  const router = Router();
  router.get('/reports',async (req,res) => {
    const {id:me,role} = req.user;
    const to = req.query.to === undefined ? dayInTehran() : day(req.query.to);
    const from = req.query.from === undefined ? `${to.slice(0,7)}-01` : day(req.query.from);
    if (from > to) fail(400,'تاریخ شروع باید قبل از تاریخ پایان یا برابر آن باشد.');
    const projectId = req.query.projectId === undefined ? null : id(req.query.projectId);
    const employeeId = req.query.employeeId === undefined ? null : id(req.query.employeeId);
    const page = req.query.page === undefined ? 1 : id(req.query.page);
    if (page > 1000000) fail(400,'شمارهٔ صفحه معتبر نیست.');
    const base = `FROM dbo.WL_Work w JOIN dbo.WL_Users u ON w.userId=u.id JOIN dbo.WL_Topics t ON w.topicId=t.id
      JOIN dbo.WL_Projects p ON t.projectId=p.id LEFT JOIN dbo.WL_Tasks k ON w.taskId=k.id
      WHERE w.submitted=1 AND ${role === 'employee' ? 'w.userId=@me' : projectScope(role)}
      AND w.workDate BETWEEN CONVERT(date,@from,23) AND CONVERT(date,@to,23)
      AND (@projectId IS NULL OR p.id=@projectId) AND (@employeeId IS NULL OR u.id=@employeeId)`;
    const {recordsets:[rows,[summary]]} = await db.query(`SELECT w.id,u.name AS employee,p.name AS project,t.name AS topic,k.title AS task,
      w.description,w.requester,w.urgent,CONVERT(char(10),w.workDate,23) AS workDate,DATEDIFF_BIG(second,w.startedAt,w.endedAt) AS seconds ${base}
      ORDER BY w.workDate DESC,w.startedAt DESC,w.id DESC OFFSET @offset ROWS FETCH NEXT 25 ROWS ONLY;
      SELECT COUNT(*) AS total,COUNT(DISTINCT u.id) AS people,COALESCE(SUM(DATEDIFF_BIG(second,w.startedAt,w.endedAt)),0) AS seconds ${base};`,{from,to,projectId,employeeId,me,offset:(page-1)*25});
    res.json({ rows, summary, page, pageSize:25, from, to });
  });
  return router;
}
