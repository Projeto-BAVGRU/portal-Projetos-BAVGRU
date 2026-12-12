import type {
  AccessScope,
  AnalyticsOverview,
  MonthlyEvolutionPoint,
  PortalProject,
  ProjectArea,
  ProjectDraftInput,
  ProjectFilterState,
  ProjectHealth,
  ProjectMilestone,
  ProjectStage,
  ProjectValidationErrors,
  PublicPortalSummary,
  RiskSeverity,
} from '../types/portal';

export const LIVRO_DIGITAL_URL = 'https://livrodigital2.bavgru.com.br/';

export const PROJECT_AREAS: ProjectArea[] = [
  'Gestão & Turno',
  'Operações de Pátio',
  'Segurança & SSMA',
  'Frota & Manutenção',
  'Qualidade & Combustível',
];

export const PROJECT_STAGE_ORDER: ProjectStage[] = [
  'ideia',
  'planejamento',
  'desenvolvimento',
  'teste',
  'operacao',
];

export const PROJECT_STAGE_LABELS: Record<ProjectStage, string> = {
  ideia: 'Ideias',
  planejamento: 'Em Planejamento',
  desenvolvimento: 'Em Desenvolvimento',
  teste: 'Em Teste',
  operacao: 'Em Operação',
};

export const PROJECT_STAGE_UNIT_LABELS: Record<ProjectStage, { singular: string; plural: string }> = {
  ideia: { singular: 'ideia', plural: 'ideias' },
  planejamento: { singular: 'projeto', plural: 'projetos' },
  desenvolvimento: { singular: 'projeto', plural: 'projetos' },
  teste: { singular: 'piloto', plural: 'pilotos' },
  operacao: { singular: 'sistema', plural: 'sistemas' },
};

export const PROJECT_STAGE_CAPTIONS: Record<ProjectStage, string> = {
  ideia: 'Propostas e oportunidades em triagem',
  planejamento: 'Escopo, prioridade e cronograma',
  desenvolvimento: 'Construção técnica em andamento',
  teste: 'Validação assistida em campo',
  operacao: 'Sistemas ativos na rotina da base',
};

export const PROJECT_HEALTH_LABELS: Record<ProjectHealth, string> = {
  no_prazo: 'No Prazo',
  atencao: 'Atenção',
  atrasado: 'Atrasado',
};

export const RISK_SEVERITY_LABELS: Record<RiskSeverity, string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

export const ACCESS_SCOPE_LABELS: Record<AccessScope, string> = {
  master: 'Senha Mestra Geral',
  ideia: 'Seção: Ideias',
  planejamento: 'Seção: Em Planejamento',
  desenvolvimento: 'Seção: Em Desenvolvimento',
  teste: 'Seção: Em Teste',
  operacao: 'Seção: Em Operação',
  dashboard: 'Dashboard Executivo & Matriz',
};

export function calculateRiceScore(
  reach: number,
  impact: number,
  confidencePct: number,
  effort: number
): number {
  const safeReach = Math.min(10, Math.max(1, Number.isFinite(reach) ? reach : 1));
  const safeImpact = Math.min(5, Math.max(1, Number.isFinite(impact) ? impact : 1));
  const safeConfidence = Math.min(
    100,
    Math.max(20, Number.isFinite(confidencePct) ? confidencePct : 50)
  );
  const safeEffort = Math.min(5, Math.max(1, Number.isFinite(effort) ? effort : 1));
  const raw = (safeReach * safeImpact * (safeConfidence / 100)) / safeEffort;
  return Math.round(raw * 10) / 10;
}

export function getNextStage(stage: ProjectStage): ProjectStage | null {
  const index = PROJECT_STAGE_ORDER.indexOf(stage);
  if (index < 0 || index >= PROJECT_STAGE_ORDER.length - 1) return null;
  return PROJECT_STAGE_ORDER[index + 1];
}

export function getImpactEffortQuadrant(
  impactScore: number,
  effortScore: number
): { id: 'quick_win' | 'strategic' | 'fill_in' | 'reconsider'; label: string } {
  const highImpact = impactScore >= 3.5 || impactScore >= 4;
  const lowEffort = effortScore <= 2.5 || effortScore <= 2;
  if (highImpact && lowEffort) {
    return { id: 'quick_win', label: 'Ganho Rápido' };
  }
  if (highImpact && !lowEffort) {
    return { id: 'strategic', label: 'Aposta Estratégica' };
  }
  if (!highImpact && lowEffort) {
    return { id: 'fill_in', label: 'Melhoria Pontual' };
  }
  return { id: 'reconsider', label: 'Reavaliar Escopo' };
}

export function formatStageCountText(stage: ProjectStage, count: number): string {
  const units = PROJECT_STAGE_UNIT_LABELS[stage];
  return `${count} ${count === 1 ? units.singular : units.plural}`;
}

