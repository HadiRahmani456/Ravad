import { $, button, date, day, duration, empty, esc, field, formData, formEnd, icon, metric, number, option, panel, priorities, rowTable } from './ui.js';
const projectOptions = (data, selected) => data.projects.map(x=>option(x.id,x.name,selected)).join('');
function deadlineLabel(dueDate, today) {
  if (dueDate<today) return '<small class="late">مهلت گذشته</small>';
  if (dueDate===today) return '<small>مهلت تا امروز</small>';
  return `<small>${number((Date.parse(dueDate)-Date.parse(today))/86400000)} روز باقی مانده</small>`;
}
export function tasksView(ctx, preview = false) {
  const employee = ctx.user.role === 'employee';
  const today=day();
  const tasks = preview ? ctx.data.tasks.slice(0,5) : ctx.data.tasks;
  const rows=tasks.map(t=>`<tr><td><strong>${esc(t.title)}</strong><small>${esc(t.project)} · ${esc(t.topic)}</small>${t.description?`<small class="description">${esc(t.description)}</small>`:''}</td><td>${esc(t.creator)}</td>${employee?'':`<td>${esc(t.assignee)}</td>`}<td>${date(t.dueDate)}${t.completedAt?'':deadlineLabel(t.dueDate,today)}</td><td><span class="badge ${esc(t.priority)}">${esc(priorities[t.priority])}</span></td><td><span class="badge ${t.completedAt?'done':'neutral'}">${t.completedAt?'انجام شد':'در انتظار'}</span></td></tr>`);
  return panel(employee?'کارهای من':'کارهای واگذارشده',employee?'کارها بر اساس اولویت و مهلت مرتب شده‌اند.':'عنوان، واگذارکننده، مسئول و وضعیت هر کار',rows.length?rowTable(['عنوان کار','واگذارکننده',...(employee?[]:['مسئول']),'مهلت','اولویت','وضعیت'],rows):empty('هنوز کاری واگذار نشده',employee?'وقتی کاری به شما سپرده شود، اینجا نمایش داده می‌شود.':'برای شروع یک کار تازه تعریف کنید.','tasks'),preview?button('همهٔ کارها','arrow','go:tasks','soft'):'');
}
export function projectsView(ctx) {
  const { data, user } = ctx;
  const body=data.projects.length?`<div class="project-grid">${data.projects.map(p=>`<article class="project-card"><span class="glyph violet">${icon('folder')}</span><h3>${esc(p.name)}</h3><p>مدیر پروژه: ${esc(p.manager)}</p><div class="tags">${data.topics.filter(t=>t.projectId===p.id).map(t=>`<span class="badge neutral">${esc(t.name)}</span>`).join('') || '<span class="muted">هنوز موضوعی تعریف نشده</span>'}</div>${user.role==='admin'?`<small>اعضا: ${esc(data.members.filter(m=>m.projectId===p.id).map(m=>m.name).join('، ')||'بدون عضو')}</small>${button('افزودن عضو','plus',`member:${p.id}`,'soft')}`:''}</article>`).join('')}</div>` : empty('پروژه‌ای در دسترس نیست',user.role==='admin'?'پس از ساخت حساب مدیر پروژه، اولین پروژه را بسازید.':'پروژه‌های سپرده‌شده به شما اینجا نمایش داده می‌شوند.');
  return panel('پروژه‌ها و موضوع‌ها','موضوع‌ها هنگام واگذاری کار و ثبت گزارش قابل انتخاب‌اند.',body,data.projects.length?button('موضوع جدید','plus','topic','soft'):'');
}
export function topicDialog(ctx) {
  ctx.form('تعریف موضوع', `${field('پروژه',`<select name="projectId" required>${option('','انتخاب پروژه')}${projectOptions(ctx.data)}</select>`,true)}${field('نام موضوع','<input name="name" required maxlength="120" placeholder="مثلاً طراحی رابط کاربری">',true)}${formEnd('ثبت موضوع')}`,async f=>{
    await ctx.api('/topics',{method:'POST',body:formData(f)}); return 'موضوع ثبت شد.';
  });
}
export function taskDialog(ctx) {
  if (!ctx.data.topics.length || !ctx.data.members.length) return ctx.notify('برای واگذاری کار، ابتدا موضوع تعریف کنید و به پروژه عضو اضافه کنید.');
  ctx.form('واگذاری کار جدید',`${field('عنوان کار','<input name="title" required maxlength="160" placeholder="مثلاً بازبینی صفحهٔ ورود">',true)}${field('پروژه',`<select name="project" required>${option('','انتخاب پروژه')}${projectOptions(ctx.data)}</select>`)}${field('موضوع','<select name="topicId" required disabled></select>')}${field('کارمند','<select name="assigneeId" required disabled></select>')}${field('مهلت انجام (میلادی)',`<input type="date" name="dueDate" value="${day() }" required>`)}${field('اولویت',`<select name="priority">${Object.entries(priorities).reverse().map(([k,v])=>option(k,v)).join('')}</select>`)}${field('توضیحات','<textarea name="description" maxlength="2000" rows="3" placeholder="جزئیات موردنیاز برای انجام کار…"></textarea>',true)}${formEnd('واگذاری کار')}`,async f=>{
    const {project,...body}=formData(f);
    await ctx.api('/tasks',{method:'POST',body}); return 'کار واگذار شد.';
  }, f=>{
    const project=f.elements.project;
    const sync=()=>{
      for(const [el,list,label] of [[f.elements.topicId,ctx.data.topics,'موضوع'],[f.elements.assigneeId,ctx.data.members,'کارمند']]) {
        el.disabled=!project.value;
        el.innerHTML=option('',`انتخاب ${label}`)+list.filter(x=>String(x.projectId)===project.value).map(x=>option(x.id,x.name)).join('');
      }
    };
    project.addEventListener('change',sync); sync();
  });
}
export function reportScreen(ctx) {
  const f = ctx.filters;
  const employees = [...new Map(ctx.data.members.map(x=>[x.id,x])).values()];
  return `<section class="panel report-filter"><form id="filter-form" class="filters">${field('از تاریخ (میلادی)',`<input type="date" name="from" required value="${esc(f.from)}">`)}${field('تا تاریخ (میلادی)',`<input type="date" name="to" required value="${esc(f.to)}">`)}${field('پروژه',`<select name="projectId">${option('','همهٔ پروژه‌ها')}${projectOptions(ctx.data,f.projectId)}</select>`)}${ctx.user.role==='employee'?'':field('کارمند',`<select name="employeeId">${option('','همهٔ کارمندان')}${employees.map(e=>option(e.id,e.name,f.employeeId)).join('')}</select>`)}<button class="btn primary" type="submit">${icon('filter')}فیلتر</button><p class="error" role="alert" data-error hidden></p></form><div class="presets">${button('امروز','calendar','range:today','soft')}${button('۳۰ روز اخیر','clock','range:month','soft')}</div></section><div id="report-results" aria-live="polite">در حال دریافت گزارش‌ها…</div>`;
}
export async function fetchReports(ctx) {
  const results=$('#report-results'); if (!results) return;
  results.setAttribute('aria-busy','true');
  const params=new URLSearchParams(Object.entries(ctx.filters).filter(([,v])=>v!==''));
  try {
    const data=await ctx.api(`/reports?${params}`);
    if (!results.isConnected) return;
    const {rows,summary,page,pageSize,from,to}=data;
    const pageCount=Math.max(1,Math.ceil(summary.total/pageSize));
    results.innerHTML=`<div class="metrics">${metric('زمان ثبت‌شده',duration(Number(summary.seconds)),'مجموع در بازهٔ انتخابی','clock')}${metric('گزارش‌های ثبت‌شده',number(summary.total),'در بازهٔ انتخابی','tasks','mint')}${metric('افراد گزارش‌دهنده',number(summary.people),'در بازهٔ انتخابی','users','amber')}</div>${panel('جزئیات گزارش‌ها',`${date(from)} تا ${date(to)}`,rows.length?rowTable(['موضوع و شرح','کارمند','تاریخ','مدت','درخواست شفاهی'],rows.map(r=>`<tr><td><strong>${esc(r.task||r.topic)}</strong><small>${esc(r.project)} · ${esc(r.topic)}</small>${r.description?`<small class="description">${esc(r.description)}</small>`:''}</td><td>${esc(r.employee)}</td><td>${date(r.workDate)}</td><td>${duration(Number(r.seconds))}</td><td>${r.requester?`${esc(r.requester)} ${r.urgent?'<span class="badge urgent">فوری</span>':''}`:'—'}</td></tr>`)):empty('گزارشی در این بازه نیست','بازه یا فیلترها را تغییر دهید.','chart'))}${pageCount>1?`<div class="pagination">${page>1?button('صفحهٔ قبل',null,`page:${page-1}`,'soft'):''}<span>صفحهٔ ${number(page)} از ${number(pageCount)}</span>${page<pageCount?button('صفحهٔ بعد',null,`page:${page+1}`,'soft'):''}</div>`:''}`;
  } catch(e) { if (results.isConnected) results.textContent=e.message; }
  finally { results.removeAttribute('aria-busy'); }
}
export function dashboard(ctx, hero) {
  const {data,user}=ctx;
  const open=data.tasks.filter(t=>!t.completedAt);
  const employee=user.role==='employee';
  const name=user.name.split(' ')[0];
  return `<section class="hero"><div class="hero-copy"><span class="hero-label">${icon('home')} فضای کاری رَواد</span><h1>سلام، ${esc(name)}!</h1><p>${employee?'کارهای امروزتان را پیدا کنید، زمان بگیرید و گزارش کارتان را ثبت کنید.':'کارهای تیم را واگذار کنید و پیشرفت پروژه‌ها را یک‌جا ببینید.'}</p>${hero}</div><svg class="hero-art" viewBox="0 0 290 195" fill="none" aria-hidden="true"><circle cx="142" cy="102" r="92" stroke="#a59cfb" opacity=".55"/><circle cx="142" cy="102" r="69" stroke="#c1bafd" opacity=".45"/><path d="M29 116h232M142 8v181" stroke="#b5adff" opacity=".3" stroke-dasharray="4 7"/><rect x="83" y="36" width="111" height="125" rx="19" fill="#8c80f3" stroke="#cdc5ff" transform="rotate(-9 83 36)"/><rect x="91" y="41" width="107" height="122" rx="18" fill="#b7aaff" stroke="#e7e1ff"/><rect x="101" y="51" width="87" height="102" rx="12" fill="#ede8ff"/><path d="M116 128h58" stroke="#c8bbf9" stroke-width="2"/><rect x="121" y="104" width="9" height="23" rx="3" fill="#a38ef3"/><rect x="140" y="88" width="9" height="39" rx="3" fill="#8b72eb"/><rect x="159" y="72" width="9" height="55" rx="3" fill="#6750d7"/><circle cx="205" cy="130" r="24" fill="#e2ffe9"/><path d="m195 130 7 7 12-13" stroke="#22846c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M64 60v18m-9-9h18M220 43v16m-8-8h16M65 141v12m-6-6h12" stroke="#e1dcff" stroke-width="2" stroke-linecap="round"/></svg></section><div class="metrics">${metric('کارهای باز',number(open.length),'در انتظار انجام','tasks')}${metric('کارهای انجام‌شده',number(data.tasks.length-open.length),'کار تکمیل‌شده','check','mint')}${metric('پروژه‌های در دسترس',number(data.projects.length),'پروژه در فضای کاری','folder','amber')}</div>${tasksView(ctx,true)}`;
}
