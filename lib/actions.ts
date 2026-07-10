'use server';

import { createServiceClient } from '@/lib/supabase/server';

// ============================================
// Server Actions — Operações que requerem service_role
// ============================================

// ============================================
// Auto-Cadastro Público — sem autenticação prévia
// ============================================

interface GabineteOption {
  id: string;
  nome_vereador: string;
  partido: string;
}

/**
 * Retorna a lista de gabinetes ativos para o dropdown de auto-cadastro.
 * Não requer autenticação.
 */
export async function getGabinetes(): Promise<{ data: GabineteOption[]; error?: string }> {
  try {
    const supabase = await createServiceClient();
    const { data, error } = await supabase
      .from('gabinetes')
      .select('id, nome_vereador, partido')
      .eq('ativo', true)
      .order('nome_vereador');

    if (error) return { data: [], error: error.message };
    return { data: (data as GabineteOption[]) || [] };
  } catch (err) {
    return { data: [], error: err instanceof Error ? err.message : 'Erro desconhecido' };
  }
}

interface SelfRegisterResult {
  success: boolean;
  error?: string;
}

/**
 * Cria um auto-cadastro público com status_cadastro = 'pendente'.
 * Não requer usuário autenticado — chamado diretamente da tela de login.
 * O Chefe de Gabinete precisará aprovar antes do acesso ser liberado.
 */
export async function selfRegisterUser(params: {
  nome: string;
  cpfDigits: string;
  email: string;
  gabineteId: string;
}): Promise<SelfRegisterResult> {
  try {
    const supabase = await createServiceClient();
    const email = params.email.trim().toLowerCase();

    // Verifica CPF duplicado
    const { data: existingCpf } = await supabase
      .from('usuarios')
      .select('id')
      .eq('cpf', params.cpfDigits)
      .limit(1);

    if (existingCpf && existingCpf.length > 0) {
      return { success: false, error: 'Este CPF já está cadastrado no sistema.' };
    }

    // Verifica e-mail duplicado no auth
    const { data: existingEmail } = await supabase
      .from('usuarios')
      .select('id')
      .eq('email', email)
      .limit(1);

    if (existingEmail && existingEmail.length > 0) {
      return { success: false, error: 'Este e-mail já está cadastrado no sistema.' };
    }

    // Cria usuário no Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password: '000000',
      email_confirm: true,
    });

    if (authError || !authData.user) {
      return {
        success: false,
        error: `Erro ao criar conta: ${authError?.message || 'Erro desconhecido'}`,
      };
    }

    // Insere na tabela usuarios com status pendente
    const { error: dbError } = await supabase.from('usuarios').insert({
      id: authData.user.id,
      nome: params.nome.trim(),
      cpf: params.cpfDigits,
      email,
      role: 'assessor',
      gabinete_id: params.gabineteId,
      ativo: false,
      status_cadastro: 'pendente',
      pode_registrar_demandas: false,
    });

    if (dbError) {
      // Rollback: remove o usuário do Auth se o insert falhar
      await supabase.auth.admin.deleteUser(authData.user.id);
      return { success: false, error: `Erro ao salvar cadastro: ${dbError.message}` };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: `Erro de conexão: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
}

interface CreateUserResult {
  success: boolean;
  userId?: string;
  password?: string;
  error?: string;
}

/**
 * Cria um novo usuário no Supabase Auth + tabela usuarios.
 * Usa service_role para não afetar a sessão do admin logado.
 */
export async function createUser(params: {
  nome: string;
  cpfDigits: string;
  email: string;
  role: 'admin_principal' | 'admin_gestor' | 'assessor';
  gabineteId: string;
}): Promise<CreateUserResult> {
  try {
    const supabase = await createServiceClient();
    const email = params.email.trim().toLowerCase();
    const password = '000000';

    // Check if CPF already exists
    const { data: existing } = await supabase
      .from('usuarios')
      .select('id')
      .eq('cpf', params.cpfDigits)
      .limit(1);

    if (existing && existing.length > 0) {
      return { success: false, error: 'CPF já cadastrado no sistema.' };
    }

    // Create auth user with service role (won't affect current session)
    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (authError || !authData.user) {
      return {
        success: false,
        error: `Erro ao criar conta: ${authError?.message || 'Erro desconhecido'}`,
      };
    }

    // Create usuario record
    const { error: dbError } = await supabase.from('usuarios').insert({
      id: authData.user.id,
      nome: params.nome.trim(),
      cpf: params.cpfDigits,
      email,
      role: params.role,
      gabinete_id: params.gabineteId,
      ativo: true,
    });

    if (dbError) {
      // Rollback: delete the auth user if DB insert fails
      await supabase.auth.admin.deleteUser(authData.user.id);
      return { success: false, error: `Erro ao salvar: ${dbError.message}` };
    }

    return {
      success: true,
      userId: authData.user.id,
      password,
    };
  } catch (err) {
    return {
      success: false,
      error: `Erro de conexão: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
}

