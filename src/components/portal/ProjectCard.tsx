import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FlaskConical,
  Lightbulb,
  SlidersHorizontal,
} from 'lucide-react';
import type { PortalProject, ProjectStage } from '../../types/portal';
import {
  PROJECT_HEALTH_LABELS,
  PROJECT_STAGE_LABELS,
  calculateProjectProgress,
  getImpactEffortQuadrant,
} from '../../utils/portalProjects';

interface ProjectCardProps {
  project: PortalProject;
  onOpenDetails: (project: PortalProject) => void;
}

const STAGE_STYLE: Record<
  ProjectStage,
  { text: string; bar: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  ideia: {
    text: 'text-slate-600',
    bar: 'bg-slate-400',
    Icon: Lightbulb,
  },
  planejamento: {
    text: 'text-slate-700',
    bar: 'bg-slate-600',
    Icon: ClipboardList,
  },
  desenvolvimento: {
    text: 'text-amber-700',
    bar: 'bg-amber-500',
    Icon: Clock,
  },
  teste: {
    text: 'text-emerald-800',
    bar: 'bg-emerald-500',
    Icon: FlaskConical,
  },
  operacao: {
    text: 'text-emerald-700',
    bar: 'bg-emerald-700',
    Icon: CheckCircle2,
  },
};

export const ProjectCard: React.FC<ProjectCardProps> = ({ project, onOpenDetails }) => {
  const progress = calculateProjectProgress(project.milestones);
  const completedCount = project.milestones.filter((m) => m.concluido).length;
  const openRisks = project.risks.filter((r) => r.status === 'aberto');
  const highRisksCount = openRisks.filter((r) => r.severidade === 'alta').length;
  const quadrant = getImpactEffortQuadrant(project.impactScore, project.effortScore);
  const stageVisual = STAGE_STYLE[project.stage];
  const StageIcon = stageVisual.Icon;

  return (
    <article className="bg-white border border-slate-200 hover:border-emerald-700/60 rounded-[4px] p-5 flex flex-col justify-between transition-colors duration-150">
      <div>
        {/* Linha de metadados limpa (sem pílulas) */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-500 min-w-0">
            <span className="font-mono-report font-semibold text-slate-800 shrink-0">
              {project.codigo}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{project.area}</span>
          </div>

          <span
            className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 ${stageVisual.text}`}
          >
            <StageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{PROJECT_STAGE_LABELS[project.stage]}</span>
          </span>
        </div>

        {/* Título e Resumo */}
        <h3 className="mt-2.5 text-base font-bold text-slate-900 leading-snug text-balance">
          {project.titulo}
        </h3>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed line-clamp-3">
          {project.resumo}
        </p>

        {/* Priorização RICE, Saúde e Riscos em texto tabular limpo */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="font-mono-report tabular-nums font-semibold text-emerald-950">
            RICE {project.riceScore.toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{quadrant.label}</span>
          {project.health !== 'no_prazo' && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={
                  project.health === 'atrasado'
                    ? 'font-semibold text-red-700'
                    : 'font-semibold text-amber-700'
                }
              >
                {PROJECT_HEALTH_LABELS[project.health]}
              </span>
            </>
          )}
          {openRisks.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  highRisksCount > 0 ? 'text-red-700' : 'text-amber-700'
                }`}
              >
                <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {openRisks.length} {openRisks.length === 1 ? 'risco' : 'riscos'}
                </span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Progresso, Responsável e Ações */}
      <div className="mt-4 pt-3.5 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
          <span>
            Marcos ({completedCount}/{project.milestones.length})
          </span>
          <span className="font-mono-report font-semibold tabular-nums text-slate-900">
            {progress}%
          </span>
        </div>
        <div className="w-full h-1.5 bg-slate-100 rounded-[2px] overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${stageVisual.bar}`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate" title={project.responsavel}>
            {project.responsavel}
          </span>
          <span className="font-mono-report tabular-nums shrink-0">{project.previsao}</span>
        </div>

        <div className="mt-3.5 flex items-center gap-2">
          {project.url && (
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] transition-colors whitespace-nowrap"
            >
              <span>Abrir Sistema</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            </a>
          )}

          <button
            type="button"
            onClick={() => onOpenDetails(project)}
            className={`${
              project.url ? 'px-3' : 'flex-1 px-3'
            } inline-flex items-center justify-center gap-1.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>Detalhes</span>
          </button>
        </div>
      </div>
    </article>
  );
};
