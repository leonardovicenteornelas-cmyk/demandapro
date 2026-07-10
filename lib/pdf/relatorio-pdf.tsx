import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from '@react-pdf/renderer';

Font.register({
  family: 'Helvetica',
  fonts: [
    { src: 'Helvetica' },
    { src: 'Helvetica-Bold', fontWeight: 'bold' },
  ],
});

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: '#1E293B',
    backgroundColor: '#FFFFFF',
  },
  // Header
  headerBar: { height: 5, borderRadius: 2, marginBottom: 0 },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  headerLeft: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  headerSubtitle: { fontSize: 9, color: '#64748B', marginTop: 2 },
  headerRight: { alignItems: 'flex-end' },
  headerMeta: { fontSize: 8, color: '#94A3B8' },
  secondaryBar: { height: 2, borderRadius: 1, marginBottom: 20 },

  // Section title
  sectionTitle: {
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: '#FFFFFF',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 4,
    marginTop: 16,
    marginBottom: 8,
  },

  // Stats cards row
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statCard: {
    flex: 1,
    borderRadius: 6,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statValue: { fontSize: 20, fontWeight: 'bold' },
  statLabel: { fontSize: 7, color: '#64748B', marginTop: 3, textTransform: 'uppercase' },

  // Table
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 2,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tableRowAlt: {
    flexDirection: 'row',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FAFAFA',
  },
  thText: { fontSize: 8, fontWeight: 'bold', color: '#475569', textTransform: 'uppercase' },
  tdText: { fontSize: 8, color: '#1E293B' },
  tdMuted: { fontSize: 8, color: '#94A3B8' },

  // Bar chart
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
    paddingHorizontal: 4,
  },
  barLabel: { fontSize: 8, color: '#475569', width: 140 },
  barTrack: { flex: 1, height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, marginHorizontal: 8 },
  barFill: { height: 8, borderRadius: 4 },
  barValue: { fontSize: 8, fontWeight: 'bold', color: '#0F172A', width: 24, textAlign: 'right' },

  // Badge
  badge: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { fontSize: 7, fontWeight: 'bold' },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 28,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  footerText: { fontSize: 7, color: '#94A3B8' },
});

