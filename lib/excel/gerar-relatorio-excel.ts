'use client';

// Client-side Excel generation using exceljs
// Works in the browser via dynamic import

type DemandaRow = {
  numero_sequencial: number;
  status: string;
  data_criacao: string;
  descricao: string;
  encaminhado_para: string | null;
  assessor: { nome: string; email: string } | null;
  cidadao: { nome: string; telefone_celular: string | null; bairro: string; cidade: string } | null;
  categoria: { nome: string } | null;
};

function statusLabel(s: string): string {
  const map: Record<string, string> = {
    em_aberto: 'Em Aberto',
    encaminhado_prefeitura: 'Encaminhado à Prefeitura',
    em_andamento: 'Em Andamento',
    concluido: 'Concluído',
    arquivado: 'Arquivado',
  };
  return map[s] || s;
}

function statusFill(s: string): { type: 'pattern'; pattern: 'solid'; fgColor: { argb: string } } {
  const map: Record<string, string> = {
    em_aberto: 'FFE5E7EB',
    encaminhado_prefeitura: 'FFDBEAFE',
    em_andamento: 'FFFEF3C7',
    concluido: 'FFD1FAE5',
    arquivado: 'FFF3F4F6',
  };
  return { type: 'pattern', pattern: 'solid', fgColor: { argb: map[s] || 'FFF8FAFC' } };
}

function statusFont(s: string): { bold: boolean; color: { argb: string } } {
  const map: Record<string, string> = {
    em_aberto: 'FF6B7280',
    encaminhado_prefeitura: 'FF1D4ED8',
    em_andamento: 'FFB45309',
    concluido: 'FF047857',
    arquivado: 'FF9CA3AF',
  };
  return { bold: true, color: { argb: map[s] || 'FF94A3B8' } };
}

