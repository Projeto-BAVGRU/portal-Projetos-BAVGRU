import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AccessScope,
  ActivityEntryType,
  AuthStatusResponse,
  PortalProject,
  ProjectActivityLog,
  ProjectArea,
  ProjectHealth,
  ProjectMilestone,
  ProjectRisk,
  ProjectStage,
  PublicPortalSummary,
  RiskSeverity,
  RiskStatus,
} from '../types/portal.ts';
import {
  DEFAULT_BAVGRU_PROJECTS,
  PROJECT_AREAS,
  PROJECT_STAGE_LABELS,
  PROJECT_STAGE_ORDER,
  calculateRiceScore,
  computeAnalyticsOverview,
  computePublicSummary,
  generateNextProjectCode,
  getTodayISO,
  isValidOptionalUrl,
} from '../utils/portalProjects.ts';

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

const VALID_STAGES = new Set<ProjectStage>(PROJECT_STAGE_ORDER);
const VALID_AREAS = new Set<ProjectArea>(PROJECT_AREAS);
const VALID_HEALTH = new Set<ProjectHealth>(['no_prazo', 'atencao', 'atrasado']);
const VALID_SEVERITY = new Set<RiskSeverity>(['baixa', 'media', 'alta']);
const VALID_RISK_STATUS = new Set<RiskStatus>(['aberto', 'mitigado']);
const ALL_MANAGEABLE_SCOPES: AccessScope[] = [
  'master',
  'ideia',
  'planejamento',
  'desenvolvimento',
  'teste',
  'operacao',
  'dashboard',
];
const ALL_NON_MASTER_SCOPES: AccessScope[] = [
  'ideia',
  'planejamento',
  'desenvolvimento',
  'teste',
  'operacao',
  'dashboard',
];
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12h

// ============================================================================
// Criptografia (scrypt + salt aleatório + comparação em tempo constante)
// ============================================================================
export function hashAccessCode(code: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(code, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyAccessCode(code: string, expectedHash: string, salt: string): boolean {
  if (!code || !expectedHash || !salt) return false;
  const candidate = crypto.scryptSync(code, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function timingSafeStringCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9_-]{32,128})$/i);
  return match ? match[1] : null;
}

// ============================================================================
// Rate limiter em memória por IP + ação
// ============================================================================
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || now >= current.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= maxRequests) {
    return false;
  }
  current.count += 1;
  return true;
}

// ============================================================================
// Camada de Persistência (Supabase PostgreSQL ou Memória de Pré-visualização)
// ============================================================================
interface StoredCodeRecord {
  scope: AccessScope;
  code_hash: string;
  salt: string;
  updated_at: string;
}

interface StoredSessionRecord {
  token_hash: string;
  unlocked_scopes: AccessScope[];
  is_master: boolean;
  expires_at: string;
}

function cloneDefaultProjects(): PortalProject[] {
  return structuredClone(DEFAULT_BAVGRU_PROJECTS);
}

const memoryStore: {
  projects: PortalProject[];
  codes: Map<AccessScope, StoredCodeRecord>;
  sessions: Map<string, StoredSessionRecord>;
} = {
  projects: cloneDefaultProjects(),
  codes: new Map(),
  sessions: new Map(),
};

let supabaseClientCache: { url: string; key: string; client: SupabaseClient } | null = null;
let supabaseSeeded = false;

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();
  if (!url || !key) return null;
  return { url, key };
}

function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  if (supabaseClientCache && supabaseClientCache.url === cfg.url && supabaseClientCache.key === cfg.key) {
    return supabaseClientCache.client;
  }
  const client = createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  supabaseClientCache = { url: cfg.url, key: cfg.key, client };
  return client;
}

export function getStorageMode(): 'supabase' | 'local_preview' {
  return getSupabaseConfig() ? 'supabase' : 'local_preview';
}

function getEnvMasterCode(): string {
  return (process.env.PORTAL_MASTER_CODE || '').trim();
}

function getEnvTesteCode(): string {
  return (process.env.PORTAL_TESTE_CODE || '').trim();
}

// Hash scrypt pré-computado com salt aleatório para o código padrão da seção "Em Teste"
// (pode ser sobrescrito via PORTAL_TESTE_CODE ou pela tabela portal_access_codes)
const DEFAULT_TESTE_CODE_RECORD: StoredCodeRecord = {
  scope: 'teste',
  salt: 'fcc76ff5f0bea8b027dac679a770554a',
  code_hash:
    '8d020677f216c347a9a05b0d9bd04482a4347397d51464c2adb6103e93150602ca4d2c8e9379aa010d29d8cb8cf20841bccb00752ac0ad01938840f266b7b1f0',
  updated_at: '2026-12-12T00:00:00.000Z',
};

// ============================================================================
// Funções de leitura/escrita unificadas (Supabase <-> Preview Memory)
// ============================================================================
async function ensureSupabaseSeeded(sb: SupabaseClient): Promise<void> {
  if (supabaseSeeded) return;
  const { count, error } = await sb
    .from('portal_projects')
    .select('id', { count: 'exact', head: true });
  if (error) {
    console.error('[portalBackend] Erro ao consultar portal_projects:', error.message);
    return;
  }
  supabaseSeeded = true;
  if ((count ?? 0) > 0) return;

  for (const project of DEFAULT_BAVGRU_PROJECTS) {
    await insertProjectSupabase(sb, project);
  }
}

