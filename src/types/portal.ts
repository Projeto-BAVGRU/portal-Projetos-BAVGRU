export type ProjectStage =
  | 'ideia'
  | 'planejamento'
  | 'desenvolvimento'
  | 'teste'
  | 'operacao';

export type AccessScope = ProjectStage | 'dashboard' | 'master';

export type ProjectHealth = 'no_prazo' | 'atencao' | 'atrasado';

export type ProjectOrigin = 'interno' | 'sugestao_publica';

export type RiskSeverity = 'baixa' | 'media' | 'alta';
export type RiskStatus = 'aberto' | 'mitigado';

export type ActivityEntryType =
  | 'criacao'
  | 'mudanca_estagio'
  | 'comentario'
  | 'risco'
  | 'marco';

export type ProjectArea =
  | 'Gestão & Turno'
  | 'Operações de Pátio'
  | 'Segurança & SSMA'
  | 'Frota & Manutenção'
  | 'Qualidade & Combustível';

export interface ProjectMilestone {
  id: string;
  titulo: string;
  concluido: boolean;
  prazo?: string;
}

export interface ProjectRisk {
  id: string;
  titulo: string;
  severidade: RiskSeverity;
  mitigacao: string;
  status: RiskStatus;
  criadoEm: string;
}

export interface ProjectActivityLog {
  id: string;
  tipo: ActivityEntryType;
  autor: string;
  mensagem: string;
  deEstagio?: ProjectStage;
  paraEstagio?: ProjectStage;
  criadoEm: string;
}

export interface PortalProject {
  id: string;
  codigo: string;
  titulo: string;
  resumo: string;
  objetivo: string;
  area: ProjectArea;
  stage: ProjectStage;
  health: ProjectHealth;
  responsavel: string;
  previsao: string;
  url?: string;
  reachScore: number; // 1-10
  impactScore: number; // 1-5
  confidenceScore: number; // 20-100
  effortScore: number; // 1-5
  riceScore: number;
  origin: ProjectOrigin;
  submittedBy?: string;
  milestones: ProjectMilestone[];
  risks: ProjectRisk[];
  activities: ProjectActivityLog[];
  criadoEm: string;
  atualizadoEm: string;
}

export interface ProjectDraftInput {
  codigo: string;
  titulo: string;
  resumo: string;
  objetivo: string;
  area: ProjectArea;
  stage: ProjectStage;
  health: ProjectHealth;
  responsavel: string;
  previsao: string;
  url: string;
  reachScore: number;
  impactScore: number;
  confidenceScore: number;
  effortScore: number;
  milestonesText: string;
}

export interface PublicIdeaInput {
  titulo: string;
  area: ProjectArea;
  resumo: string;
  objetivo: string;
  autor: string;
}

export interface ProjectValidationErrors {
  codigo?: string;
  titulo?: string;
  resumo?: string;
  responsavel?: string;
  url?: string;
}

export type SortOption = 'rice_desc' | 'progresso_desc' | 'atualizado_desc' | 'codigo_asc';

export interface ProjectFilterState {
  query: string;
  stage: 'todos' | ProjectStage;
  area: 'todas' | ProjectArea;
  health: 'todos' | ProjectHealth;
  sortBy: SortOption;
}

export interface PublicPortalSummary {
  total: number;
  byStage: Record<ProjectStage, number>;
  livroDigitalUrl: string;
  publicOperatingLinks: { codigo: string; titulo: string; url: string }[];
  storageMode: 'supabase' | 'local_preview';
}

export interface AuthStatusResponse {
  masterConfigured: boolean;
  masterFromEnv: boolean;
  storageMode: 'supabase' | 'local_preview';
  configuredScopes: AccessScope[];
}

export interface AccessSessionState {
  token: string | null;
  unlockedScopes: AccessScope[];
  isMaster: boolean;
}

export interface MonthlyEvolutionPoint {
  month: string; // YYYY-MM
  label: string; // Ex: Out/26
  criados: number;
  promovidos: number;
  emOperacao: number;
}

export interface AnalyticsOverview {
  total: number;
  byStage: Record<ProjectStage, number>;
  avgProgress: number;
  conversionToOperationPct: number;
  openRisksTotal: number;
  openHighRisks: number;
  publicIdeasCount: number;
  byArea: { area: ProjectArea; total: number; operacao: number; avgRice: number }[];
  byHealth: Record<ProjectHealth, number>;
  funnelRates: {
    stage: ProjectStage;
    count: number;
    cumulativeReach: number;
    pctOfTotal: number;
  }[];
  monthlyEvolution: MonthlyEvolutionPoint[];
}

export type PortalView = 'inicio' | 'secao' | 'dashboard' | 'matriz';
export type DirectoryLayout = 'grid' | 'table';
