'use server';

import {
  Document as DocxDocument,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  HeadingLevel,
  BorderStyle,
  convertMillimetersToTwip,
} from 'docx';
import { createServiceClient } from '@/lib/supabase/server';

export interface MinutaData {
  // Template e parâmetros
  template: string;
  // Dados do gabinete
  nomeVereador: string;
  cargo: string;
  partido: string;
  numeroPartido: string;
  cidadeCamara: string;
  // Dados da demanda
  numeroSequencial: number;
  dataCriacao: string;
  categoriaNome: string;
  encaminhadoPara: string | null;
  descricao: string;
  providenciasTomadas: string | null;
  // Dados do cidadão
  cidadaoNome: string;
  endereco: string;
  telefone: string;
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

/**
 * Substitui os placeholders no template pelo dados reais.
 */
function replacePlaceholders(template: string, data: MinutaData): string {
  const partidoCompleto = data.numeroPartido
    ? `${data.partido} - ${data.numeroPartido}`
    : data.partido;

  return template
    .replace(/\{\{orgao\}\}/g, data.encaminhadoPara || '(Órgão não especificado)')
    .replace(/\{\{setor\}\}/g, '')
    .replace(/\{\{nome_cidadao\}\}/g, data.cidadaoNome)
    .replace(/\{\{endereco\}\}/g, data.endereco)
    .replace(/\{\{telefone\}\}/g, data.telefone || '—')
    .replace(/\{\{categoria\}\}/g, data.categoriaNome)
    .replace(/\{\{descricao\}\}/g, data.descricao)
    .replace(/\{\{providencias\}\}/g, data.providenciasTomadas || 'Nenhuma até o momento.')
    .replace(/\{\{nome_vereador\}\}/g, data.nomeVereador)
    .replace(/\{\{nome_vereador_upper\}\}/g, data.nomeVereador.toUpperCase())
    .replace(/\{\{partido\}\}/g, partidoCompleto)
    .replace(/\{\{cargo\}\}/g, data.cargo)
    .replace(/\{\{cargo_upper\}\}/g, data.cargo.toUpperCase())
    .replace(/\{\{numero_demanda\}\}/g, String(data.numeroSequencial).padStart(3, '0'))
    .replace(/\{\{data\}\}/g, formatDate(data.dataCriacao))
    .replace(/\{\{cidade\}\}/g, data.cidadeCamara);
}

/**
 * Converte o texto processado em parágrafos do docx.
 */
function textToParagraphs(text: string): Paragraph[] {
  const lines = text.split('\n');
  return lines.map((line) => {
    const trimmed = line.trim();

    // Empty line → spacing
    if (!trimmed) {
      return new Paragraph({ spacing: { after: 120 } });
    }

    // Lines that look like field labels (e.g., "Categoria: Tapa-buraco")
    const fieldMatch = trimmed.match(/^(.+?):\s*(.+)$/);
    if (fieldMatch && fieldMatch[1].length < 30) {
      return new Paragraph({
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: `${fieldMatch[1]}: `,
            bold: true,
            size: 22,
            font: 'Calibri',
          }),
          new TextRun({
            text: fieldMatch[2],
            size: 22,
            font: 'Calibri',
          }),
        ],
      });
    }

    // Regular paragraph
    return new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: trimmed,
          size: 22,
          font: 'Calibri',
        }),
      ],
    });
  });
}

/**
 * Gera o .docx da minuta de ofício e faz upload para o Supabase Storage.
 * Retorna a URL do arquivo e o Buffer (para envio por e-mail).
 */
export async function generateAndUploadDocx(
  data: MinutaData,
  gabineteId: string,
  demandaId: string
): Promise<{ url: string | null; buffer: Buffer | null }> {
  try {
    // Process template
    const processedText = replacePlaceholders(data.template, data);
    const bodyParagraphs = textToParagraphs(processedText);

    // Build document
    const doc = new DocxDocument({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: convertMillimetersToTwip(25),
                bottom: convertMillimetersToTwip(25),
                left: convertMillimetersToTwip(30),
                right: convertMillimetersToTwip(25),
              },
            },
          },
          children: [
            // Header: Gabinete info
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 40 },
              children: [
                new TextRun({
                  text: `GABINETE DO ${data.cargo.toUpperCase()} ${data.nomeVereador.toUpperCase()}`,
                  bold: true,
                  size: 26,
                  font: 'Calibri',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 40 },
              children: [
                new TextRun({
                  text: `${data.partido}${data.numeroPartido ? ` - ${data.numeroPartido}` : ''}`,
                  size: 20,
                  font: 'Calibri',
                  color: '64748B',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 200 },
              children: [
                new TextRun({
                  text: `Câmara Municipal de ${data.cidadeCamara}`,
                  size: 20,
                  font: 'Calibri',
                  color: '64748B',
                }),
              ],
            }),

            // Separator line
            new Paragraph({
              spacing: { after: 200 },
              border: {
                bottom: {
                  style: BorderStyle.SINGLE,
                  size: 1,
                  color: 'CCCCCC',
                },
              },
            }),

            // Title
            new Paragraph({
              alignment: AlignmentType.CENTER,
              heading: HeadingLevel.HEADING_2,
              spacing: { after: 120 },
              children: [
                new TextRun({
                  text: `OFÍCIO — DEMANDA Nº ${String(data.numeroSequencial).padStart(3, '0')}`,
                  bold: true,
                  size: 24,
                  font: 'Calibri',
                }),
              ],
            }),

            // Date
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { after: 300 },
              children: [
                new TextRun({
                  text: `${data.cidadeCamara}, ${formatDate(data.dataCriacao)}`,
                  size: 20,
                  font: 'Calibri',
                  italics: true,
                  color: '64748B',
                }),
              ],
            }),

            // Body (template processed)
            ...bodyParagraphs,

            // Footer separator
            new Paragraph({
              spacing: { before: 400, after: 100 },
              border: {
                bottom: {
                  style: BorderStyle.SINGLE,
                  size: 1,
                  color: 'CCCCCC',
                },
              },
            }),

            // Footer
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 40 },
              children: [
                new TextRun({
                  text: 'Documento gerado pelo DemandaPro',
                  size: 16,
                  font: 'Calibri',
                  color: '94A3B8',
                  italics: true,
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `Demanda nº ${String(data.numeroSequencial).padStart(3, '0')} — ${formatDate(data.dataCriacao)}`,
                  size: 16,
                  font: 'Calibri',
                  color: '94A3B8',
                }),
              ],
            }),
          ],
        },
      ],
    });

    // Generate buffer
    const buffer = await Packer.toBuffer(doc);

    // Upload to Supabase Storage
    const supabase = await createServiceClient();
    const fileName = `${gabineteId}/${demandaId}.docx`;

    const { error: uploadError } = await supabase.storage
      .from('docx-minutas')
      .upload(fileName, buffer, {
        contentType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        upsert: true,
      });

    if (uploadError) {
      console.error('Erro ao fazer upload do DOCX:', uploadError);
      return { url: null, buffer: Buffer.from(buffer) };
    }

    const { data: urlData } = supabase.storage
      .from('docx-minutas')
      .getPublicUrl(fileName);

    return { url: urlData.publicUrl, buffer: Buffer.from(buffer) };
  } catch (err) {
    console.error('Erro ao gerar DOCX:', err);
    return { url: null, buffer: null };
  }
}
