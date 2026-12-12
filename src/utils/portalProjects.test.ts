import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BAVGRU_PROJECTS,
  LIVRO_DIGITAL_URL,
  calculateProjectProgress,
  calculateRiceScore,
  computeAnalyticsOverview,
  computePublicSummary,
  filterAndSortProjects,
  formatShortDateBR,
  formatStageCountText,
  generateNextProjectCode,
  getImpactEffortQuadrant,
  getNextStage,
  validateProjectDraft,
} from './portalProjects.ts';

test('calculateRiceScore computes bounded priority score accurately', () => {
  // (10 * 5 * 1.0) / 3 = 16.666 -> 16.7
  assert.equal(calculateRiceScore(10, 5, 100, 3), 16.7);
  // (8 * 4 * 0.8) / 2 = 12.8
  assert.equal(calculateRiceScore(8, 4, 80, 2), 12.8);
  // Clamps out-of-range inputs safely
  assert.equal(calculateRiceScore(0, 0, 0, 0), 0.2);
});

test('getImpactEffortQuadrant classifies all four quadrants properly', () => {
  assert.equal(getImpactEffortQuadrant(5, 2).id, 'quick_win');
  assert.equal(getImpactEffortQuadrant(5, 4).id, 'strategic');
  assert.equal(getImpactEffortQuadrant(2, 2).id, 'fill_in');
  assert.equal(getImpactEffortQuadrant(2, 4).id, 'reconsider');
});

test('getNextStage follows the 5-stage innovation funnel order', () => {
  assert.equal(getNextStage('ideia'), 'planejamento');
  assert.equal(getNextStage('planejamento'), 'desenvolvimento');
  assert.equal(getNextStage('desenvolvimento'), 'teste');
  assert.equal(getNextStage('teste'), 'operacao');
  assert.equal(getNextStage('operacao'), null);
});

test('computePublicSummary exposes accurate counts across all 5 stages and Livro Digital URL', () => {
  const summary = computePublicSummary(DEFAULT_BAVGRU_PROJECTS, 'supabase');
  assert.equal(summary.total, 14);
  assert.equal(summary.byStage.ideia, 5);
  assert.equal(summary.byStage.planejamento, 5);
  assert.equal(summary.byStage.desenvolvimento, 3);
  assert.equal(summary.byStage.teste, 1);
  assert.equal(summary.byStage.operacao, 0);
  assert.equal(summary.livroDigitalUrl, LIVRO_DIGITAL_URL);
  assert.equal(summary.storageMode, 'supabase');
  assert.equal(formatStageCountText('ideia', 1), '1 ideia');
  assert.equal(formatStageCountText('ideia', 5), '5 ideias');
});

test('computeAnalyticsOverview aggregates funnel, health, risks, areas, and 6-month evolution', () => {
  const analytics = computeAnalyticsOverview(DEFAULT_BAVGRU_PROJECTS, '2026-12-12');
  assert.equal(analytics.total, 14);
  assert.equal(analytics.conversionToOperationPct, 0);
  assert.equal(analytics.openHighRisks, 1);
  assert.equal(analytics.openRisksTotal, 3);
  assert.equal(analytics.publicIdeasCount, 3);
  assert.equal(analytics.funnelRates.length, 5);
  assert.equal(analytics.funnelRates[0].cumulativeReach, 14);
  assert.equal(analytics.funnelRates[4].cumulativeReach, 0);
  assert.equal(analytics.monthlyEvolution.length, 6);
  assert.equal(analytics.monthlyEvolution[5].month, '2026-12');
});

test('filterAndSortProjects filters by stage, area, health, accent-insensitive query, and sorts by RICE', () => {
  const byQuery = filterAndSortProjects(DEFAULT_BAVGRU_PROJECTS, {
    query: 'ocorrencia',
    stage: 'todos',
    area: 'todas',
    health: 'todos',
    sortBy: 'rice_desc',
  });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].codigo, 'BAV-001');

  const ideas = filterAndSortProjects(DEFAULT_BAVGRU_PROJECTS, {
    query: '',
    stage: 'ideia',
    area: 'todas',
    health: 'todos',
    sortBy: 'rice_desc',
  });
  assert.equal(ideas.length, 5);
  assert.ok(ideas[0].riceScore >= ideas[1].riceScore);
  assert.ok(ideas[1].riceScore >= ideas[2].riceScore);
});

test('generateNextProjectCode increments highest BAV-NNN sequence', () => {
  assert.equal(generateNextProjectCode(DEFAULT_BAVGRU_PROJECTS), 'BAV-015');
  assert.equal(generateNextProjectCode([]), 'BAV-001');
});

test('validateProjectDraft rejects invalid URLs, duplicates, and missing fields', () => {
  const errors = validateProjectDraft(
    {
      codigo: 'BAV-001',
      titulo: 'Ok',
      resumo: 'Curto',
      objetivo: '',
      area: 'Gestão & Turno',
      stage: 'ideia',
      health: 'no_prazo',
      responsavel: '',
      previsao: '',
      url: 'javascript:alert(1)',
      reachScore: 5,
      impactScore: 3,
      confidenceScore: 80,
      effortScore: 3,
      milestonesText: '',
    },
    DEFAULT_BAVGRU_PROJECTS
  );
  assert.ok(errors.codigo);
  assert.ok(errors.titulo);
  assert.ok(errors.resumo);
  assert.ok(errors.responsavel);
  assert.ok(errors.url);
});

test('calculateProjectProgress and formatShortDateBR handle standard and edge values', () => {
  assert.equal(calculateProjectProgress([]), 0);
  assert.equal(
    calculateProjectProgress([
      { id: '1', titulo: 'A', concluido: true },
      { id: '2', titulo: 'B', concluido: false },
    ]),
    50
  );
  assert.equal(formatShortDateBR('2026-12-12'), '12/12/2026');
  assert.equal(formatShortDateBR(''), '—');
});