async function insertProjectSupabase(sb: SupabaseClient, project: PortalProject): Promise<void> {
  const { error: projErr } = await sb.from('portal_projects').insert({
    id: project.id,
    codigo: project.codigo,
    titulo: project.titulo,
    resumo: project.resumo,
    objetivo: project.objetivo,
    area: project.area,
    stage: project.stage,
    health: project.health,
    responsavel: project.responsavel,
    previsao: project.previsao,
    url: project.url ?? null,
    reach_score: project.reachScore,
    impact_score: project.impactScore,
    confidence_score: project.confidenceScore,
    effort_score: project.effortScore,
    rice_score: project.riceScore,
    origin: project.origin,
    submitted_by: project.submittedBy ?? null,
    criado_em: project.criadoEm,
    atualizado_em: project.atualizadoEm,
  });
  if (projErr) throw new Error(projErr.message);

  if (project.milestones.length > 0) {
    const { error: msErr } = await sb.from('project_milestones').insert(
      project.milestones.map((m, idx) => ({
        id: m.id,
        project_id: project.id,
        titulo: m.titulo,
        concluido: m.concluido,
        prazo: m.prazo ?? null,
        position: idx,
      }))
    );
    if (msErr) throw new Error(msErr.message);
  }

  if (project.risks.length > 0) {
    const { error: rkErr } = await sb.from('project_risks').insert(
      project.risks.map((r) => ({
        id: r.id,
        project_id: project.id,
        titulo: r.titulo,
        severidade: r.severidade,
        mitigacao: r.mitigacao,
        status: r.status,
        criado_em: r.criadoEm,
      }))
    );
    if (rkErr) throw new Error(rkErr.message);
  }

  if (project.activities.length > 0) {
    const { error: actErr } = await sb.from('project_activity_logs').insert(
      project.activities.map((a) => ({
        id: a.id,
        project_id: project.id,
        tipo: a.tipo,
        autor: a.autor,
        mensagem: a.mensagem,
        de_estagio: a.deEstagio ?? null,
        para_estagio: a.paraEstagio ?? null,
        criado_em: a.criadoEm,
      }))
    );
    if (actErr) throw new Error(actErr.message);
  }
}

async function listAllProjectsInternal(): Promise<PortalProject[]> {
  const sb = getSupabaseClient();
  if (!sb) {
    return memoryStore.projects;
  }

  await ensureSupabaseSeeded(sb);

  const [projRes, msRes, rkRes, actRes] = await Promise.all([
    sb.from('portal_projects').select('*').order('atualizado_em', { ascending: false }),
    sb.from('project_milestones').select('*').order('position', { ascending: true }),
    sb.from('project_risks').select('*').order('created_at', { ascending: false }),
    sb.from('project_activity_logs').select('*').order('created_at', { ascending: false }),
  ]);

  if (projRes.error) {
    console.error('[portalBackend] Falha ao ler projetos no Supabase, usando fallback:', projRes.error.message);
    return memoryStore.projects;
  }

  const msByProject = new Map<string, ProjectMilestone[]>();
  for (const row of msRes.data ?? []) {
    const list = msByProject.get(row.project_id) ?? [];
    list.push({
      id: row.id,
      titulo: row.titulo,
      concluido: Boolean(row.concluido),
      prazo: row.prazo || undefined,
    });
    msByProject.set(row.project_id, list);
  }

  const rkByProject = new Map<string, ProjectRisk[]>();
  for (const row of rkRes.data ?? []) {
    const list = rkByProject.get(row.project_id) ?? [];
    list.push({
      id: row.id,
      titulo: row.titulo,
      severidade: row.severidade as RiskSeverity,
      mitigacao: row.mitigacao || '',
      status: row.status as RiskStatus,
      criadoEm: String(row.criado_em || getTodayISO()),
    });
    rkByProject.set(row.project_id, list);
  }

  const actByProject = new Map<string, ProjectActivityLog[]>();
  for (const row of actRes.data ?? []) {
    const list = actByProject.get(row.project_id) ?? [];
    list.push({
      id: row.id,
      tipo: row.tipo as ActivityEntryType,
      autor: row.autor || 'Equipe BAVGRU',
      mensagem: row.mensagem,
      deEstagio: (row.de_estagio as ProjectStage) || undefined,
      paraEstagio: (row.para_estagio as ProjectStage) || undefined,
      criadoEm: String(row.criado_em || getTodayISO()),
    });
    actByProject.set(row.project_id, list);
  }

  return (projRes.data ?? []).map((row) => ({
    id: row.id,
    codigo: row.codigo,
    titulo: row.titulo,
    resumo: row.resumo,
    objetivo: row.objetivo || '',
    area: row.area as ProjectArea,
    stage: row.stage as ProjectStage,
    health: (row.health as ProjectHealth) || 'no_prazo',
    responsavel: row.responsavel,
    previsao: row.previsao || 'A definir',
    url: row.url || undefined,
    reachScore: Number(row.reach_score) || 5,
    impactScore: Number(row.impact_score) || 3,
    confidenceScore: Number(row.confidence_score) || 80,
    effortScore: Number(row.effort_score) || 3,
    riceScore: Number(row.rice_score) || 4,
    origin: (row.origin as 'interno' | 'sugestao_publica') || 'interno',
    submittedBy: row.submitted_by || undefined,
    milestones: msByProject.get(row.id) ?? [],
    risks: rkByProject.get(row.id) ?? [],
    activities: actByProject.get(row.id) ?? [],
    criadoEm: String(row.criado_em || getTodayISO()),
    atualizadoEm: String(row.atualizado_em || getTodayISO()),
  }));
}

async function listAccessCodesInternal(): Promise<StoredCodeRecord[]> {
  const sb = getSupabaseClient();
  if (!sb) {
    return Array.from(memoryStore.codes.values());
  }
  const { data, error } = await sb.from('portal_access_codes').select('*');
  if (error) {
    console.error('[portalBackend] Falha ao ler portal_access_codes:', error.message);
    return Array.from(memoryStore.codes.values());
  }
  return (data ?? []) as StoredCodeRecord[];
}

async function upsertAccessCodeInternal(
  scope: AccessScope,
  rawCode: string,
  insertOnly = false
): Promise<void> {
  const { hash, salt } = hashAccessCode(rawCode);
  const record: StoredCodeRecord = {
    scope,
    code_hash: hash,
    salt,
    updated_at: new Date().toISOString(),
  };
  const sb = getSupabaseClient();
  if (!sb) {
    if (insertOnly && memoryStore.codes.has(scope)) {
      throw new Error('ALREADY_CLAIMED');
    }
    memoryStore.codes.set(scope, record);
    return;
  }
  const { error } = insertOnly
    ? await sb.from('portal_access_codes').insert(record)
    : await sb.from('portal_access_codes').upsert(record, { onConflict: 'scope' });
  if (error) {
    if (insertOnly && error.code === '23505') {
      throw new Error('ALREADY_CLAIMED');
    }
    throw new Error('Não foi possível salvar o código de acesso no banco de dados.');
  }
}