function formatDate(d: Date) {
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// ─── Types ──────────────────────────────────────────────────────────────────

export interface RelatorioAssessorStat {
  nome: string;
  total: number;
  concluidas: number;
  emAberto: number;
  emAndamento: number;
  arquivadas: number;
}

export interface RelatorioCategoriaStat {
  nome: string;
  count: number;
}

export interface RelatorioDemandaRow {
  numero: number;
  cidadao: string;
  categoria: string;
  assessor: string;
  status: string;
  dataCriacao: string;
}

export interface RelatorioData {
  nomeVereador: string;
  partido: string;
  corPrimaria: string;
  corSecundaria: string;
  cidadeCamara: string;
  periodo: string; // Ex: "Julho/2026" ou "01/06 – 30/06/2026"

  totalDemandas: number;
  concluidas: number;
  emAberto: number;
  emAndamento: number;
  arquivadas: number;

  porAssessor: RelatorioAssessorStat[];
  porCategoria: RelatorioCategoriaStat[];
  demandas: RelatorioDemandaRow[];

  tipo: 'mensal' | 'assessor' | 'categoria' | 'periodo';
}

// ─── Status label & color ────────────────────────────────────────────────────

function statusLabel(s: string): string {
  const map: Record<string, string> = {
    em_aberto: 'Em Aberto',
    encaminhado_prefeitura: 'Encaminhado',
    em_andamento: 'Em Andamento',
    concluido: 'Concluído',
    arquivado: 'Arquivado',
  };
  return map[s] || s;
}

function statusColor(s: string): string {
  const map: Record<string, string> = {
    em_aberto: '#6B7280',
    encaminhado_prefeitura: '#3B82F6',
    em_andamento: '#F59E0B',
    concluido: '#10B981',
    arquivado: '#9CA3AF',
  };
  return map[s] || '#94A3B8';
}

function statusBg(s: string): string {
  const map: Record<string, string> = {
    em_aberto: '#F3F4F6',
    encaminhado_prefeitura: '#DBEAFE',
    em_andamento: '#FEF3C7',
    concluido: '#D1FAE5',
    arquivado: '#F3F4F6',
  };
  return map[s] || '#F8FAFC';
}

// ─── Subcomponents ───────────────────────────────────────────────────────────

function PageHeader({ data }: { data: RelatorioData }) {
  return (
    <>
      <View style={[styles.headerBar, { backgroundColor: data.corPrimaria }]} />
      <View style={styles.headerContainer}>
        <View style={styles.headerLeft}>
          <Text style={[styles.headerTitle, { color: data.corPrimaria }]}>
            {data.nomeVereador}
          </Text>
          <Text style={styles.headerSubtitle}>
            {data.partido} · Câmara Municipal de {data.cidadeCamara}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <Text style={styles.headerMeta}>Período: {data.periodo}</Text>
          <Text style={styles.headerMeta}>Gerado em {formatDate(new Date())}</Text>
        </View>
      </View>
      <View style={[styles.secondaryBar, { backgroundColor: data.corSecundaria }]} />
    </>
  );
}

function SummaryStats({ data }: { data: RelatorioData }) {
  const items = [
    { label: 'Total', value: data.totalDemandas, color: '#0F172A', bg: '#F8FAFC' },
    { label: 'Concluídas', value: data.concluidas, color: '#10B981', bg: '#D1FAE5' },
    { label: 'Em Aberto', value: data.emAberto, color: '#6B7280', bg: '#F3F4F6' },
    { label: 'Andamento', value: data.emAndamento, color: '#F59E0B', bg: '#FEF3C7' },
    { label: 'Arquivadas', value: data.arquivadas, color: '#9CA3AF', bg: '#F9FAFB' },
    {
      label: 'Taxa Resolução',
      value: data.totalDemandas > 0
        ? Math.round((data.concluidas / data.totalDemandas) * 100) + '%'
        : '0%',
      color: '#3B82F6',
      bg: '#DBEAFE',
    },
  ];

  return (
    <View style={styles.statsRow}>
      {items.map(item => (
        <View key={item.label} style={[styles.statCard, { backgroundColor: item.bg }]}>
          <Text style={[styles.statValue, { color: item.color }]}>{item.value}</Text>
          <Text style={styles.statLabel}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

function BarChart({
  items,
  color,
}: {
  items: { label: string; value: number }[];
  color: string;
}) {
  const max = Math.max(...items.map(i => i.value), 1);
  return (
    <View>
      {items.map(item => (
        <View key={item.label} style={styles.barRow}>
          <Text style={styles.barLabel}>{item.label}</Text>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                { width: `${(item.value / max) * 100}%`, backgroundColor: color },
              ]}
            />
          </View>
          <Text style={styles.barValue}>{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Main Document ───────────────────────────────────────────────────────────

export function RelatorioPDFDocument({ data }: { data: RelatorioData }) {
  const titleMap = {
    mensal: 'Relatório Mensal Geral',
    assessor: 'Produtividade por Assessor',
    categoria: 'Relatório por Categoria',
    periodo: 'Relatório — Período Personalizado',
  };

  return (
    <Document
      title={`${titleMap[data.tipo]} — ${data.periodo}`}
      author="DemandaPro"
      subject="Relatório de Demandas Parlamentares"
    >
      {/* Page 1: Summary + Charts */}
      <Page size="A4" style={styles.page}>
        <PageHeader data={data} />

        {/* Title */}
        <Text style={{ fontSize: 14, fontWeight: 'bold', color: data.corPrimaria, marginBottom: 12 }}>
          {titleMap[data.tipo]}
        </Text>

        {/* Stats */}
        <SummaryStats data={data} />

        {/* Por Categoria */}
        {data.porCategoria.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { backgroundColor: data.corPrimaria }]}>
              Demandas por Categoria
            </Text>
            <BarChart
              items={data.porCategoria.slice(0, 10).map(c => ({ label: c.nome, value: c.count }))}
              color={data.corPrimaria}
            />
          </>
        )}

        {/* Por Assessor */}
        {data.porAssessor.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { backgroundColor: data.corPrimaria }]}>
              Produtividade por Assessor
            </Text>
            {/* Table header */}
            <View style={styles.tableHeader}>
              <Text style={[styles.thText, { flex: 2 }]}>Assessor</Text>
              <Text style={[styles.thText, { width: 40, textAlign: 'center' }]}>Total</Text>
              <Text style={[styles.thText, { width: 55, textAlign: 'center' }]}>Concluídas</Text>
              <Text style={[styles.thText, { width: 55, textAlign: 'center' }]}>Andamento</Text>
              <Text style={[styles.thText, { width: 45, textAlign: 'center' }]}>Aberto</Text>
            </View>
            {data.porAssessor.map((a, i) => (
              <View key={a.nome} style={i % 2 === 0 ? styles.tableRow : styles.tableRowAlt}>
                <Text style={[styles.tdText, { flex: 2 }]}>{a.nome}</Text>
                <Text style={[styles.tdText, { width: 40, textAlign: 'center', fontWeight: 'bold' }]}>{a.total}</Text>
                <Text style={[styles.tdText, { width: 55, textAlign: 'center', color: '#10B981' }]}>{a.concluidas}</Text>
                <Text style={[styles.tdText, { width: 55, textAlign: 'center', color: '#F59E0B' }]}>{a.emAndamento}</Text>
                <Text style={[styles.tdText, { width: 45, textAlign: 'center', color: '#6B7280' }]}>{a.emAberto}</Text>
              </View>
            ))}
          </>
        )}

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>DemandaPro — Relatório gerado automaticamente</Text>
          <Text style={styles.footerText}>{formatDate(new Date())}</Text>
        </View>
      </Page>

      {/* Page 2: Full demanda list */}
      {data.demandas.length > 0 && (
        <Page size="A4" style={styles.page}>
          <PageHeader data={data} />

          <Text style={[styles.sectionTitle, { backgroundColor: data.corPrimaria }]}>
            Lista Completa de Demandas ({data.demandas.length})
          </Text>

          {/* Table header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.thText, { width: 28 }]}>Nº</Text>
            <Text style={[styles.thText, { flex: 2 }]}>Cidadão</Text>
            <Text style={[styles.thText, { flex: 1.5 }]}>Categoria</Text>
            <Text style={[styles.thText, { flex: 1.5 }]}>Assessor</Text>
            <Text style={[styles.thText, { width: 70, textAlign: 'center' }]}>Status</Text>
            <Text style={[styles.thText, { width: 50, textAlign: 'right' }]}>Data</Text>
          </View>

          {data.demandas.map((d, i) => (
            <View key={d.numero} style={i % 2 === 0 ? styles.tableRow : styles.tableRowAlt}>
              <Text style={[styles.tdMuted, { width: 28 }]}>#{String(d.numero).padStart(3, '0')}</Text>
              <Text style={[styles.tdText, { flex: 2 }]}>{d.cidadao}</Text>
              <Text style={[styles.tdMuted, { flex: 1.5 }]}>{d.categoria}</Text>
              <Text style={[styles.tdMuted, { flex: 1.5 }]}>{d.assessor}</Text>
              <View style={{ width: 70, alignItems: 'center' }}>
                <View style={[styles.badge, { backgroundColor: statusBg(d.status) }]}>
                  <Text style={[styles.badgeText, { color: statusColor(d.status) }]}>
                    {statusLabel(d.status)}
                  </Text>
                </View>
              </View>
              <Text style={[styles.tdMuted, { width: 50, textAlign: 'right' }]}>
                {new Date(d.dataCriacao).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })}
              </Text>
            </View>
          ))}

          {/* Footer */}
          <View style={styles.footer} fixed>
            <Text style={styles.footerText}>DemandaPro — Relatório gerado automaticamente</Text>
            <Text style={styles.footerText}>{formatDate(new Date())}</Text>
          </View>
        </Page>
      )}
    </Document>
  );
}