export const DEFAULT_BAVGRU_PROJECTS: PortalProject[] = [
  {
    id: 'proj-bav-001',
    codigo: 'BAV-001',
    titulo: 'Livro de Ocorrência Digital',
    resumo:
      'Padronização do relatório de turno com registro de efetivo, PTs, segurança, frotas, ocorrências e exportação em PDF timbrado A4.',
    objetivo:
      'Substituir registros manuais dispersos por um fluxo digital auditável com impressão oficial e compartilhamento imediato na passagem de turno.',
    area: 'Gestão & Turno',
    stage: 'teste',
    health: 'no_prazo',
    responsavel: 'Supervisão & Líderes de Turno GRU',
    previsao: 'Piloto em campo',
    url: LIVRO_DIGITAL_URL,
    reachScore: 10,
    impactScore: 5,
    confidenceScore: 100,
    effortScore: 3,
    riceScore: calculateRiceScore(10, 5, 100, 3),
    origin: 'interno',
    milestones: [
      { id: 'm-101', titulo: 'Formulário estruturado por seções operacionais', concluido: true },
      { id: 'm-102', titulo: 'Exportação de folha oficial A4 em PDF e impressão', concluido: true },
      { id: 'm-103', titulo: 'Anexo fotográfico com legenda e visualização ampliada', concluido: true },
      { id: 'm-104', titulo: 'Validação assistida com todos os turnos da base', concluido: false },
    ],
    risks: [
      {
        id: 'r-101',
        titulo: 'Oscilação de conectividade na troca de turno do pátio remoto',
        severidade: 'baixa',
        mitigacao: 'Rascunho automático no navegador com reenvio imediato ao restabelecer rede.',
        status: 'mitigado',
        criadoEm: '2026-10-14',
      },
    ],
    activities: [
      {
        id: 'a-101',
        tipo: 'criacao',
        autor: 'Coordenação BAVGRU',
        mensagem: 'Iniciativa estruturada para digitalizar a passagem de turno.',
        paraEstagio: 'planejamento',
        criadoEm: '2026-07-12',
      },
      {
        id: 'a-102',
        tipo: 'mudanca_estagio',
        autor: 'Coordenação BAVGRU',
        mensagem: 'Piloto liberado para validação em campo no domínio livrodigital2.bavgru.com.br.',
        deEstagio: 'desenvolvimento',
        paraEstagio: 'teste',
        criadoEm: '2026-10-20',
      },
    ],
    criadoEm: '2026-07-12',
    atualizadoEm: '2026-12-10',
  },
  {
    id: 'proj-bav-002',
    codigo: 'BAV-002',
    titulo: 'Painel de Disponibilidade de Frota CTA',
    resumo:
      'Acompanhamento em tempo real de caminhões tanque abastecedores (CTAs), servicers de hidrante, frotas em manutenção e hibernação.',
    objetivo:
      'Dar visibilidade rápida à disponibilidade operacional dos equipamentos de abastecimento em cada turno e reduzir tempo de parada não planejada.',
    area: 'Frota & Manutenção',
    stage: 'desenvolvimento',
    health: 'no_prazo',
    responsavel: 'Manutenção & Coordenação de Frota',
    previsao: 'Q1 2027',
    reachScore: 9,
    impactScore: 5,
    confidenceScore: 85,
    effortScore: 3,
    riceScore: calculateRiceScore(9, 5, 85, 3),
    origin: 'interno',
    milestones: [
      { id: 'm-201', titulo: 'Mapeamento do parque de CTAs e servicers GRU', concluido: true },
      { id: 'm-202', titulo: 'Fluxo de abertura e liberação de ordem de serviço', concluido: true },
      { id: 'm-203', titulo: 'Indicadores de disponibilidade por turno', concluido: true },
      { id: 'm-204', titulo: 'Validação assistida com a equipe de oficina', concluido: false },
    ],
    risks: [
      {
        id: 'r-201',
        titulo: 'Divergência de códigos de patrimônio entre oficina e operação',
        severidade: 'media',
        mitigacao: 'Planilha de de-para revisada semanalmente com o encarregado da oficina.',
        status: 'aberto',
        criadoEm: '2026-11-18',
      },
    ],
    activities: [
      {
        id: 'a-201',
        tipo: 'criacao',
        autor: 'Coordenação de Frota',
        mensagem: 'Projeto priorizado para controlar paradas preventivas e corretivas.',
        paraEstagio: 'planejamento',
        criadoEm: '2026-08-15',
      },
      {
        id: 'a-202',
        tipo: 'mudanca_estagio',
        autor: 'Coordenação de Frota',
        mensagem: 'Sprint de construção do painel de status por equipamento iniciada.',
        deEstagio: 'planejamento',
        paraEstagio: 'desenvolvimento',
        criadoEm: '2026-10-08',
      },
    ],
    criadoEm: '2026-08-15',
    atualizadoEm: '2026-12-09',
  },
  {
    id: 'proj-bav-003',
    codigo: 'BAV-003',
    titulo: 'Gestão Digital de PTs e ASTs',
    resumo:
      'Controle centralizado de Permissões de Trabalho (PT) e Análises de Segurança da Tarefa (AST) para atividades críticas no pátio e parque.',
    objetivo:
      'Aumentar a rastreabilidade de emissores, vigências e encerramentos de PTs, garantindo conformidade total com os padrões de SSMA.',
    area: 'Segurança & SSMA',
    stage: 'desenvolvimento',
    health: 'atencao',
    responsavel: 'Equipe SSMA BAVGRU',
    previsao: 'Q1 2027',
    reachScore: 8,
    impactScore: 5,
    confidenceScore: 90,
    effortScore: 3,
    riceScore: calculateRiceScore(8, 5, 90, 3),
    origin: 'interno',
    milestones: [
      { id: 'm-301', titulo: 'Padronização dos campos obrigatórios de PT e AST', concluido: true },
      { id: 'm-302', titulo: 'Painel de PTs abertas e alertas de vencimento', concluido: true },
      { id: 'm-303', titulo: 'Checklist de liberação em campo via tablet', concluido: false },
      { id: 'm-304', titulo: 'Homologação final com técnicos de segurança', concluido: false },
    ],
    risks: [
      {
        id: 'r-301',
        titulo: 'Assinatura de terceiros contratados em áreas com baixa iluminação',
        severidade: 'alta',
        mitigacao: 'Modo de alto contraste nos tablets e confirmação dupla por código do emissor.',
        status: 'aberto',
        criadoEm: '2026-11-29',
      },
    ],
    activities: [
      {
        id: 'a-301',
        tipo: 'criacao',
        autor: 'SSMA BAVGRU',
        mensagem: 'Abertura do projeto de digitalização das PTs críticas.',
        paraEstagio: 'planejamento',
        criadoEm: '2026-08-03',
      },
      {
        id: 'a-302',
        tipo: 'mudanca_estagio',
        autor: 'SSMA BAVGRU',
        mensagem: 'Desenvolvimento do fluxo digital de abertura e encerramento de PTs em andamento.',
        deEstagio: 'planejamento',
        paraEstagio: 'desenvolvimento',
        criadoEm: '2026-11-22',
      },
    ],
    criadoEm: '2026-08-03',
    atualizadoEm: '2026-12-08',
  },
  {
    id: 'proj-bav-004',
    codigo: 'BAV-004',
    titulo: 'Monitoramento de Qualidade JET A-1',
    resumo:
      'Registro sistematizado de drenagens diárias, testes de água livre (Shell Water Detector), densidade e temperatura nas ilhas e tanques.',
    objetivo:
      'Assegurar histórico limpo e imediato das inspeções de qualidade do combustível de aviação conforme normas ANP e JIG.',
    area: 'Qualidade & Combustível',
    stage: 'desenvolvimento',
    health: 'no_prazo',
    responsavel: 'Controle de Qualidade & Laboratório',
    previsao: 'Q1 2027',
    reachScore: 8,
    impactScore: 5,
    confidenceScore: 95,
    effortScore: 2,
    riceScore: calculateRiceScore(8, 5, 95, 2),
    origin: 'interno',
    milestones: [
      { id: 'm-401', titulo: 'Planilha padronizada de leituras de densidade e temperatura', concluido: true },
      { id: 'm-402', titulo: 'Validação automática de desvios fora de faixa', concluido: true },
      { id: 'm-403', titulo: 'Relatório consolidado para auditorias JIG', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-401',
        tipo: 'mudanca_estagio',
        autor: 'Controle de Qualidade',
        mensagem: 'Módulo de registro de drenagens e leituras diárias em construção.',
        deEstagio: 'planejamento',
        paraEstagio: 'desenvolvimento',
        criadoEm: '2026-09-18',
      },
    ],
    criadoEm: '2026-07-05',
    atualizadoEm: '2026-12-05',
  },
  {
    id: 'proj-bav-005',
    codigo: 'BAV-005',
    titulo: 'Controle de Escalas e Rendição de Turno',
    resumo:
      'Quadro unificado das equipes nos turnos A, B, C e D com previsão de férias, trocas de escala, ausências e cobertura de postos.',
    objetivo:
      'Facilitar o planejamento do efetivo operacional de Guarulhos e eliminar lacunas na comunicação entre supervisores de turno.',
    area: 'Gestão & Turno',
    stage: 'planejamento',
    health: 'no_prazo',
    responsavel: 'Planejamento Operacional BAVGRU',
    previsao: 'Q2 2027',
    reachScore: 9,
    impactScore: 4,
    confidenceScore: 80,
    effortScore: 2,
    riceScore: calculateRiceScore(9, 4, 80, 2),
    origin: 'interno',
    milestones: [
      { id: 'm-501', titulo: 'Levantamento de regras de escala 24x7 da base', concluido: true },
      { id: 'm-502', titulo: 'Protótipo da grade mensal de cobertura', concluido: false },
      { id: 'm-503', titulo: 'Exportação de resumo semanal de efetivo', concluido: false },
      { id: 'm-504', titulo: 'Piloto com supervisores de turno', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-501',
        tipo: 'criacao',
        autor: 'Planejamento Operacional',
        mensagem: 'Levantamento de requisitos da grade 24x7 aprovado.',
        paraEstagio: 'planejamento',
        criadoEm: '2026-10-10',
      },
    ],
    criadoEm: '2026-10-10',
    atualizadoEm: '2026-12-04',
  },
  {
    id: 'proj-bav-006',
    codigo: 'BAV-006',
    titulo: 'Checklist Eletrônico de Ilhas e Hidrantes',
    resumo:
      'Inspeção digital de pontos de hidrante, válvulas de bloqueio de emergência, bacias de contenção e sistemas de combate a incêndio.',
    objetivo:
      'Garantir rotinas periódicas documentadas com evidência fotográfica e rastreamento ágil de pendências de infraestrutura.',
    area: 'Operações de Pátio',
    stage: 'planejamento',
    health: 'atencao',
    responsavel: 'Operações de Pátio & Infraestrutura',
    previsao: 'Q2 2027',
    reachScore: 7,
    impactScore: 4,
    confidenceScore: 80,
    effortScore: 3,
    riceScore: calculateRiceScore(7, 4, 80, 3),
    origin: 'interno',
    milestones: [
      { id: 'm-601', titulo: 'Inventário numerado das ilhas e poços de hidrante', concluido: true },
      { id: 'm-602', titulo: 'Definição dos itens críticos de inspeção diária', concluido: false },
      { id: 'm-603', titulo: 'Interface mobile para preenchimento em pátio', concluido: false },
      { id: 'm-604', titulo: 'Relatório de pendências abertas por ilha', concluido: false },
    ],
    risks: [
      {
        id: 'r-601',
        titulo: 'Definição de etiquetas QR resistentes a querosene de aviação',
        severidade: 'media',
        mitigacao: 'Cotação de placas metálicas gravadas a laser com fornecedor homologado.',
        status: 'aberto',
        criadoEm: '2026-11-11',
      },
    ],
    activities: [
      {
        id: 'a-601',
        tipo: 'criacao',
        autor: 'Operações de Pátio',
        mensagem: 'Inventário de poços e válvulas catalogado para fase de escopo.',
        paraEstagio: 'planejamento',
        criadoEm: '2026-09-25',
      },
    ],
    criadoEm: '2026-09-25',
    atualizadoEm: '2026-12-02',
  },
  {
    id: 'proj-bav-007',
    codigo: 'BAV-007',
    titulo: 'Leitura Automatizada de Lacres por QR Code',
    resumo:
      'Conferência rápida de lacres em caminhões-tanque e amostras de combustível via câmera do celular para eliminar digitação manual.',
    objetivo:
      'Reduzir erros de transcrição e agilizar a liberação de carregamentos nos horários de pico de voos internacionais.',
    area: 'Qualidade & Combustível',
    stage: 'ideia',
    health: 'no_prazo',
    responsavel: 'Triagem de Inovação BAVGRU',
    previsao: 'Em avaliação',
    reachScore: 8,
    impactScore: 4,
    confidenceScore: 70,
    effortScore: 2,
    riceScore: calculateRiceScore(8, 4, 70, 2),
    origin: 'sugestao_publica',
    submittedBy: 'Equipe de Plataforma',
    milestones: [
      { id: 'm-701', titulo: 'Avaliar viabilidade de leitura em ambiente noturno', concluido: false },
      { id: 'm-702', titulo: 'Definir padrão de etiqueta com fornecedor de lacres', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-701',
        tipo: 'criacao',
        autor: 'Equipe de Plataforma',
        mensagem: 'Ideia enviada pela Caixa Pública de Sugestões.',
        paraEstagio: 'ideia',
        criadoEm: '2026-11-15',
      },
    ],
    criadoEm: '2026-11-15',
    atualizadoEm: '2026-12-06',
  },
  {
    id: 'proj-bav-008',
    codigo: 'BAV-008',
    titulo: 'Alertas de Calibração de Manômetros e Medidores',
    resumo:
      'Calendário automatizado de vencimento de certificados metrológicos com avisos antecipados de 30, 15 e 5 dias para a manutenção.',
    objetivo:
      'Evitar indisponibilidade de equipamentos por certificado vencido e simplificar preparação para auditorias externas.',
    area: 'Frota & Manutenção',
    stage: 'ideia',
    health: 'no_prazo',
    responsavel: 'Triagem de Inovação BAVGRU',
    previsao: 'Em avaliação',
    reachScore: 7,
    impactScore: 5,
    confidenceScore: 85,
    effortScore: 2,
    riceScore: calculateRiceScore(7, 5, 85, 2),
    origin: 'interno',
    milestones: [
      { id: 'm-801', titulo: 'Consolidar lista de instrumentos críticos da base', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-801',
        tipo: 'criacao',
        autor: 'Manutenção GRU',
        mensagem: 'Proposta registrada para controle preventivo de calibração.',
        paraEstagio: 'ideia',
        criadoEm: '2026-11-28',
      },
    ],
    criadoEm: '2026-11-28',
    atualizadoEm: '2026-12-07',
  },
  {
    id: 'proj-bav-009',
    codigo: 'BAV-009',
    titulo: 'Mapa Interativo de Posições e Ilhas em Manutenção',
    resumo:
      'Visualização esquemática das posições de estacionamento e status operacional dos hidrantes para consulta rápida na sala de coordenação.',
    objetivo:
      'Apoiar o despacho rápido de servicers quando houver interdição parcial de pista ou manutenção programada em ilhas.',
    area: 'Operações de Pátio',
    stage: 'ideia',
    health: 'no_prazo',
    responsavel: 'Operações de Pátio',
    previsao: 'Em avaliação',
    reachScore: 9,
    impactScore: 4,
    confidenceScore: 65,
    effortScore: 4,
    riceScore: calculateRiceScore(9, 4, 65, 4),
    origin: 'sugestao_publica',
    submittedBy: 'Despacho Operacional',
    milestones: [
      { id: 'm-901', titulo: 'Validar planta esquemática atualizada dos terminais', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-901',
        tipo: 'criacao',
        autor: 'Despacho Operacional',
        mensagem: 'Sugestão cadastrada para dar visibilidade espacial de interdições.',
        paraEstagio: 'ideia',
        criadoEm: '2026-12-01',
      },
    ],
    criadoEm: '2026-12-01',
    atualizadoEm: '2026-12-08',
  },
  {
    id: 'proj-bav-010',
    codigo: 'BAV-010',
    titulo: 'Portal de Treinamentos e Reciclagens NR/JIG',
    resumo:
      'Painel de controle de validade de treinamentos obrigatórios da equipe operacional com alertas de reciclagem e registro de presença.',
    objetivo:
      'Manter 100% da equipe com habilitações vigentes para atuação em pátio e áreas classificadas.',
    area: 'Segurança & SSMA',
    stage: 'planejamento',
    health: 'no_prazo',
    responsavel: 'SSMA & RH Operacional',
    previsao: 'Q2 2027',
    reachScore: 9,
    impactScore: 4,
    confidenceScore: 90,
    effortScore: 2,
    riceScore: calculateRiceScore(9, 4, 90, 2),
    origin: 'interno',
    milestones: [
      { id: 'm-1001', titulo: 'Carga inicial das matrizes NR-10, NR-20 e JIG', concluido: true },
      { id: 'm-1002', titulo: 'Definição das regras de alertas por turno e função', concluido: false },
      { id: 'm-1003', titulo: 'Validação de relatórios com liderança SSMA', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-1001',
        tipo: 'criacao',
        autor: 'SSMA BAVGRU',
        mensagem: 'Iniciativa em planejamento para controle proativo de reciclagens.',
        paraEstagio: 'planejamento',
        criadoEm: '2026-09-02',
      },
    ],
    criadoEm: '2026-09-02',
    atualizadoEm: '2026-12-09',
  },
  {
    id: 'proj-bav-011',
    codigo: 'BAV-011',
    titulo: 'Gestão de EPIs e Controle de Vencimentos',
    resumo:
      'Registro digital de entrega, validade de CAs e solicitação de reposição de equipamentos de proteção individual por turno.',
    objetivo:
      'Garantir rastreabilidade completa das fichas de EPI e evitar falta de itens críticos no almoxarifado da base.',
    area: 'Segurança & SSMA',
    stage: 'planejamento',
    health: 'no_prazo',
    responsavel: 'SSMA & Almoxarifado BAVGRU',
    previsao: 'Q2 2027',
    reachScore: 8,
    impactScore: 4,
    confidenceScore: 85,
    effortScore: 2,
    riceScore: calculateRiceScore(8, 4, 85, 2),
    origin: 'interno',
    milestones: [
      { id: 'm-1101', titulo: 'Catálogo de EPIs obrigatórios por cargo', concluido: true },
      { id: 'm-1102', titulo: 'Fluxo de assinatura digital na retirada', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-1101',
        tipo: 'criacao',
        autor: 'SSMA BAVGRU',
        mensagem: 'Escopo inicial definido com almoxarifado e supervisores.',
        paraEstagio: 'planejamento',
        criadoEm: '2026-10-18',
      },
    ],
    criadoEm: '2026-10-18',
    atualizadoEm: '2026-12-06',
  },
  {
    id: 'proj-bav-012',
    codigo: 'BAV-012',
    titulo: 'Painel de Indicadores de Abastecimento por Turno',
    resumo:
      'Consolidação visual de volume abastecido, tempo médio de atendimento em pista e metas de pontualidade por turno.',
    objetivo:
      'Apoiar a coordenação operacional na identificação rápida de gargalos em horários de pico no aeroporto.',
    area: 'Operações de Pátio',
    stage: 'planejamento',
    health: 'no_prazo',
    responsavel: 'Coordenação Operacional BAVGRU',
    previsao: 'Q3 2027',
    reachScore: 9,
    impactScore: 5,
    confidenceScore: 80,
    effortScore: 3,
    riceScore: calculateRiceScore(9, 5, 80, 3),
    origin: 'interno',
    milestones: [
      { id: 'm-1201', titulo: 'Definição dos KPIs operacionais por janela de voo', concluido: true },
      { id: 'm-1202', titulo: 'Especificação da importação de dados de turno', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-1201',
        tipo: 'criacao',
        autor: 'Coordenação BAVGRU',
        mensagem: 'Indicadores prioritários aprovados para fase de planejamento.',
        paraEstagio: 'planejamento',
        criadoEm: '2026-11-04',
      },
    ],
    criadoEm: '2026-11-04',
    atualizadoEm: '2026-12-07',
  },
  {
    id: 'proj-bav-013',
    codigo: 'BAV-013',
    titulo: 'Canal Rápido de Reporte de Quase Acidentes no Pátio',
    resumo:
      'Formulário simplificado com anexo fotográfico para registrar condições inseguras e desvios operacionais em menos de um minuto.',
    objetivo:
      'Estimular a cultura preventiva de segurança e acelerar o tratamento de riscos reportados pelas equipes de campo.',
    area: 'Segurança & SSMA',
    stage: 'ideia',
    health: 'no_prazo',
    responsavel: 'Triagem de Inovação BAVGRU',
    previsao: 'Em avaliação',
    reachScore: 10,
    impactScore: 5,
    confidenceScore: 80,
    effortScore: 2,
    riceScore: calculateRiceScore(10, 5, 80, 2),
    origin: 'sugestao_publica',
    submittedBy: 'Equipe de Pátio',
    milestones: [
      { id: 'm-1301', titulo: 'Alinhar fluxo de triagem com comissão de SSMA', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-1301',
        tipo: 'criacao',
        autor: 'Equipe de Pátio',
        mensagem: 'Sugestão registrada para agilizar relatos preventivos em campo.',
        paraEstagio: 'ideia',
        criadoEm: '2026-12-03',
      },
    ],
    criadoEm: '2026-12-03',
    atualizadoEm: '2026-12-09',
  },
  {
    id: 'proj-bav-014',
    codigo: 'BAV-014',
    titulo: 'Consulta Mobile de Procedimentos Operacionais Padrão (POPs)',
    resumo:
      'Biblioteca pesquisável de procedimentos, manuais JIG e fluxos de emergência otimizada para leitura rápida em dispositivos móveis.',
    objetivo:
      'Permitir consulta imediata à versão vigente dos procedimentos sem depender de pastas impressas nas salas operacionais.',
    area: 'Gestão & Turno',
    stage: 'ideia',
    health: 'no_prazo',
    responsavel: 'Triagem de Inovação BAVGRU',
    previsao: 'Em avaliação',
    reachScore: 8,
    impactScore: 4,
    confidenceScore: 75,
    effortScore: 2,
    riceScore: calculateRiceScore(8, 4, 75, 2),
    origin: 'interno',
    milestones: [
      { id: 'm-1401', titulo: 'Mapear lista atualizada de POPs vigentes na base', concluido: false },
    ],
    risks: [],
    activities: [
      {
        id: 'a-1401',
        tipo: 'criacao',
        autor: 'Supervisão GRU',
        mensagem: 'Proposta cadastrada para centralizar acesso móvel aos POPs.',
        paraEstagio: 'ideia',
        criadoEm: '2026-12-05',
      },
    ],
    criadoEm: '2026-12-05',
    atualizadoEm: '2026-12-10',
  },
];

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function calculateProjectProgress(milestones: ProjectMilestone[]): number {
  if (!milestones || milestones.length === 0) return 0;
  const completed = milestones.filter((item) => item.concluido).length;
  return Math.round((completed / milestones.length) * 100);
}

