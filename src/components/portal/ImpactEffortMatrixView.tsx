import React, { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { PortalProject, ProjectStage } from '../../types/portal';
import {
  PROJECT_STAGE_LABELS,
  PROJECT_STAGE_ORDER,
  getImpactEffortQuadrant,
} from '../../utils/portalProjects';

interface ImpactEffortMatrixViewProps {
  projects: PortalProject[];
  onOpenDetails: (project: PortalProject) => void;
}

const STAGE_DOT_FILL: Record<ProjectStage, string> = {
  ideia: '#475569',
  planejamento: '#1e293b',
  desenvolvimento: '#d97706',
  teste: '#059669',
  operacao: '#064e3b',
};

export const ImpactEffortMatrixView: React.FC<ImpactEffortMatrixViewProps> = ({
  projects,
  onOpenDetails,
}) => {
  const [stageFilter, setStageFilter] = useState<'todos' | ProjectStage>('todos');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const visibleProjects = useMemo(() => {
    const base =
      stageFilter === 'todos' ? projects : projects.filter((p) => p.stage === stageFilter);
    return [...base].sort((a, b) => b.riceScore - a.riceScore);
  }, [projects, stageFilter]);

  const hoveredProject = visibleProjects.find((p) => p.id === hoveredId) ?? null;

  // Distribuição determinística em micro-grade para que rótulos co-localizados nunca se sobreponham
  const plottedPoints = useMemo(() => {
    const groups = new Map<string, PortalProject[]>();
    for (const p of visibleProjects) {
      const key = `${p.effortScore}-${p.impactScore}`;
      const list = groups.get(key) ?? [];
      list.push(p);
      groups.set(key, list);
    }

    const result: {
      project: PortalProject;
      xVal: number;
      yVal: number;
      labelPosition: 'top' | 'bottom';
    }[] = [];

    for (const list of groups.values()) {
      const count = list.length;
      list.forEach((p, idx) => {
        let dx = 0;
        let dy = 0;
        let labelPosition: 'top' | 'bottom' = 'top';

        if (count === 2) {
          dx = idx === 0 ? -0.24 : 0.24;
          dy = idx === 0 ? 0.08 : -0.14;
          labelPosition = idx === 0 ? 'top' : 'bottom';
        } else if (count >= 3) {
          const offsets = [
            { dx: -0.32, dy: 0.14, pos: 'top' as const },
            { dx: 0.32, dy: 0.14, pos: 'top' as const },
            { dx: 0, dy: -0.22, pos: 'bottom' as const },
            { dx: -0.32, dy: -0.24, pos: 'bottom' as const },
            { dx: 0.32, dy: -0.24, pos: 'bottom' as const },
          ];
          const chosen = offsets[idx % offsets.length];
          dx = chosen.dx;
          dy = chosen.dy;
          labelPosition = chosen.pos;
        }

        const xVal = Math.min(5.35, Math.max(0.75, p.effortScore + dx));
        const yVal = Math.min(5.2, Math.max(0.75, p.impactScore + dy));
        result.push({ project: p, xVal, yVal, labelPosition });
      });
    }

    return result;
  }, [visibleProjects]);

  const svgW = 720;
  const svgH = 380;
  const padL = 56;
  const padR = 26;
  const padT = 36;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  // Escala [0.4 .. 5.6] no eixo Y dá folga no topo para os títulos dos quadrantes sem colidir com Impacto = 5
  const toSvgX = (effortVal: number) => padL + ((effortVal - 0.4) / 5.2) * plotW;
  const toSvgY = (impactVal: number) => padT + plotH - ((impactVal - 0.4) / 5.3) * plotH;

  const midX = toSvgX(3);
  const midY = toSvgY(3);

  return (
    <div className="space-y-6" data-testid="impact-effort-matrix-view">
      <div className="flex flex-col gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Matriz Impacto × Esforço & Ranking RICE
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Priorize ideias e projetos comparando retorno operacional contra esforço de execução ·
            clique em qualquer item para editar notas.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filtrar matriz por estágio"
          className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-[4px] overflow-x-auto max-w-full self-start"
        >
          <button
            type="button"
            onClick={() => setStageFilter('todos')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-[3px] cursor-pointer whitespace-nowrap shrink-0 ${
              stageFilter === 'todos'
                ? 'bg-emerald-950 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos
          </button>
          {PROJECT_STAGE_ORDER.map((stage) => (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter(stage)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[3px] cursor-pointer whitespace-nowrap shrink-0 ${
                stageFilter === stage
                  ? 'bg-emerald-950 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {PROJECT_STAGE_LABELS[stage]}
            </button>
          ))}
        </div>
      </div>

      {/* Quadrante Interativo 2x2 */}
      <div className="bg-white border border-slate-200 rounded-[4px] p-5">
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto min-w-[560px]"
            role="img"
            aria-label="Matriz de dispersão Impacto versus Esforço"
          >
            {/* Fundos sutis dos 4 quadrantes */}
            <rect x={padL} y={padT} width={midX - padL} height={midY - padT} fill="#ecfdf5" />
            <rect
              x={midX}
              y={padT}
              width={padL + plotW - midX}
              height={midY - padT}
              fill="#fffbeb"
            />
            <rect
              x={padL}
              y={midY}
              width={midX - padL}
              height={padT + plotH - midY}
              fill="#f8fafc"
            />
            <rect
              x={midX}
              y={midY}
              width={padL + plotW - midX}
              height={padT + plotH - midY}
              fill="#fef2f2"
            />

            {/* Bordas dos quadrantes */}
            <rect
              x={padL}
              y={padT}
              width={plotW}
              height={plotH}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="1"
            />
            <line
              x1={midX}
              y1={padT}
              x2={midX}
              y2={padT + plotH}
              stroke="#94a3b8"
              strokeDasharray="4 4"
            />
            <line
              x1={padL}
              y1={midY}
              x2={padL + plotW}
              y2={midY}
              stroke="#94a3b8"
              strokeDasharray="4 4"
            />

            {/* Rótulos externos no topo e no rodapé interno (nunca colidem com pontos) */}
            <text x={padL + 6} y={padT - 12} className="fill-emerald-900 text-[11px] font-bold">
              Ganhos Rápidos (Prioridade Máxima)
            </text>
            <text
              x={padL + plotW - 6}
              y={padT - 12}
              textAnchor="end"
              className="fill-amber-900 text-[11px] font-bold"
            >
              Apostas Estratégicas
            </text>
            <text
              x={padL + 10}
              y={padT + plotH - 10}
              className="fill-slate-600 text-[11px] font-semibold"
            >
              Melhorias Pontuais
            </text>
            <text
              x={padL + plotW - 10}
              y={padT + plotH - 10}
              textAnchor="end"
              className="fill-red-800 text-[11px] font-semibold"
            >
              Reavaliar Escopo
            </text>

            {/* Ticks dos eixos */}
            {[1, 2, 3, 4, 5].map((n) => (
              <g key={n}>
                <text
                  x={toSvgX(n)}
                  y={padT + plotH + 17}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono-report"
                >
                  {n}
                </text>
                <text
                  x={padL - 10}
                  y={toSvgY(n) + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono-report"
                >
                  {n}
                </text>
              </g>
            ))}

            {/* Títulos dos eixos */}
            <text
              x={padL + plotW / 2}
              y={svgH - 8}
              textAnchor="middle"
              className="fill-slate-700 text-[11px] font-semibold"
            >
              Esforço de Implementação (1 = Baixo · 5 = Alto) →
            </text>
            <text
              x={16}
              y={padT + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 16 ${padT + plotH / 2})`}
              className="fill-slate-700 text-[11px] font-semibold"
            >
              Impacto Operacional (1–5) →
            </text>

            {/* Pontos dos Projetos */}
            {plottedPoints.map(({ project, xVal, yVal, labelPosition }) => {
              const cx = toSvgX(xVal);
              const cy = toSvgY(yVal);
              const isHovered = hoveredId === project.id;
              const labelY = labelPosition === 'top' ? cy - 11 : cy + 18;
              return (
                <g
                  key={project.id}
                  onMouseEnter={() => setHoveredId(project.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onOpenDetails(project)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHovered ? 9.5 : 7}
                    fill={STAGE_DOT_FILL[project.stage]}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={cx}
                    y={labelY}
                    textAnchor="middle"
                    className="fill-slate-900 text-[9.5px] font-mono-report font-bold"
                  >
                    {project.codigo}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Barra de prévia do item sob o cursor */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          {hoveredProject ? (
            <>
              <div className="font-semibold text-slate-900">
                <span className="font-mono-report text-emerald-900 mr-1.5">
                  {hoveredProject.codigo}
                </span>
                {hoveredProject.titulo}
              </div>
              <div className="font-mono-report tabular-nums text-slate-600">
                Impacto {hoveredProject.impactScore}/5 · Esforço {hoveredProject.effortScore}/5 ·
                RICE{' '}
                <strong className="text-emerald-950">{hoveredProject.riceScore.toFixed(1)}</strong>{' '}
                ·{' '}
                {getImpactEffortQuadrant(hoveredProject.impactScore, hoveredProject.effortScore).label}
              </div>
            </>
          ) : (
            <span className="text-slate-500">
              Clique em um ponto na matriz ou na tabela abaixo para abrir detalhes e ajustar a
              pontuação RICE.
            </span>
          )}
        </div>
      </div>

      {/* Ranking RICE Tabular */}
      <div className="bg-white border border-slate-200 rounded-[4px] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-800">
            Ranking de Priorização RICE ({visibleProjects.length} itens)
          </h3>
          <span className="text-[11px] font-mono-report text-slate-500">
            Fórmula: (Alcance × Impacto × Confiança%) ÷ Esforço
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-3 text-right">#</th>
                <th className="py-2.5 px-3">Código</th>
                <th className="py-2.5 px-3">Iniciativa</th>
                <th className="py-2.5 px-3">Estágio</th>
                <th className="py-2.5 px-3">Quadrante</th>
                <th className="py-2.5 px-3 text-right">Alcance</th>
                <th className="py-2.5 px-3 text-right">Impacto</th>
                <th className="py-2.5 px-3 text-right">Confiança</th>
                <th className="py-2.5 px-3 text-right">Esforço</th>
                <th className="py-2.5 px-3 text-right">Score RICE</th>
                <th className="py-2.5 px-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleProjects.map((p, index) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-3 text-right font-mono-report tabular-nums text-slate-400">
                    {index + 1}
                  </td>
                  <td className="py-2.5 px-3 font-mono-report font-semibold text-slate-900">
                    {p.codigo}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 max-w-[240px] truncate">
                    {p.titulo}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {PROJECT_STAGE_LABELS[p.stage]}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                    {getImpactEffortQuadrant(p.impactScore, p.effortScore).label}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-report tabular-nums">
                    {p.reachScore}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-report tabular-nums">
                    {p.impactScore}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-report tabular-nums">
                    {p.confidenceScore}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-report tabular-nums">
                    {p.effortScore}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-report font-bold tabular-nums text-emerald-950">
                    {p.riceScore.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold rounded-[4px] cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                      <span>Ajustar</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
