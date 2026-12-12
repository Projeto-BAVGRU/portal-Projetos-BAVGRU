import type {
  AccessScope,
  AnalyticsOverview,
  AuthStatusResponse,
  PortalProject,
  ProjectDraftInput,
  PublicIdeaInput,
  PublicPortalSummary,
  RiskSeverity,
} from '../types/portal';
import {
  DEFAULT_BAVGRU_PROJECTS,
  calculateRiceScore,
  computeAnalyticsOverview,
  computePublicSummary,
  generateNextProjectCode,
  getTodayISO,
  parseMilestonesText,
} from './portalProjects';

class ApiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiUnavailableError';
  }
}

// ============================================================================
// Fallback estático em memória (quando hospedado em Cloudflare Pages / CDN
// sem o servidor Express /api/* ativo — evita tela branca por retorno HTML 200)
// ============================================================================
const STATIC_TESTE_SALT = 'bavgru-static-teste-9c4f2a:';
const STATIC_TESTE_SHA256 =
  '526e0a1ce47bffa3a0d5b15dc422e83022f902581ebc38da2acb4d424310739e';
const STATIC_SESSION_TOKEN = 'static-session-bavgru-teste-only-v1';

let staticProjects: PortalProject[] = structuredClone(DEFAULT_BAVGRU_PROJECTS);
let staticUnlockedScopes: AccessScope[] = [];

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiUnavailableError('Servidor de API indisponível.');
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new ApiUnavailableError(`Resposta não-JSON recebida (${res.status}).`);
  }

  let data: Record<string, unknown>;
  try {
    const parsed = await res.json();
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('empty');
    }
    data = parsed as Record<string, unknown>;
  } catch {
    throw new ApiUnavailableError('Conteúdo JSON inválido na resposta da API.');
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' ? data.error : `Erro na requisição (${res.status}).`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchPublicSummary(): Promise<PublicPortalSummary> {
  try {
    const data = await apiRequest<PublicPortalSummary>('/api/portal/public-summary');
    if (!data || !data.byStage || typeof data.total !== 'number') {
      throw new ApiUnavailableError('Formato inesperado no resumo público.');
    }
    return data;
  } catch (err) {
    if (err instanceof ApiUnavailableError) {
      return computePublicSummary(staticProjects, 'local_preview');
    }
    throw err;
  }
}

export async function submitPublicIdea(
  input: PublicIdeaInput
): Promise<{ ok: boolean; codigo: string; message: string }> {
  try {
    return await apiRequest('/api/portal/public-ideas', {
      method: 'POST',
      body: input,
    });
  } catch (err) {
    if (!(err instanceof ApiUnavailableError)) throw err;
    const today = getTodayISO();
    const codigo = generateNextProjectCode(staticProjects);
    const created: PortalProject = {
      id: `proj-static-${Date.now()}`,
      codigo,
      titulo: input.titulo.trim(),
      resumo: input.resumo.trim(),
      objetivo: input.objetivo.trim() || 'Benefício operacional em avaliação na triagem inicial.',
      area: input.area,
      stage: 'ideia',
      health: 'no_prazo',
      responsavel: 'Triagem de Inovação BAVGRU',
      previsao: 'Em avaliação',
      reachScore: 6,
      impactScore: 3,
      confidenceScore: 60,
      effortScore: 3,
      riceScore: calculateRiceScore(6, 3, 60, 3),
      origin: 'sugestao_publica',
      submittedBy: input.autor.trim() || 'Colaborador BAVGRU',
      milestones: [
        {
          id: `ms-static-${Date.now()}`,
          titulo: 'Triagem inicial de viabilidade e alinhamento BAVGRU',
          concluido: false,
        },
      ],
      risks: [],
      activities: [
        {
          id: `act-static-${Date.now()}`,
          tipo: 'criacao',
          autor: input.autor.trim() || 'Colaborador BAVGRU',
          mensagem: 'Sugestão enviada pela Caixa Pública de Ideias do Portal BAVGRU.',
          paraEstagio: 'ideia',
          criadoEm: today,
        },
      ],
      criadoEm: today,
      atualizadoEm: today,
    };
    staticProjects = [created, ...staticProjects];
    return {
      ok: true,
      codigo,
      message: `Sugestão registrada com protocolo ${codigo} na fila de Ideias.`,
    };
  }
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  try {
    const data = await apiRequest<AuthStatusResponse>('/api/auth/status');
    if (!data || !Array.isArray(data.configuredScopes)) {
      throw new ApiUnavailableError('Formato inesperado no status de autenticação.');
    }
    return data;
  } catch (err) {
    if (err instanceof ApiUnavailableError) {
      return {
        masterConfigured: false,
        masterFromEnv: false,
        storageMode: 'local_preview',
        configuredScopes: ['teste'],
      };
    }
    throw err;
  }
}

