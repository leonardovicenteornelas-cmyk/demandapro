import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  Font,
} from '@react-pdf/renderer';
import type { PDFDemandaData } from './generate-pdf';

// Register fonts (system-safe defaults)
Font.register({
  family: 'Helvetica',
  fonts: [
    { src: 'Helvetica' },
    { src: 'Helvetica-Bold', fontWeight: 'bold' },
    { src: 'Helvetica-Oblique', fontStyle: 'italic' },
  ],
});

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: '#1E293B',
  },
  // Header
  headerBar: {
    height: 4,
    marginBottom: 0,
    borderRadius: 2,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  headerImageBox: {
    width: 64,
    height: 64,
    borderRadius: 8,
    overflow: 'hidden',
  },
  headerImage: {
    width: 64,
    height: 64,
    objectFit: 'contain',
  },
  headerImagePlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  headerLabel: {
    fontSize: 7,
    textTransform: 'uppercase',
    letterSpacing: 2,
    color: '#64748B',
    fontWeight: 'bold',
  },
  headerName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 4,
  },
  headerPartido: {
    fontSize: 9,
    color: '#64748B',
    marginTop: 2,
  },
  secondaryBar: {
    height: 2,
    marginBottom: 20,
    borderRadius: 1,
  },

  // Title
  titleContainer: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 12,
    marginBottom: 16,
  },
  title: {
    fontSize: 14,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  titleDate: {
    fontSize: 9,
    color: '#64748B',
    marginTop: 4,
  },

  // Sections
  sectionTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: '#FFFFFF',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 4,
    marginBottom: 10,
    marginTop: 14,
  },
  fieldRow: {
    flexDirection: 'row',
    marginBottom: 5,
    paddingHorizontal: 4,
  },
  fieldLabel: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#475569',
    width: 120,
  },
  fieldValue: {
    fontSize: 9,
    color: '#1E293B',
    flex: 1,
  },
  textBlock: {
    fontSize: 9,
    color: '#1E293B',
    lineHeight: 1.5,
    paddingHorizontal: 4,
    marginBottom: 6,
  },

  // Photo
  photoContainer: {
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
  },
  photo: {
    maxWidth: 400,
    maxHeight: 250,
    objectFit: 'contain',
    borderRadius: 6,
    border: '1px solid #E2E8F0',
  },
  photoCaption: {
    fontSize: 7,
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 10,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  footerText: {
    fontSize: 7,
    color: '#94A3B8',
  },
  footerBrand: {
    fontSize: 7,
    color: '#CBD5E1',
    textAlign: 'center',
    marginTop: 6,
  },
});

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

function formatEndereco(data: PDFDemandaData): string {
  const parts = [data.cidadaoRua];
  if (data.cidadaoNumero) parts.push(data.cidadaoNumero);
  parts.push(data.cidadaoBairro);
  if (data.cidadaoCep) parts.push(`CEP: ${data.cidadaoCep}`);
  parts.push(`${data.cidadaoCidade}/${data.cidadaoEstado}`);
  return parts.filter(Boolean).join(', ');
}

interface FieldRowProps {
  label: string;
  value: string | null | undefined;
}

function FieldRow({ label, value }: FieldRowProps) {
  if (!value) return null;
  return (
    <View style={styles.fieldRow}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );
}