export function computePublicSummary(
  projects: PortalProject[],
  storageMode: 'supabase' | 'local_preview' = 'local_preview'
): PublicPortalSummary {
  const byStage: Record<ProjectStage, number> = {
    ideia: 0,
    planejamento: 0,
    desenvolvimento: 0,
    teste: 0,
    operacao: 0,
  };

  const publicOperatingLinks: { codigo: string; titulo: string; url: string }[] = [];
  let livroDigitalUrl = LIVRO_DIGITAL_URL;

  for (const project of projects) {
    byStage[project.stage] = (byStage[project.stage] || 0) + 1;
    if (project.stage === 'operacao' && project.url) {
      publicOperatingLinks.push({
        codigo: project.codigo,
        titulo: project.titulo,
        url: project.url,
      });
    }
    if ((project.id === 'proj-bav-001' || project.codigo.toUpperCase() === 'BAV-001') && project.url) {
      livroDigitalUrl = project.url;
    }
  }

  return {
    total: projects.length,
    byStage,
    livroDigitalUrl,
    publicOperatingLinks,
    storageMode,
  };
}

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function formatMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-');
  const monthIdx = Number.parseInt(m, 10) - 1;
  const shortMonth = MONTH_SHORT_PT[monthIdx] || m;
  return `${shortMonth}/${y.slice(-2)}`;
}

