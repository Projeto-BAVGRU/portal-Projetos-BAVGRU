-- ============================================================================
-- Portal de Gestão de Projetos e Inovação BAVGRU — Schema Supabase (PostgreSQL)
-- Execute este script uma única vez no SQL Editor do seu projeto Supabase.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Tabela principal unificada do funil (Ideias -> Operação)
create table if not exists public.portal_projects (
  id text primary key,
  codigo text not null unique,
  titulo text not null,
  resumo text not null,
  objetivo text not null default '',
  area text not null,
  stage text not null check (stage in ('ideia', 'planejamento', 'desenvolvimento', 'teste', 'operacao')),
  health text not null default 'no_prazo' check (health in ('no_prazo', 'atencao', 'atrasado')),
  responsavel text not null,
  previsao text not null default 'A definir',
  url text,
  reach_score integer not null default 5 check (reach_score between 1 and 10),
  impact_score integer not null default 3 check (impact_score between 1 and 5),
  confidence_score integer not null default 80 check (confidence_score between 20 and 100),
  effort_score integer not null default 3 check (effort_score between 1 and 5),
  rice_score numeric(8, 2) not null default 4.0,
  origin text not null default 'interno' check (origin in ('interno', 'sugestao_publica')),
  submitted_by text,
  criado_em date not null default current_date,
  atualizado_em date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_portal_projects_stage on public.portal_projects (stage);
create index if not exists idx_portal_projects_area on public.portal_projects (area);
create index if not exists idx_portal_projects_rice on public.portal_projects (rice_score desc);

-- 2. Entregas e Marcos por Projeto
create table if not exists public.project_milestones (
  id text primary key,
  project_id text not null references public.portal_projects(id) on delete cascade,
  titulo text not null,
  concluido boolean not null default false,
  prazo text,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_milestones_project on public.project_milestones (project_id, position);

-- 3. Riscos e Bloqueios por Projeto
create table if not exists public.project_risks (
  id text primary key,
  project_id text not null references public.portal_projects(id) on delete cascade,
  titulo text not null,
  severidade text not null default 'media' check (severidade in ('baixa', 'media', 'alta')),
  mitigacao text not null default '',
  status text not null default 'aberto' check (status in ('aberto', 'mitigado')),
  criado_em date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_risks_project on public.project_risks (project_id);

-- 4. Diário de Atualizações e Histórico de Transições (alimenta gráficos de evolução)
create table if not exists public.project_activity_logs (
  id text primary key,
  project_id text not null references public.portal_projects(id) on delete cascade,
  tipo text not null check (tipo in ('criacao', 'mudanca_estagio', 'comentario', 'risco', 'marco')),
  autor text not null default 'Equipe BAVGRU',
  mensagem text not null,
  de_estagio text check (de_estagio in ('ideia', 'planejamento', 'desenvolvimento', 'teste', 'operacao')),
  para_estagio text check (para_estagio in ('ideia', 'planejamento', 'desenvolvimento', 'teste', 'operacao')),
  criado_em date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_activity_logs_project on public.project_activity_logs (project_id, created_at desc);
create index if not exists idx_project_activity_logs_date on public.project_activity_logs (criado_em);

-- 5. Códigos de Acesso por Seção e Senha Mestra (somente hash scrypt + salt)
create table if not exists public.portal_access_codes (
  scope text primary key check (scope in ('master', 'ideia', 'planejamento', 'desenvolvimento', 'teste', 'operacao', 'dashboard')),
  code_hash text not null,
  salt text not null,
  updated_at timestamptz not null default now()
);

-- 6. Sessões Temporárias do Portal (Bearer Token com escopos liberados)
create table if not exists public.portal_sessions (
  token_hash text primary key,
  unlocked_scopes text[] not null default '{}',
  is_master boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_portal_sessions_expires on public.portal_sessions (expires_at);

-- Habilita Row Level Security (acesso feito exclusivamente pelo backend via Service Role Key)
alter table public.portal_projects enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_risks enable row level security;
alter table public.project_activity_logs enable row level security;
alter table public.portal_access_codes enable row level security;
alter table public.portal_sessions enable row level security;
