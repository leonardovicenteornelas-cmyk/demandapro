'use server';

import { renderToBuffer } from '@react-pdf/renderer';
import { createElement } from 'react';
import { createServiceClient } from '@/lib/supabase/server';
import { DemandaPDFDocument } from './pdf-demanda';

export interface PDFDemandaData {
  numeroSequencial: number;
  dataCriacao: string;
  descricao: string;
  providenciasTomadas: string | null;
  encaminhadoPara: string | null;
  fotoUrl: string | null;
  // Cidadão
  cidadaoNome: string;
  cidadaoRua: string;
  cidadaoNumero: string | null;
  cidadaoBairro: string;
  cidadaoCep: string | null;
  cidadaoCidade: string;
  cidadaoEstado: string;
  cidadaoTelefoneComercial: string | null;
  cidadaoTelefoneCelular: string | null;
  cidadaoEmail: string | null;
  cidadaoProfissao: string | null;
  cidadaoIndicacao: string | null;
  cidadaoDataNascimento: string | null;
  // Categoria
  categoriaNome: string;
  categoriaIcone: string;
  // Assessor
  assessorNome: string;
  // Gabinete
  nomeVereador: string;
  partido: string;
  numeroPartido: string;
  corPrimaria: string;
  corSecundaria: string;
  logoUrl: string | null;
  fotoVereadorUrl: string | null;
  cidadeCamara: string;
}

/**
 * Gera o PDF da demanda e faz upload para o Supabase Storage.
 * Retorna a URL pública do PDF.
 */
export async function generateAndUploadPDF(
  data: PDFDemandaData,
  gabineteId: string,
  demandaId: string
): Promise<string | null> {
  try {
    // Render PDF to buffer using React element
    const element = createElement(DemandaPDFDocument, { data });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdfBuffer = await renderToBuffer(element as any);

    // Upload to Supabase Storage
    const supabase = await createServiceClient();
    const fileName = `${gabineteId}/${demandaId}.pdf`;

    const { error: uploadError } = await supabase.storage
      .from('pdfs-demandas')
      .upload(fileName, pdfBuffer, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (uploadError) {
      console.error('Erro ao fazer upload do PDF:', uploadError);
      return null;
    }

    const { data: urlData } = supabase.storage
      .from('pdfs-demandas')
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (err) {
    console.error('Erro ao gerar PDF:', err);
    return null;
  }
}
