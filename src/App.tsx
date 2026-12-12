import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  FileSpreadsheet,
  FileText,
  Grid2x2,
  KeyRound,
  LayoutGrid,
  List,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type {
  AccessScope,
  AccessSessionState,
  AnalyticsOverview,
  AuthStatusResponse,
  DirectoryLayout,
  PortalProject,
  PortalView,
  ProjectArea,
  ProjectDraftInput,
  ProjectFilterState,
  ProjectHealth,
  ProjectStage,
  PublicPortalSummary,
  RiskSeverity,
  SortOption,
} from './types/portal';
import {
  DEFAULT_BAVGRU_PROJECTS,
  PROJECT_AREAS,
  PROJECT_HEALTH_LABELS,
  PROJECT_STAGE_LABELS,
  PROJECT_STAGE_ORDER,
  computeAnalyticsOverview,
  computePublicSummary,
  filterAndSortProjects,
} from './utils/portalProjects';
import {
  addActivityLogApi,
  addMilestoneApi,
  addRiskApi,
  bootstrapMasterCode,
  createProjectApi,
  deleteMilestoneApi,
  deleteProjectApi,
  deleteRiskApi,
  fetchAnalyticsOverview,
  fetchAuthStatus,
  fetchProjects,
  fetchPublicSummary,
  logoutPortalSession,
  toggleMilestoneApi,
  toggleRiskStatusApi,
  unlockSectionCode,
  updateProjectApi,
} from './utils/portalApiClient';
import { exportExecutiveSummaryPdf, exportProjectsToCsv } from './utils/exportPortalData';
import { PortalHero } from './components/portal/PortalHero';
import { PublicIdeaModal } from './components/portal/PublicIdeaModal';
import { RestrictedSectionGate } from './components/portal/RestrictedSectionGate';
import { ProjectCard } from './components/portal/ProjectCard';
import { ProjectTableView } from './components/portal/ProjectTableView';
import { ProjectDetailDrawer } from './components/portal/ProjectDetailDrawer';
import { ProjectFormModal } from './components/portal/ProjectFormModal';
import { PortalDashboardView } from './components/portal/PortalDashboardView';
import { ImpactEffortMatrixView } from './components/portal/ImpactEffortMatrixView';
import { AccessCodesAdminModal } from './components/portal/AccessCodesAdminModal';
import { RestrictedAccessModal } from './components/portal/RestrictedAccessModal';

const INITIAL_SUMMARY: PublicPortalSummary = computePublicSummary(
  DEFAULT_BAVGRU_PROJECTS,
  'local_preview'
);

const INITIAL_AUTH_STATUS: AuthStatusResponse = {
  masterConfigured: false,
  masterFromEnv: false,
  storageMode: 'local_preview',
  configuredScopes: ['teste'],
};