export function bootstrapMasterCode(
  masterCode: string,
  sectionCodes?: Partial<Record<AccessScope, string>>
): Promise<{ token: string; unlockedScopes: AccessScope[]; isMaster: boolean }> {
  return apiRequest('/api/auth/bootstrap-master', {
    method: 'POST',
    body: { masterCode, sectionCodes },
  });
}

export async function unlockSectionCode(
  code: string,
  requestedScope?: AccessScope,
  existingToken?: string | null
): Promise<{ token: string; unlockedScopes: AccessScope[]; isMaster: boolean }> {
  try {
    return await apiRequest('/api/auth/unlock', {
      method: 'POST',
      token: existingToken,
      body: { code, requestedScope },
    });
  } catch (err) {
    if (!(err instanceof ApiUnavailableError)) throw err;
    const candidateDigest = await sha256Hex(STATIC_TESTE_SALT + code.trim());
    if (candidateDigest !== STATIC_TESTE_SHA256) {
      throw new Error('Código de acesso ou senha mestra incorretos.');
    }
    if (requestedScope && requestedScope !== 'teste') {
      throw new Error(
        'Este código libera outra seção do portal, mas não autoriza acesso a esta etapa.'
      );
    }
    staticUnlockedScopes = ['teste'];
    return {
      token: STATIC_SESSION_TOKEN,
      unlockedScopes: [...staticUnlockedScopes],
      isMaster: false,
    };
  }
}

export async function logoutPortalSession(token: string | null): Promise<{ ok: boolean }> {
  if (token === STATIC_SESSION_TOKEN) {
    staticUnlockedScopes = [];
    return { ok: true };
  }
  try {
    return await apiRequest('/api/auth/logout', {
      method: 'POST',
      token,
    });
  } catch (err) {
    if (err instanceof ApiUnavailableError) {
      staticUnlockedScopes = [];
      return { ok: true };
    }
    throw err;
  }
}

export async function fetchProjects(
  token: string
): Promise<{ projects: PortalProject[]; unlockedScopes: AccessScope[]; isMaster: boolean }> {
  if (token === STATIC_SESSION_TOKEN) {
    return {
      projects: staticProjects.filter((p) => staticUnlockedScopes.includes(p.stage)),
      unlockedScopes: [...staticUnlockedScopes],
      isMaster: false,
    };
  }
  try {
    return await apiRequest('/api/projects', { token });
  } catch (err) {
    if (err instanceof ApiUnavailableError) {
      return {
        projects: staticProjects.filter((p) => staticUnlockedScopes.includes(p.stage)),
        unlockedScopes: [...staticUnlockedScopes],
        isMaster: false,
      };
    }
    throw err;
  }
}

export async function fetchAnalyticsOverview(token: string): Promise<AnalyticsOverview> {
  try {
    return await apiRequest('/api/analytics/overview', { token });
  } catch (err) {
    if (err instanceof ApiUnavailableError) {
      return computeAnalyticsOverview(staticProjects);
    }
    throw err;
  }
}

export function createProjectApi(
  token: string,
  draft: ProjectDraftInput
): Promise<{ project: PortalProject }> {
  return apiRequest('/api/projects', {
    method: 'POST',
    token,
    body: {
      ...draft,
      milestones: parseMilestonesText(draft.milestonesText),
    },
  });
}