async function deleteAccessCodeInternal(scope: AccessScope): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) {
    memoryStore.codes.delete(scope);
    return;
  }
  const { error } = await sb.from('portal_access_codes').delete().eq('scope', scope);
  if (error) {
    throw new Error('Não foi possível remover o código de acesso.');
  }
}

async function saveSessionInternal(session: StoredSessionRecord): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) {
    memoryStore.sessions.set(session.token_hash, session);
    return;
  }
  const { error } = await sb
    .from('portal_sessions')
    .upsert(session, { onConflict: 'token_hash' });
  if (error) {
    // Fallback em memória se a tabela ainda não foi criada no Supabase
    memoryStore.sessions.set(session.token_hash, session);
  }
}

async function readSessionInternal(authHeader?: string): Promise<StoredSessionRecord | null> {
  const rawToken = extractBearerToken(authHeader);
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();

  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb
      .from('portal_sessions')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (!error && data) {
      if (new Date(data.expires_at).getTime() <= now) {
        await sb.from('portal_sessions').delete().eq('token_hash', tokenHash);
        return null;
      }
      return data as StoredSessionRecord;
    }
  }

  const mem = memoryStore.sessions.get(tokenHash);
  if (!mem) return null;
  if (new Date(mem.expires_at).getTime() <= now) {
    memoryStore.sessions.delete(tokenHash);
    return null;
  }
  return mem;
}

async function deleteSessionInternal(authHeader?: string): Promise<void> {
  const rawToken = extractBearerToken(authHeader);
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  memoryStore.sessions.delete(tokenHash);
  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('portal_sessions').delete().eq('token_hash', tokenHash);
  }
}

function sessionCanAccessScope(session: StoredSessionRecord | null, scope: AccessScope): boolean {
  if (!session) return false;
  if (session.is_master || session.unlocked_scopes.includes('master')) return true;
  return session.unlocked_scopes.includes(scope);
}

// ============================================================================
// Handlers Públicos (Página Inicial & Caixa Pública de Ideias)
// ============================================================================
export async function handlePublicSummary(): Promise<ApiResult> {
  const projects = await listAllProjectsInternal();
  const summary: PublicPortalSummary = computePublicSummary(projects, getStorageMode());
  return { status: 200, body: summary as unknown as Record<string, unknown> };
}

