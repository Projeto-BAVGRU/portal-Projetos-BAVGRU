import { jsPDF } from 'jspdf';
import type { AnalyticsOverview, PortalProject } from '../types/portal';
import {
  PROJECT_HEALTH_LABELS,
  PROJECT_STAGE_LABELS,
  PROJECT_STAGE_ORDER,
  RISK_SEVERITY_LABELS,
  calculateProjectProgress,
  formatShortDateBR,
  getImpactEffortQuadrant,
  getTodayISO,
} from './portalProjects';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportProjectsToCsv(projects: PortalProject[], fileTag = 'portfolio'): void {
  const headers = [
    'Código',
    'Título',
    'Área Operacional',
    'Estágio',
    'Saúde do Prazo',
    'Responsável',
    'Previsão',
    'Score RICE',
    'Quadrante',
    'Alcance',
    'Impacto',
    'Confiança (%)',
    'Esforço',
    'Progresso (%)',
    'Riscos Abertos',
    'Origem',
    'URL',
    'Atualizado em',
  ];

  const rows = projects.map((p) => {
    const progress = calculateProjectProgress(p.milestones);
    const openRisks = p.risks.filter((r) => r.status === 'aberto').length;
    const quadrant = getImpactEffortQuadrant(p.impactScore, p.effortScore).label;
    return [
      p.codigo,
      p.titulo,
      p.area,
      PROJECT_STAGE_LABELS[p.stage],
      PROJECT_HEALTH_LABELS[p.health],
      p.responsavel,
      p.previsao,
      p.riceScore.toFixed(1).replace('.', ','),
      quadrant,
      p.reachScore,
      p.impactScore,
      p.confidenceScore,
      p.effortScore,
      progress,
      openRisks,
      p.origin === 'sugestao_publica' ? 'Sugestão Pública' : 'Interno',
      p.url || '',
      formatShortDateBR(p.atualizadoEm),
    ];
  });

  const csvBody = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((r) => r.map(escapeCsvCell).join(';')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bavgru-${fileTag}-${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportExecutiveSummaryPdf(
  projects: PortalProject[],
  analytics: AnalyticsOverview | null,
  sectionLabel = 'Portfólio BAVGRU'
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = 0;

  // Cabeçalho Corporativo BAVGRU
  doc.setFillColor(2, 44, 34); // emerald-950
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(245, 158, 11); // amber-500 accent bar
  doc.rect(0, 28, pageWidth, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Portal de Projetos BAVGRU — Relatório Executivo', margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(209, 250, 229);
  doc.text(
    `Escopo: ${sectionLabel}  |  Emitido em: ${formatShortDateBR(getTodayISO())}  |  Total listado: ${projects.length}`,
    margin,
    21
  );

  y = 38;

  // Bloco de KPIs se houver analytics
  const totalCount = analytics ? analytics.total : projects.length;
  const avgProgress =
    analytics?.avgProgress ??
    (projects.length > 0
      ? Math.round(
          projects.reduce((acc, p) => acc + calculateProjectProgress(p.milestones), 0) /
            projects.length
        )
      : 0);
  const operacaoCount = analytics
    ? analytics.byStage.operacao
    : projects.filter((p) => p.stage === 'operacao').length;
  const openHighRisks =
    analytics?.openHighRisks ??
    projects.reduce(
      (acc, p) =>
        acc + p.risks.filter((r) => r.status === 'aberto' && r.severidade === 'alta').length,
      0
    );

  const kpiCards = [
    { label: 'Total de Iniciativas', value: String(totalCount) },
    { label: 'Em Operação', value: String(operacaoCount) },
    { label: 'Progresso Médio', value: `${avgProgress}%` },
    { label: 'Riscos Altos Abertos', value: String(openHighRisks) },
  ];

  const cardWidth = (pageWidth - margin * 2 - 9) / 4;
  kpiCards.forEach((card, idx) => {
    const x = margin + idx * (cardWidth + 3);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, y, cardWidth, 18, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 3, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, x + 3, y + 14);
  });

  y += 26;

  // Resumo por Estágio do Funil
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(6, 78, 59);
  doc.text('Distribuição por Estágio do Funil', margin, y);
  y += 5;

  const stageCounts = PROJECT_STAGE_ORDER.map((stage) => ({
    label: PROJECT_STAGE_LABELS[stage],
    count: analytics
      ? analytics.byStage[stage]
      : projects.filter((p) => p.stage === stage).length,
  }));

  const stageBoxW = (pageWidth - margin * 2 - 12) / 5;
  stageCounts.forEach((st, idx) => {
    const x = margin + idx * (stageBoxW + 3);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, stageBoxW, 14, 1, 1, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(st.label, x + 2.5, y + 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(String(st.count), x + 2.5, y + 11.5);
  });

  y += 22;

  // Tabela Principal de Projetos (ordenados por RICE)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(6, 78, 59);
  doc.text('Detalhamento de Projetos e Priorização RICE', margin, y);
  y += 5;

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, topY, pageWidth - margin * 2, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text('Código', margin + 2, topY + 4.8);
    doc.text('Título / Responsável', margin + 20, topY + 4.8);
    doc.text('Estágio', margin + 104, topY + 4.8);
    doc.text('Saúde', margin + 134, topY + 4.8);
    doc.text('RICE', margin + 157, topY + 4.8);
    doc.text('Prog.', margin + 171, topY + 4.8);
  };

  drawTableHeader(y);
  y += 8.5;

  const sorted = [...projects].sort((a, b) => b.riceScore - a.riceScore);
  for (const project of sorted) {
    if (y > pageHeight - 24) {
      doc.addPage();
      y = 18;
      drawTableHeader(y);
      y += 8.5;
    }

    const progress = calculateProjectProgress(project.milestones);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(project.codigo, margin + 2, y + 3.5);

    const titleShort =
      project.titulo.length > 44 ? `${project.titulo.slice(0, 43)}…` : project.titulo;
    doc.text(titleShort, margin + 20, y + 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(`${project.area} · ${project.responsavel}`.slice(0, 52), margin + 20, y + 7.5);

    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text(PROJECT_STAGE_LABELS[project.stage], margin + 104, y + 4.5);
    doc.text(PROJECT_HEALTH_LABELS[project.health], margin + 134, y + 4.5);
    doc.text(project.riceScore.toFixed(1), margin + 157, y + 4.5);
    doc.text(`${progress}%`, margin + 171, y + 4.5);

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 9.5, pageWidth - margin, y + 9.5);
    y += 11;
  }

  // Seção de Riscos Abertos
  const allOpenRisks = projects.flatMap((p) =>
    p.risks
      .filter((r) => r.status === 'aberto')
      .map((r) => ({ codigo: p.codigo, projeto: p.titulo, ...r }))
  );

  if (allOpenRisks.length > 0) {
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 18;
    } else {
      y += 6;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(180, 83, 9);
    doc.text(`Riscos e Bloqueios Abertos (${allOpenRisks.length})`, margin, y);
    y += 6;

    for (const rk of allOpenRisks.slice(0, 12)) {
      if (y > pageHeight - 18) {
        doc.addPage();
        y = 18;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(
        `[${rk.codigo}] (${RISK_SEVERITY_LABELS[rk.severidade]}) ${rk.titulo}`.slice(0, 95),
        margin,
        y
      );
      y += 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Mitigação: ${rk.mitigacao}`.slice(0, 110), margin + 2, y);
      y += 5.5;
    }
  }

  // Rodapé em todas as páginas
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Portal de Projeto - BAVGRU · Documento gerado automaticamente', margin, pageHeight - 8);
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - margin - 20, pageHeight - 8);
  }

  doc.save(`relatorio-executivo-bavgru-${getTodayISO()}.pdf`);
}