export async function updateProjectApi(
  token: string,
  projectId: string,
  patch: Partial<PortalProject>
): Promise<{ project: PortalProject }> {
  if (token === STATIC_SESSION_TOKEN) {
    const today = getTodayISO();
    let updatedItem: PortalProject | null = null;
    staticProjects = staticProjects.map((p) => {
      if (p.id !== projectId) return p;
      const reachScore = patch.reachScore ?? p.reachScore;
      const impactScore = patch.impactScore ?? p.impactScore;
      const confidenceScore = patch.confidenceScore ?? p.confidenceScore;
      const effortScore = patch.effortScore ?? p.effortScore;
      updatedItem = {
        ...p,
        ...patch,
        reachScore,
        impactScore,
        confidenceScore,
        effortScore,
        riceScore: calculateRiceScore(reachScore, impactScore, confidenceScore, effortScore),
        atualizadoEm: today,
      };
      return updatedItem;
    });
    if (!updatedItem) throw new Error('Item não encontrado.');
    return { project: updatedItem };
  }
  return apiRequest(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'PUT',
    token,
    body: patch,
  });
}

export function deleteProjectApi(
  token: string,
  projectId: string
): Promise<{ ok: boolean }> {
  return apiRequest(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
    token,
  });
}

export async function addMilestoneApi(
  token: string,
  projectId: string,
  titulo: string
): Promise<{ project: PortalProject }> {
  if (token === STATIC_SESSION_TOKEN) {
    let updated: PortalProject | null = null;
    staticProjects = staticProjects.map((p) => {
      if (p.id !== projectId) return p;
      updated = {
        ...p,
        milestones: [...p.milestones, { id: `ms-${Date.now()}`, titulo, concluido: false }],
        atualizadoEm: getTodayISO(),
      };
      return updated;
    });
    if (!updated) throw new Error('Item não encontrado.');
    return { project: updated };
  }
  return apiRequest(`/api/projects/${encodeURIComponent(projectId)}/milestones`, {
    method: 'POST',
    token,
    body: { titulo },
  });
}

