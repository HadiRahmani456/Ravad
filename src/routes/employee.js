import { Router } from 'express';
import { allow, dayInTehran, fail, id, text } from '../rules.js';

const columns = 'id,startedAt,endedAt,SYSUTCDATETIME() AS serverNow';
export default function employeeRoutes(db) {
  const router = Router();
  router.use('/timer',allow('employee'));
  router.get('/timer',async (req,res) => {
    const {recordset:[timer]} = await db.query(`SELECT ${columns} FROM dbo.WL_Work WHERE userId=@me AND submitted=0`,{me:req.user.id});
    res.json(timer ?? null);
  });
  router.post('/timer/start',async (req,res) => {
    try {
      const {recordset:[timer]} = await db.query(`INSERT dbo.WL_Work(userId) OUTPUT inserted.id,inserted.startedAt,inserted.endedAt,inserted.startedAt AS serverNow VALUES(@me)`,{me:req.user.id});
      res.status(201).json(timer);
    } catch (e) {
      if ([2601,2627].includes(e.number)) fail(409,'یک تایمر باز یا گزارش ثبت‌نشده دارید.');
      throw e;
    }
  });
  router.post('/timer/:timerId/stop',async (req,res) => {
    const {recordset:[timer]} = await db.query(`UPDATE dbo.WL_Work SET endedAt=COALESCE(endedAt,SYSUTCDATETIME())
      OUTPUT inserted.id,inserted.startedAt,inserted.endedAt,inserted.endedAt AS serverNow WHERE id=@timerId AND userId=@me AND submitted=0`,{timerId:id(req.params.timerId),me:req.user.id});
    if (!timer) fail(404,'تایمر باز پیدا نشد.');
    res.json(timer);
  });
  router.delete('/timer/:timerId',async (req,res) => {
    const {rowsAffected:[count]} = await db.query('DELETE dbo.WL_Work WHERE id=@timerId AND userId=@me AND submitted=0',{timerId:id(req.params.timerId),me:req.user.id});
    if (!count) fail(404,'تایمر باز پیدا نشد.');
    res.json({ok:true});
  });
  router.post('/timer/:timerId/submit',async (req,res) => {
    const b = req.body ?? {};
    const params = {timerId:id(req.params.timerId),me:req.user.id,topicId:id(b.topicId),taskId:b.taskId == null ? null : id(b.taskId),description:text(b.description,2000,'توضیحات',true),requester:text(b.requester,100,'نام درخواست‌کننده',true) || null,urgent:b.urgent === true};
    if (params.urgent && !params.requester) fail(400,'برای کار فوری شفاهی نام درخواست‌کننده را وارد کنید.');
    if (b.complete === true && !params.taskId) fail(400,'برای تکمیل، یک کار انتخاب کنید.');
    if (params.taskId && params.requester) fail(400,'گزارش یا برای کار واگذارشده است یا کار شفاهی.');
    await db.transaction(async tx => {
      const {recordset:[timer]} = await db.query('SELECT startedAt FROM dbo.WL_Work WHERE id=@timerId AND userId=@me AND submitted=0 AND endedAt IS NOT NULL',params,tx);
      if (!timer) fail(409,'ابتدا تایمر را متوقف کنید یا صفحه را تازه‌سازی کنید.');
      const {rowsAffected:[count]} = await db.query(`UPDATE w SET submitted=1,topicId=@topicId,taskId=@taskId,description=@description,requester=@requester,urgent=@urgent,workDate=CONVERT(date,@workDate,23)
        FROM dbo.WL_Work w WHERE w.id=@timerId AND w.userId=@me AND w.submitted=0 AND w.endedAt IS NOT NULL
        AND EXISTS (SELECT 1 FROM dbo.WL_Topics t JOIN dbo.WL_Members m ON m.projectId=t.projectId WHERE t.id=@topicId AND m.userId=@me)
        AND (@taskId IS NULL OR EXISTS (SELECT 1 FROM dbo.WL_Tasks k WHERE k.id=@taskId AND k.topicId=@topicId AND k.assigneeId=@me))`,{...params,workDate:dayInTehran(timer.startedAt)},tx);
      if (!count) fail(409,'موضوع یا کار در دسترس نیست، یا گزارش قبلاً ثبت شده است.');
      if (b.complete === true) await db.query('UPDATE dbo.WL_Tasks SET completedAt=COALESCE(completedAt,SYSUTCDATETIME()) WHERE id=@taskId AND assigneeId=@me',params,tx);
    });
    res.status(201).json({ok:true});
  });
  return router;
}