export function App() {
  const [summary, setSummary] = useState<PublicPortalSummary>(INITIAL_SUMMARY);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse>(INITIAL_AUTH_STATUS);

  // Sessão estritamente em memória (nunca salva token no localStorage/sessionStorage)
  const [session, setSession] = useState<AccessSessionState>({
    token: null,
    unlockedScopes: [],
    isMaster: false,
  });

  const [projects, setProjects] = useState<PortalProject[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [activeView, setActiveView] = useState<PortalView>('inicio');
  const [layout, setLayout] = useState<DirectoryLayout>('grid');
  const [filters, setFilters] = useState<ProjectFilterState>({
    query: '',
    stage: 'todos',
    area: 'todas',
    health: 'todos',
    sortBy: 'rice_desc',
  });

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<PortalProject | null>(null);
  const [isPublicIdeaOpen, setIsPublicIdeaOpen] = useState(false);
  const [isAdminCodesOpen, setIsAdminCodesOpen] = useState(false);
  const [restrictedModalTarget, setRestrictedModalTarget] = useState<'todos' | ProjectStage | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((current) => (current === message ? null : current));
    }, 3600);
  }, []);

  const refreshPublicState = useCallback(async () => {
    try {
      const [sum, auth] = await Promise.all([fetchPublicSummary(), fetchAuthStatus()]);
      if (sum && typeof sum === 'object' && sum.byStage && typeof sum.total === 'number') {
        setSummary(sum);
      }
      if (auth && typeof auth === 'object' && Array.isArray(auth.configuredScopes)) {
        setAuthStatus(auth);
      }
    } catch {
      // Mantém estado atual em caso de indisponibilidade momentânea
    }
  }, []);

  const refreshProtectedData = useCallback(
    async (token: string, scopes: AccessScope[], isMaster: boolean) => {
      setLoadingWorkspace(true);
      try {
        const hasAnyStage =
          isMaster || PROJECT_STAGE_ORDER.some((st) => scopes.includes(st));
        const hasDashboard = isMaster || scopes.includes('dashboard');

        const [projRes, analyticsRes] = await Promise.all([
          hasAnyStage ? fetchProjects(token) : Promise.resolve(null),
          hasDashboard ? fetchAnalyticsOverview(token) : Promise.resolve(null),
        ]);

        if (projRes) {
          setProjects(projRes.projects);
        }
        if (analyticsRes) {
          setAnalytics(analyticsRes);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao atualizar dados da sessão.');
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    refreshPublicState();
  }, [refreshPublicState]);

  const unlockedStages: ProjectStage[] = useMemo(() => {
    if (session.isMaster) return [...PROJECT_STAGE_ORDER];
    return PROJECT_STAGE_ORDER.filter((st) => session.unlockedScopes.includes(st));
  }, [session.isMaster, session.unlockedScopes]);

  const canAccessDashboard = session.isMaster || session.unlockedScopes.includes('dashboard');

  const requestedScopeForGate: AccessScope = useMemo(() => {
    if (activeView === 'dashboard' || activeView === 'matriz') {
      return 'dashboard';
    }
    if (filters.stage !== 'todos') {
      return filters.stage;
    }
    return 'master';
  }, [activeView, filters.stage]);

  const isCurrentViewAuthorized = useMemo(() => {
    if (activeView === 'inicio') return true;
    if (!session.token) return false;
    if (activeView === 'dashboard' || activeView === 'matriz') {
      return canAccessDashboard;
    }
    if (filters.stage === 'todos') {
      return session.isMaster || unlockedStages.length > 0;
    }
    return session.isMaster || session.unlockedScopes.includes(filters.stage);
  }, [activeView, session, canAccessDashboard, filters.stage, unlockedStages.length]);

  const filteredProjects = useMemo(
    () => filterAndSortProjects(projects, filters),
    [projects, filters]
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const effectiveAnalytics = useMemo(() => {
    if (analytics) return analytics;
    if (projects.length > 0) return computeAnalyticsOverview(projects);
    return null;
  }, [analytics, projects]);

  const handleOpenStageFromHero = (stage: 'todos' | ProjectStage) => {
    if (stage === 'teste') {
      setFilters((prev) => ({ ...prev, stage: 'teste' }));
      setLayout('table');
      setSelectedProjectId(null);
      setActiveView('secao');
      return;
    }
    setRestrictedModalTarget(stage);
  };

  const handleBootstrapMaster = async (masterCode: string) => {
    const res = await bootstrapMasterCode(masterCode);
    setSession({
      token: res.token,
      unlockedScopes: res.unlockedScopes,
      isMaster: res.isMaster,
    });
    await Promise.all([
      refreshPublicState(),
      refreshProtectedData(res.token, res.unlockedScopes, res.isMaster),
    ]);
    showToast('Senha Mestra configurada e acesso total liberado.');
  };

  const handleUnlock = async (code: string, requestedScope: AccessScope) => {
    const res = await unlockSectionCode(code, requestedScope, session.token);
    setSession({
      token: res.token,
      unlockedScopes: res.unlockedScopes,
      isMaster: res.isMaster,
    });
    await refreshProtectedData(res.token, res.unlockedScopes, res.isMaster);
    showToast(
      res.isMaster
        ? 'Acesso completo liberado com Senha Mestra.'
        : 'Seção desbloqueada com sucesso.'
    );
  };

  const handleLogout = async () => {
    if (session.token) {
      await logoutPortalSession(session.token).catch(() => {});
    }
    setSession({ token: null, unlockedScopes: [], isMaster: false });
    setProjects([]);
    setAnalytics(null);
    setSelectedProjectId(null);
    setIsAdminCodesOpen(false);
    setActiveView('inicio');
    showToast('Sessão bloqueada com segurança.');
  };

  const syncUpdatedProject = async (updated: PortalProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    await refreshPublicState();
    if (session.token && canAccessDashboard) {
      const refreshedAnalytics = await fetchAnalyticsOverview(session.token).catch(() => null);
      if (refreshedAnalytics) setAnalytics(refreshedAnalytics);
    }
  };

  const handleSaveProject = async (draft: ProjectDraftInput, editingProjectId?: string) => {
    if (!session.token) return;
    if (editingProjectId) {
      const res = await updateProjectApi(session.token, editingProjectId, {
        codigo: draft.codigo.trim().toUpperCase(),
        titulo: draft.titulo.trim(),
        resumo: draft.resumo.trim(),
        objetivo: draft.objetivo.trim(),
        area: draft.area,
        stage: draft.stage,
        health: draft.health,
        responsavel: draft.responsavel.trim(),
        previsao: draft.previsao.trim(),
        url: draft.url.trim() || undefined,
        reachScore: draft.reachScore,
        impactScore: draft.impactScore,
        confidenceScore: draft.confidenceScore,
        effortScore: draft.effortScore,
      });
      await syncUpdatedProject(res.project);
      setIsFormOpen(false);
      setEditingProject(null);
      showToast(`Item ${res.project.codigo} atualizado.`);
      return;
    }

    const res = await createProjectApi(session.token, draft);
    setProjects((prev) => [res.project, ...prev]);
    await refreshPublicState();
    if (canAccessDashboard) {
      const refreshedAnalytics = await fetchAnalyticsOverview(session.token).catch(() => null);
      if (refreshedAnalytics) setAnalytics(refreshedAnalytics);
    }
    setIsFormOpen(false);
    setActiveView('secao');
    setFilters((prev) => ({ ...prev, stage: res.project.stage, query: '' }));
    showToast(`Item ${res.project.codigo} cadastrado em ${PROJECT_STAGE_LABELS[res.project.stage]}.`);
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!session.token) return;
    const target = projects.find((p) => p.id === projectId);
    await deleteProjectApi(session.token, projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setSelectedProjectId(null);
    await refreshPublicState();
    if (canAccessDashboard) {
      const refreshedAnalytics = await fetchAnalyticsOverview(session.token).catch(() => null);
      if (refreshedAnalytics) setAnalytics(refreshedAnalytics);
    }
    if (target) {
      showToast(`Item ${target.codigo} removido.`);
    }
  };

  const handlePatchProject = async (projectId: string, patch: Partial<PortalProject>) => {
    if (!session.token) return;
    try {
      const res = await updateProjectApi(session.token, projectId, patch);
      await syncUpdatedProject(res.project);
      if (patch.stage) {
        showToast(
          `${res.project.codigo} movido para ${PROJECT_STAGE_LABELS[res.project.stage]}.`
        );
      } else {
        showToast(`Alterações salvas em ${res.project.codigo}.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Não foi possível atualizar.');
    }
  };

  const handleToggleMilestone = async (projectId: string, milestoneId: string) => {
    if (!session.token) return;
    const res = await toggleMilestoneApi(session.token, projectId, milestoneId);
    if (res.project) await syncUpdatedProject(res.project);
  };

  const handleAddMilestone = async (projectId: string, titulo: string) => {
    if (!session.token) return;
    const res = await addMilestoneApi(session.token, projectId, titulo);
    if (res.project) await syncUpdatedProject(res.project);
  };

  const handleRemoveMilestone = async (projectId: string, milestoneId: string) => {
    if (!session.token) return;
    const res = await deleteMilestoneApi(session.token, projectId, milestoneId);
    if (res.project) await syncUpdatedProject(res.project);
  };

  const handleAddRisk = async (
    projectId: string,
    payload: { titulo: string; severidade: RiskSeverity; mitigacao: string }
  ) => {
    if (!session.token) return;
    const res = await addRiskApi(session.token, projectId, payload);
    if (res.project) {
      await syncUpdatedProject(res.project);
      showToast('Risco registrado no projeto.');
    }
  };

  const handleToggleRiskStatus = async (projectId: string, riskId: string) => {
    if (!session.token) return;
    const res = await toggleRiskStatusApi(session.token, projectId, riskId);
    if (res.project) await syncUpdatedProject(res.project);
  };

  const handleRemoveRisk = async (projectId: string, riskId: string) => {
    if (!session.token) return;
    const res = await deleteRiskApi(session.token, projectId, riskId);
    if (res.project) await syncUpdatedProject(res.project);
  };

  const handleAddActivity = async (
    projectId: string,
    payload: { mensagem: string; autor: string }
  ) => {
    if (!session.token) return;
    const res = await addActivityLogApi(session.token, projectId, payload);
    if (res.project) {
      await syncUpdatedProject(res.project);
      showToast('Atualização publicada no diário.');
    }
  };

  const handleExportCsv = () => {
    const dataset = activeView === 'secao' ? filteredProjects : projects;
    const tag = activeView === 'secao' ? filters.stage : 'portfolio-completo';
    exportProjectsToCsv(dataset, tag);
    showToast(`Arquivo CSV gerado com ${dataset.length} registros.`);
  };

  const handleExportPdf = () => {
    const dataset = activeView === 'secao' ? filteredProjects : projects;
    const label =
      activeView === 'secao' && filters.stage !== 'todos'
        ? PROJECT_STAGE_LABELS[filters.stage]
        : 'Portfólio Completo BAVGRU';
    exportExecutiveSummaryPdf(dataset, effectiveAnalytics, label);
    showToast('Relatório executivo em PDF gerado.');
  };

  const hasActiveFilters =
    filters.query.trim().length > 0 ||
    filters.area !== 'todas' ||
    filters.health !== 'todos';

  const clearSecondaryFilters = () => {
    setFilters((prev) => ({ ...prev, query: '', area: 'todas', health: 'todos' }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f1f5f9] text-slate-900">
      <main className="flex-1 flex flex-col">
        {activeView === 'inicio' ? (
          <PortalHero
            summary={summary}
            unlockedScopes={session.unlockedScopes}
            isMaster={session.isMaster}
            onOpenStage={handleOpenStageFromHero}
            onOpenPublicIdea={() => setIsPublicIdeaOpen(true)}
          />
        ) : !isCurrentViewAuthorized ? (
          <RestrictedSectionGate
            requestedScope={requestedScopeForGate}
            authStatus={authStatus}
            summary={summary}
            onUnlock={handleUnlock}
            onBootstrapMaster={handleBootstrapMaster}
            onBackHome={() => setActiveView('inicio')}
            onOpenPublicIdea={() => setIsPublicIdeaOpen(true)}
          />
        ) : activeView === 'secao' ? (
          <section
            aria-label="Tabela de Registros do Portal BAVGRU"
            className="flex-1 flex flex-col bg-white min-h-screen"
          >
            {/* Barra Superior Verde Escuro (modelo referência) */}
            <div className="bg-[#013b27] text-white h-14 px-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                  Portal de Projetos BAVGRU
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {session.isMaster && (
                  <button
                    type="button"
                    onClick={() => setIsAdminCodesOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Códigos</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Encerrar sessão e bloquear"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#065f46]/80 hover:bg-[#047857] border border-emerald-400/25 text-white text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bloquear</span>
                </button>
              </div>
            </div>

            {/* Barra de Filtros Compacta em Linha Única */}
            <div className="bg-white border-b border-slate-200 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('inicio')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Voltar</span>
                </button>

                <span className="h-5 w-px bg-slate-200" aria-hidden="true" />

                <h2 className="text-sm font-bold text-slate-900 whitespace-nowrap">
                  {filters.stage === 'todos'
                    ? 'Registros de Projetos'
                    : `Registros — ${PROJECT_STAGE_LABELS[filters.stage]}`}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <label htmlFor="portal-search-input" className="sr-only">
                    Buscar registros
                  </label>
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="portal-search-input"
                    type="search"
                    value={filters.query}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, query: e.target.value }))
                    }
                    placeholder="Buscar..."
                    className="h-9 w-52 sm:w-64 pl-8 pr-7 text-xs bg-white border border-slate-300 rounded-[4px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
                  />
                  {filters.query && (
                    <button
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, query: '' }))}
                      aria-label="Limpar busca"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <select
                  aria-label="Filtrar por estágio"
                  value={filters.stage}
                  onChange={(e) => {
                    const next = e.target.value as 'todos' | ProjectStage;
                    if (
                      next !== 'todos' &&
                      !session.isMaster &&
                      !session.unlockedScopes.includes(next)
                    ) {
                      setRestrictedModalTarget(next);
                      return;
                    }
                    setFilters((prev) => ({ ...prev, stage: next }));
                  }}
                  className="h-9 px-3 text-xs font-semibold bg-white border border-slate-300 rounded-[4px] text-slate-800 cursor-pointer"
                >
                  {unlockedStages.length > 1 && (
                    <option value="todos">Todos os Registros ({projects.length})</option>
                  )}
                  {unlockedStages.map((stage) => (
                    <option key={stage} value={stage}>
                      {PROJECT_STAGE_LABELS[stage]} ({projects.filter((p) => p.stage === stage).length})
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por área operacional"
                  value={filters.area}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      area: e.target.value as 'todas' | ProjectArea,
                    }))
                  }
                  className="h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-[4px] text-slate-800 cursor-pointer"
                >
                  <option value="todas">Todas as áreas</option>
                  {PROJECT_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    if (session.token) {
                      refreshProtectedData(session.token, session.unlockedScopes, session.isMaster);
                    }
                    refreshPublicState();
                  }}
                  title="Atualizar tabela"
                  aria-label="Atualizar tabela"
                  className="h-9 w-9 inline-flex items-center justify-center bg-white hover:bg-slate-50 border border-slate-300 text-slate-600 rounded-[4px] transition-colors cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {/* Área Principal da Tabela em Tela Cheia */}
            <div className="flex-1 bg-white">
              {loadingWorkspace ? (
                <div className="p-6 text-xs text-slate-500">Carregando registros...</div>
              ) : filteredProjects.length === 0 ? (
                <div className="py-16 px-6 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    Nenhum registro encontrado.
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearSecondaryFilters}
                      className="mt-3 px-3.5 py-1.5 bg-[#013b27] hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] cursor-pointer"
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>
              ) : (
                <ProjectTableView
                  projects={filteredProjects}
                  onOpenDetails={(item) => setSelectedProjectId(item.id)}
                  onCopyUrl={(url) => {
                    if (navigator.clipboard?.writeText) {
                      navigator.clipboard.writeText(url).catch(() => {});
                    }
                    showToast(`Link copiado: ${url}`);
                  }}
                />
              )}
            </div>

            {/* Rodapé da Tabela (Exibindo X–Y de Z registro(s)) */}
            <div className="border-t border-slate-200 bg-slate-50/80 px-5 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
              <span data-testid="filtered-projects-count" className="tabular-nums">
                {filteredProjects.length === 0 ? (
                  <>
                    Exibindo <strong className="text-slate-900">0</strong> de{' '}
                    <strong className="text-slate-900">0</strong> registro(s)
                  </>
                ) : (
                  <>
                    Exibindo{' '}
                    <strong className="text-slate-900">1–{filteredProjects.length}</strong> de{' '}
                    <strong className="text-slate-900">{filteredProjects.length}</strong>{' '}
                    registro(s)
                  </>
                )}
              </span>

              <div className="flex items-center gap-3 text-slate-500">
                <span className="font-semibold text-emerald-950">Portal de Projeto - BAVGRU</span>
                <span aria-hidden="true">·</span>
                <span>Horacio Bobina</span>
              </div>
            </div>
          </section>
        ) : (
          <section
            aria-label="Área de Gestão do Portal BAVGRU"
            className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-7"
          >
            {/* Barra de Navegação Interna para Dashboard / Matriz */}
            <div className="mb-6 pb-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setActiveView('inicio')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-950 hover:text-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Voltar ao Início</span>
                </button>

                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>

                <nav
                  aria-label="Navegação do painel"
                  className="flex items-center gap-1 p-0.5 bg-white border border-slate-200 rounded-[4px]"
                >
                  <button
                    type="button"
                    onClick={() => setActiveView('secao')}
                    className="px-3 py-1.5 text-xs font-semibold rounded-[3px] text-slate-600 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Seções Tabulares
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('dashboard')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[3px] transition-colors cursor-pointer whitespace-nowrap ${
                      activeView === 'dashboard'
                        ? 'bg-emerald-950 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Dashboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('matriz')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[3px] transition-colors cursor-pointer whitespace-nowrap ${
                      activeView === 'matriz'
                        ? 'bg-emerald-950 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Grid2x2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Matriz RICE</span>
                  </button>
                </nav>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {session.isMaster && (
                  <button
                    type="button"
                    onClick={() => setIsAdminCodesOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-emerald-800" aria-hidden="true" />
                    <span>Códigos de Acesso</span>
                  </button>
                )}

                {unlockedStages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProject(null);
                      setIsFormOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                    <span>Novo Item</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Encerrar sessão e bloquear seções"
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-600 hover:text-red-700 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bloquear</span>
                </button>
              </div>
            </div>

            {activeView === 'dashboard' && effectiveAnalytics ? (
              <PortalDashboardView
                analytics={effectiveAnalytics}
                projects={projects}
                onOpenStage={(stage) => {
                  setFilters((prev) => ({ ...prev, stage }));
                  setActiveView('secao');
                }}
                onExportCsv={handleExportCsv}
                onExportPdf={handleExportPdf}
              />
            ) : (
              <ImpactEffortMatrixView
                projects={projects}
                onOpenDetails={(item) => setSelectedProjectId(item.id)}
              />
            )}
          </section>
        )}
      </main>

      {/* Rodapé Preservado (fora da visualização tabela em tela cheia) */}
      {!(activeView === 'secao' && isCurrentViewAuthorized) && (
        <footer
          className={`border-t no-print ${
            activeView === 'inicio'
              ? 'border-white/10 bg-[#021914] text-emerald-100/75'
              : 'border-slate-200 bg-white text-slate-500 mt-12'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-center sm:text-left">
              <span
                className={`font-semibold ${
                  activeView === 'inicio' ? 'text-white' : 'text-emerald-950'
                }`}
              >
                Portal de Projeto - BAVGRU
              </span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  if (session.isMaster) {
                    setIsAdminCodesOpen(true);
                  } else {
                    setIsPublicIdeaOpen(true);
                  }
                }}
                className={`font-medium transition-colors cursor-pointer ${
                  activeView === 'inicio'
                    ? 'text-emerald-200/75 hover:text-amber-300'
                    : 'text-slate-500 hover:text-emerald-900'
                }`}
              >
                Horacio Bobina
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Toast Discreto */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 bg-emerald-950 text-white border border-emerald-800 rounded-[4px] shadow-lg text-xs font-semibold no-print"
        >
          <Check className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modal Informativo de Acesso Restrito */}
      <RestrictedAccessModal
        target={restrictedModalTarget}
        summary={summary}
        onClose={() => setRestrictedModalTarget(null)}
      />

      {/* Caixa Pública de Sugestão de Ideias */}
      <PublicIdeaModal
        isOpen={isPublicIdeaOpen}
        onClose={() => setIsPublicIdeaOpen(false)}
        onSubmitted={async (codigo) => {
          await refreshPublicState();
          if (session.token) {
            await refreshProtectedData(session.token, session.unlockedScopes, session.isMaster);
          }
          showToast(`Ideia ${codigo} enviada para triagem com sucesso.`);
        }}
      />

      {/* Drawer Lateral Completo */}
      <ProjectDetailDrawer
        project={selectedProject}
        isMaster={session.isMaster}
        allowedStages={unlockedStages}
        onClose={() => setSelectedProjectId(null)}
        onEdit={(proj) => {
          setEditingProject(proj);
          setIsFormOpen(true);
        }}
        onDelete={handleDeleteProject}
        onPatchProject={handlePatchProject}
        onToggleMilestone={handleToggleMilestone}
        onAddMilestone={handleAddMilestone}
        onRemoveMilestone={handleRemoveMilestone}
        onAddRisk={handleAddRisk}
        onToggleRiskStatus={handleToggleRiskStatus}
        onRemoveRisk={handleRemoveRisk}
        onAddActivity={handleAddActivity}
      />

      {/* Modal de Cadastro / Edição */}
      <ProjectFormModal
        isOpen={isFormOpen}
        editingProject={editingProject}
        existingProjects={projects}
        allowedStages={unlockedStages}
        defaultStage={filters.stage !== 'todos' ? filters.stage : unlockedStages[0]}
        onClose={() => {
          setIsFormOpen(false);
          setEditingProject(null);
        }}
        onSave={handleSaveProject}
      />

      {/* Administração de Códigos por Seção (Somente Senha Mestra) */}
      <AccessCodesAdminModal
        isOpen={isAdminCodesOpen}
        token={session.token}
        onClose={() => setIsAdminCodesOpen(false)}
        onUpdated={async (msg) => {
          await refreshPublicState();
          showToast(msg);
        }}
      />
    </div>
  );
}

export default App;
