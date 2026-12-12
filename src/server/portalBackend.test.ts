import test from 'node:test';
import assert from 'node:assert/strict';
import {
  handleAnalyticsOverview,
  handleAuthStatus,
  handleBootstrapMaster,
  handleListProjects,
  handlePublicSummary,
  handleSubmitPublicIdea,
  handleUnlock,
  handleUpsertAccessCodeAdmin,
  hashAccessCode,
  verifyAccessCode,
} from './portalBackend.ts';

test('hashAccessCode and verifyAccessCode validate scrypt hashes securely', () => {
  const { hash, salt } = hashAccessCode('BAVGRU-2027');
  assert.equal(verifyAccessCode('BAVGRU-2027', hash, salt), true);
  assert.equal(verifyAccessCode('WRONG-CODE', hash, salt), false);
});

test('public summary never leaks restricted project payloads and public ideas increment count', async () => {
  const before = await handlePublicSummary();
  assert.equal(before.status, 200);
  const beforeBody = before.body as { total: number; byStage: Record<string, number>; projects?: unknown };
  assert.equal(beforeBody.projects, undefined);
  const initialIdeas = beforeBody.byStage.ideia;

  const submitRes = await handleSubmitPublicIdea(
    {
      titulo: 'Painel de Pressão de Hidrantes em Tempo Real',
      area: 'Operações de Pátio',
      resumo: 'Monitorar sensores de pressão nas ilhas principais para alerta preventivo.',
      objetivo: 'Reduzir tempo de resposta em oscilações de bombeamento.',
      autor: 'Operador Teste',
    },
    '127.0.0.10'
  );
  assert.equal(submitRes.status, 201);

  const after = await handlePublicSummary();
  const afterBody = after.body as { byStage: Record<string, number> };
  assert.equal(afterBody.byStage.ideia, initialIdeas + 1);
});

test('master bootstrap, section code isolation, and analytics authorization enforce strict boundaries', async () => {
  const unauthProjects = await handleListProjects(undefined);
  assert.equal(unauthProjects.status, 401);

  const statusBefore = await handleAuthStatus();
  assert.equal(statusBefore.body.masterConfigured, false);

  const boot = await handleBootstrapMaster({ masterCode: 'Mestra@2027' }, '127.0.0.11');
  assert.equal(boot.status, 201);
  const masterToken = String(boot.body.token);
  assert.equal(boot.body.isMaster, true);

  // Second bootstrap must be locked
  const secondBoot = await handleBootstrapMaster({ masterCode: 'Outra@2027' }, '127.0.0.12');
  assert.equal(secondBoot.status, 403);

  // Admin sets a specific section code for 'ideia'
  const setIdeaCode = await handleUpsertAccessCodeAdmin(`Bearer ${masterToken}`, {
    scope: 'ideia',
    code: 'IDEIA-1234',
  });
  assert.equal(setIdeaCode.status, 200);

  // Section user unlocks only 'ideia'
  const sectionUnlock = await handleUnlock(
    { code: 'IDEIA-1234', requestedScope: 'ideia' },
    undefined,
    '127.0.0.13'
  );
  assert.equal(sectionUnlock.status, 200);
  const sectionToken = String(sectionUnlock.body.token);
  assert.equal(sectionUnlock.body.isMaster, false);

  // Section user only sees 'ideia' items, not 'operacao'
  const sectionProjectsRes = await handleListProjects(`Bearer ${sectionToken}`);
  assert.equal(sectionProjectsRes.status, 200);
  const sectionProjects = sectionProjectsRes.body.projects as { stage: string }[];
  assert.ok(sectionProjects.length > 0);
  assert.ok(sectionProjects.every((p) => p.stage === 'ideia'));

  // Section user cannot access dashboard analytics without dashboard/master scope
  const deniedAnalytics = await handleAnalyticsOverview(`Bearer ${sectionToken}`);
  assert.equal(deniedAnalytics.status, 403);

  // Master user CAN access dashboard analytics
  const allowedAnalytics = await handleAnalyticsOverview(`Bearer ${masterToken}`);
  assert.equal(allowedAnalytics.status, 200);
});

test('teste section unlocks with configured code and exposes only teste items including Livro Digital link', async () => {
  const wrongUnlock = await handleUnlock(
    { code: '9999', requestedScope: 'teste' },
    undefined,
    '127.0.0.14'
  );
  assert.equal(wrongUnlock.status, 401);

  const okUnlock = await handleUnlock(
    { code: '1980', requestedScope: 'teste' },
    undefined,
    '127.0.0.15'
  );
  assert.equal(okUnlock.status, 200);
  assert.equal(okUnlock.body.isMaster, false);
  const testeToken = String(okUnlock.body.token);

  const listRes = await handleListProjects(`Bearer ${testeToken}`);
  assert.equal(listRes.status, 200);
  const items = listRes.body.projects as { codigo: string; stage: string; url?: string }[];
  assert.equal(items.length, 1);
  assert.equal(items[0].stage, 'teste');
  assert.equal(items[0].codigo, 'BAV-001');
  assert.equal(items[0].url, 'https://livrodigital2.bavgru.com.br/');

  const deniedDashboard = await handleAnalyticsOverview(`Bearer ${testeToken}`);
  assert.equal(deniedDashboard.status, 403);
});

