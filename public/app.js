import { $, api, brand, button, date, day, errorBox, esc, field, formData, header, icon, roles } from './ui.js';
import { fetchReports, reportScreen } from './workspace.js';
import * as admin from './roles/admin.js';
import * as manager from './roles/manager.js';
import * as employee from './roles/employee.js';

const roleModules={admin,manager,employee};
const app=$('#app'), modal=$('#modal'), toast=$('#toast');
let toastTimer;
let screen='home';
const defaults=()=>({from:day(-29),to:day(),projectId:'',employeeId:'',page:1});
const ctx={modal,user:null,data:null,users:[],filters:defaults(),notify,dialog,form,submit,api:async (...args)=>{
  try { return await api(...args); }
  catch(e) { if(e.status===401 && ctx.user) login(e.message); throw e; }
}};

function notify(message) {
  toast.textContent=message; toast.hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>{toast.hidden=true;},4800);
}
function login(message) {
  ctx.user=null; ctx.data=null; ctx.users=[]; screen='home'; ctx.filters=defaults();
  if(modal.open) modal.close();
  app.innerHTML=`<main class="login"><section class="login-info">${brand()}<div><span class="hero-label">${icon('folder')} فضای کاری سازمان</span><h1>گزارش کار،<br>ساده و دقیق.</h1><p>کارها را واگذار کنید، زمان انجام را ثبت کنید و گزارش تیم را یک‌جا ببینید.</p></div><div class="login-footer">رَواد · سامانهٔ گزارش کار</div></section><section class="login-content"><form id="login-form"><div class="login-mobile">${brand()}</div><span class="glyph violet">${icon('users')}</span><h2>ورود به رَواد</h2><p class="muted">با حساب سازمانی خود وارد شوید.</p>${field('نام کاربری','<input name="username" type="text" dir="ltr" autocomplete="username" required maxlength="64" autofocus>')}${field('رمز عبور','<input name="password" type="password" dir="ltr" autocomplete="current-password" required maxlength="128">')}<p data-error role="alert" class="error" hidden></p><button class="btn primary" type="submit">ورود به فضای کاری ${icon('arrow')}</button></form></section></main>`;
  const f=$('#login-form');
  if(message) errorBox(f,{message});
  f.onsubmit=async e=>{
    e.preventDefault(); const btn=$('button',f); btn.disabled=true; errorBox(f);
    try {const user=await api('/login',{method:'POST',body:formData(f)}); await enter(user);}
    catch(e){if(f.isConnected) errorBox(f,e);}
    finally{btn.disabled=false;}
  };
}
async function refresh() {
  const user=ctx.user;
  const [data,users]=await Promise.all([ctx.api('/workspace'),user.role==='admin'?ctx.api('/admin/users'):[]]);
  if(ctx.user===user) { ctx.data=data; ctx.users=users; }
}
async function enter(user) {
  ctx.user=user; ctx.filters=defaults(); screen='home';
  await loadWorkspace();
  if(ctx.user===user && ctx.data && user.role==='employee') employee.controls.timer(ctx);
}
async function loadWorkspace() {
  try { await refresh(); if(ctx.user) render(); }
  catch(e) {
    if(!ctx.user) return;
    app.innerHTML=`<main class="loading"><p role="alert">${esc(e.message)}</p>${button('تلاش دوباره',null,'reload')}${button('خروج','out','logout','soft')}</main>`;
  }
}
function render() {
  const role=roleModules[ctx.user.role];
  const nav=[['home','داشبورد','home'],...role.nav];
  const title=nav.find(([k])=>k===screen)?.[1]??'داشبورد';
  let content;
  if(screen==='home') content=role.home(ctx);
  else if(screen==='reports') content=header('گزارش کار',title,'بازهٔ زمانی و فیلتر دلخواه را برای مشاهدهٔ گزارش انتخاب کنید.')+reportScreen(ctx);
  else {
    const [view,label,sub,actions]=role.views[screen](ctx);
    content=header('فضای کاری',label,sub,actions)+view;
  }
  app.innerHTML=`<div class="shell"><aside class="sidebar">${brand()}<nav aria-label="منوی اصلی">${nav.map(([key,label,glyph])=>`<button type="button" data-action="go:${key}" ${key===screen?'aria-current="page"':''}>${icon(glyph)}<span>${esc(label)}</span></button>`).join('')}</nav><div class="side-bottom">${button('خروج از حساب','out','logout','ghost')}</div></aside><div class="body"><div class="topbar"><span class="breadcrumb">فضای کاری <span> / </span> ${title}</span><div class="top-right"><span class="today">${icon('calendar')}${date()}</span><span class="avatar">${esc(ctx.user.name.trim().charAt(0))}</span><div class="identity"><strong>${esc(ctx.user.name)}</strong><small>${roles[ctx.user.role]}</small></div></div></div><main class="main" id="main">${content}</main></div></div>`;
  if(screen==='reports') {
    $('#filter-form').onsubmit=e=>{
      e.preventDefault(); const f=e.currentTarget, b=formData(f);
      if(b.from>b.to) return errorBox(f,{message:'تاریخ شروع نباید بعد از تاریخ پایان باشد.'});
      ctx.filters={...defaults(),...b}; render();
    };
    fetchReports(ctx);
  }
}
function dialog(title,content) {
  modal.innerHTML=`<div class="modal-head"><h2 id="modal-title">${esc(title)}</h2><button class="icon-btn" type="button" aria-label="بستن" data-close>${icon('close')}</button></div><div class="modal-content">${content}</div>`;
  if(!modal.open) modal.showModal();
  return modal;
}
function form(title, html, handler, init) {
  const f=$('form',dialog(title,`<form class="form-grid">${html}</form>`));
  f.onsubmit=e=>{ e.preventDefault(); submit(f,handler); };
  init?.(f);
}
async function submit(f,handler) {
  if(f.dataset.busy) return;
  f.dataset.busy='1'; errorBox(f);
  const buttons=[...f.querySelectorAll('button:not([disabled])')]; buttons.forEach(b=>{b.disabled=true;});
  try {
    const message=await handler(f);
    if(f.isConnected && modal.open) modal.close();
    if(message) notify(message);
    if(ctx.user) await loadWorkspace();
  } catch(e){if(f.isConnected) errorBox(f,e);}
  finally {delete f.dataset.busy; buttons.forEach(b=>{b.disabled=false;});}
}
modal.addEventListener('cancel',e=>{if($('[data-busy]',modal)) e.preventDefault();});
let switching=false;
document.addEventListener('click',async e=>{
  const el=e.target.closest('button'); if(!el) return;
  if(el.hasAttribute('data-close')) {if(!$('[data-busy]',modal)) modal.close();return;}
  if(!el.dataset.action || !ctx.user) return;
  const [action,arg]=el.dataset.action.split(':');
  const role=roleModules[ctx.user.role];
  if(action==='logout') {
    if(switching) return; switching=true; el.disabled=true;
    try { await ctx.api('/logout',{method:'POST'}); login(); } catch(e){ notify(e.message); }
    finally{switching=false; el.disabled=false;}
  } else if(action==='reload') await enter(ctx.user);
  else if(action==='go' && (arg==='home'||role.nav.some(([k])=>k===arg))) {
    screen=arg;
    try {await refresh(); if(ctx.user) render();} catch(e) {if(ctx.user) notify(e.message);}
  } else if(action==='range') {
    const f=$('#filter-form');
    ctx.filters={...defaults(),...formData(f),from:arg==='today'?day():day(-29),to:day()}; render();
  } else if(action==='page') {
    ctx.filters.page=Number(arg); render();
  } else if(Object.hasOwn(role.controls,action)) role.controls[action](ctx,arg);
});
try {await enter(await api('/me'));} catch(e) {login(e.status===401?undefined:e.message);}
