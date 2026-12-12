import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  getStorageMode,
  handleAddActivityLog,
  handleAddMilestone,
  handleAddRisk,
  handleAnalyticsOverview,
  handleAuthStatus,
  handleBootstrapMaster,
  handleCreateProject,
  handleDeleteAccessCodeAdmin,
  handleDeleteMilestone,
  handleDeleteProject,
  handleDeleteRisk,
  handleGetAccessCodesAdmin,
  handleListProjects,
  handleLogout,
  handlePublicSummary,
  handleSubmitPublicIdea,
  handleToggleMilestone,
  handleToggleRiskStatus,
  handleUnlock,
  handleUpdateProject,
  handleUpsertAccessCodeAdmin,
  type ApiResult,
} from './src/server/portalBackend.ts';

function getAuthHeader(req: Request): string | undefined {
  const val = req.headers.authorization;
  return typeof val === 'string' ? val : undefined;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function sendResult(res: Response, result: ApiResult): void {
  res.status(result.status).json(result.body);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, storageMode: getStorageMode() });
  });

  // Rotas Públicas (somente contadores agregados + envio de sugestão de ideia)
  app.get('/api/portal/public-summary', async (_req: Request, res: Response) => {
    sendResult(res, await handlePublicSummary());
  });

  app.post('/api/portal/public-ideas', async (req: Request, res: Response) => {
    sendResult(res, await handleSubmitPublicIdea(req.body || {}, getClientIp(req)));
  });

  // Autenticação por Código de Seção + Senha Mestra Geral
  app.get('/api/auth/status', async (_req: Request, res: Response) => {
    sendResult(res, await handleAuthStatus());
  });

  app.post('/api/auth/bootstrap-master', async (req: Request, res: Response) => {
    sendResult(res, await handleBootstrapMaster(req.body || {}, getClientIp(req)));
  });

  app.post('/api/auth/unlock', async (req: Request, res: Response) => {
    sendResult(res, await handleUnlock(req.body || {}, getAuthHeader(req), getClientIp(req)));
  });

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    sendResult(res, await handleLogout(getAuthHeader(req)));
  });

  // Gestão de Códigos por Seção (somente Senha Mestra)
  app.get('/api/admin/access-codes', async (req: Request, res: Response) => {
    sendResult(res, await handleGetAccessCodesAdmin(getAuthHeader(req)));
  });

  app.put('/api/admin/access-codes', async (req: Request, res: Response) => {
    sendResult(res, await handleUpsertAccessCodeAdmin(getAuthHeader(req), req.body || {}));
  });

  app.delete('/api/admin/access-codes/:scope', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleDeleteAccessCodeAdmin(getAuthHeader(req), String(req.params.scope || ''))
    );
  });

  // Dashboard Executivo & Evolução
  app.get('/api/analytics/overview', async (req: Request, res: Response) => {
    sendResult(res, await handleAnalyticsOverview(getAuthHeader(req)));
  });

  // Projetos, Ideias, Marcos, Riscos e Diário
  app.get('/api/projects', async (req: Request, res: Response) => {
    sendResult(res, await handleListProjects(getAuthHeader(req)));
  });

  app.post('/api/projects', async (req: Request, res: Response) => {
    sendResult(res, await handleCreateProject(getAuthHeader(req), req.body || {}));
  });

  app.put('/api/projects/:id', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleUpdateProject(getAuthHeader(req), String(req.params.id || ''), req.body || {})
    );
  });

  app.delete('/api/projects/:id', async (req: Request, res: Response) => {
    sendResult(res, await handleDeleteProject(getAuthHeader(req), String(req.params.id || '')));
  });

  app.post('/api/projects/:id/milestones', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleAddMilestone(getAuthHeader(req), String(req.params.id || ''), req.body || {})
    );
  });

  app.patch('/api/projects/:id/milestones/:mid', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleToggleMilestone(
        getAuthHeader(req),
        String(req.params.id || ''),
        String(req.params.mid || '')
      )
    );
  });

  app.delete('/api/projects/:id/milestones/:mid', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleDeleteMilestone(
        getAuthHeader(req),
        String(req.params.id || ''),
        String(req.params.mid || '')
      )
    );
  });

  app.post('/api/projects/:id/risks', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleAddRisk(getAuthHeader(req), String(req.params.id || ''), req.body || {})
    );
  });

  app.patch('/api/projects/:id/risks/:rid', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleToggleRiskStatus(
        getAuthHeader(req),
        String(req.params.id || ''),
        String(req.params.rid || '')
      )
    );
  });

  app.delete('/api/projects/:id/risks/:rid', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleDeleteRisk(
        getAuthHeader(req),
        String(req.params.id || ''),
        String(req.params.rid || '')
      )
    );
  });

  app.post('/api/projects/:id/activities', async (req: Request, res: Response) => {
    sendResult(
      res,
      await handleAddActivityLog(getAuthHeader(req), String(req.params.id || ''), req.body || {})
    );
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Rota da API não encontrada.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