export async function handleSubmitPublicIdea(
  body: Record<string, unknown>,
  clientIp: string
): Promise<ApiResult> {
  if (!checkRateLimit(`public-idea:${clientIp}`, 8, 15 * 60 * 1000)) {
    return {
      status: 429,
      body: { error: 'Limite temporário de sugestões atingido. Aguarde alguns minutos e tente novamente.' },
    };
  }

  const titulo = String(body?.titulo ?? '').trim();
  const area = String(body?.area ?? '').trim() as ProjectArea;
  const resumo = String(body?.resumo ?? '').trim();
  const objetivo = String(body?.objetivo ?? '').trim();
  const autor = String(body?.autor ?? '').trim() || 'Colaborador BAVGRU';

  if (titulo.length < 4 || titulo.length > 120) {
    return { status: 400, body: { error: 'Informe um título entre 4 e 120 caracteres.' } };
  }
  if (!VALID_AREAS.has(area)) {
    return { status: 400, body: { error: 'Selecione uma área operacional válida.' } };
  }
  if (resumo.length < 12 || resumo.length > 1000) {
    return { status: 400, body: { error: 'Descreva a ideia com pelo menos 12 caracteres.' } };
  }
  if (objetivo.length > 1000 || autor.length > 80) {
    return { status: 400, body: { error: 'Texto excede o tamanho máximo permitido.' } };
  }

  const existing = await listAllProjectsInternal();
  const today = getTodayISO();
  const codigo = generateNextProjectCode(existing);
  const newProject: PortalProject = {
    id: `proj-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    codigo,
    titulo,
    resumo,
    objetivo: objetivo || 'Benefício operacional em avaliação na triagem inicial.',
    area,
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
    submittedBy: autor,
    milestones: [
      {
        id: `ms-${Date.now()}-1`,
        titulo: 'Triagem inicial de viabilidade e alinhamento BAVGRU',
        concluido: false,
      },
    ],
    risks: [],
    activities: [
      {
        id: `act-${Date.now()}-1`,
        tipo: 'criacao',
        autor,
        mensagem: 'Sugestão enviada pela Caixa Pública de Ideias do Portal BAVGRU.',
        paraEstagio: 'ideia',
        criadoEm: today,
      },
    ],
    criadoEm: today,
    atualizadoEm: today,
  };

  const sb = getSupabaseClient();
  if (sb) {
    try {
      await insertProjectSupabase(sb, newProject);
    } catch (err) {
      console.error('[portalBackend] Erro ao salvar ideia pública:', err);
      return { status: 500, body: { error: 'Erro ao registrar sugestão no banco de dados.' } };
    }
  } else {
    memoryStore.projects = [newProject, ...memoryStore.projects];
  }

  return {
    status: 201,
    body: {
      ok: true,
      codigo,
      message: `Sugestão registrada com protocolo ${codigo} na fila de Ideias.`,
    },
  };
}

// ============================================================================
// Autenticação por Código de Seção + Senha Mestra Geral
// ============================================================================
export async function handleAuthStatus(): Promise<ApiResult> {
  const envMaster = getEnvMasterCode();
  const codes = await listAccessCodesInternal();
  const hasStoredMaster = codes.some((c) => c.scope === 'master');
  const configuredScopes: AccessScope[] = codes.map((c) => c.scope);
  if (envMaster && !configuredScopes.includes('master')) {
    configuredScopes.unshift('master');
  }
  if (!configuredScopes.includes('teste')) {
    configuredScopes.push('teste');
  }

  const payload: AuthStatusResponse = {
    masterConfigured: Boolean(envMaster || hasStoredMaster),
    masterFromEnv: Boolean(envMaster),
    storageMode: getStorageMode(),
    configuredScopes,
  };
  return { status: 200, body: payload as unknown as Record<string, unknown> };
}

export async function handleBootstrapMaster(
  body: Record<string, unknown>,
  clientIp: string
): Promise<ApiResult> {
  if (!checkRateLimit(`bootstrap:${clientIp}`, 10, 10 * 60 * 1000)) {
    return { status: 429, body: { error: 'Muitas tentativas. Aguarde alguns minutos.' } };
  }

  if (getEnvMasterCode()) {
    return {
      status: 403,
      body: { error: 'A senha mestra já está definida via variável de ambiente no servidor.' },
    };
  }

  const existingCodes = await listAccessCodesInternal();
  if (existingCodes.some((c) => c.scope === 'master')) {
    return {
      status: 403,
      body: { error: 'A senha mestra inicial já foi configurada.' },
    };
  }

  const masterCode = String(body?.masterCode ?? '').trim();
  if (masterCode.length < 4 || masterCode.length > 64) {
    return {
      status: 400,
      body: { error: 'Defina uma senha mestra entre 4 e 64 caracteres.' },
    };
  }

  try {
    await upsertAccessCodeInternal('master', masterCode, true);
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
      return { status: 403, body: { error: 'A senha mestra inicial já foi configurada.' } };
    }
    throw err;
  }

  // Também aceita códigos opcionais iniciais por seção se o administrador preencher no setup
  const optionalSectionCodes = body?.sectionCodes;
  if (optionalSectionCodes && typeof optionalSectionCodes === 'object') {
    for (const scope of ALL_NON_MASTER_SCOPES) {
      const val = String((optionalSectionCodes as Record<string, unknown>)[scope] ?? '').trim();
      if (val.length >= 4 && val.length <= 64) {
        await upsertAccessCodeInternal(scope, val);
      }
    }
  }

  const rawToken = generateSessionToken();
  const session: StoredSessionRecord = {
    token_hash: hashSessionToken(rawToken),
    unlocked_scopes: [...ALL_MANAGEABLE_SCOPES],
    is_master: true,
    expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  };
  await saveSessionInternal(session);

  return {
    status: 201,
    body: {
      token: rawToken,
      unlockedScopes: session.unlocked_scopes,
      isMaster: true,
    },
  };
}

export async function handleUnlock(
  body: Record<string, unknown>,
  authHeader: string | undefined,
  clientIp: string
): Promise<ApiResult> {
  if (!checkRateLimit(`unlock:${clientIp}`, 25, 10 * 60 * 1000)) {
    return {
      status: 429,
      body: { error: 'Muitas tentativas incorretas. Aguarde alguns minutos para tentar novamente.' },
    };
  }

  const code = String(body?.code ?? '').trim();
  const requestedScopeRaw = String(body?.requestedScope ?? '').trim() as AccessScope | '';

  if (code.length < 4 || code.length > 64) {
    return { status: 400, body: { error: 'Informe um código de acesso válido.' } };
  }

  const envMaster = getEnvMasterCode();
  const storedCodes = await listAccessCodesInternal();

  let matchedMaster = false;
  if (envMaster) {
    matchedMaster = timingSafeStringCompare(code, envMaster);
  } else {
    const masterRow = storedCodes.find((c) => c.scope === 'master');
    if (masterRow) {
      matchedMaster = verifyAccessCode(code, masterRow.code_hash, masterRow.salt);
    }
  }

  const matchedScopes = new Set<AccessScope>();
  if (matchedMaster) {
    for (const sc of ALL_MANAGEABLE_SCOPES) matchedScopes.add(sc);
  } else {
    for (const row of storedCodes) {
      if (row.scope === 'master') continue;
      if (verifyAccessCode(code, row.code_hash, row.salt)) {
        matchedScopes.add(row.scope);
      }
    }

    const hasStoredTeste = storedCodes.some((c) => c.scope === 'teste');
    const envTeste = getEnvTesteCode();
    if (envTeste) {
      if (timingSafeStringCompare(code, envTeste)) {
        matchedScopes.add('teste');
      }
    } else if (
      !hasStoredTeste &&
      verifyAccessCode(code, DEFAULT_TESTE_CODE_RECORD.code_hash, DEFAULT_TESTE_CODE_RECORD.salt)
    ) {
      matchedScopes.add('teste');
    }
  }

  if (matchedScopes.size === 0) {
    return { status: 401, body: { error: 'Código de acesso ou senha mestra incorretos.' } };
  }

  if (
    requestedScopeRaw &&
    ALL_MANAGEABLE_SCOPES.includes(requestedScopeRaw) &&
    !matchedMaster &&
    !matchedScopes.has(requestedScopeRaw)
  ) {
    return {
      status: 403,
      body: {
        error: 'Este código libera outra seção do portal, mas não autoriza acesso a esta etapa.',
      },
    };
  }

  // Soma com os escopos da sessão atual se o token enviado ainda estiver ativo
  const existingSession = await readSessionInternal(authHeader);
  const mergedScopes = new Set<AccessScope>(existingSession?.unlocked_scopes ?? []);
  for (const sc of matchedScopes) mergedScopes.add(sc);
  const isMaster = Boolean(existingSession?.is_master || matchedMaster);
  if (isMaster) {
    for (const sc of ALL_MANAGEABLE_SCOPES) mergedScopes.add(sc);
  }

  const rawToken =
    existingSession && extractBearerToken(authHeader)
      ? extractBearerToken(authHeader)!
      : generateSessionToken();

  const updatedSession: StoredSessionRecord = {
    token_hash: hashSessionToken(rawToken),
    unlocked_scopes: Array.from(mergedScopes),
    is_master: isMaster,
    expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  };

  await saveSessionInternal(updatedSession);

  return {
    status: 200,
    body: {
      token: rawToken,
      unlockedScopes: updatedSession.unlocked_scopes,
      isMaster: updatedSession.is_master,
    },
  };
}

export async function handleLogout(authHeader?: string): Promise<ApiResult> {
  await deleteSessionInternal(authHeader);
  return { status: 200, body: { ok: true } };
}

export async function handleGetAccessCodesAdmin(authHeader?: string): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  if (!session?.is_master) {
    return { status: 403, body: { error: 'Acesso exclusivo da Senha Mestra Geral.' } };
  }
  const codes = await listAccessCodesInternal();
  const envMaster = getEnvMasterCode();
  const map: Record<string, { configured: boolean; updatedAt: string | null; lockedByEnv?: boolean }> =
    {};

  for (const scope of ALL_MANAGEABLE_SCOPES) {
    const row = codes.find((c) => c.scope === scope);
    if (scope === 'master' && envMaster) {
      map[scope] = { configured: true, updatedAt: null, lockedByEnv: true };
    } else {
      map[scope] = { configured: Boolean(row), updatedAt: row?.updated_at ?? null };
    }
  }

  return {
    status: 200,
    body: {
      scopes: map,
      storageMode: getStorageMode(),
      masterFromEnv: Boolean(envMaster),
    },
  };
}

export async function handleUpsertAccessCodeAdmin(
  authHeader: string | undefined,
  body: Record<string, unknown>
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  if (!session?.is_master) {
    return { status: 403, body: { error: 'Acesso exclusivo da Senha Mestra Geral.' } };
  }

  const scope = String(body?.scope ?? '').trim() as AccessScope;
  const code = String(body?.code ?? '').trim();

  if (!ALL_MANAGEABLE_SCOPES.includes(scope)) {
    return { status: 400, body: { error: 'Escopo de acesso inválido.' } };
  }
  if (scope === 'master' && getEnvMasterCode()) {
    return {
      status: 400,
      body: {
        error:
          'A Senha Mestra está controlada pela variável de ambiente PORTAL_MASTER_CODE no servidor.',
      },
    };
  }
  if (code.length < 4 || code.length > 64) {
    return { status: 400, body: { error: 'O código deve ter entre 4 e 64 caracteres.' } };
  }

  await upsertAccessCodeInternal(scope, code);
  return { status: 200, body: { ok: true, scope } };
}

export async function handleDeleteAccessCodeAdmin(
  authHeader: string | undefined,
  scopeParam: string
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  if (!session?.is_master) {
    return { status: 403, body: { error: 'Acesso exclusivo da Senha Mestra Geral.' } };
  }
  const scope = scopeParam as AccessScope;
  if (!ALL_NON_MASTER_SCOPES.includes(scope)) {
    return { status: 400, body: { error: 'Apenas códigos individuais de seção podem ser removidos.' } };
  }
  await deleteAccessCodeInternal(scope);
  return { status: 200, body: { ok: true, scope } };
}

// ============================================================================
// Handlers Protegidos de Projetos, Marcos, Riscos, Diário e Analytics
// ============================================================================
export async function handleListProjects(authHeader?: string): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  if (!session) {
    return { status: 401, body: { error: 'Sessão não autenticada. Informe o código de acesso.' } };
  }

  const allProjects = await listAllProjectsInternal();
  const visible = session.is_master
    ? allProjects
    : allProjects.filter((p) => session.unlocked_scopes.includes(p.stage));

  return {
    status: 200,
    body: {
      projects: visible,
      unlockedScopes: session.unlocked_scopes,
      isMaster: session.is_master,
    },
  };
}

export async function handleAnalyticsOverview(authHeader?: string): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  if (!sessionCanAccessScope(session, 'dashboard')) {
    return {
      status: 403,
      body: { error: 'O Dashboard Executivo requer código do Dashboard ou Senha Mestra.' },
    };
  }

  const allProjects = await listAllProjectsInternal();
  const overview = computeAnalyticsOverview(allProjects);
  return { status: 200, body: overview as unknown as Record<string, unknown> };
}

export async function handleCreateProject(
  authHeader: string | undefined,
  body: Record<string, unknown>
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  if (!session) {
    return { status: 401, body: { error: 'Sessão não autenticada.' } };
  }

  const stage = String(body?.stage ?? 'ideia').trim() as ProjectStage;
  if (!VALID_STAGES.has(stage)) {
    return { status: 400, body: { error: 'Estágio inválido.' } };
  }
  if (!sessionCanAccessScope(session, stage)) {
    return { status: 403, body: { error: 'Sem permissão para criar itens neste estágio.' } };
  }

  const existing = await listAllProjectsInternal();
  const codigo = String(body?.codigo ?? '').trim().toUpperCase() || generateNextProjectCode(existing);
  const titulo = String(body?.titulo ?? '').trim();
  const resumo = String(body?.resumo ?? '').trim();
  const objetivo = String(body?.objetivo ?? '').trim();
  const area = String(body?.area ?? '').trim() as ProjectArea;
  const health = (String(body?.health ?? 'no_prazo').trim() as ProjectHealth) || 'no_prazo';
  const responsavel = String(body?.responsavel ?? '').trim();
  const previsao = String(body?.previsao ?? '').trim() || 'A definir';
  const url = String(body?.url ?? '').trim();

  if (existing.some((p) => p.codigo.toUpperCase() === codigo)) {
    return { status: 409, body: { error: `O código ${codigo} já está cadastrado.` } };
  }
  if (titulo.length < 3 || resumo.length < 10 || responsavel.length < 2) {
    return { status: 400, body: { error: 'Preencha código, título, resumo e responsável válidos.' } };
  }
  if (!VALID_AREAS.has(area) || !VALID_HEALTH.has(health)) {
    return { status: 400, body: { error: 'Área operacional ou status de saúde inválido.' } };
  }
  if (!isValidOptionalUrl(url)) {
    return { status: 400, body: { error: 'Informe uma URL válida (http:// ou https://).' } };
  }

  const reachScore = Math.min(10, Math.max(1, Number(body?.reachScore) || 5));
  const impactScore = Math.min(5, Math.max(1, Number(body?.impactScore) || 3));
  const confidenceScore = Math.min(100, Math.max(20, Number(body?.confidenceScore) || 80));
  const effortScore = Math.min(5, Math.max(1, Number(body?.effortScore) || 3));
  const riceScore = calculateRiceScore(reachScore, impactScore, confidenceScore, effortScore);

  const rawMilestones = Array.isArray(body?.milestones) ? body.milestones : [];
  const milestones: ProjectMilestone[] = rawMilestones
    .map((m, idx) => ({
      id: `ms-${Date.now()}-${idx + 1}`,
      titulo: String((m as { titulo?: string })?.titulo ?? '').trim(),
      concluido: Boolean((m as { concluido?: boolean })?.concluido),
    }))
    .filter((m) => m.titulo.length > 0);

  const today = getTodayISO();
  const newProject: PortalProject = {
    id: `proj-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    codigo,
    titulo,
    resumo,
    objetivo,
    area,
    stage,
    health,
    responsavel,
    previsao,
    url: url || undefined,
    reachScore,
    impactScore,
    confidenceScore,
    effortScore,
    riceScore,
    origin: 'interno',
    milestones,
    risks: [],
    activities: [
      {
        id: `act-${Date.now()}-1`,
        tipo: 'criacao',
        autor: session.is_master ? 'Coordenação BAVGRU' : responsavel,
        mensagem: `Item criado diretamente no estágio ${PROJECT_STAGE_LABELS[stage]}.`,
        paraEstagio: stage,
        criadoEm: today,
      },
    ],
    criadoEm: today,
    atualizadoEm: today,
  };

  const sb = getSupabaseClient();
  if (sb) {
    await insertProjectSupabase(sb, newProject);
  } else {
    memoryStore.projects = [newProject, ...memoryStore.projects];
  }

  return { status: 201, body: { project: newProject } };
}

