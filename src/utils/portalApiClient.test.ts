import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchAuthStatus,
  fetchProjects,
  fetchPublicSummary,
  logoutPortalSession,
  unlockSectionCode,
} from './portalApiClient.ts';

test('static host HTML 200 SPA fallback (Cloudflare Pages) never crashes and supports Em Teste unlock', async () => {
  const originalFetch = globalThis.fetch;

  // Simula Cloudflare Pages devolvendo index.html (200 text/html) para qualquer rota /api/*
  globalThis.fetch = (async () =>
    new Response('<!doctype html><html><body><div id="root"></div></body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })) as typeof fetch;

  try {
    const summary = await fetchPublicSummary();
    assert.equal(summary.total, 14);
    assert.equal(summary.byStage.ideia, 5);
    assert.equal(summary.byStage.planejamento, 5);
    assert.equal(summary.byStage.desenvolvimento, 3);
    assert.equal(summary.byStage.teste, 1);
    assert.equal(summary.byStage.operacao, 0);

    const auth = await fetchAuthStatus();
    assert.ok(auth.configuredScopes.includes('teste'));

    await assert.rejects(
      () => unlockSectionCode('0000', 'teste'),
      /Código de acesso ou senha mestra incorretos/
    );

    const unlocked = await unlockSectionCode('1980', 'teste');
    assert.equal(unlocked.isMaster, false);
    assert.deepEqual(unlocked.unlockedScopes, ['teste']);

    const list = await fetchProjects(unlocked.token);
    assert.equal(list.projects.length, 1);
    assert.equal(list.projects[0].codigo, 'BAV-001');
    assert.equal(list.projects[0].url, 'https://livrodigital2.bavgru.com.br/');

    await logoutPortalSession(unlocked.token);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
