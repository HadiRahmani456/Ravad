const paths = {
  home:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  tasks:'<rect x="5" y="4" width="15" height="17" rx="2"/><path d="M9 3h7v4H9zM9 13l2 2 4-4"/>',
  chart:'<path d="M3 3v17h18M8 15v-4m5 4V6m5 9V9"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2m1-15a3 3 0 0 1 0 6m5 9v-2a4 4 0 0 0-3-4"/>',
  out:'<path d="M11 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6m4-4 4-4-4-4m-7 4h13"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', check:'<path d="m5 12 4 4L19 6"/>', arrow:'<path d="M19 12H5m6-6-6 6 6 6"/>',
  play:'<path d="m8 5 12 7-12 7z"/>', stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>',
  filter:'<path d="M4 7h16M7 12h10m-7 5h4"/>', alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5m0 4h.01"/>'
};
export const icon = (n) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n] ?? ''}</svg>`;
export const $ = (selector, parent = document) => parent.querySelector(selector);
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const number = (n) => new Intl.NumberFormat('fa-IR').format(n);
const faDate = new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',dateStyle:'long'});
export const date = (v = new Date()) => faDate.format(new Date(typeof v === 'string' && v.length === 10 ? `${v}T12:00:00Z` : v));
export function day(offset = 0) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
  return new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day+offset)).toISOString().slice(0,10);
}
export const duration = (seconds) => `${number(Math.floor(Math.max(0,seconds)/3600))} ساعت و ${number(Math.floor(Math.max(0,seconds)/60)%60)} دقیقه`;
export const roles = {admin:'مدیر سازمان',manager:'مدیر پروژه',employee:'کارمند'};
export const priorities = {urgent:'فوری',high:'زیاد',normal:'عادی'};
export const option = (value,label,selected = '') => `<option value="${esc(value)}" ${String(selected)===String(value)?'selected':''}>${esc(label)}</option>`;
export const button = (label, glyph, action, kind = 'primary') => `<button type="button" class="btn ${kind}" data-action="${esc(action)}">${glyph?icon(glyph):''}${esc(label)}</button>`;
export const empty = (title, sub, glyph = 'folder') => `<div class="empty"><span class="glyph violet">${icon(glyph)}</span><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>`;
export const header = (kicker,title,sub,actions='') => `<header class="page-header"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div><div class="head-actions">${actions}</div></header>`;
export const panel = (title, sub, body, actions='') => `<section class="panel"><div class="panel-head"><div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>${actions}</div>${body}</section>`;
export const metric = (label,value,note,glyph,tone='violet') => `<article class="metric"><span class="glyph ${tone}">${icon(glyph)}</span><div><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></div></article>`;
export const field = (label,control,full=false) => `<label class="field ${full?'full':''}"><span>${esc(label)}</span>${control}</label>`;
export const rowTable = (heads,rows) => `<div class="table-wrap"><table><thead><tr>${heads.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
export async function api(path, {method='GET', body}={}) {
  const res=await fetch(`/api${path}`,{method,headers:{'X-Worklog':'1',...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error || 'درخواست انجام نشد.'),{status:res.status});
  return data;
}
export function errorBox(form,error) { const box=$('[data-error]',form); box.textContent=error?.message || ''; box.hidden=!error; }
export const formData = f => Object.fromEntries(new FormData(f));
export const formEnd = (label) => `<p role="alert" class="error" data-error hidden></p><div class="form-actions"><button type="submit" class="btn primary">${esc(label)}</button><button type="button" class="btn soft" data-close>انصراف</button></div>`;
export function brand() { return `<div class="brand"><img src="/favicon.svg" width="42" height="42" alt=""><div><strong>رَواد</strong><span>سامانهٔ گزارش کار</span></div></div>`; }
