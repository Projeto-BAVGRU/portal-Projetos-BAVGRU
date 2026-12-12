import React, { useEffect, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import type {
  PortalProject,
  ProjectArea,
  ProjectDraftInput,
  ProjectHealth,
  ProjectStage,
  ProjectValidationErrors,
} from '../../types/portal';
import {
  PROJECT_AREAS,
  PROJECT_HEALTH_LABELS,
  PROJECT_STAGE_LABELS,
  PROJECT_STAGE_ORDER,
  calculateRiceScore,
  generateNextProjectCode,
  getImpactEffortQuadrant,
  validateProjectDraft,
} from '../../utils/portalProjects';

interface ProjectFormModalProps {
  isOpen: boolean;
  editingProject: PortalProject | null;
  existingProjects: PortalProject[];
  allowedStages: ProjectStage[];
  defaultStage?: ProjectStage;
  onClose: () => void;
  onSave: (draft: ProjectDraftInput, editingProjectId?: string) => Promise<void>;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  isOpen,
  editingProject,
  existingProjects,
  allowedStages,
  defaultStage,
  onClose,
  onSave,
}) => {
  const initialStage: ProjectStage =
    (defaultStage && allowedStages.includes(defaultStage) ? defaultStage : allowedStages[0]) ||
    'ideia';

  const [draft, setDraft] = useState<ProjectDraftInput>({
    codigo: '',
    titulo: '',
    resumo: '',
    objetivo: '',
    area: 'Gestão & Turno',
    stage: initialStage,
    health: 'no_prazo',
    responsavel: '',
    previsao: '',
    url: '',
    reachScore: 6,
    impactScore: 3,
    confidenceScore: 80,
    effortScore: 3,
    milestonesText: '',
  });
  const [errors, setErrors] = useState<ProjectValidationErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setServerError(null);
    if (editingProject) {
      setDraft({
        codigo: editingProject.codigo,
        titulo: editingProject.titulo,
        resumo: editingProject.resumo,
        objetivo: editingProject.objetivo,
        area: editingProject.area,
        stage: editingProject.stage,
        health: editingProject.health,
        responsavel: editingProject.responsavel,
        previsao: editingProject.previsao,
        url: editingProject.url ?? '',
        reachScore: editingProject.reachScore,
        impactScore: editingProject.impactScore,
        confidenceScore: editingProject.confidenceScore,
        effortScore: editingProject.effortScore,
        milestonesText: editingProject.milestones.map((m) => m.titulo).join('\n'),
      });
    } else {
      const nextStage: ProjectStage =
        (defaultStage && allowedStages.includes(defaultStage) ? defaultStage : allowedStages[0]) ||
        'ideia';
      setDraft({
        codigo: generateNextProjectCode(existingProjects),
        titulo: '',
        resumo: '',
        objetivo: '',
        area: 'Gestão & Turno',
        stage: nextStage,
        health: 'no_prazo',
        responsavel: '',
        previsao: 'Q2 2027',
        url: '',
        reachScore: 6,
        impactScore: 3,
        confidenceScore: 80,
        effortScore: 3,
        milestonesText: '',
      });
    }
  }, [isOpen, editingProject, existingProjects, allowedStages, defaultStage]);

  if (!isOpen) return null;

  const liveRice = calculateRiceScore(
    draft.reachScore,
    draft.impactScore,
    draft.confidenceScore,
    draft.effortScore
  );
  const liveQuadrant = getImpactEffortQuadrant(draft.impactScore, draft.effortScore);

  const stageChoices = editingProject
    ? Array.from(new Set([...allowedStages, editingProject.stage])).sort(
        (a, b) => PROJECT_STAGE_ORDER.indexOf(a) - PROJECT_STAGE_ORDER.indexOf(b)
      )
    : allowedStages;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const validationErrors = validateProjectDraft(draft, existingProjects, editingProject?.id);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    try {
      await onSave(draft, editingProject?.id);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Erro ao salvar item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-modal-title"
    >
      <div className="bg-white w-full max-w-2xl rounded-[4px] border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-emerald-950 text-white px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <h2 id="project-form-modal-title" className="text-base font-bold">
              {editingProject
                ? `Editar ${editingProject.codigo}`
                : 'Novo Projeto ou Ideia BAVGRU'}
            </h2>
            <p className="text-xs text-emerald-100/80">
              Preencha os dados operacionais e a matriz de priorização RICE
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário"
            className="p-1.5 text-emerald-200 hover:text-white hover:bg-white/10 rounded-[4px] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {serverError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-[4px] text-xs font-medium text-red-700"
            >
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="proj-code"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Código *
              </label>
              <input
                id="proj-code"
                type="text"
                value={draft.codigo}
                onChange={(e) => setDraft({ ...draft, codigo: e.target.value })}
                className="w-full h-10 px-3 text-sm font-mono-report bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              {errors.codigo && <p className="mt-1 text-xs text-red-600">{errors.codigo}</p>}
            </div>

            <div>
              <label
                htmlFor="proj-stage"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Estágio do Funil *
              </label>
              <select
                id="proj-stage"
                value={draft.stage}
                onChange={(e) => setDraft({ ...draft, stage: e.target.value as ProjectStage })}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {stageChoices.map((st) => (
                  <option key={st} value={st}>
                    {PROJECT_STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="proj-health"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Saúde do Prazo
              </label>
              <select
                id="proj-health"
                value={draft.health}
                onChange={(e) => setDraft({ ...draft, health: e.target.value as ProjectHealth })}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {(Object.keys(PROJECT_HEALTH_LABELS) as ProjectHealth[]).map((h) => (
                  <option key={h} value={h}>
                    {PROJECT_HEALTH_LABELS[h]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="proj-title"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Título *
            </label>
            <input
              id="proj-title"
              type="text"
              value={draft.titulo}
              onChange={(e) => setDraft({ ...draft, titulo: e.target.value })}
              placeholder="Ex.: Painel de Calibração de Medidores"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            {errors.titulo && <p className="mt-1 text-xs text-red-600">{errors.titulo}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="proj-area"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Área Operacional *
              </label>
              <select
                id="proj-area"
                value={draft.area}
                onChange={(e) => setDraft({ ...draft, area: e.target.value as ProjectArea })}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {PROJECT_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="proj-owner"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Responsável / Equipe *
              </label>
              <input
                id="proj-owner"
                type="text"
                value={draft.responsavel}
                onChange={(e) => setDraft({ ...draft, responsavel: e.target.value })}
                placeholder="Ex.: Equipe SSMA GRU"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              {errors.responsavel && (
                <p className="mt-1 text-xs text-red-600">{errors.responsavel}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="proj-forecast"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Previsão / Ciclo
              </label>
              <input
                id="proj-forecast"
                type="text"
                value={draft.previsao}
                onChange={(e) => setDraft({ ...draft, previsao: e.target.value })}
                placeholder="Ex.: Q2 2027"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="proj-summary"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Resumo Executivo *
            </label>
            <textarea
              id="proj-summary"
              rows={2}
              value={draft.resumo}
              onChange={(e) => setDraft({ ...draft, resumo: e.target.value })}
              placeholder="Descreva o escopo principal da iniciativa..."
              className="w-full p-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            {errors.resumo && <p className="mt-1 text-xs text-red-600">{errors.resumo}</p>}
          </div>

          <div>
            <label
              htmlFor="proj-objective"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Objetivo Operacional
            </label>
            <textarea
              id="proj-objective"
              rows={2}
              value={draft.objetivo}
              onChange={(e) => setDraft({ ...draft, objetivo: e.target.value })}
              placeholder="Qual ganho operacional, de segurança ou eficiência se espera alcançar..."
              className="w-full p-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="proj-url" className="block text-xs font-semibold text-slate-700 mb-1">
              Link Externo do Sistema (opcional)
            </label>
            <input
              id="proj-url"
              type="url"
              value={draft.url}
              onChange={(e) => setDraft({ ...draft, url: e.target.value })}
              placeholder="https://sistema.bavgru.com.br/"
              className="w-full h-10 px-3 text-sm font-mono-report bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            {errors.url && <p className="mt-1 text-xs text-red-600">{errors.url}</p>}
          </div>

          {/* Bloco de Priorização RICE & Matriz */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-[4px]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold text-slate-800">
                Priorização RICE & Matriz Impacto × Esforço
              </span>
              <span className="text-xs font-mono-report font-bold text-emerald-950 tabular-nums">
                Score RICE: {liveRice.toFixed(1)} · {liveQuadrant.label}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label
                  htmlFor="proj-reach"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Alcance (1–10)
                </label>
                <input
                  id="proj-reach"
                  type="number"
                  min={1}
                  max={10}
                  value={draft.reachScore}
                  onChange={(e) =>
                    setDraft({ ...draft, reachScore: Number(e.target.value) || 1 })
                  }
                  className="w-full h-9 px-2.5 text-sm font-mono-report tabular-nums bg-white border border-slate-300 rounded-[4px]"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-impact"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Impacto (1–5)
                </label>
                <input
                  id="proj-impact"
                  type="number"
                  min={1}
                  max={5}
                  value={draft.impactScore}
                  onChange={(e) =>
                    setDraft({ ...draft, impactScore: Number(e.target.value) || 1 })
                  }
                  className="w-full h-9 px-2.5 text-sm font-mono-report tabular-nums bg-white border border-slate-300 rounded-[4px]"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-confidence"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Confiança (%)
                </label>
                <input
                  id="proj-confidence"
                  type="number"
                  min={20}
                  max={100}
                  step={5}
                  value={draft.confidenceScore}
                  onChange={(e) =>
                    setDraft({ ...draft, confidenceScore: Number(e.target.value) || 50 })
                  }
                  className="w-full h-9 px-2.5 text-sm font-mono-report tabular-nums bg-white border border-slate-300 rounded-[4px]"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-effort"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Esforço (1–5)
                </label>
                <input
                  id="proj-effort"
                  type="number"
                  min={1}
                  max={5}
                  value={draft.effortScore}
                  onChange={(e) =>
                    setDraft({ ...draft, effortScore: Number(e.target.value) || 1 })
                  }
                  className="w-full h-9 px-2.5 text-sm font-mono-report tabular-nums bg-white border border-slate-300 rounded-[4px]"
                />
              </div>
            </div>
          </div>

          {!editingProject && (
            <div>
              <label
                htmlFor="proj-milestones"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Marcos / Entregas Iniciais (um por linha, opcional)
              </label>
              <textarea
                id="proj-milestones"
                rows={3}
                value={draft.milestonesText}
                onChange={(e) => setDraft({ ...draft, milestonesText: e.target.value })}
                placeholder={'Levantamento de requisitos\nProtótipo inicial\nValidação com equipe de turno'}
                className="w-full p-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-semibold rounded-[4px] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-[4px] transition-colors cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4 text-amber-300" aria-hidden="true" />
              )}
              <span>{editingProject ? 'Salvar Alterações' : 'Cadastrar no Portal'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