function getRecentMonths(count = 6, referenceISO = getTodayISO()): string[] {
  const [yStr, mStr] = referenceISO.split('-');
  let year = Number.parseInt(yStr, 10);
  let month = Number.parseInt(mStr, 10);
  const result: string[] = [];

  for (let i = 0; i < count; i += 1) {
    result.unshift(`${year}-${String(month).padStart(2, '0')}`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return result;
}

export function computeAnalyticsOverview(
  projects: PortalProject[],
  referenceISO = getTodayISO()
): AnalyticsOverview {
  const byStage: Record<ProjectStage, number> = {
    ideia: 0,
    planejamento: 0,
    desenvolvimento: 0,
    teste: 0,
    operacao: 0,
  };
  const byHealth: Record<ProjectHealth, number> = {
    no_prazo: 0,
    atencao: 0,
    atrasado: 0,
  };

  let progressSum = 0;
  let openRisksTotal = 0;
  let openHighRisks = 0;
  let publicIdeasCount = 0;

  const areaBuckets = new Map<ProjectArea, { total: number; operacao: number; riceSum: number }>();
  for (const area of PROJECT_AREAS) {
    areaBuckets.set(area, { total: 0, operacao: 0, riceSum: 0 });
  }

  for (const project of projects) {
    byStage[project.stage] += 1;
    byHealth[project.health] += 1;
    progressSum += calculateProjectProgress(project.milestones);
    if (project.origin === 'sugestao_publica') {
      publicIdeasCount += 1;
    }
    for (const risk of project.risks) {
      if (risk.status === 'aberto') {
        openRisksTotal += 1;
        if (risk.severidade === 'alta') {
          openHighRisks += 1;
        }
      }
    }
    const bucket = areaBuckets.get(project.area) ?? { total: 0, operacao: 0, riceSum: 0 };
    bucket.total += 1;
    if (project.stage === 'operacao') bucket.operacao += 1;
    bucket.riceSum += project.riceScore;
    areaBuckets.set(project.area, bucket);
  }

  const total = projects.length;
  const avgProgress = total > 0 ? Math.round(progressSum / total) : 0;
  const conversionToOperationPct = total > 0 ? Math.round((byStage.operacao / total) * 100) : 0;

  // Funil cumulativo: quantos itens chegaram pelo menos até cada etapa
  const stageRank: Record<ProjectStage, number> = {
    ideia: 0,
    planejamento: 1,
    desenvolvimento: 2,
    teste: 3,
    operacao: 4,
  };

  const funnelRates = PROJECT_STAGE_ORDER.map((stage) => {
    const rank = stageRank[stage];
    const cumulativeReach = projects.filter((p) => stageRank[p.stage] >= rank).length;
    return {
      stage,
      count: byStage[stage],
      cumulativeReach,
      pctOfTotal: total > 0 ? Math.round((cumulativeReach / total) * 100) : 0,
    };
  });

  // Evolução mensal nos últimos 6 meses com base em criação + logs de transição
  const months = getRecentMonths(6, referenceISO);
  const monthlyMap = new Map<string, MonthlyEvolutionPoint>();
  for (const month of months) {
    monthlyMap.set(month, {
      month,
      label: formatMonthLabel(month),
      criados: 0,
      promovidos: 0,
      emOperacao: 0,
    });
  }

  for (const project of projects) {
    const createdMonth = (project.criadoEm || '').slice(0, 7);
    const createdPoint = monthlyMap.get(createdMonth);
    if (createdPoint) {
      createdPoint.criados += 1;
    }

    for (const log of project.activities) {
      const logMonth = (log.criadoEm || '').slice(0, 7);
      const logPoint = monthlyMap.get(logMonth);
      if (logPoint && log.tipo === 'mudanca_estagio') {
        logPoint.promovidos += 1;
        if (log.paraEstagio === 'operacao') {
          logPoint.emOperacao += 1;
        }
      }
    }
  }

  const byArea = PROJECT_AREAS.map((area) => {
    const b = areaBuckets.get(area) ?? { total: 0, operacao: 0, riceSum: 0 };
    return {
      area,
      total: b.total,
      operacao: b.operacao,
      avgRice: b.total > 0 ? Math.round((b.riceSum / b.total) * 10) / 10 : 0,
    };
  });

  return {
    total,
    byStage,
    avgProgress,
    conversionToOperationPct,
    openRisksTotal,
    openHighRisks,
    publicIdeasCount,
    byArea,
    byHealth,
    funnelRates,
    monthlyEvolution: months.map((m) => monthlyMap.get(m)!),
  };
}

export function filterAndSortProjects(
  projects: PortalProject[],
  filters: ProjectFilterState
): PortalProject[] {
  const normalizedQuery = normalizeText(filters.query);

  const filtered = projects.filter((project) => {
    if (filters.stage !== 'todos' && project.stage !== filters.stage) {
      return false;
    }
    if (filters.area !== 'todas' && project.area !== filters.area) {
      return false;
    }
    if (filters.health !== 'todos' && project.health !== filters.health) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }

    const haystack = normalizeText(
      [
        project.codigo,
        project.titulo,
        project.resumo,
        project.objetivo,
        project.area,
        project.responsavel,
        project.previsao,
        project.submittedBy || '',
      ].join(' ')
    );

    return haystack.includes(normalizedQuery);
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'rice_desc') {
      return b.riceScore - a.riceScore || a.codigo.localeCompare(b.codigo);
    }
    if (filters.sortBy === 'progresso_desc') {
      return (
        calculateProjectProgress(b.milestones) - calculateProjectProgress(a.milestones) ||
        b.riceScore - a.riceScore
      );
    }
    if (filters.sortBy === 'codigo_asc') {
      return a.codigo.localeCompare(b.codigo);
    }
    // atualizado_desc
    return b.atualizadoEm.localeCompare(a.atualizadoEm) || b.riceScore - a.riceScore;
  });
}

