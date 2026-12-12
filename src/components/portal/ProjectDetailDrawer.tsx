import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardList,
  MessageSquarePlus,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type {
  PortalProject,
  ProjectHealth,
  ProjectStage,
  RiskSeverity,
} from '../../types/portal';
import {
  PROJECT_HEALTH_LABELS,
  PROJECT_STAGE_LABELS,
  PROJECT_STAGE_ORDER,
  RISK_SEVERITY_LABELS,
  calculateProjectProgress,
  calculateRiceScore,
  formatShortDateBR,
  getImpactEffortQuadrant,
  getNextStage,
} from '../../utils/portalProjects';

type DrawerTab = 'resumo' | 'marcos' | 'riscos' | 'diario';

interface ProjectDetailDrawerProps {
  project: PortalProject | null;
  isMaster: boolean;
  allowedStages: ProjectStage[];
  onClose: () => void;
  onEdit: (project: PortalProject) => void;
  onDelete: (projectId: string) => Promise<void>;
  onPatchProject: (projectId: string, patch: Partial<PortalProject>) => Promise<void>;
  onToggleMilestone: (projectId: string, milestoneId: string) => Promise<void>;
  onAddMilestone: (projectId: string, titulo: string) => Promise<void>;
  onRemoveMilestone: (projectId: string, milestoneId: string) => Promise<void>;
  onAddRisk: (
    projectId: string,
    payload: { titulo: string; severidade: RiskSeverity; mitigacao: string }
  ) => Promise<void>;
  onToggleRiskStatus: (projectId: string, riskId: string) => Promise<void>;
  onRemoveRisk: (projectId: string, riskId: string) => Promise<void>;
  onAddActivity: (
    projectId: string,
    payload: { mensagem: string; autor: string }
  ) => Promise<void>;
}

