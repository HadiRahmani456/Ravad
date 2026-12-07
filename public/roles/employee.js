import { $, button, date, duration, esc, field, formData, icon, option } from '../ui.js';
import { dashboard,tasksView } from '../workspace.js';
export const nav=[['tasks','کارهای من','tasks'],['reports','گزارش‌های من','chart']];
export const home=ctx=>dashboard(ctx,button('زمان‌سنج کار','clock','timer','white'));
export const views={ tasks:ctx=>[tasksView(ctx),'کارهای من','کارهای واگذارشده، مهلت و اولویت را اینجا ببینید.',button('زمان‌سنج کار','clock','timer')] };
export const controls={timer:openTimer};
let generation=0;
export async function openTimer(ctx) {
  const request=++generation;
  ctx.dialog('زمان‌سنج کار','<p class="muted" role="status">در حال دریافت وضعیت زمان‌سنج…</p>');
  try {
    const timer=await ctx.api('/timer');
    if (request===generation && ctx.modal.open && ctx.user?.role==='employee') show(ctx,timer);
  } catch(e) { if (request===generation && ctx.modal.open && ctx.user?.role==='employee') ctx.dialog('زمان‌سنج کار',`<p class="error" role="alert">${esc(e.message)}</p>${button('تلاش دوباره','clock','timer')}`); }
}
function show(ctx,timer) {
  if (timer?.endedAt) return finishForm(ctx,timer);
  const running=!!timer;
  const modal=ctx.dialog('زمان‌سنج کار',`<div class="timer-card"><span class="glyph violet">${icon('clock')}</span><strong class="timer-number" data-clock dir="ltr">00:00:00</strong><span class="muted">${running?'تایمر فعال است؛ حتی اگر این پنجره را ببندید.':'وقتی کار را شروع کردید، دکمهٔ شروع را بزنید.'}</span><button class="btn ${running?'danger':'primary'}" data-tick type="button">${icon(running?'stop':'play')}${running?'پایان کار':'شروع کار'}</button></div><p class="error" data-error role="alert" hidden></p>`);
  const clock=$('[data-clock]',modal), tick=$('[data-tick]',modal);
  if (running) {
    const initial=Date.parse(timer.serverNow)-Date.parse(timer.startedAt), monotonic=performance.now();
    const label=()=>{
      const s=Math.max(0,Math.floor((initial+performance.now()-monotonic)/1000));
      clock.textContent=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');
    };
    label();
    const interval=setInterval(()=>{if(!clock.isConnected || !modal.open) clearInterval(interval); else label();},250);
  }
  tick.onclick=async()=>{
    tick.disabled=true; const error=$('[data-error]',modal); error.hidden=true;
    try {
      const next=await ctx.api(running?`/timer/${timer.id}/stop`:'/timer/start',{method:'POST'});
      if (tick.isConnected && modal.open) show(ctx,next);
    } catch(e) { if(tick.isConnected){ error.textContent=e.message; error.hidden=false; if([404,409].includes(e.status)) openTimer(ctx); } }
    finally { tick.disabled=false; }
  };
}
function finishForm(ctx,timer) {
  const topics=ctx.data.topics;
  const tasks=ctx.data.tasks.filter(t=>!t.completedAt);
  const seconds=Math.floor((Date.parse(timer.endedAt)-Date.parse(timer.startedAt))/1000);
  ctx.form('ثبت گزارش کار',`<div class="time-summary full"><span>${icon('calendar')}${date(timer.startedAt)}</span><strong>${icon('clock')}${duration(seconds)}</strong></div>${topics.length?'':'<p class="error full">هنوز موضوعی برای شما تعریف نشده. از مدیر پروژه بخواهید موضوع اضافه کند؛ این گزارش تا آن زمان ثبت‌نشده می‌ماند.</p>'}${field('نوع کار','<select name="kind"><option value="topic">کار مرتبط با موضوع</option><option value="assigned">کار واگذارشده</option><option value="verbal">درخواست شفاهی</option></select>',true)}<div class="full" data-assigned hidden>${field('کار واگذارشده',`<select name="taskId">${option('','انتخاب کار')}${tasks.map(t=>option(t.id,`${t.title} — ${t.project}`)).join('')}</select>`)}<label class="check"><input name="complete" type="checkbox">این کار تکمیل شد</label></div>${field('موضوع کار',`<select name="topicId" required>${option('','انتخاب موضوع')}${topics.map(t=>option(t.id,`${t.name} — ${ctx.data.projects.find(p=>p.id===t.projectId)?.name ?? ''}`)).join('')}</select>`,true)}<div class="full" data-verbal hidden>${field('چه کسی درخواست کرد؟','<input name="requester" maxlength="100" placeholder="نام درخواست‌کننده">')}<label class="check"><input name="urgent" type="checkbox">به دلیل فوریت، در اولویت انجام شد</label></div>${field('توضیحات (اختیاری)','<textarea name="description" maxlength="2000" rows="3" placeholder="چه کاری انجام دادید؟"></textarea>',true)}<p class="error" data-error role="alert" hidden></p><div class="form-actions"><button class="btn primary" type="submit" ${topics.length?'':'disabled'}>ثبت گزارش</button><button class="btn soft" type="button" data-close>بعداً ثبت می‌کنم</button><button class="btn link-danger" type="button" data-discard>حذف زمان ثبت‌نشده</button></div>`,async f=>{
    const b=formData(f), assigned=b.kind==='assigned', verbal=b.kind==='verbal';
    await ctx.api(`/timer/${timer.id}/submit`,{method:'POST',body:{topicId:f.elements.topicId.value,description:b.description,taskId:assigned?b.taskId:null,complete:assigned&&f.elements.complete.checked,requester:verbal?b.requester:null,urgent:verbal&&f.elements.urgent.checked}});
    return 'گزارش کار ثبت شد.';
  },f=>{
    const {kind,topicId,taskId,requester}=f.elements;
    $('[value="assigned"]',kind).disabled=!tasks.length;
    const sync=()=>{
      const assigned=kind.value==='assigned', verbal=kind.value==='verbal';
      $('[data-assigned]',f).hidden=!assigned; $('[data-verbal]',f).hidden=!verbal;
      taskId.required=assigned; requester.required=verbal;
      topicId.disabled=assigned;
      if(assigned) topicId.value=tasks.find(t=>String(t.id)===taskId.value)?.topicId??'';
    };
    kind.onchange=sync; taskId.onchange=sync; sync();
    $('[data-discard]',f).onclick=()=>{
      if(!window.confirm('زمان ثبت‌نشده حذف شود؟')) return;
      ctx.submit(f,async()=>{ await ctx.api(`/timer/${timer.id}`,{method:'DELETE'}); return 'زمان ثبت‌نشده حذف شد.'; });
    };
  });
}
