import { button, empty, esc, field, formData, formEnd, option, panel, roles, rowTable } from '../ui.js';
import * as manager from './manager.js';
export const nav = [...manager.nav,['users','اعضای سازمان','users']];
export const home = manager.home;
export const views = {...manager.views,
  projects:ctx=>{ const view=manager.views.projects(ctx); view[3]=button('پروژهٔ جدید','plus','project'); return view; },
  users:ctx=>[panel('فهرست اعضا','حساب‌های ثبت‌شده در سازمان',ctx.users.length?rowTable(['نام','نام کاربری','نقش'],ctx.users.map(u=>`<tr><td><strong>${esc(u.name)}</strong></td><td><bdi>${esc(u.username)}</bdi></td><td><span class="badge neutral">${roles[u.role]}</span></td></tr>`)):empty('عضوی ثبت نشده','یک حساب جدید بسازید.','users')),'اعضای سازمان','برای مدیر پروژه و کارمندان حساب ورود بسازید.',button('حساب جدید','plus','user')]
};
export const controls = {...manager.controls,
  user(ctx) {
    ctx.form('ساخت حساب جدید',`${field('نام و نام خانوادگی','<input name="name" required maxlength="100">',true)}${field('نام کاربری','<input name="username" required pattern="[A-Za-z0-9][A-Za-z0-9._\\-]{2,63}" dir="ltr" autocomplete="off">')}${field('نقش','<select name="role"><option value="employee">کارمند</option><option value="manager">مدیر پروژه</option></select>')}${field('رمز عبور (حداقل ۱۲ نویسه)','<input type="password" name="password" dir="ltr" minlength="12" maxlength="128" autocomplete="new-password" required>',true)}${formEnd('ساخت حساب')}`,async f=>{
      await ctx.api('/admin/users',{method:'POST',body:formData(f)}); return 'حساب جدید ساخته شد.';
    });
  },
  project(ctx) {
    const managers=ctx.users.filter(u=>u.role==='manager');
    if (!managers.length) return ctx.notify('ابتدا در بخش اعضای سازمان یک حساب مدیر پروژه بسازید.');
    const employees=ctx.users.filter(u=>u.role==='employee');
    ctx.form('ساخت پروژه',`${field('نام پروژه','<input name="name" maxlength="120" required>',true)}${field('مدیر پروژه',`<select name="managerId" required>${option('','انتخاب مدیر پروژه')}${managers.map(u=>option(u.id,u.name)).join('')}</select>`,true)}${employees.length?`<fieldset class="full member-picker"><legend>کارمندان پروژه (اختیاری)</legend>${employees.map(u=>`<label class="check"><input type="checkbox" name="members" value="${u.id}">${esc(u.name)}</label>`).join('')}</fieldset>`:''}${formEnd('ساخت پروژه')}`,async f=>{
      const fd=new FormData(f);
      await ctx.api('/admin/projects',{method:'POST',body:{name:fd.get('name'),managerId:fd.get('managerId'),members:fd.getAll('members')}}); return 'پروژه ساخته شد.';
    });
  },
  member(ctx, value) {
    const p=ctx.data.projects.find(x=>String(x.id)===value); if (!p) return;
    const employees=ctx.users.filter(u=>u.role==='employee'&&!ctx.data.members.some(m=>m.projectId===p.id&&m.id===u.id));
    if (!employees.length) return ctx.notify('کارمند دیگری برای افزودن به این پروژه وجود ندارد.');
    ctx.form(`افزودن عضو به ${p.name}`,`${field('کارمند',`<select name="userId" required>${option('','انتخاب کارمند')}${employees.map(u=>option(u.id,u.name)).join('')}</select>`,true)}${formEnd('افزودن کارمند')}`,async f=>{
      await ctx.api(`/admin/projects/${p.id}/members`,{method:'POST',body:formData(f)}); return 'عضو به پروژه اضافه شد.';
    });
  }
};