export function DemandaPDFDocument({ data }: { data: PDFDemandaData }) {
  const telefone = data.cidadaoTelefoneCelular || data.cidadaoTelefoneComercial || '—';

  return (
    <Document
      title={`Demanda #${data.numeroSequencial} — ${data.categoriaNome}`}
      author="DemandaPro"
      subject="Demanda Parlamentar"
    >
      <Page size="A4" style={styles.page}>
        {/* Header bar */}
        <View style={[styles.headerBar, { backgroundColor: data.corPrimaria }]} />

        {/* Header */}
        <View style={styles.headerContainer}>
          {/* Logo */}
          <View style={styles.headerImageBox}>
            {data.logoUrl ? (
              <Image src={data.logoUrl} style={styles.headerImage} />
            ) : (
              <View style={styles.headerImagePlaceholder}>
                <Text style={{ fontSize: 8, color: '#CBD5E1' }}>LOGO</Text>
              </View>
            )}
          </View>

          {/* Center text */}
          <View style={styles.headerCenter}>
            <Text style={styles.headerLabel}>Controle de Atendimento</Text>
            <Text style={[styles.headerName, { color: data.corPrimaria }]}>
              {data.nomeVereador}
            </Text>
            <Text style={styles.headerPartido}>
              {data.partido}
              {data.numeroPartido ? ` • ${data.numeroPartido}` : ''}
            </Text>
          </View>

          {/* Foto do vereador */}
          <View style={styles.headerImageBox}>
            {data.fotoVereadorUrl ? (
              <Image src={data.fotoVereadorUrl} style={styles.headerImage} />
            ) : (
              <View style={styles.headerImagePlaceholder}>
                <Text style={{ fontSize: 8, color: '#CBD5E1' }}>FOTO</Text>
              </View>
            )}
          </View>
        </View>

        {/* Secondary bar */}
        <View style={[styles.secondaryBar, { backgroundColor: data.corSecundaria }]} />

        {/* Title */}
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: data.corPrimaria }]}>
            Demanda Parlamentar — Nº {String(data.numeroSequencial).padStart(3, '0')}
          </Text>
          <Text style={styles.titleDate}>
            Data: {formatDate(data.dataCriacao)}
          </Text>
        </View>

        {/* Dados do Cidadão */}
        <View>
          <Text style={[styles.sectionTitle, { backgroundColor: data.corPrimaria }]}>
            Dados do Cidadão
          </Text>
          <FieldRow label="Nome:" value={data.cidadaoNome} />
          <FieldRow label="Data Nascimento:" value={data.cidadaoDataNascimento ? formatDate(data.cidadaoDataNascimento) : null} />
          <FieldRow label="Endereço:" value={formatEndereco(data)} />
          <FieldRow label="Tel. Comercial:" value={data.cidadaoTelefoneComercial} />
          <FieldRow label="Tel. Celular:" value={data.cidadaoTelefoneCelular} />
          <FieldRow label="E-mail:" value={data.cidadaoEmail} />
          <FieldRow label="Profissão:" value={data.cidadaoProfissao} />
          <FieldRow label="Indicação:" value={data.cidadaoIndicacao} />
        </View>

        {/* Dados do Atendimento */}
        <View>
          <Text style={[styles.sectionTitle, { backgroundColor: data.corPrimaria }]}>
            Dados do Atendimento
          </Text>
          <FieldRow label="Categoria:" value={data.categoriaNome} />
          <FieldRow label="Encaminhado para:" value={data.encaminhadoPara} />
          <FieldRow label="Telefone contato:" value={telefone} />
        </View>

        {/* Descrição */}
        <View>
          <Text style={[styles.sectionTitle, { backgroundColor: data.corPrimaria }]}>
            Descrição da Solicitação
          </Text>
          <Text style={styles.textBlock}>{data.descricao}</Text>
        </View>

        {/* Providências */}
        {data.providenciasTomadas && (
          <View>
            <Text style={[styles.sectionTitle, { backgroundColor: data.corPrimaria }]}>
              Providências Tomadas
            </Text>
            <Text style={styles.textBlock}>{data.providenciasTomadas}</Text>
          </View>
        )}

        {/* Foto */}
        {data.fotoUrl && (
          <View style={styles.photoContainer}>
            <Image src={data.fotoUrl} style={styles.photo} />
            <Text style={styles.photoCaption}>Foto registrada pelo assessor</Text>
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer} fixed>
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>
              Registrado por: {data.assessorNome}
            </Text>
            <Text style={styles.footerText}>
              {data.nomeVereador} — {data.partido}
            </Text>
          </View>
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>
              Gabinete — Câmara Municipal de {data.cidadeCamara}
            </Text>
            <Text style={styles.footerText}>
              {formatDate(data.dataCriacao)}
            </Text>
          </View>
          <Text style={styles.footerBrand}>
            Gerado pelo DemandaPro — demandapro.com.br
          </Text>
        </View>
      </Page>
    </Document>
  );
}