export async function handleUpdateProject(
  authHeader: string | undefined,
  projectId: string,
  body: Record<string, unknown>
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  if (!session) {
    return { status: 401, body: { error: 'Sessão não autenticada.' } };
  }

  const allProjects = await listAllProjectsInternal();
  const existing = allProjects.find((p) => p.id === projectId);
  if (!existing) {
    return { status: 404, body: { error: 'Item não encontrado.' } };
  }

  if (!sessionCanAccessScope(session, existing.stage)) {
    return { status: 403, body: { error: 'Sem permissão para editar itens desta seção.' } };
  }

  const nextStage = (
    body?.stage ? String(body.stage).trim() : existing.stage
  ) as ProjectStage;
  if (!VALID_STAGES.has(nextStage)) {
    return { status: 400, body: { error: 'Estágio inválido.' } };
  }
  if (nextStage !== existing.stage && !sessionCanAccessScope(session, nextStage)) {
    return {
      status: 403,
      body: {
        error: `Para mover para ${PROJECT_STAGE_LABELS[nextStage]}, libere essa seção ou utilize a Senha Mestra.`,
      },
    };
  }

  const nextCodigo = body?.codigo
    ? String(body.codigo).trim().toUpperCase()
    : existing.codigo;
  if (allProjects.some((p) => p.id !== projectId && p.codigo.toUpperCase() === nextCodigo)) {
    return { status: 409, body: { error: `O código ${nextCodigo} já está em uso.` } };
  }

  const nextUrl = body?.url !== undefined ? String(body.url).trim() : existing.url || '';
  if (!isValidOptionalUrl(nextUrl)) {
    return { status: 400, body: { error: 'Informe uma URL válida (http:// ou https://).' } };
  }

  const nextArea = (body?.area ? String(body.area).trim() : existing.area) as ProjectArea;
  const nextHealth = (body?.health ? String(body.health).trim() : existing.health) as ProjectHealth;
  if (!VALID_AREAS.has(nextArea) || !VALID_HEALTH.has(nextHealth)) {
    return { status: 400, body: { error: 'Área operacional ou status de saúde inválido.' } };
  }

  const reachScore =
    body?.reachScore !== undefined
      ? Math.min(10, Math.max(1, Number(body.reachScore) || 5))
      : existing.reachScore;
  const impactScore =
    body?.impactScore !== undefined
      ? Math.min(5, Math.max(1, Number(body.impactScore) || 3))
      : existing.impactScore;
  const confidenceScore =
    body?.confidenceScore !== undefined
      ? Math.min(100, Math.max(20, Number(body.confidenceScore) || 80))
      : existing.confidenceScore;
  const effortScore =
    body?.effortScore !== undefined
      ? Math.min(5, Math.max(1, Number(body.effortScore) || 3))
      : existing.effortScore;
  const riceScore = calculateRiceScore(reachScore, impactScore, confidenceScore, effortScore);

  const today = getTodayISO();
  let stageTransitionLog: ProjectActivityLog | null = null;
  if (nextStage !== existing.stage) {
    stageTransitionLog = {
      id: `act-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      tipo: 'mudanca_estagio',
      autor: session.is_master ? 'Coordenação BAVGRU' : existing.responsavel,
      mensagem: `Movido de ${PROJECT_STAGE_LABELS[existing.stage]} para ${PROJECT_STAGE_LABELS[nextStage]}.`,
      deEstagio: existing.stage,
      paraEstagio: nextStage,
      criadoEm: today,
    };
  }

  const nextTitulo =
    body?.titulo !== undefined ? String(body.titulo).trim() : existing.titulo;
  const nextResumo =
    body?.resumo !== undefined ? String(body.resumo).trim() : existing.resumo;
  const nextResponsavel =
    body?.responsavel !== undefined ? String(body.responsavel).trim() : existing.responsavel;
  if (nextTitulo.length < 3 || nextResumo.length < 10 || nextResponsavel.length < 2) {
    return { status: 400, body: { error: 'Título, resumo e responsável precisam estar preenchidos.' } };
  }

  const updated: PortalProject = {
    ...existing,
    codigo: nextCodigo,
    titulo: nextTitulo,
    resumo: nextResumo,
    objetivo: body?.objetivo !== undefined ? String(body.objetivo).trim().slice(0, 1500) : existing.objetivo,
    area: nextArea,
    stage: nextStage,
    health: nextHealth,
    responsavel: nextResponsavel,
    previsao: body?.previsao !== undefined ? String(body.previsao).trim().slice(0, 80) : existing.previsao,
    url: nextUrl || undefined,
    reachScore,
    impactScore,
    confidenceScore,
    effortScore,
    riceScore,
    activities: stageTransitionLog
      ? [stageTransitionLog, ...existing.activities]
      : existing.activities,
    atualizadoEm: today,
  };

  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb
      .from('portal_projects')
      .update({
        codigo: updated.codigo,
        titulo: updated.titulo,
        resumo: updated.resumo,
        objetivo: updated.objetivo,
        area: updated.area,
        stage: updated.stage,
        health: updated.health,
        responsavel: updated.responsavel,
        previsao: updated.previsao,
        url: updated.url ?? null,
        reach_score: updated.reachScore,
        impact_score: updated.impactScore,
        confidence_score: updated.confidenceScore,
        effort_score: updated.effortScore,
        rice_score: updated.riceScore,
        atualizado_em: today,
        updated_at: new Date().toISOString(),
      })
      .eq('id', projectId);
    if (error) {
      return { status: 500, body: { error: 'Erro ao atualizar projeto no Supabase.' } };
    }
    if (stageTransitionLog) {
      await sb.from('project_activity_logs').insert({
        id: stageTransitionLog.id,
        project_id: projectId,
        tipo: stageTransitionLog.tipo,
        autor: stageTransitionLog.autor,
        mensagem: stageTransitionLog.mensagem,
        de_estagio: stageTransitionLog.deEstagio ?? null,
        para_estagio: stageTransitionLog.paraEstagio ?? null,
        criado_em: stageTransitionLog.criadoEm,
      });
    }
  } else {
    memoryStore.projects = memoryStore.projects.map((p) => (p.id === projectId ? updated : p));
  }

  return { status: 200, body: { project: updated } };
}

export async function handleDeleteProject(
  authHeader: string | undefined,
  projectId: string
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  if (!session?.is_master) {
    return { status: 403, body: { error: 'A exclusão definitiva requer acesso com Senha Mestra.' } };
  }

  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from('portal_projects').delete().eq('id', projectId);
    if (error) {
      return { status: 500, body: { error: 'Erro ao remover item no Supabase.' } };
    }
  } else {
    memoryStore.projects = memoryStore.projects.filter((p) => p.id !== projectId);
  }

  return { status: 200, body: { ok: true } };
}

// ============================================================================
// Sub-recursos: Marcos, Riscos e Diário de Atividades
// ============================================================================
export async function handleAddMilestone(
  authHeader: string | undefined,
  projectId: string,
  body: Record<string, unknown>
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  const allProjects = await listAllProjectsInternal();
  const project = allProjects.find((p) => p.id === projectId);
  if (!project) return { status: 404, body: { error: 'Item não encontrado.' } };
  if (!sessionCanAccessScope(session, project.stage)) {
    return { status: 403, body: { error: 'Sem permissão nesta seção.' } };
  }

  const titulo = String(body?.titulo ?? '').trim();
  if (titulo.length < 2 || titulo.length > 180) {
    return { status: 400, body: { error: 'Informe um título válido para a entrega.' } };
  }

  const today = getTodayISO();
  const newMs: ProjectMilestone = {
    id: `ms-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    titulo,
    concluido: false,
  };

  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('project_milestones').insert({
      id: newMs.id,
      project_id: projectId,
      titulo: newMs.titulo,
      concluido: false,
      position: project.milestones.length,
    });
    await sb.from('portal_projects').update({ atualizado_em: today }).eq('id', projectId);
  } else {
    memoryStore.projects = memoryStore.projects.map((p) =>
      p.id === projectId
        ? { ...p, milestones: [...p.milestones, newMs], atualizadoEm: today }
        : p
    );
  }

  const refreshed = (await listAllProjectsInternal()).find((p) => p.id === projectId);
  return { status: 201, body: { project: refreshed } };
}

