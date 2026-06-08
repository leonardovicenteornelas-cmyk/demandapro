'use server';

import { createServiceClient } from '@/lib/supabase/server';

// ============================================
// Server Actions — Operações que requerem service_role
// ============================================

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
  role: 'admin_principal' | 'admin_gestor' | 'assessor';
  gabineteId: string;
}): Promise<CreateUserResult> {
  try {
    const supabase = await createServiceClient();
    const email = `${params.cpfDigits}@demandapro.com.br`;
    const password = Math.floor(1000 + Math.random() * 9000).toString();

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
    const newPassword = Math.floor(1000 + Math.random() * 9000).toString();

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

interface CreateDemandaResult {
  success: boolean;
  demandaId?: string;
  numeroSequencial?: number;
  error?: string;
}

/**
 * Cria uma demanda completa: cidadão + demanda + histórico de status.
 * Garante que o demanda_id no histórico é correto.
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

    // 2. Get next sequential number
    const { data: seqData } = await supabase.rpc('get_next_demanda_number', {
      p_gabinete_id: params.gabineteId,
    });
    const nextNumber = seqData || 1;

    // 3. Create demanda — using .select() to get the ID back
    const { data: demanda, error: demandaError } = await supabase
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
      .select('id')
      .single();

    if (demandaError || !demanda) {
      return {
        success: false,
        error: `Erro ao salvar demanda: ${demandaError?.message || 'Desconhecido'}`,
      };
    }

    // 4. Create initial status history — with the CORRECT demanda_id
    await supabase.from('historico_status').insert({
      demanda_id: demanda.id,
      status_anterior: null,
      status_novo: 'em_aberto',
      alterado_por: params.assessorId,
      observacao: 'Demanda registrada',
    });

    return {
      success: true,
      demandaId: demanda.id,
      numeroSequencial: nextNumber,
    };
  } catch (err) {
    return {
      success: false,
      error: `Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`,
    };
  }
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
  senha: string;
}): Promise<CreateMasterResult> {
  try {
    const supabase = await createServiceClient();
    const email = `${params.cpfDigits}@demandapro.com.br`;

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

