import { button } from '../ui.js';
import { dashboard,projectsView,taskDialog,topicDialog,tasksView } from '../workspace.js';
export const nav = [['projects','پروژه‌ها و موضوع‌ها','folder'],['tasks','کارهای واگذارشده','tasks'],['reports','گزارش‌ها','chart']];
export const controls = { task:taskDialog, topic:topicDialog };
export const home = ctx => dashboard(ctx,button('واگذاری کار','plus','task','white'));
export const views = {
  projects:ctx=>[projectsView(ctx),'پروژه‌ها و موضوع‌ها','موضوع‌های پروژه را برای ثبت کار و گزارش تعریف کنید.'],
  tasks:ctx=>[tasksView(ctx),'کارهای واگذارشده','کارهای تیم را با مسئول، مهلت و اولویت مدیریت کنید.',button('واگذاری کار','plus','task')]
};