export async function handleToggleMilestone(
  authHeader: string | undefined,
  projectId: string,
  milestoneId: string
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  const allProjects = await listAllProjectsInternal();
  const project = allProjects.find((p) => p.id === projectId);
  if (!project) return { status: 404, body: { error: 'Item não encontrado.' } };
  if (!sessionCanAccessScope(session, project.stage)) {
    return { status: 403, body: { error: 'Sem permissão nesta seção.' } };
  }

  const target = project.milestones.find((m) => m.id === milestoneId);
  if (!target) return { status: 404, body: { error: 'Entrega não encontrada.' } };

  const nextDone = !target.concluido;
  const today = getTodayISO();

  const sb = getSupabaseClient();
  if (sb) {
    await sb
      .from('project_milestones')
      .update({ concluido: nextDone })
      .eq('id', milestoneId)
      .eq('project_id', projectId);
    await sb.from('portal_projects').update({ atualizado_em: today }).eq('id', projectId);
  } else {
    memoryStore.projects = memoryStore.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            milestones: p.milestones.map((m) =>
              m.id === milestoneId ? { ...m, concluido: nextDone } : m
            ),
            atualizadoEm: today,
          }
        : p
    );
  }

  const refreshed = (await listAllProjectsInternal()).find((p) => p.id === projectId);
  return { status: 200, body: { project: refreshed } };
}

