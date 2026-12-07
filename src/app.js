import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { authenticate, authRoutes } from './auth.js';
import admin from './routes/admin.js';
import projects from './routes/projects.js';
import employee from './routes/employee.js';
import reports from './routes/reports.js';

export function createApp(db, { secure = false, proxyHops = 0 } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (proxyHops > 0) app.set('trust proxy', proxyHops);
  app.use(helmet({strictTransportSecurity:secure ? undefined : false, contentSecurityPolicy:{directives:{upgradeInsecureRequests:secure ? [] : null}}}));
  const api = express.Router();
  api.use((req,res,next) => {
    res.set('Cache-Control','no-store');
    if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.get('X-Worklog') !== '1') return res.status(403).json({error:'درخواست معتبر نیست.'});
    next();
  });
  api.use(express.json({limit:'24kb'}));
  api.use(authRoutes(db,{secure}));
  api.use(authenticate(db),admin(db),projects(db),employee(db),reports(db));
  api.use((_,res) => res.status(404).json({error:'مسیر پیدا نشد.'}));
  app.use('/api',api);
  app.use(express.static(fileURLToPath(new URL('../public/',import.meta.url))));
  app.use((err,req,res,next) => {
    if (res.headersSent) return next(err);
    if (err.public) return res.status(err.status).json({error:err.message});
    if ([2601,2627].includes(err.number)) return res.status(409).json({error:'این مورد قبلاً ثبت شده است.'});
    if ([400,413].includes(err.status)) return res.status(err.status).json({error:'بدنهٔ درخواست معتبر نیست.'});
    console.error(req.method,req.path,err.code ?? err.name,err.number ?? '');
    res.status(500).json({error:'خطای سرور. دوباره امتحان کنید.'});
  });
  return app;
}