export function generateNextProjectCode(projects: PortalProject[]): string {
  let maxNumber = 0;
  for (const project of projects) {
    const match = project.codigo.match(/(\d+)/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }
  const next = maxNumber + 1;
  return `BAV-${String(next).padStart(3, '0')}`;
}

export function parseMilestonesText(text: string): ProjectMilestone[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((titulo, idx) => ({
    id: `ms-${Date.now()}-${idx + 1}`,
    titulo,
    concluido: false,
  }));
}

export function isValidOptionalUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateProjectDraft(
  draft: ProjectDraftInput,
  existingProjects: PortalProject[],
  editingProjectId?: string
): ProjectValidationErrors {
  const errors: ProjectValidationErrors = {};
  const trimmedCode = draft.codigo.trim().toUpperCase();
  const trimmedTitle = draft.titulo.trim();
  const trimmedSummary = draft.resumo.trim();
  const trimmedOwner = draft.responsavel.trim();

  if (!trimmedCode) {
    errors.codigo = 'Informe o código do projeto (ex.: BAV-011).';
  } else {
    const duplicate = existingProjects.some(
      (p) => p.id !== editingProjectId && p.codigo.trim().toUpperCase() === trimmedCode
    );
    if (duplicate) {
      errors.codigo = `O código ${trimmedCode} já está em uso por outro item.`;
    }
  }

  if (trimmedTitle.length < 3) {
    errors.titulo = 'Informe um título com pelo menos 3 caracteres.';
  }

  if (trimmedSummary.length < 10) {
    errors.resumo = 'Descreva brevemente o projeto ou ideia (mínimo 10 caracteres).';
  }

  if (trimmedOwner.length < 2) {
    errors.responsavel = 'Informe a equipe ou responsável.';
  }

  if (!isValidOptionalUrl(draft.url)) {
    errors.url = 'Informe uma URL válida iniciando com http:// ou https://.';
  }

  return errors;
}

export function formatShortDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}