export async function handleDeleteMilestone(
  authHeader: string | undefined,
  projectId: string,
  milestoneId: string
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  const allProjects = await listAllProjectsInternal();
  const project = allProjects.find((p) => p.id === projectId);
  if (!project) return { status: 404, body: { error: 'Item não encontrado.' } };
  if (!sessionCanAccessScope(session, project.stage)) {
    return { status: 403, body: { error: 'Sem permissão nesta seção.' } };
  }

  const today = getTodayISO();
  const sb = getSupabaseClient();
  if (sb) {
    await sb
      .from('project_milestones')
      .delete()
      .eq('id', milestoneId)
      .eq('project_id', projectId);
    await sb.from('portal_projects').update({ atualizado_em: today }).eq('id', projectId);
  } else {
    memoryStore.projects = memoryStore.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            milestones: p.milestones.filter((m) => m.id !== milestoneId),
            atualizadoEm: today,
          }
        : p
    );
  }

  const refreshed = (await listAllProjectsInternal()).find((p) => p.id === projectId);
  return { status: 200, body: { project: refreshed } };
}

export async function handleAddRisk(
  authHeader: string | undefined,
  projectId: string,
  body: Record<string, unknown>
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  const allProjects = await listAllProjectsInternal();
  const project = allProjects.find((p) => p.id === projectId);
  if (!project) return { status: 404, body: { error: 'Item não encontrado.' } };
  if (!sessionCanAccessScope(session, project.stage)) {
    return { status: 403, body: { error: 'Sem permissão nesta seção.' } };
  }

  const titulo = String(body?.titulo ?? '').trim();
  const severidade = (String(body?.severidade ?? 'media').trim() as RiskSeverity) || 'media';
  const mitigacao = String(body?.mitigacao ?? '').trim().slice(0, 600);

  if (titulo.length < 4 || titulo.length > 200) {
    return { status: 400, body: { error: 'Descreva o risco ou bloqueio (mínimo 4 caracteres).' } };
  }
  if (!VALID_SEVERITY.has(severidade)) {
    return { status: 400, body: { error: 'Severidade inválida.' } };
  }

  const today = getTodayISO();
  const newRisk: ProjectRisk = {
    id: `rk-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    titulo,
    severidade,
    mitigacao: mitigacao || 'Plano de mitigação em definição.',
    status: 'aberto',
    criadoEm: today,
  };
  const logEntry: ProjectActivityLog = {
    id: `act-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    tipo: 'risco',
    autor: session?.is_master ? 'Coordenação BAVGRU' : project.responsavel,
    mensagem: `Novo risco (${severidade}): ${titulo}`,
    criadoEm: today,
  };

  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('project_risks').insert({
      id: newRisk.id,
      project_id: projectId,
      titulo: newRisk.titulo,
      severidade: newRisk.severidade,
      mitigacao: newRisk.mitigacao,
      status: newRisk.status,
      criado_em: newRisk.criadoEm,
    });
    await sb.from('project_activity_logs').insert({
      id: logEntry.id,
      project_id: projectId,
      tipo: logEntry.tipo,
      autor: logEntry.autor,
      mensagem: logEntry.mensagem,
      criado_em: logEntry.criadoEm,
    });
    await sb.from('portal_projects').update({ atualizado_em: today }).eq('id', projectId);
  } else {
    memoryStore.projects = memoryStore.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            risks: [newRisk, ...p.risks],
            activities: [logEntry, ...p.activities],
            atualizadoEm: today,
          }
        : p
    );
  }

  const refreshed = (await listAllProjectsInternal()).find((p) => p.id === projectId);
  return { status: 201, body: { project: refreshed } };
}