export const ProjectDetailDrawer: React.FC<ProjectDetailDrawerProps> = ({
  project,
  isMaster,
  allowedStages,
  onClose,
  onEdit,
  onDelete,
  onPatchProject,
  onToggleMilestone,
  onAddMilestone,
  onRemoveMilestone,
  onAddRisk,
  onToggleRiskStatus,
  onRemoveRisk,
  onAddActivity,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('resumo');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Marcos
  const [newMilestone, setNewMilestone] = useState('');
  // Riscos
  const [riskTitle, setRiskTitle] = useState('');
  const [riskSeverity, setRiskSeverity] = useState<RiskSeverity>('media');
  const [riskMitigation, setRiskMitigation] = useState('');
  // Diário
  const [logMessage, setLogMessage] = useState('');
  const [logAuthor, setLogAuthor] = useState('');
  // RICE local
  const [reach, setReach] = useState(5);
  const [impact, setImpact] = useState(3);
  const [confidence, setConfidence] = useState(80);
  const [effort, setEffort] = useState(3);

  useEffect(() => {
    if (!project) return;
    setConfirmDelete(false);
    setReach(project.reachScore);
    setImpact(project.impactScore);
    setConfidence(project.confidenceScore);
    setEffort(project.effortScore);
  }, [project?.id, project?.reachScore, project?.impactScore, project?.confidenceScore, project?.effortScore]);

  if (!project) return null;

  const progress = calculateProjectProgress(project.milestones);
  const completedCount = project.milestones.filter((m) => m.concluido).length;
  const openRisksCount = project.risks.filter((r) => r.status === 'aberto').length;
  const nextStage = getNextStage(project.stage);
  const canPromote = Boolean(nextStage && (isMaster || allowedStages.includes(nextStage)));

  const stageChoices = Array.from(new Set([...allowedStages, project.stage])).sort(
    (a, b) => PROJECT_STAGE_ORDER.indexOf(a) - PROJECT_STAGE_ORDER.indexOf(b)
  );

  const previewRice = calculateRiceScore(reach, impact, confidence, effort);
  const previewQuadrant = getImpactEffortQuadrant(impact, effort);
  const riceDirty =
    reach !== project.reachScore ||
    impact !== project.impactScore ||
    confidence !== project.confidenceScore ||
    effort !== project.effortScore;

  const handleMilestoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestone.trim()) return;
    await onAddMilestone(project.id, newMilestone.trim());
    setNewMilestone('');
  };

  const handleRiskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (riskTitle.trim().length < 4) return;
    await onAddRisk(project.id, {
      titulo: riskTitle.trim(),
      severidade: riskSeverity,
      mitigacao: riskMitigation.trim(),
    });
    setRiskTitle('');
    setRiskMitigation('');
    setRiskSeverity('media');
  };

  const handleActivitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (logMessage.trim().length < 3) return;
    await onAddActivity(project.id, {
      mensagem: logMessage.trim(),
      autor: logAuthor.trim(),
    });
    setLogMessage('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-project-title"
    >
      <div className="bg-white w-full max-w-2xl h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Cabeçalho */}
        <div className="bg-emerald-950 text-white px-5 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-200">
              <span className="font-mono-report font-bold text-amber-400">{project.codigo}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{project.area}</span>
              {project.origin === 'sugestao_publica' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-medium">Sugestão Pública</span>
                </>
              )}
            </div>
            <h2 id="drawer-project-title" className="mt-1 text-lg font-bold leading-snug">
              {project.titulo}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do projeto"
            className="p-1.5 text-emerald-200 hover:text-white hover:bg-white/10 rounded-[4px] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Barra de Abas */}
        <div
          role="tablist"
          aria-label="Seções de detalhe do projeto"
          className="px-5 pt-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1 overflow-x-auto shrink-0"
        >
          {(
            [
              { id: 'resumo', label: 'Visão Geral & RICE' },
              { id: 'marcos', label: `Marcos (${completedCount}/${project.milestones.length})` },
              { id: 'riscos', label: `Riscos (${openRisksCount})` },
              { id: 'diario', label: `Diário (${project.activities.length})` },
            ] as { id: DrawerTab; label: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-emerald-900 text-emerald-950 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Corpo com Scroll */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'resumo' && (
            <>
              {/* Link externo e promoção rápida */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-2.5">
                  {project.url && (
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] transition-colors whitespace-nowrap"
                    >
                      <span>Abrir Sistema</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    </a>
                  )}
                  {canPromote && nextStage && (
                    <button
                      type="button"
                      onClick={() => onPatchProject(project.id, { stage: nextStage })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Promover para {PROJECT_STAGE_LABELS[nextStage]}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {project.url && (
                  <span className="text-xs font-mono-report text-slate-500 break-all">
                    {project.url}
                  </span>
                )}
              </div>

              {/* Controles de Estágio, Saúde e Responsável */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="drawer-stage-select"
                    className="block text-xs font-semibold text-slate-600 mb-1"
                  >
                    Estágio no Funil
                  </label>
                  <select
                    id="drawer-stage-select"
                    value={project.stage}
                    onChange={(e) =>
                      onPatchProject(project.id, { stage: e.target.value as ProjectStage })
                    }
                    className="w-full h-10 px-3 text-xs font-semibold bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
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
                    htmlFor="drawer-health-select"
                    className="block text-xs font-semibold text-slate-600 mb-1"
                  >
                    Saúde do Prazo
                  </label>
                  <select
                    id="drawer-health-select"
                    value={project.health}
                    onChange={(e) =>
                      onPatchProject(project.id, { health: e.target.value as ProjectHealth })
                    }
                    className="w-full h-10 px-3 text-xs font-semibold bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  >
                    {(Object.keys(PROJECT_HEALTH_LABELS) as ProjectHealth[]).map((h) => (
                      <option key={h} value={h}>
                        {PROJECT_HEALTH_LABELS[h]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Metadados Operacionais */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Responsável</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{project.responsavel}</div>
                </div>
                <div>
                  <div className="text-slate-500">Previsão</div>
                  <div className="mt-0.5 font-mono-report font-semibold text-slate-900">
                    {project.previsao}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Criado em</div>
                  <div className="mt-0.5 font-mono-report tabular-nums text-slate-800">
                    {formatShortDateBR(project.criadoEm)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Atualizado em</div>
                  <div className="mt-0.5 font-mono-report tabular-nums text-slate-800">
                    {formatShortDateBR(project.atualizadoEm)}
                  </div>
                </div>
              </div>

              {project.submittedBy && (
                <div className="text-xs text-slate-600">
                  Sugerido publicamente por{' '}
                  <strong className="text-slate-900">{project.submittedBy}</strong>
                </div>
              )}

              {/* Resumo e Objetivo */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1">Resumo do Projeto</h3>
                  <p className="text-sm text-slate-800 leading-relaxed">{project.resumo}</p>
                </div>
                {project.objetivo && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-1">
                      Objetivo Operacional
                    </h3>
                    <p className="text-sm text-slate-700 leading-relaxed">{project.objetivo}</p>
                  </div>
                )}
              </div>

              {/* Priorização RICE & Matriz */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-[4px] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      Calculadora RICE & Matriz Impacto × Esforço
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Quadrante: <strong className="text-slate-800">{previewQuadrant.label}</strong>
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">Score RICE</div>
                    <div className="text-lg font-bold font-mono-report tabular-nums text-emerald-950 leading-none">
                      {previewRice.toFixed(1)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Alcance (1–10)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={reach}
                      onChange={(e) => setReach(Number(e.target.value) || 1)}
                      className="w-full h-9 px-2.5 text-sm font-mono-report tabular-nums bg-white border border-slate-300 rounded-[4px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Impacto (1–5)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={impact}
                      onChange={(e) => setImpact(Number(e.target.value) || 1)}
                      className="w-full h-9 px-2.5 text-sm font-mono-report tabular-nums bg-white border border-slate-300 rounded-[4px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Confiança (%)
                    </label>
                    <input
                      type="number"
                      min={20}
                      max={100}
                      step={5}
                      value={confidence}
                      onChange={(e) => setConfidence(Number(e.target.value) || 50)}
                      className="w-full h-9 px-2.5 text-sm font-mono-report tabular-nums bg-white border border-slate-300 rounded-[4px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Esforço (1–5)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={effort}
                      onChange={(e) => setEffort(Number(e.target.value) || 1)}
                      className="w-full h-9 px-2.5 text-sm font-mono-report tabular-nums bg-white border border-slate-300 rounded-[4px]"
                    />
                  </div>
                </div>

                {riceDirty && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onPatchProject(project.id, {
                          reachScore: reach,
                          impactScore: impact,
                          confidenceScore: confidence,
                          effortScore: effort,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                      <span>Salvar Pontuação RICE</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'marcos' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800 mb-1.5">
                  <span>
                    Progresso das Entregas ({completedCount}/{project.milestones.length})
                  </span>
                  <span className="font-mono-report tabular-nums text-emerald-900">
                    {progress}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-[2px] overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                {project.milestones.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-[4px]">
                    Nenhum marco cadastrado ainda. Adicione a primeira entrega abaixo.
                  </p>
                ) : (
                  project.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 border border-slate-200 rounded-[4px] bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleMilestone(project.id, ms.id)}
                        className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 ${
                            ms.concluido
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {ms.concluido && <Check className="w-3 h-3" aria-hidden="true" />}
                        </span>
                        <span
                          className={`text-sm ${
                            ms.concluido ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {ms.titulo}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveMilestone(project.id, ms.id)}
                        aria-label={`Remover marco ${ms.titulo}`}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleMilestoneSubmit} className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={newMilestone}
                  onChange={(e) => setNewMilestone(e.target.value)}
                  placeholder="Adicionar nova entrega ou marco..."
                  className="flex-1 h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  <span>Adicionar</span>
                </button>
              </form>
            </div>
          )}

          {activeTab === 'riscos' && (
            <div className="space-y-4">
              <form
                onSubmit={handleRiskSubmit}
                className="p-4 bg-slate-50 border border-slate-200 rounded-[4px] space-y-3"
              >
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  <span>Registrar Novo Risco ou Bloqueio</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={riskTitle}
                    onChange={(e) => setRiskTitle(e.target.value)}
                    placeholder="Descrição do risco ou impedimento..."
                    className="sm:col-span-2 h-9 px-3 text-xs bg-white border border-slate-300 rounded-[4px] focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                  <select
                    value={riskSeverity}
                    onChange={(e) => setRiskSeverity(e.target.value as RiskSeverity)}
                    className="h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-[4px]"
                  >
                    <option value="baixa">Severidade: Baixa</option>
                    <option value="media">Severidade: Média</option>
                    <option value="alta">Severidade: Alta</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={riskMitigation}
                    onChange={(e) => setRiskMitigation(e.target.value)}
                    placeholder="Ação de mitigação ou contorno planejado..."
                    className="flex-1 h-9 px-3 text-xs bg-white border border-slate-300 rounded-[4px] focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 h-9 px-3.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Registrar</span>
                  </button>
                </div>
              </form>

              {project.risks.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-[4px]">
                  Nenhum risco ou bloqueio registrado para este projeto.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {project.risks.map((risk) => {
                    const isMitigated = risk.status === 'mitigado';
                    const sevColor =
                      risk.severidade === 'alta'
                        ? 'text-red-700'
                        : risk.severidade === 'media'
                          ? 'text-amber-700'
                          : 'text-slate-600';
                    return (
                      <div
                        key={risk.id}
                        className="p-3.5 border border-slate-200 rounded-[4px] bg-white space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className={`font-bold ${sevColor}`}>
                                Severidade {RISK_SEVERITY_LABELS[risk.severidade]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  isMitigated
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-amber-700 font-semibold'
                                }
                              >
                                {isMitigated ? 'Mitigado' : 'Aberto'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-report tabular-nums text-slate-500">
                                {formatShortDateBR(risk.criadoEm)}
                              </span>
                            </div>
                            <div
                              className={`mt-1 text-sm font-semibold ${
                                isMitigated ? 'line-through text-slate-400' : 'text-slate-900'
                              }`}
                            >
                              {risk.titulo}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600">
                              Mitigação: {risk.mitigacao}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleRiskStatus(project.id, risk.id)}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-[4px] cursor-pointer"
                            >
                              {isMitigated ? 'Reabrir' : 'Mitigar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveRisk(project.id, risk.id)}
                              aria-label="Remover risco"
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'diario' && (
            <div className="space-y-4">
              <form
                onSubmit={handleActivitySubmit}
                className="p-4 bg-slate-50 border border-slate-200 rounded-[4px] space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <MessageSquarePlus className="w-4 h-4 text-emerald-800" aria-hidden="true" />
                  <span>Registrar Atualização no Diário de Bordo</span>
                </div>
                <textarea
                  rows={2}
                  required
                  value={logMessage}
                  onChange={(e) => setLogMessage(e.target.value)}
                  placeholder="Ex.: Alinhamento concluído com a equipe de manutenção; piloto agendado para segunda-feira..."
                  className="w-full p-2.5 text-xs bg-white border border-slate-300 rounded-[4px] focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={logAuthor}
                    onChange={(e) => setLogAuthor(e.target.value)}
                    placeholder="Seu nome / equipe (opcional)"
                    className="flex-1 h-9 px-3 text-xs bg-white border border-slate-300 rounded-[4px]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Publicar</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {project.activities.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-[4px]">
                    Nenhuma atualização registrada no diário deste projeto.
                  </p>
                ) : (
                  project.activities.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 border border-slate-200 rounded-[4px] bg-white"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                          {entry.tipo === 'mudanca_estagio' ? (
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-700"
                              aria-hidden="true"
                            />
                          ) : entry.tipo === 'risco' ? (
                            <AlertTriangle
                              className="w-3.5 h-3.5 text-amber-600"
                              aria-hidden="true"
                            />
                          ) : (
                            <ClipboardList
                              className="w-3.5 h-3.5 text-slate-500"
                              aria-hidden="true"
                            />
                          )}
                          <span>{entry.autor}</span>
                        </div>
                        <span className="font-mono-report tabular-nums">
                          {formatShortDateBR(entry.criadoEm)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-800 leading-relaxed">
                        {entry.mensagem}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé do Drawer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(project)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Editar Projeto</span>
          </button>

          {isMaster &&
            (confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-red-700">Confirmar exclusão?</span>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(project.id)}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-[4px] cursor-pointer"
                >
                  Sim, Excluir
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-red-700 hover:bg-red-50 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Excluir</span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
};