interface ResetPasswordResult {
  success: boolean;
  newPassword?: string;
  error?: string;
}

/**
 * Reseta a senha de um usuário no Supabase Auth.
 * Requer service_role — só pode ser chamado de Server Actions.
 */
export async function resetUserPassword(
  userId: string
): Promise<ResetPasswordResult> {
  try {
    const supabase = await createServiceClient();
    const newPassword = '000000';

    const { error } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword,
    });

    if (error) {
      return { success: false, error: `Erro: ${error.message}` };
    }

    return { success: true, newPassword };
  } catch (err) {
    return {
      success: false,
      error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
}


// ============================================
// Gestão de Usuários — Aprovação e Perfis
// ============================================

interface ApproveUserResult {
  success: boolean;
  error?: string;
}

/**
 * Aprova um usuário pendente (muda status_cadastro para 'ativo').
 * Pode ser chamado pelo Chefe de Gabinete (admin_principal) ou Master.
 */
export async function approveUser(userId: string): Promise<ApproveUserResult> {
  try {
    const supabase = await createServiceClient();
    const { error } = await supabase
      .from('usuarios')
      .update({ status_cadastro: 'ativo', ativo: true })
      .eq('id', userId);

    if (error) return { success: false, error: `Erro: ${error.message}` };
    return { success: true };
  } catch (err) {
    return { success: false, error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}` };
  }
}

/**
 * Rejeita / bloqueia um usuário (muda status_cadastro para 'inativo').
 */
export async function rejectUser(userId: string): Promise<ApproveUserResult> {
  try {
    const supabase = await createServiceClient();
    const { error } = await supabase
      .from('usuarios')
      .update({ status_cadastro: 'inativo', ativo: false })
      .eq('id', userId);

    if (error) return { success: false, error: `Erro: ${error.message}` };
    return { success: true };
  } catch (err) {
    return { success: false, error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}` };
  }
}

interface UpdateRoleResult {
  success: boolean;
  error?: string;
}

/**
 * Atualiza os perfis de um usuário existente.
 * Salva o array `perfis` e mantém role/pode_registrar_demandas sincronizados para compatibilidade.
 * Só pode ser chamado pelo Master.
 */
export async function updateUserRole(
  userId: string,
  newRole: 'master' | 'admin_principal' | 'admin_gestor' | 'assessor',
  podeRegistrarDemandas?: boolean,
  perfis?: string[]
): Promise<UpdateRoleResult> {
  try {
    const supabase = await createServiceClient();
    const updateData: Record<string, unknown> = { role: newRole };
    if (podeRegistrarDemandas !== undefined) {
      updateData.pode_registrar_demandas = podeRegistrarDemandas;
    }
    if (perfis !== undefined) {
      updateData.perfis = perfis;
    }

    const { error } = await supabase
      .from('usuarios')
      .update(updateData)
      .eq('id', userId);

    if (error) return { success: false, error: `Erro: ${error.message}` };
    return { success: true };
  } catch (err) {
    return { success: false, error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}` };
  }
}

interface ToggleStatusResult {
  success: boolean;
  error?: string;
}

/**
 * Ativa ou inativa um usuário.
 * Usuários inativos não conseguem logar (status_cadastro = 'inativo' / 'ativo').
 */
export async function toggleUserStatus(
  userId: string,
  ativo: boolean
): Promise<ToggleStatusResult> {
  try {
    const supabase = await createServiceClient();
    const { error } = await supabase
      .from('usuarios')
      .update({ ativo, status_cadastro: ativo ? 'ativo' : 'inativo' })
      .eq('id', userId);

    if (error) return { success: false, error: `Erro: ${error.message}` };
    return { success: true };
  } catch (err) {
    return { success: false, error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}` };
  }
}