export async function toggleMilestoneApi(
  token: string,
  projectId: string,
  milestoneId: string
): Promise<{ project: PortalProject }> {
  if (token === STATIC_SESSION_TOKEN) {
    let updated: PortalProject | null = null;
    staticProjects = staticProjects.map((p) => {
      if (p.id !== projectId) return p;
      updated = {
        ...p,
        milestones: p.milestones.map((m) =>
          m.id === milestoneId ? { ...m, concluido: !m.concluido } : m
        ),
        atualizadoEm: getTodayISO(),
      };
      return updated;
    });
    if (!updated) throw new Error('Item não encontrado.');
    return { project: updated };
  }
  return apiRequest(
    `/api/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
    {
      method: 'PATCH',
      token,
    }
  );
}

export async function deleteMilestoneApi(
  token: string,
  projectId: string,
  milestoneId: string
): Promise<{ project: PortalProject }> {
  if (token === STATIC_SESSION_TOKEN) {
    let updated: PortalProject | null = null;
    staticProjects = staticProjects.map((p) => {
      if (p.id !== projectId) return p;
      updated = {
        ...p,
        milestones: p.milestones.filter((m) => m.id !== milestoneId),
        atualizadoEm: getTodayISO(),
      };
      return updated;
    });
    if (!updated) throw new Error('Item não encontrado.');
    return { project: updated };
  }
  return apiRequest(
    `/api/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export async function addRiskApi(
  token: string,
  projectId: string,
  payload: { titulo: string; severidade: RiskSeverity; mitigacao: string }
): Promise<{ project: PortalProject }> {
  if (token === STATIC_SESSION_TOKEN) {
    let updated: PortalProject | null = null;
    staticProjects = staticProjects.map((p) => {
      if (p.id !== projectId) return p;
      updated = {
        ...p,
        risks: [
          {
            id: `rk-${Date.now()}`,
            titulo: payload.titulo,
            severidade: payload.severidade,
            mitigacao: payload.mitigacao,
            status: 'aberto',
            criadoEm: getTodayISO(),
          },
          ...p.risks,
        ],
        atualizadoEm: getTodayISO(),
      };
      return updated;
    });
    if (!updated) throw new Error('Item não encontrado.');
    return { project: updated };
  }
  return apiRequest(`/api/projects/${encodeURIComponent(projectId)}/risks`, {
    method: 'POST',
    token,
    body: payload,
  });
}

export async function toggleRiskStatusApi(
  token: string,
  projectId: string,
  riskId: string
): Promise<{ project: PortalProject }> {
  if (token === STATIC_SESSION_TOKEN) {
    let updated: PortalProject | null = null;
    staticProjects = staticProjects.map((p) => {
      if (p.id !== projectId) return p;
      updated = {
        ...p,
        risks: p.risks.map((r) =>
          r.id === riskId ? { ...r, status: r.status === 'aberto' ? 'mitigado' : 'aberto' } : r
        ),
        atualizadoEm: getTodayISO(),
      };
      return updated;
    });
    if (!updated) throw new Error('Item não encontrado.');
    return { project: updated };
  }
  return apiRequest(
    `/api/projects/${encodeURIComponent(projectId)}/risks/${encodeURIComponent(riskId)}`,
    {
      method: 'PATCH',
      token,
    }
  );
}

export async function deleteRiskApi(
  token: string,
  projectId: string,
  riskId: string
): Promise<{ project: PortalProject }> {
  if (token === STATIC_SESSION_TOKEN) {
    let updated: PortalProject | null = null;
    staticProjects = staticProjects.map((p) => {
      if (p.id !== projectId) return p;
      updated = {
        ...p,
        risks: p.risks.filter((r) => r.id !== riskId),
        atualizadoEm: getTodayISO(),
      };
      return updated;
    });
    if (!updated) throw new Error('Item não encontrado.');
    return { project: updated };
  }
  return apiRequest(
    `/api/projects/${encodeURIComponent(projectId)}/risks/${encodeURIComponent(riskId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export async function addActivityLogApi(
  token: string,
  projectId: string,
  payload: { mensagem: string; autor: string }
): Promise<{ project: PortalProject }> {
  if (token === STATIC_SESSION_TOKEN) {
    let updated: PortalProject | null = null;
    staticProjects = staticProjects.map((p) => {
      if (p.id !== projectId) return p;
      updated = {
        ...p,
        activities: [
          {
            id: `act-${Date.now()}`,
            tipo: 'comentario',
            autor: payload.autor || 'Equipe BAVGRU',
            mensagem: payload.mensagem,
            criadoEm: getTodayISO(),
          },
          ...p.activities,
        ],
        atualizadoEm: getTodayISO(),
      };
      return updated;
    });
    if (!updated) throw new Error('Item não encontrado.');
    return { project: updated };
  }
  return apiRequest(`/api/projects/${encodeURIComponent(projectId)}/activities`, {
    method: 'POST',
    token,
    body: payload,
  });
}

export interface AdminAccessCodesResponse {
  scopes: Record<
    AccessScope,
    { configured: boolean; updatedAt: string | null; lockedByEnv?: boolean }
  >;
  storageMode: 'supabase' | 'local_preview';
  masterFromEnv: boolean;
}

export function fetchAccessCodesAdminApi(token: string): Promise<AdminAccessCodesResponse> {
  return apiRequest('/api/admin/access-codes', { token });
}

export function upsertAccessCodeAdminApi(
  token: string,
  scope: AccessScope,
  code: string
): Promise<{ ok: boolean; scope: AccessScope }> {
  return apiRequest('/api/admin/access-codes', {
    method: 'PUT',
    token,
    body: { scope, code },
  });
}

export function deleteAccessCodeAdminApi(
  token: string,
  scope: AccessScope
): Promise<{ ok: boolean; scope: AccessScope }> {
  return apiRequest(`/api/admin/access-codes/${encodeURIComponent(scope)}`, {
    method: 'DELETE',
    token,
  });
}