export async function gerarRelatorioExcel(params: {
  demandas: DemandaRow[];
  periodo: string;
  nomeVereador: string;
  partido: string;
  corPrimaria?: string; // hex sem #
}): Promise<void> {
  // Dynamic import to avoid SSR issues
  const ExcelJS = (await import('exceljs')).default;

  const wb = new ExcelJS.Workbook();
  wb.creator = 'DemandaPro';
  wb.created = new Date();
  wb.modified = new Date();
  wb.properties.date1904 = false;

  // ── Paleta ──────────────────────────────────────────────────────────────────
  // Strip # from hex and convert to ARGB
  const rawHex = (params.corPrimaria || '1A3C6B').replace('#', '');
  const primaryARGB = `FF${rawHex.toUpperCase()}`;

  // ── Aba 1: Todas as Demandas ────────────────────────────────────────────────
  const wsAll = wb.addWorksheet('Todas as Demandas', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  // Title rows
  wsAll.mergeCells('A1:J1');
  const titleCell = wsAll.getCell('A1');
  titleCell.value = `${params.nomeVereador} — ${params.partido}`;
  titleCell.font = { bold: true, size: 14, color: { argb: primaryARGB } };
  titleCell.alignment = { horizontal: 'center' };

  wsAll.mergeCells('A2:J2');
  const subtitleCell = wsAll.getCell('A2');
  subtitleCell.value = `Relatório de Demandas — ${params.periodo}`;
  subtitleCell.font = { size: 10, color: { argb: 'FF64748B' } };
  subtitleCell.alignment = { horizontal: 'center' };

  wsAll.getRow(3).height = 8; // spacer

  // Headers row
  const headerRow = wsAll.getRow(4);
  const headers = [
    { header: 'Nº', key: 'num', width: 8 },
    { header: 'Data', key: 'data', width: 14 },
    { header: 'Cidadão', key: 'cidadao', width: 28 },
    { header: 'Bairro', key: 'bairro', width: 20 },
    { header: 'Categoria', key: 'categoria', width: 22 },
    { header: 'Assessor', key: 'assessor', width: 22 },
    { header: 'Status', key: 'status', width: 22 },
    { header: 'Encaminhado para', key: 'encaminhadoPara', width: 28 },
    { header: 'Telefone', key: 'telefone', width: 16 },
    { header: 'Descrição', key: 'descricao', width: 40 },
  ];

  wsAll.columns = headers;

  headerRow.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryARGB } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
  });
  headerRow.height = 22;

  // Data rows
  params.demandas.forEach((d, i) => {
    const row = wsAll.addRow({
      num: d.numero_sequencial,
      data: new Date(d.data_criacao).toLocaleDateString('pt-BR'),
      cidadao: d.cidadao?.nome || '—',
      bairro: d.cidadao?.bairro || '—',
      categoria: d.categoria?.nome || '—',
      assessor: d.assessor?.nome || '—',
      status: statusLabel(d.status),
      encaminhadoPara: d.encaminhado_para || '—',
      telefone: d.cidadao?.telefone_celular || '—',
      descricao: d.descricao,
    });

    // Alternate row background
    const bgColor = i % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
    row.eachCell({ includeEmpty: true }, cell => {
      cell.alignment = { vertical: 'middle', wrapText: false };
      cell.font = { size: 9 };
      if (cell.address.startsWith('G')) {
        // Status cell: colored
        cell.fill = statusFill(d.status);
        cell.font = { ...statusFont(d.status), size: 9 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
      }
    });
    row.height = 16;
  });

  // Auto filter
  wsAll.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + params.demandas.length, column: headers.length } };

  // ── Aba 2: Por Assessor ─────────────────────────────────────────────────────
  const wsAssessor = wb.addWorksheet('Por Assessor');

  wsAssessor.mergeCells('A1:F1');
  const aTitle = wsAssessor.getCell('A1');
  aTitle.value = `Produtividade por Assessor — ${params.periodo}`;
  aTitle.font = { bold: true, size: 13, color: { argb: primaryARGB } };
  aTitle.alignment = { horizontal: 'center' };

  wsAssessor.getRow(2).height = 8;

  const aHeaders = wsAssessor.getRow(3);
  ['Assessor', 'Total', 'Concluídas', 'Em Andamento', 'Em Aberto', 'Arquivadas'].forEach((h, ci) => {
    const cell = aHeaders.getCell(ci + 1);
    cell.value = h;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryARGB } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  aHeaders.height = 22;

  // Build assessor stats from demandas
  const assessorMap: Record<string, { total: number; concluidas: number; andamento: number; aberto: number; arquivadas: number }> = {};
  params.demandas.forEach(d => {
    const nome = d.assessor?.nome || 'Sem assessor';
    if (!assessorMap[nome]) assessorMap[nome] = { total: 0, concluidas: 0, andamento: 0, aberto: 0, arquivadas: 0 };
    assessorMap[nome].total++;
    if (d.status === 'concluido') assessorMap[nome].concluidas++;
    else if (['em_andamento', 'encaminhado_prefeitura'].includes(d.status)) assessorMap[nome].andamento++;
    else if (d.status === 'em_aberto') assessorMap[nome].aberto++;
    else if (d.status === 'arquivado') assessorMap[nome].arquivadas++;
  });

  Object.entries(assessorMap)
    .sort((a, b) => b[1].total - a[1].total)
    .forEach(([nome, stats], i) => {
      const row = wsAssessor.addRow([nome, stats.total, stats.concluidas, stats.andamento, stats.aberto, stats.arquivadas]);
      const bg = i % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
      row.eachCell({ includeEmpty: true }, cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.font = { size: 9 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle' };
      row.height = 18;
    });

  wsAssessor.getColumn(1).width = 28;
  for (let i = 2; i <= 6; i++) wsAssessor.getColumn(i).width = 16;

  // ── Aba 3: Por Categoria ────────────────────────────────────────────────────
  const wsCat = wb.addWorksheet('Por Categoria');

  wsCat.mergeCells('A1:C1');
  const cTitle = wsCat.getCell('A1');
  cTitle.value = `Demandas por Categoria — ${params.periodo}`;
  cTitle.font = { bold: true, size: 13, color: { argb: primaryARGB } };
  cTitle.alignment = { horizontal: 'center' };

  wsCat.getRow(2).height = 8;

  const cHeaders = wsCat.getRow(3);
  ['Categoria', 'Qtd.', '% do Total'].forEach((h, ci) => {
    const cell = cHeaders.getCell(ci + 1);
    cell.value = h;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryARGB } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  cHeaders.height = 22;

  const catMap: Record<string, number> = {};
  params.demandas.forEach(d => {
    const nome = d.categoria?.nome || 'Sem categoria';
    catMap[nome] = (catMap[nome] || 0) + 1;
  });
  const total = params.demandas.length || 1;

  Object.entries(catMap)
    .sort((a, b) => b[1] - a[1])
    .forEach(([nome, count], i) => {
      const row = wsCat.addRow([nome, count, `${Math.round((count / total) * 100)}%`]);
      const bg = i % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
      row.eachCell({ includeEmpty: true }, cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.font = { size: 9 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle' };
      row.height = 18;
    });

  wsCat.getColumn(1).width = 32;
  wsCat.getColumn(2).width = 12;
  wsCat.getColumn(3).width = 14;

  // ── Export ───────────────────────────────────────────────────────────────────
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const periodoSlug = params.periodo.replace(/[^a-zA-Z0-9]/g, '_');
  a.download = `relatorio-demandas-${periodoSlug}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
