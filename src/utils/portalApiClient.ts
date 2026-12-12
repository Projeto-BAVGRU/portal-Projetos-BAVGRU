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
import { parseMilestonesText } from './portalProjects';

async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Erro na requisição (${res.status}).`;
    throw new Error(message);
  }
  return data as T;
}

export function fetchPublicSummary(): Promise<PublicPortalSummary> {
  return apiRequest<PublicPortalSummary>('/api/portal/public-summary');
}

export function submitPublicIdea(
  input: PublicIdeaInput
): Promise<{ ok: boolean; codigo: string; message: string }> {
  return apiRequest('/api/portal/public-ideas', {
    method: 'POST',
    body: input,
  });
}

export function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return apiRequest<AuthStatusResponse>('/api/auth/status');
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

export function unlockSectionCode(
  code: string,
  requestedScope?: AccessScope,
  existingToken?: string | null
): Promise<{ token: string; unlockedScopes: AccessScope[]; isMaster: boolean }> {
  return apiRequest('/api/auth/unlock', {
    method: 'POST',
    token: existingToken,
    body: { code, requestedScope },
  });
}

export function logoutPortalSession(token: string | null): Promise<{ ok: boolean }> {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
    token,
  });
}

export function fetchProjects(
  token: string
): Promise<{ projects: PortalProject[]; unlockedScopes: AccessScope[]; isMaster: boolean }> {
  return apiRequest('/api/projects', { token });
}

export function fetchAnalyticsOverview(token: string): Promise<AnalyticsOverview> {
  return apiRequest('/api/analytics/overview', { token });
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

export function updateProjectApi(
  token: string,
  projectId: string,
  patch: Partial<PortalProject>
): Promise<{ project: PortalProject }> {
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

export function addMilestoneApi(
  token: string,
  projectId: string,
  titulo: string
): Promise<{ project: PortalProject }> {
  return apiRequest(`/api/projects/${encodeURIComponent(projectId)}/milestones`, {
    method: 'POST',
    token,
    body: { titulo },
  });
}

export function toggleMilestoneApi(
  token: string,
  projectId: string,
  milestoneId: string
): Promise<{ project: PortalProject }> {
  return apiRequest(
    `/api/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
    {
      method: 'PATCH',
      token,
    }
  );
}

export function deleteMilestoneApi(
  token: string,
  projectId: string,
  milestoneId: string
): Promise<{ project: PortalProject }> {
  return apiRequest(
    `/api/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function addRiskApi(
  token: string,
  projectId: string,
  payload: { titulo: string; severidade: RiskSeverity; mitigacao: string }
): Promise<{ project: PortalProject }> {
  return apiRequest(`/api/projects/${encodeURIComponent(projectId)}/risks`, {
    method: 'POST',
    token,
    body: payload,
  });
}

export function toggleRiskStatusApi(
  token: string,
  projectId: string,
  riskId: string
): Promise<{ project: PortalProject }> {
  return apiRequest(
    `/api/projects/${encodeURIComponent(projectId)}/risks/${encodeURIComponent(riskId)}`,
    {
      method: 'PATCH',
      token,
    }
  );
}

export function deleteRiskApi(
  token: string,
  projectId: string,
  riskId: string
): Promise<{ project: PortalProject }> {
  return apiRequest(
    `/api/projects/${encodeURIComponent(projectId)}/risks/${encodeURIComponent(riskId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function addActivityLogApi(
  token: string,
  projectId: string,
  payload: { mensagem: string; autor: string }
): Promise<{ project: PortalProject }> {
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
