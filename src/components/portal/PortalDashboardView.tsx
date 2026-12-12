import React, { useState } from 'react';
import { ArrowRight, Download, FileSpreadsheet, FileText } from 'lucide-react';
import type { AnalyticsOverview, PortalProject, ProjectStage } from '../../types/portal';
import { PROJECT_STAGE_LABELS } from '../../utils/portalProjects';

interface PortalDashboardViewProps {
  analytics: AnalyticsOverview;
  projects: PortalProject[];
  onOpenStage: (stage: ProjectStage) => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
}

export const PortalDashboardView: React.FC<PortalDashboardViewProps> = ({
  analytics,
  projects,
  onOpenStage,
  onExportCsv,
  onExportPdf,
}) => {
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const maxEvolutionVal = Math.max(
    3,
    ...analytics.monthlyEvolution.flatMap((m) => [m.criados, m.promovidos, m.emOperacao])
  );

  const totalHealth =
    analytics.byHealth.no_prazo + analytics.byHealth.atencao + analytics.byHealth.atrasado;
  const pctNoPrazo = totalHealth > 0 ? Math.round((analytics.byHealth.no_prazo / totalHealth) * 100) : 0;
  const pctAtencao = totalHealth > 0 ? Math.round((analytics.byHealth.atencao / totalHealth) * 100) : 0;
  const pctAtrasado = totalHealth > 0 ? Math.max(0, 100 - pctNoPrazo - pctAtencao) : 0;

  const internalCount = Math.max(0, analytics.total - analytics.publicIdeasCount);
  const maxAreaCount = Math.max(1, ...analytics.byArea.map((a) => a.total));

  const chartW = 560;
  const chartH = 210;
  const padL = 32;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const colStep =
    analytics.monthlyEvolution.length > 0 ? plotW / analytics.monthlyEvolution.length : plotW;

  const promotedLinePoints = analytics.monthlyEvolution
    .map((m, idx) => {
      const cx = padL + idx * colStep + colStep / 2;
      const cy = padT + plotH - (m.promovidos / maxEvolutionVal) * plotH;
      return `${cx},${cy}`;
    })
    .join(' ');

  return (
    <div className="space-y-6" data-testid="portal-dashboard-view">
      {/* Cabeçalho e Exportações */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Executivo & Evolução do Funil
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Indicadores de conversão entre estágios, ritmo mensal de entregas, saúde de prazos e
            distribuição por área.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Relatório PDF</span>
            <Download className="w-3.5 h-3.5 text-emerald-200" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 4 KPIs Executivos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-[4px] p-4">
          <div className="text-xs font-medium text-slate-500">Total no Portfólio</div>
          <div className="mt-1.5 text-3xl font-bold font-mono-report tabular-nums text-slate-900">
            {analytics.total}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {analytics.publicIdeasCount} sugestões públicas · {internalCount} internas
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-[4px] p-4">
          <div className="text-xs font-medium text-slate-500">Conversão p/ Operação</div>
          <div className="mt-1.5 text-3xl font-bold font-mono-report tabular-nums text-emerald-800">
            {analytics.conversionToOperationPct}%
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono-report tabular-nums">
            {analytics.byStage.operacao} sistemas ativos na base
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-[4px] p-4">
          <div className="text-xs font-medium text-slate-500">Progresso Médio de Marcos</div>
          <div className="mt-1.5 text-3xl font-bold font-mono-report tabular-nums text-slate-900">
            {analytics.avgProgress}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Calculado sobre {projects.length} iniciativas ativas
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-[4px] p-4">
          <div className="text-xs font-medium text-slate-500">Riscos Abertos</div>
          <div
            className={`mt-1.5 text-3xl font-bold font-mono-report tabular-nums ${
              analytics.openHighRisks > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {analytics.openRisksTotal}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {analytics.openHighRisks}{' '}
            {analytics.openHighRisks === 1 ? 'de severidade alta' : 'de severidade alta'}
          </div>
        </div>
      </div>

      {/* Linha Principal de Gráficos: Funil + Evolução Mensal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Gráfico 1: Funil de Inovação Stage-Gate */}
        <div className="bg-white border border-slate-200 rounded-[4px] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Funil de Inovação (Stage-Gate)
                </h3>
                <p className="text-xs text-slate-500">
                  Volume atual por etapa e alcance acumulado no funil · clique para abrir a seção
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {analytics.funnelRates.map((step, idx) => {
                const barColors = [
                  'bg-slate-500',
                  'bg-slate-700',
                  'bg-amber-500',
                  'bg-emerald-600',
                  'bg-emerald-800',
                ];
                return (
                  <button
                    key={step.stage}
                    type="button"
                    onClick={() => onOpenStage(step.stage)}
                    className="w-full text-left group cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-800 group-hover:text-emerald-800 inline-flex items-center gap-1">
                        <span>{PROJECT_STAGE_LABELS[step.stage]}</span>
                        <ArrowRight
                          className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-700"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="font-mono-report tabular-nums text-slate-600">
                        <strong className="text-slate-900">{step.count}</strong> na etapa ·{' '}
                        {step.pctOfTotal}% alcançaram
                      </span>
                    </div>
                    <div className="w-full h-5 bg-slate-100 rounded-[3px] overflow-hidden relative">
                      <div
                        className={`h-full transition-all duration-200 ${barColors[idx]}`}
                        style={{ width: `${Math.max(step.pctOfTotal, step.count > 0 ? 8 : 0)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Gráfico 2: Evolução Mensal do Portfólio (SVG Preciso) */}
        <div className="bg-white border border-slate-200 rounded-[4px] p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Evolução Mensal (Últimos 6 Meses)
              </h3>
              <p className="text-xs text-slate-500">
                Novas iniciativas cadastradas vs. avanços de estágio registrados no diário
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-800 inline-block" />
                Novos itens
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-500 inline-block" />
                Promoções
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto min-w-[420px]"
              role="img"
              aria-label="Gráfico de evolução mensal de criações e promoções de estágio"
            >
              {/* Linhas de grade horizontais com ticks inteiros únicos */}
              {Array.from(
                new Set(
                  maxEvolutionVal <= 5
                    ? Array.from({ length: maxEvolutionVal + 1 }, (_, i) => i)
                    : [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(r * maxEvolutionVal))
                )
              ).map((val) => {
                const ratio = maxEvolutionVal > 0 ? val / maxEvolutionVal : 0;
                const gy = padT + plotH - ratio * plotH;
                return (
                  <g key={val}>
                    <line
                      x1={padL}
                      y1={gy}
                      x2={chartW - padR}
                      y2={gy}
                      stroke="#e2e8f0"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 6}
                      y={gy + 3.5}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono-report"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Barras agrupadas */}
              {analytics.monthlyEvolution.map((point, idx) => {
                const groupX = padL + idx * colStep;
                const barW = Math.min(20, colStep * 0.28);
                const createdH = (point.criados / maxEvolutionVal) * plotH;
                const promotedH = (point.promovidos / maxEvolutionVal) * plotH;
                const isHovered = hoveredMonthIdx === idx;

                return (
                  <g
                    key={point.month}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                    className="cursor-pointer"
                  >
                    {isHovered && (
                      <rect
                        x={groupX + 4}
                        y={padT}
                        width={colStep - 8}
                        height={plotH}
                        fill="#f8fafc"
                      />
                    )}
                    <rect
                      x={groupX + colStep / 2 - barW - 2}
                      y={padT + plotH - createdH}
                      width={barW}
                      height={Math.max(createdH, point.criados > 0 ? 2 : 0)}
                      rx="2"
                      fill="#065f46"
                    />
                    <rect
                      x={groupX + colStep / 2 + 2}
                      y={padT + plotH - promotedH}
                      width={barW}
                      height={Math.max(promotedH, point.promovidos > 0 ? 2 : 0)}
                      rx="2"
                      fill="#f59e0b"
                    />
                    <text
                      x={groupX + colStep / 2}
                      y={chartH - 10}
                      textAnchor="middle"
                      className="fill-slate-600 text-[10px] font-mono-report"
                    >
                      {point.label}
                    </text>
                  </g>
                );
              })}

              {/* Linha de tendência de promoções */}
              {promotedLinePoints && (
                <polyline
                  fill="none"
                  stroke="#b45309"
                  strokeWidth="1.75"
                  strokeDasharray="3 3"
                  points={promotedLinePoints}
                />
              )}
            </svg>
          </div>

          <div className="mt-2 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 font-mono-report tabular-nums">
            {hoveredMonthIdx !== null ? (
              <>
                <span className="font-semibold text-slate-900">
                  {analytics.monthlyEvolution[hoveredMonthIdx].label}
                </span>
                <span>
                  {analytics.monthlyEvolution[hoveredMonthIdx].criados} criados ·{' '}
                  {analytics.monthlyEvolution[hoveredMonthIdx].promovidos} promoções ·{' '}
                  {analytics.monthlyEvolution[hoveredMonthIdx].emOperacao} em operação
                </span>
              </>
            ) : (
              <>
                <span>Passe o cursor sobre um mês para detalhar</span>
                <span>
                  Total 6 meses:{' '}
                  {analytics.monthlyEvolution.reduce((acc, m) => acc + m.criados, 0)} criados
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Linha Inferior: Distribuição por Área + Saúde de Prazos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Por Área Operacional */}
        <div className="bg-white border border-slate-200 rounded-[4px] p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">
            Portfólio por Área Operacional
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Volume de iniciativas, sistemas em produção e média de pontuação RICE por equipe
          </p>

          <div className="space-y-3">
            {analytics.byArea.map((row) => (
              <div key={row.area} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{row.area}</span>
                  <span className="font-mono-report tabular-nums text-slate-600">
                    <strong className="text-slate-900">{row.total}</strong> itens ·{' '}
                    {row.operacao} em operação · RICE {row.avgRice.toFixed(1)}
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-[2px] overflow-hidden">
                  <div
                    className="h-full bg-emerald-800"
                    style={{ width: `${Math.round((row.total / maxAreaCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Saúde de Prazos & Origem */}
        <div className="bg-white border border-slate-200 rounded-[4px] p-5 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Saúde de Cronograma e Prazos
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Sinalização de entregas dentro do prazo, em atenção ou com atraso
            </p>

            <div className="w-full h-4 bg-slate-100 rounded-[3px] overflow-hidden flex">
              {pctNoPrazo > 0 && (
                <div
                  className="bg-emerald-700 h-full"
                  style={{ width: `${pctNoPrazo}%` }}
                  title={`No Prazo: ${pctNoPrazo}%`}
                />
              )}
              {pctAtencao > 0 && (
                <div
                  className="bg-amber-500 h-full"
                  style={{ width: `${pctAtencao}%` }}
                  title={`Atenção: ${pctAtencao}%`}
                />
              )}
              {pctAtrasado > 0 && (
                <div
                  className="bg-red-600 h-full"
                  style={{ width: `${pctAtrasado}%` }}
                  title={`Atrasado: ${pctAtrasado}%`}
                />
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-[4px]">
                <div className="text-emerald-700 font-semibold">No Prazo</div>
                <div className="mt-1 text-xl font-bold font-mono-report tabular-nums text-slate-900">
                  {analytics.byHealth.no_prazo}
                </div>
                <div className="text-[11px] font-mono-report text-slate-500">{pctNoPrazo}%</div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-[4px]">
                <div className="text-amber-700 font-semibold">Atenção</div>
                <div className="mt-1 text-xl font-bold font-mono-report tabular-nums text-slate-900">
                  {analytics.byHealth.atencao}
                </div>
                <div className="text-[11px] font-mono-report text-slate-500">{pctAtencao}%</div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-[4px]">
                <div className="text-red-700 font-semibold">Atrasado</div>
                <div className="mt-1 text-xl font-bold font-mono-report tabular-nums text-slate-900">
                  {analytics.byHealth.atrasado}
                </div>
                <div className="text-[11px] font-mono-report text-slate-500">{pctAtrasado}%</div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Origem das Iniciativas</span>
            <span className="font-mono-report tabular-nums">
              <strong className="text-slate-900">{internalCount}</strong> planejamento interno ·{' '}
              <strong className="text-emerald-800">{analytics.publicIdeasCount}</strong> caixa
              pública de ideias
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