interface CreateAssessorResult {
  success: boolean;
  userId?: string;
  password?: string;
  error?: string;
}

/**
 * Cria um assessor com status_cadastro = 'pendente'.
 * O assessor fica bloqueado até o Chefe de Gabinete aprovar.
 */
export async function createAssessorPendente(params: {
  nome: string;
  cpfDigits: string;
  email: string;
  gabineteId: string;
  podeRegistrarDemandas?: boolean;
}): Promise<CreateAssessorResult> {
  try {
    const supabase = await createServiceClient();
    const email = params.email.trim().toLowerCase();
    const password = '000000';

    // Check if CPF already exists
    const { data: existing } = await supabase
      .from('usuarios')
      .select('id')
      .eq('cpf', params.cpfDigits)
      .limit(1);

    if (existing && existing.length > 0) {
      return { success: false, error: 'CPF já cadastrado no sistema.' };
    }

    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (authError || !authData.user) {
      return { success: false, error: `Erro ao criar conta: ${authError?.message || 'Erro desconhecido'}` };
    }

    // Create usuario record with status_cadastro = 'pendente'
    const { error: dbError } = await supabase.from('usuarios').insert({
      id: authData.user.id,
      nome: params.nome.trim(),
      cpf: params.cpfDigits,
      email,
      role: 'assessor',
      gabinete_id: params.gabineteId,
      ativo: false,
      status_cadastro: 'pendente',
      pode_registrar_demandas: params.podeRegistrarDemandas ?? false,
    });

    if (dbError) {
      await supabase.auth.admin.deleteUser(authData.user.id);
      return { success: false, error: `Erro ao salvar: ${dbError.message}` };
    }

    return { success: true, userId: authData.user.id, password };
  } catch (err) {
    return { success: false, error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}` };
  }
}

interface CreateDemandaResult {
  success: boolean;
  demandaId?: string;
  numeroSequencial?: number;
  error?: string;
}

/**
 * Cria uma demanda completa: cidadão + demanda + histórico de status.
 * Após salvar, gera PDF + .docx da minuta e envia por e-mail.
 * Grava snapshot dos parâmetros do ofício para imutabilidade.
 */
export async function createDemanda(params: {
  gabineteId: string;
  assessorId: string;
  cidadao: {
    nome: string;
    data_nascimento: string | null;
    rua: string;
    numero: string | null;
    bairro: string;
    cep: string | null;
    cidade: string;
    estado: string;
    telefone_comercial: string | null;
    telefone_celular: string | null;
    email: string | null;
    profissao: string | null;
    indicacao: string | null;
  };
  categoriaId: string;
  categoriaNome: string;
  encaminhadoPara: string | null;
  descricao: string;
  providencias: string | null;
  fotoUrl: string | null;
}): Promise<CreateDemandaResult> {
  try {
    const supabase = await createServiceClient();

    // 1. Create cidadão
    const { data: cidadao, error: cidadaoError } = await supabase
      .from('cidadaos')
      .insert({
        gabinete_id: params.gabineteId,
        ...params.cidadao,
      })
      .select('id')
      .single();

    if (cidadaoError || !cidadao) {
      return {
        success: false,
        error: `Erro ao salvar cidadão: ${cidadaoError?.message || 'Desconhecido'}`,
      };
    }

    // 2 & 3. Insert demanda — query MAX directly to avoid race conditions
    // Retries up to 5x in case of concurrent inserts hitting the unique constraint.
    let nextNumber = 0;
    let demandaId = '';
    let dataCriacao = '';
    let lastError: string | null = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      // Query the current max directly from the table (no RPC needed)
      const { data: maxRow } = await supabase
        .from('demandas')
        .select('numero_sequencial')
        .eq('gabinete_id', params.gabineteId)
        .order('numero_sequencial', { ascending: false })
        .limit(1)
        .single();

      nextNumber = ((maxRow?.numero_sequencial ?? 0) + 1) + attempt;

      const { data: d, error: e } = await supabase
        .from('demandas')
        .insert({
          numero_sequencial: nextNumber,
          gabinete_id: params.gabineteId,
          assessor_id: params.assessorId,
          cidadao_id: cidadao.id,
          categoria_id: params.categoriaId,
          encaminhado_para: params.encaminhadoPara,
          descricao: params.descricao,
          providencias_tomadas: params.providencias,
          foto_url: params.fotoUrl,
          status: 'em_aberto',
        })
        .select('id, data_criacao, numero_sequencial')
        .single();

      if (!e && d) {
        demandaId = d.id;
        dataCriacao = d.data_criacao;
        nextNumber = d.numero_sequencial;
        break;
      }

      if (e?.message?.includes('unique') || e?.message?.includes('duplicate')) {
        lastError = e.message;
        continue; // retry with incremented number
      }

      // Non-conflict error → fail immediately
      return {
        success: false,
        error: `Erro ao salvar demanda: ${e?.message || 'Desconhecido'}`,
      };
    }

    if (!demandaId) {
      return {
        success: false,
        error: `Erro ao salvar demanda: conflito de número sequencial após 5 tentativas. (${lastError})`,
      };
    }

    // 4. Create initial status history
    await supabase.from('historico_status').insert({
      demanda_id: demandaId,
      status_anterior: null,
      status_novo: 'em_aberto',
      alterado_por: params.assessorId,
      observacao: 'Demanda registrada',
    });

    // 5. Generate PDF + DOCX + send email (async, non-blocking)
    // This runs in the background so the assessor gets immediate feedback
    generateDocumentsAndNotify({
      demandaId: demandaId,
      dataCriacao: dataCriacao,
      gabineteId: params.gabineteId,
      assessorId: params.assessorId,
      numeroSequencial: nextNumber,
      cidadao: params.cidadao,
      categoriaId: params.categoriaId,
      categoriaNome: params.categoriaNome,
      encaminhadoPara: params.encaminhadoPara,
      descricao: params.descricao,
      providencias: params.providencias,
      fotoUrl: params.fotoUrl,
    }).catch((err) => {
      console.error('Erro ao gerar documentos/enviar e-mail:', err);
    });

    return {
      success: true,
      demandaId: demandaId,
      numeroSequencial: nextNumber,
    };
  } catch (err) {
    return {
      success: false,
      error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
}

/**
 * Gera PDF + DOCX e envia e-mail. Roda em background após criação da demanda.
 */
async function generateDocumentsAndNotify(params: {
  demandaId: string;
  dataCriacao: string;
  gabineteId: string;
  assessorId: string;
  numeroSequencial: number;
  cidadao: {
    nome: string;
    data_nascimento: string | null;
    rua: string;
    numero: string | null;
    bairro: string;
    cep: string | null;
    cidade: string;
    estado: string;
    telefone_comercial: string | null;
    telefone_celular: string | null;
    email: string | null;
    profissao: string | null;
    indicacao: string | null;
  };
  categoriaId: string;
  categoriaNome: string;
  encaminhadoPara: string | null;
  descricao: string;
  providencias: string | null;
  fotoUrl: string | null;
}): Promise<void> {
  const supabase = await createServiceClient();

  // Fetch gabinete data
  const { data: gabinete } = await supabase
    .from('gabinetes')
    .select('*, camara:camaras(cidade)')
    .eq('id', params.gabineteId)
    .single();

  if (!gabinete) return;

  // Fetch assessor name
  const { data: assessor } = await supabase
    .from('usuarios')
    .select('nome')
    .eq('id', params.assessorId)
    .single();

  // Fetch parametros do ofício
  const { data: parametros } = await supabase
    .from('parametros_oficio')
    .select('*')
    .eq('gabinete_id', params.gabineteId)
    .single();

  const cidadeCamara = gabinete.camara?.cidade || '';
  const assessorNome = assessor?.nome || 'Assessor';

  // Build endereço completo
  const enderecoParts = [params.cidadao.rua];
  if (params.cidadao.numero) enderecoParts.push(params.cidadao.numero);
  enderecoParts.push(params.cidadao.bairro);
  if (params.cidadao.cep) enderecoParts.push(`CEP: ${params.cidadao.cep}`);
  enderecoParts.push(`${params.cidadao.cidade}/${params.cidadao.estado}`);
  const enderecoCompleto = enderecoParts.filter(Boolean).join(', ');

  const telefone = params.cidadao.telefone_celular || params.cidadao.telefone_comercial || '—';

  // --- Generate PDF ---
  let pdfUrl: string | null = null;
  let pdfBuffer: Buffer | null = null;
  try {
    const { generateAndUploadPDF } = await import('@/lib/pdf/generate-pdf');
    const pdfData = {
      numeroSequencial: params.numeroSequencial,
      dataCriacao: params.dataCriacao,
      descricao: params.descricao,
      providenciasTomadas: params.providencias,
      encaminhadoPara: params.encaminhadoPara,
      fotoUrl: params.fotoUrl,
      cidadaoNome: params.cidadao.nome,
      cidadaoRua: params.cidadao.rua,
      cidadaoNumero: params.cidadao.numero,
      cidadaoBairro: params.cidadao.bairro,
      cidadaoCep: params.cidadao.cep,
      cidadaoCidade: params.cidadao.cidade,
      cidadaoEstado: params.cidadao.estado,
      cidadaoTelefoneComercial: params.cidadao.telefone_comercial,
      cidadaoTelefoneCelular: params.cidadao.telefone_celular,
      cidadaoEmail: params.cidadao.email,
      cidadaoProfissao: params.cidadao.profissao,
      cidadaoIndicacao: params.cidadao.indicacao,
      cidadaoDataNascimento: params.cidadao.data_nascimento,
      categoriaNome: params.categoriaNome,
      categoriaIcone: '',
      assessorNome,
      nomeVereador: gabinete.nome_vereador,
      partido: gabinete.partido || '',
      numeroPartido: gabinete.numero_partido || '',
      corPrimaria: gabinete.cor_primaria || '#1A3C6B',
      corSecundaria: gabinete.cor_secundaria || '#F5A623',
      logoUrl: gabinete.logo_url,
      fotoVereadorUrl: gabinete.foto_vereador_url,
      cidadeCamara,
    };

    pdfUrl = await generateAndUploadPDF(pdfData, params.gabineteId, params.demandaId);

    // Also get the buffer for email attachment
    if (pdfUrl) {
      try {
        const { data: fileData } = await supabase.storage
          .from('pdfs-demandas')
          .download(`${params.gabineteId}/${params.demandaId}.pdf`);
        if (fileData) {
          const arrayBuf = await fileData.arrayBuffer();
          pdfBuffer = Buffer.from(arrayBuf);
        }
      } catch {
        console.warn('Não foi possível baixar PDF para anexar ao e-mail');
      }
    }
  } catch (err) {
    console.error('Erro ao gerar PDF:', err);
  }

  // --- Generate DOCX ---
  let docxUrl: string | null = null;
  let docxBuffer: Buffer | null = null;
  let snapshotOficio = null;

  // Use default template if parametros not configured
  const defaultTemplate = `Ao Ilmo. Sr.(a) Secretário(a) da {{orgao}},

O Gabinete do {{cargo}} {{nome_vereador}} ({{partido}}), da Câmara Municipal de {{cidade}}, vem por meio deste solicitar providências quanto à seguinte demanda:

Categoria: {{categoria}}
Solicitante: {{nome_cidadao}}
Endereço: {{endereco}}
Telefone: {{telefone}}

Descrição da solicitação:
{{descricao}}

Providências já tomadas:
{{providencias}}

Atenciosamente,
Gabinete do {{cargo}} {{nome_vereador}}
Câmara Municipal de {{cidade}}

Demanda nº {{numero_demanda}} — {{data}}`;

  const template = parametros?.template_minuta || defaultTemplate;
  const nomeVereadorOficio = parametros?.nome_vereador_oficio || gabinete.nome_vereador;
  const cargoOficio = parametros?.cargo_oficio || 'Vereador';

  try {
    const { generateAndUploadDocx } = await import('@/lib/docx/generate-docx');
    const minutaData = {
      template,
      nomeVereador: nomeVereadorOficio,
      cargo: cargoOficio,
      partido: gabinete.partido || '',
      numeroPartido: gabinete.numero_partido || '',
      cidadeCamara,
      numeroSequencial: params.numeroSequencial,
      dataCriacao: params.dataCriacao,
      categoriaNome: params.categoriaNome,
      encaminhadoPara: params.encaminhadoPara,
      descricao: params.descricao,
      providenciasTomadas: params.providencias,
      cidadaoNome: params.cidadao.nome,
      endereco: enderecoCompleto,
      telefone,
    };

    const result = await generateAndUploadDocx(minutaData, params.gabineteId, params.demandaId);
    docxUrl = result.url;
    docxBuffer = result.buffer;

    // Build snapshot (imutável)
    const emailDestinatario = parametros?.email_minuta || gabinete.email_gabinete || '';
    snapshotOficio = {
      template_usado: template,
      nome_vereador: nomeVereadorOficio,
      cargo: cargoOficio,
      partido: `${gabinete.partido || ''}${gabinete.numero_partido ? ` - ${gabinete.numero_partido}` : ''}`,
      orgao_destinatario: params.encaminhadoPara || '',
      email_enviado_para: emailDestinatario,
      data_geracao: new Date().toISOString(),
    };
  } catch (err) {
    console.error('Erro ao gerar DOCX:', err);
  }

  // --- Update demanda with URLs + snapshot ---
  const updateData: Record<string, unknown> = {};
  if (pdfUrl) updateData.pdf_url = pdfUrl;
  if (docxUrl) updateData.docx_url = docxUrl;
  if (snapshotOficio) updateData.snapshot_oficio = snapshotOficio;

  if (Object.keys(updateData).length > 0) {
    await supabase
      .from('demandas')
      .update(updateData)
      .eq('id', params.demandaId);
  }

  // --- Send email ---
  // Desativado conforme solicitação do usuário.
  // O assessor agora copia a minuta diretamente na tela de gestão de demandas.
  /*
  const emailTo = parametros?.email_minuta || gabinete.email_gabinete;
  if (emailTo) {
    try {
      const { sendDemandaEmail } = await import('@/lib/email/send-email');
      await sendDemandaEmail({
        to: emailTo,
        cc: parametros?.emails_copia || [],
        numeroSequencial: params.numeroSequencial,
        categoriaNome: params.categoriaNome,
        cidadaoNome: params.cidadao.nome,
        bairro: params.cidadao.bairro,
        descricao: params.descricao,
        assessorNome,
        nomeVereador: gabinete.nome_vereador,
        dataCriacao: params.dataCriacao,
        encaminhadoPara: params.encaminhadoPara,
        pdfBuffer,
        pdfFileName: `demanda-${String(params.numeroSequencial).padStart(3, '0')}.pdf`,
        docxBuffer,
        docxFileName: `minuta-oficio-${String(params.numeroSequencial).padStart(3, '0')}.docx`,
      });
    } catch (err) {
      console.error('Erro ao enviar e-mail:', err);
    }
  }
  */
}

interface CreateGabineteResult {
  success: boolean;
  gabineteId?: string;
  adminPassword?: string;
  error?: string;
}

/**
 * Cria um gabinete + Admin Principal vinculado.
 * Usa service_role para criar o auth user sem afetar a sessão master.
 */
export async function createGabinete(params: {
  nomeVereador: string;
  partido: string;
  numeroPartido: string;
  emailGabinete: string;
  camaraId: string;
  adminNome: string;
  adminCpfDigits: string;
  adminEmail: string;
}): Promise<CreateGabineteResult> {
  try {
    const supabase = await createServiceClient();

    // 1. Create gabinete
    const { data: gabinete, error: gabError } = await supabase
      .from('gabinetes')
      .insert({
        nome_vereador: params.nomeVereador,
        partido: params.partido,
        numero_partido: params.numeroPartido,
        email_gabinete: params.emailGabinete,
        camara_id: params.camaraId,
      })
      .select('id')
      .single();

    if (gabError || !gabinete) {
      return {
        success: false,
        error: `Erro ao criar gabinete: ${gabError?.message}`,
      };
    }

    // 2. Create Admin Principal using server action
    const userResult = await createUser({
      nome: params.adminNome,
      cpfDigits: params.adminCpfDigits,
      email: params.adminEmail.trim().toLowerCase(),
      role: 'admin_principal',
      gabineteId: gabinete.id,
    });

    if (!userResult.success) {
      // Rollback gabinete
      await supabase.from('gabinetes').delete().eq('id', gabinete.id);
      return { success: false, error: userResult.error };
    }

    return {
      success: true,
      gabineteId: gabinete.id,
      adminPassword: userResult.password,
    };
  } catch (err) {
    return {
      success: false,
      error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
}

interface CreateMasterResult {
  success: boolean;
  error?: string;
}

/**
 * Cria o primeiro usuário Master no Supabase Auth + banco.
 * Usa service_role para contornar limites de taxa (rate limits) e confirmações de e-mail.
 */
export async function createMasterUser(params: {
  nome: string;
  cpfDigits: string;
  email: string;
  senha: string;
}): Promise<CreateMasterResult> {
  try {
    const supabase = await createServiceClient();
    const email = params.email.trim().toLowerCase();

    // Verifica se já existe master
    const { data: existingMaster } = await supabase
      .from('usuarios')
      .select('id')
      .eq('role', 'master')
      .limit(1);

    if (existingMaster && existingMaster.length > 0) {
      return {
        success: false,
        error: 'Já existe um usuário Master no sistema. Esta página não pode ser usada novamente.',
      };
    }

    // Se o usuário existir no Auth mas não no banco (órfão), deletamos ele do Auth para recriar de forma limpa.
    try {
      const { data: listUsers } = await supabase.auth.admin.listUsers();
      const existingAuthUser = listUsers?.users?.find(u => u.email === email);
      if (existingAuthUser) {
        const { data: dbUser } = await supabase
          .from('usuarios')
          .select('id')
          .eq('id', existingAuthUser.id)
          .limit(1);

        if (!dbUser || dbUser.length === 0) {
          await supabase.auth.admin.deleteUser(existingAuthUser.id);
        }
      }
    } catch (e) {
      console.error('Erro ao verificar usuário órfão no Auth:', e);
    }

    // Cria o usuário auth via admin (ignora rate limits de signup do client)
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password: params.senha,
      email_confirm: true,
    });

    if (authError || !authData.user) {
      return {
        success: false,
        error: `Erro ao criar conta Master: ${authError?.message || 'Erro desconhecido'}`,
      };
    }

    // Cria o registro na tabela usuarios
    const { error: dbError } = await supabase.from('usuarios').insert({
      id: authData.user.id,
      nome: params.nome.trim(),
      cpf: params.cpfDigits,
      email,
      role: 'master',
      gabinete_id: null,
      ativo: true,
    });

    if (dbError) {
      // Rollback: deleta o auth user se falhar no banco
      await supabase.auth.admin.deleteUser(authData.user.id);
      return {
        success: false,
        error: `Erro ao salvar no banco de dados: ${dbError.message}`,
      };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: `Erro de conexão: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
}

// ============================================
// Parâmetros do Ofício — CRUD
// ============================================

import type { OrgaoPrefeitura } from '@/lib/types';

interface SaveParametrosResult {
  success: boolean;
  error?: string;
}

/**
 * Salva ou atualiza os parâmetros do ofício de um gabinete.
 * Usa upsert (insert on conflict update).
 */
export async function saveParametrosOficio(params: {
  gabineteId: string;
  emailMinuta: string | null;
  emailsCopia: string[];
  nomeVereadorOficio: string | null;
  cargoOficio: string;
  orgaosPrefeitura: OrgaoPrefeitura[];
  templateMinuta: string;
}): Promise<SaveParametrosResult> {
  try {
    const supabase = await createServiceClient();

    const { error } = await supabase
      .from('parametros_oficio')
      .upsert(
        {
          gabinete_id: params.gabineteId,
          email_minuta: params.emailMinuta,
          emails_copia: params.emailsCopia,
          nome_vereador_oficio: params.nomeVereadorOficio,
          cargo_oficio: params.cargoOficio,
          orgaos_prefeitura: params.orgaosPrefeitura,
          template_minuta: params.templateMinuta,
        },
        { onConflict: 'gabinete_id' }
      );

    if (error) {
      return { success: false, error: `Erro ao salvar parâmetros: ${error.message}` };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
}

interface UpdateEmailResult {
  success: boolean;
  error?: string;
}

/**
 * Atualiza o e-mail de um usuário no Supabase Auth + tabela usuarios.
 * Como o usuário comum não tem permissão RLS para UPDATE, usamos o service_role.
 */
export async function updateUserEmail(
  userId: string,
  newEmail: string
): Promise<UpdateEmailResult> {
  try {
    const supabase = await createServiceClient();
    const email = newEmail.trim().toLowerCase();

    // 1. Atualiza no Auth
    const { error: authError } = await supabase.auth.admin.updateUserById(userId, {
      email,
      email_confirm: true, // Auto-confirma
    });

    if (authError) {
      return { success: false, error: `Erro no Auth: ${authError.message}` };
    }

    // 2. Atualiza no Banco
    const { error: dbError } = await supabase
      .from('usuarios')
      .update({ email })
      .eq('id', userId);

    if (dbError) {
      return { success: false, error: `Erro no Banco: ${dbError.message}` };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: `Erro de conexão: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
}

// ============================================
// Categorias de Demanda — Gerenciamento via service_role
// (Evita falhas silenciosas de RLS no cliente)
// ============================================

interface CategoriaResult {
  success: boolean;
  error?: string;
}

/**
 * Cria uma nova categoria de demanda para o gabinete.
 * Usa service_role para evitar bloqueio de RLS no cliente.
 */
export async function createCategoria(params: {
  nome: string;
  descricao: string | null;
  icone: string;
  gabineteId: string;
}): Promise<CategoriaResult> {
  try {
    const supabase = await createServiceClient();
    const { error } = await supabase.from('categorias_demanda').insert({
      nome: params.nome.trim(),
      descricao: params.descricao || null,
      icone: params.icone,
      is_padrao: false,
      gabinete_id: params.gabineteId,
      ativo: true,
    });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Erro desconhecido' };
  }
}

/**
 * Atualiza uma categoria de demanda existente.
 * Usa service_role para evitar bloqueio de RLS no cliente.
 */
export async function updateCategoria(params: {
  id: string;
  nome: string;
  descricao: string | null;
  icone: string;
}): Promise<CategoriaResult> {
  try {
    const supabase = await createServiceClient();
    const { error } = await supabase
      .from('categorias_demanda')
      .update({ nome: params.nome.trim(), descricao: params.descricao || null, icone: params.icone })
      .eq('id', params.id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Erro desconhecido' };
  }
}

/**
 * Ativa ou desativa uma categoria de demanda.
 * Usa service_role para evitar bloqueio de RLS no cliente.
 */
export async function toggleCategoriaAtivo(
  categoriaId: string,
  ativo: boolean
): Promise<CategoriaResult> {
  try {
    const supabase = await createServiceClient();
    const { error } = await supabase
      .from('categorias_demanda')
      .update({ ativo })
      .eq('id', categoriaId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Erro desconhecido' };
  }
}

/**
 * Exclui permanentemente uma categoria de demanda.
 * Usa service_role para evitar bloqueio de RLS no cliente.
 */
export async function deleteCategoria(
  categoriaId: string
): Promise<CategoriaResult> {
  try {
    const supabase = await createServiceClient();
    const { error } = await supabase
      .from('categorias_demanda')
      .delete()
      .eq('id', categoriaId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Erro desconhecido' };
  }
}

export async function updateDemandaAndCidadao(params: {
  demandaId: string;
  cidadaoId: string | null;
  demandaData: {
    descricao: string;
    categoria_id: string;
    providencias_tomadas: string | null;
  };
  cidadaoData: {
    nome: string;
    data_nascimento: string | null;
    rua: string;
    numero: string | null;
    bairro: string;
    cep: string | null;
    cidade: string;
    estado: string;
    telefone_celular: string | null;
    telefone_comercial: string | null;
    email: string | null;
    profissao: string | null;
    indicacao: string | null;
  } | null;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createServiceClient();

    // 1. Update Demanda
    const { error: demandaError } = await supabase
      .from('demandas')
      .update({
        descricao: params.demandaData.descricao,
        categoria_id: params.demandaData.categoria_id,
        providencias_tomadas: params.demandaData.providencias_tomadas,
      })
      .eq('id', params.demandaId);

    if (demandaError) {
      return { success: false, error: `Erro ao atualizar demanda: ${demandaError.message}` };
    }

    // 2. Update Cidadao
    if (params.cidadaoId && params.cidadaoData) {
      const { error: cidadaoError } = await supabase
        .from('cidadaos')
        .update({
          nome: params.cidadaoData.nome,
          data_nascimento: params.cidadaoData.data_nascimento || null,
          rua: params.cidadaoData.rua,
          numero: params.cidadaoData.numero || null,
          bairro: params.cidadaoData.bairro,
          cep: params.cidadaoData.cep || null,
          cidade: params.cidadaoData.cidade,
          estado: params.cidadaoData.estado,
          telefone_celular: params.cidadaoData.telefone_celular || null,
          telefone_comercial: params.cidadaoData.telefone_comercial || null,
          email: params.cidadaoData.email || null,
          profissao: params.cidadaoData.profissao || null,
          indicacao: params.cidadaoData.indicacao || null,
        })
        .eq('id', params.cidadaoId);

      if (cidadaoError) {
        return { success: false, error: `Erro ao atualizar cidadão: ${cidadaoError.message}` };
      }
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Erro desconhecido' };
  }
}



