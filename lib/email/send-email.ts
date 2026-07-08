'use server';

import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export interface EmailDemandaData {
  // Destinatários
  to: string;
  cc?: string[];
  // Dados da demanda (para o corpo do e-mail)
  numeroSequencial: number;
  categoriaNome: string;
  cidadaoNome: string;
  bairro: string;
  descricao: string;
  assessorNome: string;
  nomeVereador: string;
  dataCriacao: string;
  encaminhadoPara: string | null;
  // Anexos
  pdfBuffer?: Buffer | null;
  pdfFileName?: string;
  docxBuffer?: Buffer | null;
  docxFileName?: string;
}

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

function buildEmailHtml(data: EmailDemandaData): string {
  const numFormatted = String(data.numeroSequencial).padStart(3, '0');

  return `
    <div style="font-family: 'Segoe UI', Calibri, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1E293B;">
      <div style="background: linear-gradient(135deg, #1A3C6B, #2563EB); padding: 24px 32px; border-radius: 12px 12px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 18px; font-weight: 600;">
          📋 Nova Demanda Registrada — #${numFormatted}
        </h1>
        <p style="color: rgba(255,255,255,0.8); margin: 4px 0 0; font-size: 13px;">
          ${data.nomeVereador} • ${formatDate(data.dataCriacao)}
        </p>
      </div>
      
      <div style="background: #FFFFFF; padding: 28px 32px; border: 1px solid #E2E8F0; border-top: none;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-weight: 600; width: 140px;">Categoria:</td>
            <td style="padding: 8px 0;">${data.categoriaNome}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-weight: 600;">Cidadão:</td>
            <td style="padding: 8px 0;">${data.cidadaoNome}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-weight: 600;">Bairro:</td>
            <td style="padding: 8px 0;">${data.bairro}</td>
          </tr>
          ${data.encaminhadoPara ? `
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-weight: 600;">Encaminhado para:</td>
            <td style="padding: 8px 0;">${data.encaminhadoPara}</td>
          </tr>` : ''}
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-weight: 600;">Assessor:</td>
            <td style="padding: 8px 0;">${data.assessorNome}</td>
          </tr>
        </table>
        
        <div style="margin-top: 16px; padding: 16px; background: #F8FAFC; border-radius: 8px; border-left: 4px solid #2563EB;">
          <p style="margin: 0 0 4px; font-weight: 600; color: #475569; font-size: 12px; text-transform: uppercase;">
            Descrição
          </p>
          <p style="margin: 0; color: #1E293B; font-size: 13px; line-height: 1.5;">
            ${data.descricao.substring(0, 500)}${data.descricao.length > 500 ? '...' : ''}
          </p>
        </div>

        <div style="margin-top: 20px; padding: 14px 16px; background: #F0FDF4; border-radius: 8px; border: 1px solid #BBF7D0;">
          <p style="margin: 0; font-size: 13px; color: #166534;">
            📎 <strong>Anexos incluídos:</strong>
            ${data.pdfBuffer ? ' PDF da demanda' : ''}${data.pdfBuffer && data.docxBuffer ? ' •' : ''}${data.docxBuffer ? ' Minuta de ofício (.docx)' : ''}
          </p>
        </div>
      </div>

      <div style="background: #F8FAFC; padding: 16px 32px; border-radius: 0 0 12px 12px; border: 1px solid #E2E8F0; border-top: none; text-align: center;">
        <p style="margin: 0; font-size: 11px; color: #94A3B8;">
          Enviado automaticamente pelo DemandaPro — demandapro.com.br
        </p>
      </div>
    </div>
  `;
}

/**
 * Envia e-mail com PDF da demanda e .docx da minuta de ofício anexados.
 */
export async function sendDemandaEmail(data: EmailDemandaData): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    if (!process.env.RESEND_API_KEY) {
      console.warn('RESEND_API_KEY não configurada. E-mail não enviado.');
      return { success: false, error: 'API key do Resend não configurada.' };
    }

    const numFormatted = String(data.numeroSequencial).padStart(3, '0');
    const subject = `[DemandaPro] Nova demanda #${numFormatted} — ${data.categoriaNome} — ${data.bairro}`;

    // Build attachments
    const attachments: { filename: string; content: Buffer }[] = [];

    if (data.pdfBuffer) {
      attachments.push({
        filename: data.pdfFileName || `demanda-${numFormatted}.pdf`,
        content: data.pdfBuffer,
      });
    }

    if (data.docxBuffer) {
      attachments.push({
        filename: data.docxFileName || `minuta-oficio-${numFormatted}.docx`,
        content: data.docxBuffer,
      });
    }

    const { error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? 'DemandaPro <onboarding@resend.dev>',
      to: [data.to],
      cc: data.cc?.filter(Boolean),
      subject,
      html: buildEmailHtml(data),
      attachments,
    });

    if (error) {
      console.error('Erro ao enviar e-mail via Resend:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error('Erro ao enviar e-mail:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Erro desconhecido',
    };
  }
}