export async function handleToggleRiskStatus(
  authHeader: string | undefined,
  projectId: string,
  riskId: string
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  const allProjects = await listAllProjectsInternal();
  const project = allProjects.find((p) => p.id === projectId);
  if (!project) return { status: 404, body: { error: 'Item não encontrado.' } };
  if (!sessionCanAccessScope(session, project.stage)) {
    return { status: 403, body: { error: 'Sem permissão nesta seção.' } };
  }

  const target = project.risks.find((r) => r.id === riskId);
  if (!target) return { status: 404, body: { error: 'Risco não encontrado.' } };

  const nextStatus: RiskStatus = target.status === 'aberto' ? 'mitigado' : 'aberto';
  if (!VALID_RISK_STATUS.has(nextStatus)) {
    return { status: 400, body: { error: 'Status de risco inválido.' } };
  }

  const today = getTodayISO();
  const sb = getSupabaseClient();
  if (sb) {
    await sb
      .from('project_risks')
      .update({ status: nextStatus })
      .eq('id', riskId)
      .eq('project_id', projectId);
    await sb.from('portal_projects').update({ atualizado_em: today }).eq('id', projectId);
  } else {
    memoryStore.projects = memoryStore.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            risks: p.risks.map((r) => (r.id === riskId ? { ...r, status: nextStatus } : r)),
            atualizadoEm: today,
          }
        : p
    );
  }

  const refreshed = (await listAllProjectsInternal()).find((p) => p.id === projectId);
  return { status: 200, body: { project: refreshed } };
}

export async function handleDeleteRisk(
  authHeader: string | undefined,
  projectId: string,
  riskId: string
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  const allProjects = await listAllProjectsInternal();
  const project = allProjects.find((p) => p.id === projectId);
  if (!project) return { status: 404, body: { error: 'Item não encontrado.' } };
  if (!sessionCanAccessScope(session, project.stage)) {
    return { status: 403, body: { error: 'Sem permissão nesta seção.' } };
  }

  const today = getTodayISO();
  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('project_risks').delete().eq('id', riskId).eq('project_id', projectId);
    await sb.from('portal_projects').update({ atualizado_em: today }).eq('id', projectId);
  } else {
    memoryStore.projects = memoryStore.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            risks: p.risks.filter((r) => r.id !== riskId),
            atualizadoEm: today,
          }
        : p
    );
  }

  const refreshed = (await listAllProjectsInternal()).find((p) => p.id === projectId);
  return { status: 200, body: { project: refreshed } };
}

export async function handleAddActivityLog(
  authHeader: string | undefined,
  projectId: string,
  body: Record<string, unknown>
): Promise<ApiResult> {
  const session = await readSessionInternal(authHeader);
  const allProjects = await listAllProjectsInternal();
  const project = allProjects.find((p) => p.id === projectId);
  if (!project) return { status: 404, body: { error: 'Item não encontrado.' } };
  if (!sessionCanAccessScope(session, project.stage)) {
    return { status: 403, body: { error: 'Sem permissão nesta seção.' } };
  }

  const mensagem = String(body?.mensagem ?? '').trim();
  const autor = (
    String(body?.autor ?? '').trim() ||
    (session?.is_master ? 'Coordenação BAVGRU' : project.responsavel)
  ).slice(0, 80);
  if (mensagem.length < 3 || mensagem.length > 600) {
    return { status: 400, body: { error: 'Escreva uma atualização entre 3 e 600 caracteres.' } };
  }

  const today = getTodayISO();
  const entry: ProjectActivityLog = {
    id: `act-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    tipo: 'comentario',
    autor,
    mensagem,
    criadoEm: today,
  };

  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('project_activity_logs').insert({
      id: entry.id,
      project_id: projectId,
      tipo: entry.tipo,
      autor: entry.autor,
      mensagem: entry.mensagem,
      criado_em: entry.criadoEm,
    });
    await sb.from('portal_projects').update({ atualizado_em: today }).eq('id', projectId);
  } else {
    memoryStore.projects = memoryStore.projects.map((p) =>
      p.id === projectId
        ? { ...p, activities: [entry, ...p.activities], atualizadoEm: today }
        : p
    );
  }

  const refreshed = (await listAllProjectsInternal()).find((p) => p.id === projectId);
  return { status: 201, body: { project: refreshed } };
}
