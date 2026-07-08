const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Helper to load environment variables from .env.local
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env.local');
  if (!fs.existsSync(envPath)) {
    throw new Error('.env.local file not found at: ' + envPath);
  }
  const content = fs.readFileSync(envPath, 'utf8');
  const env = {};
  content.split(/\r?\n/).forEach(line => {
    line = line.trim();
    if (line && !line.startsWith('#')) {
      const index = line.indexOf('=');
      if (index !== -1) {
        const key = line.substring(0, index).trim();
        const value = line.substring(index + 1).trim();
        env[key] = value;
      }
    }
  });
  return env;
}

// Faux data lists for generating realistic mock data
const BAIRROS = ['Centro', 'Jardim América', 'Vila Nova', 'Santo Antônio', 'Planalto', 'Bela Vista', 'Santa Luzia', 'Novo Horizonte'];
const PROFISSOES = ['Autônomo', 'Comerciante', 'Dona de Casa', 'Professor(a)', 'Aposentado(a)', 'Motorista', 'Enfermeiro(a)', 'Estudante', 'Pedreiro'];
const INDICACOES = ['Amigo do Vereador', 'Redes Sociais', 'Indicação Comunitária', 'Mutirão de Bairro', 'Atendimento Direto', 'Whatsapp do Gabinete'];

const NOMES_CIDADAOS = [
  'Carlos Eduardo Silva', 'Ana Paula Souza Cruz', 'Marcos Oliveira Santos', 'Renata Santos Ferreira',
  'João Gabriel Lima', 'Juliana Rezende Rocha', 'Thiago Mendes Almeida', 'Fernanda Costa Pinheiro',
  'Luiz Felipe Duarte', 'Patrícia Gomes Morais', 'Gabriel Henrique Castro', 'Camila Martins Nogueira',
  'Rodrigo Antunes Barbosa', 'Larissa Vieira Cardoso', 'Bruno César Fonseca', 'Cláudia Regina Jesus',
  'Ricardo Augusto Ramos', 'Amanda Letícia Lopes', 'Lucas Matheus Viana', 'Sônia Maria Teixeira'
];

const DESCRICOES_DEMANDAS = [
  { cat: 'Tapa-buraco / Pavimentação', desc: 'Buraco de grande porte na via asfáltica dificultando a passagem de veículos e ônibus escolares.' },
  { cat: 'Iluminação pública', desc: 'Poste com lâmpada queimada há mais de duas semanas, deixando a rua escura e insegura para pedestres.' },
  { cat: 'Poda de árvore', desc: 'Galhos de árvore de grande porte encostando na fiação elétrica de alta tensão, com risco de curto-circuito.' },
  { cat: 'Limpeza urbana / Coleta de lixo', desc: 'Acúmulo de lixo e entulho em terreno público abandonado, atraindo animais peçonhentos e insetos.' },
  { cat: 'Esgoto e drenagem', desc: 'Bueiro entupido com retorno de água pluvial e esgoto para a calçada nos dias de chuva.' },
  { cat: 'Calçada danificada', desc: 'Calçada de acesso público danificada por raízes de árvore, impedindo a acessibilidade de cadeirantes.' },
  { cat: 'Sinalização de trânsito', desc: 'Ausência de placa de PARE e pintura de faixa de pedestres em cruzamento perigoso perto de escola municipal.' },
  { cat: 'Manutenção de parques e praças', desc: 'Brinquedos do parquinho infantil da praça quebrados e mato muito alto cobrindo os bancos.' },
  { cat: 'Saúde (UBS, encaminhamentos)', desc: 'Demora para agendamento de consulta com médico especialista (oftalmologista) para cidadão idoso.' },
  { cat: 'Educação (escolas, creches)', desc: 'Solicitação de reparo no ar-condicionado de sala de aula da creche municipal do bairro.' },
  { cat: 'Segurança pública', desc: 'Pedido de intensificação do policiamento e rondas preventivas na praça central durante a noite.' },
  { cat: 'Transporte público', desc: 'Falta de cobertura/abrigo e assento no ponto de ônibus da avenida principal do bairro.' },
  { cat: 'Meio ambiente', desc: 'Denúncia de descarte irregular de efluentes químicos/esgoto doméstico diretamente em córrego local.' },
  { cat: 'Assistência social', desc: 'Cidadão necessita de inclusão no cadastro único para recebimento de auxílio-alimentação e benefício social.' },
  { cat: 'Habitação', desc: 'Dúvidas e solicitação de apoio para regularização fundiária de loteamento no bairro Novo Horizonte.' }
];

async function runSeed() {
  console.log('🌱 Iniciando geração de dados mockados para testes...');

  let env;
  try {
    env = loadEnv();
  } catch (err) {
    console.error('❌ Erro ao carregar variáveis de ambiente:', err.message);
    process.exit(1);
  }

  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  try {
    // 1. Obter Gabinete e Câmara ativos no banco de dados
    console.log('🔍 Buscando Gabinete ativo...');
    const { data: gabinetes, error: gabError } = await supabase
      .from('gabinetes')
      .select('id, camara_id')
      .eq('ativo', true)
      .limit(1);

    if (gabError || !gabinetes || gabinetes.length === 0) {
      throw new Error('Não há gabinetes ativos cadastrados no banco de dados. Cadastre um gabinete no painel master antes.');
    }
    const gabineteId = gabinetes[0].id;
    console.log(`📌 Gabinete Selecionado: ID ${gabineteId}`);

    // 2. Obter categorias de demanda
    console.log('🔍 Buscando categorias de demanda...');
    const { data: categorias, error: catError } = await supabase
      .from('categorias_demanda')
      .select('id, nome')
      .or(`gabinete_id.eq.${gabineteId},is_padrao.eq.true`);

    if (catError || !categorias || categorias.length === 0) {
      throw new Error('Nenhuma categoria de demanda encontrada.');
    }
    console.log(`✅ ${categorias.length} categorias encontradas.`);

    // 3. Criar assessores (1 Interno + 5 de Campo)
    console.log('\n👤 Criando novos assessores no sistema (Auth + usuarios)...');
    
    // Lista de assessores a criar
    const assessoresMock = [
      { nome: 'Assessor Interno Lucas', email: 'interno.lucas@demandapro.com.br', cpf: '99900000001', podeRegistrar: true },
      { nome: 'Assessor Campo Pedro', email: 'campo.pedro@demandapro.com.br', cpf: '99900000002', podeRegistrar: false },
      { nome: 'Assessor Campo Mariana', email: 'campo.mariana@demandapro.com.br', cpf: '99900000003', podeRegistrar: false },
      { nome: 'Assessor Campo Thiago', email: 'campo.thiago@demandapro.com.br', cpf: '99900000004', podeRegistrar: false },
      { nome: 'Assessor Campo Beatriz', email: 'campo.beatriz@demandapro.com.br', cpf: '99900000005', podeRegistrar: false },
      { nome: 'Assessor Campo Gustavo', email: 'campo.gustavo@demandapro.com.br', cpf: '99900000006', podeRegistrar: false }
    ];

    const assessoresCriados = [];

    for (const ass of assessoresMock) {
      // Verificar se já existe
      const { data: existingUser } = await supabase
        .from('usuarios')
        .select('id')
        .eq('cpf', ass.cpf)
        .limit(1);

      let userId;

      if (existingUser && existingUser.length > 0) {
        userId = existingUser[0].id;
        console.log(`   └─ Assessor ${ass.nome} já existe com ID ${userId}.`);
      } else {
        // Criar na Auth
        console.log(`   └─ Criando conta de e-mail: ${ass.email}...`);
        const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
          email: ass.email,
          password: '000000',
          email_confirm: true
        });

        if (authErr) {
          console.warn(`      ⚠️ Falha ao criar Auth para ${ass.email}: ${authErr.message}`);
          continue;
        }

        userId = authData.user.id;

        // Criar registro na tabela pública
        const { error: dbErr } = await supabase.from('usuarios').insert({
          id: userId,
          nome: ass.nome,
          cpf: ass.cpf,
          email: ass.email,
          role: 'assessor',
          gabinete_id: gabineteId,
          ativo: true,
          pode_registrar_demandas: ass.podeRegistrar,
          status_cadastro: 'ativo'
        });

        if (dbErr) {
          console.error(`      ❌ Erro ao salvar assessor no banco: ${dbErr.message}`);
          // Rollback
          await supabase.auth.admin.deleteUser(userId);
          continue;
        }
      }

      assessoresCriados.push({
        id: userId,
        nome: ass.nome,
        podeRegistrar: ass.podeRegistrar
      });
    }

    // Buscar assessores já existentes no gabinete para que também ganhem demandas nos testes
    console.log('🔍 Buscando assessores já existentes no gabinete...');
    const { data: preExistingAssessors, error: preAssessorsError } = await supabase
      .from('usuarios')
      .select('id, nome, cpf, pode_registrar_demandas')
      .eq('gabinete_id', gabineteId)
      .eq('role', 'assessor');

    if (!preAssessorsError && preExistingAssessors) {
      preExistingAssessors.forEach(pa => {
        if (!assessoresMock.some(mock => mock.cpf === pa.cpf)) {
          assessoresCriados.push({
            id: pa.id,
            nome: pa.nome,
            podeRegistrar: pa.pode_registrar_demandas
          });
          console.log(`   └─ Assessor pré-existente incluído na distribuição: ${pa.nome}`);
        }
      });
    }

    if (assessoresCriados.length === 0) {
      throw new Error('Nenhum assessor pôde ser criado para rodar o seed.');
    }
    console.log(`✅ ${assessoresCriados.length} assessores prontos.`);

    // 4. Criar Cidadãos de Teste
    console.log('\n👥 Cadastrando cidadãos de teste no CRM...');
    const cidadaosCriados = [];
    for (let i = 0; i < NOMES_CIDADAOS.length; i++) {
      const nome = NOMES_CIDADAOS[i];
      const telefone = `(11) 9${Math.floor(10000000 + Math.random() * 90000000)}`;
      const bairro = BAIRROS[Math.floor(Math.random() * BAIRROS.length)];
      const profissao = PROFISSOES[Math.floor(Math.random() * PROFISSOES.length)];
      const indicacao = INDICACOES[Math.floor(Math.random() * INDICACOES.length)];

      const { data, error } = await supabase
        .from('cidadaos')
        .insert({
          gabinete_id: gabineteId,
          nome,
          data_nascimento: `19${Math.floor(50 + Math.random() * 50)}-0${Math.floor(1 + Math.random() * 9)}-${Math.floor(10 + Math.random() * 18)}`,
          rua: `Rua das Flores, nº ${Math.floor(1 + Math.random() * 1500)}`,
          bairro,
          cidade: 'Cidade Modelo',
          estado: 'SP',
          telefone_celular: telefone,
          email: `${nome.toLowerCase().replace(/\s+/g, '.')}@exemplo.com`,
          profissao,
          indicacao
        })
        .select('id, nome')
        .single();

      if (error) {
        console.warn(`   ⚠️ Erro ao cadastrar cidadão ${nome}: ${error.message}`);
      } else {
        cidadaosCriados.push(data);
      }
    }
    console.log(`✅ ${cidadaosCriados.length} cidadãos cadastrados com sucesso.`);

    if (cidadaosCriados.length === 0) {
      throw new Error('Nenhum cidadão cadastrado para criar as demandas.');
    }

    // 5. Cadastrar demandas
    console.log('\n📋 Registrando demandas parlamentares de teste...');
    const statusOpcoes = ['em_aberto', 'encaminhado_prefeitura', 'em_andamento', 'concluido', 'arquivado'];
    
    // Obter número sequencial máximo atual
    const { data: maxSeqData } = await supabase
      .from('demandas')
      .select('numero_sequencial')
      .eq('gabinete_id', gabineteId)
      .order('numero_sequencial', { ascending: false })
      .limit(1);
    
    let baseSeq = maxSeqData && maxSeqData.length > 0 ? maxSeqData[0].numero_sequencial : 0;

    let demandasCriadas = 0;

    // Criaremos pelo menos uma demanda para cada tipo (descrição mockada)
    for (let idx = 0; idx < DESCRICOES_DEMANDAS.length; idx++) {
      const item = DESCRICOES_DEMANDAS[idx];
      // Encontrar a categoria correspondente no banco
      const categoriaObj = categorias.find(c => c.nome.toLowerCase().includes(item.cat.split(' ')[0].toLowerCase())) || categorias[0];
      
      // Distribuir de forma equilibrada entre todos os assessores (incluindo pré-existentes como o Manoel)
      const assessorIndex = Math.floor(Math.random() * assessoresCriados.length);
      const assessor = assessoresCriados[assessorIndex];
      const cidadao = cidadaosCriados[Math.floor(Math.random() * cidadaosCriados.length)];
      
      const status = statusOpcoes[Math.floor(Math.random() * statusOpcoes.length)];
      const numSequencial = ++baseSeq;

      // Inserir demanda
      const { data: demData, error: demError } = await supabase
        .from('demandas')
        .insert({
          numero_sequencial: numSequencial,
          gabinete_id: gabineteId,
          assessor_id: assessor.id,
          cidadao_id: cidadao.id,
          categoria_id: categoriaObj.id,
          descricao: item.desc,
          status,
          encaminhado_para: status !== 'em_aberto' ? 'Secretaria Municipal de Obras e Serviços Urbanos' : null,
          providencias_tomadas: status === 'concluido' ? 'Serviço executado com sucesso e verificado in loco pela assessoria.' : null
        })
        .select('id')
        .single();

      if (demError) {
        console.warn(`   ⚠️ Erro ao registrar demanda #${numSequencial}: ${demError.message}`);
        continue;
      }

      demandasCriadas++;

      // Criar Histórico de Status da Demanda
      const historicos = [];
      
      // Sempre começa em aberto
      historicos.push({
        demanda_id: demData.id,
        status_anterior: null,
        status_novo: 'em_aberto',
        alterado_por: assessor.id,
        observacao: 'Demanda registrada no sistema.'
      });

      if (status !== 'em_aberto') {
        // Encaminhado
        historicos.push({
          demanda_id: demData.id,
          status_anterior: 'em_aberto',
          status_novo: 'encaminhado_prefeitura',
          alterado_por: assessor.id,
          observacao: 'Ofício de encaminhamento gerado e enviado para a prefeitura.'
        });

        if (status === 'em_andamento' || status === 'concluido' || status === 'arquivado') {
          historicos.push({
            demanda_id: demData.id,
            status_anterior: 'encaminhado_prefeitura',
            status_novo: status,
            alterado_por: assessor.id,
            observacao: status === 'concluido' 
              ? 'Conclusão registrada após confirmação da execução pela prefeitura.' 
              : 'Alteração de status realizada pelo gabinete.'
          });
        }
      }

      await supabase.from('historico_status').insert(historicos);
    }

    // Criar mais algumas demandas extras para avolumar os testes (totalizando mais de 30)
    for (let extra = 0; extra < 18; extra++) {
      const item = DESCRICOES_DEMANDAS[Math.floor(Math.random() * DESCRICOES_DEMANDAS.length)];
      const categoriaObj = categorias.find(c => c.nome.toLowerCase().includes(item.cat.split(' ')[0].toLowerCase())) || categorias[0];
      
      const assessorIndex = Math.floor(Math.random() * assessoresCriados.length);
      const assessor = assessoresCriados[assessorIndex];
      const cidadao = cidadaosCriados[Math.floor(Math.random() * cidadaosCriados.length)];
      const status = statusOpcoes[Math.floor(Math.random() * statusOpcoes.length)];
      const numSequencial = ++baseSeq;

      const { data: demData, error: demError } = await supabase
        .from('demandas')
        .insert({
          numero_sequencial: numSequencial,
          gabinete_id: gabineteId,
          assessor_id: assessor.id,
          cidadao_id: cidadao.id,
          categoria_id: categoriaObj.id,
          descricao: item.desc + ' (Demanda complementar do bairro)',
          status,
          encaminhado_para: status !== 'em_aberto' ? 'Departamento competente da prefeitura' : null
        })
        .select('id')
        .single();

      if (!demError && demData) {
        demandasCriadas++;
        await supabase.from('historico_status').insert({
          demanda_id: demData.id,
          status_anterior: null,
          status_novo: 'em_aberto',
          alterado_por: assessor.id,
          observacao: 'Demanda complementar registrada.'
        });
      }
    }

    console.log(`✅ ${demandasCriadas} demandas criadas com sucesso.`);
    console.log('\n🎉 Geração de massa de testes concluída com sucesso!');
    console.log('\n📌 Contas de teste criadas (Senha padrão: "000000"):');
    assessoresMock.forEach(ass => {
      console.log(`   - ${ass.nome}: E-mail: ${ass.email} | CPF: ${ass.cpf} | Perfil: ${ass.podeRegistrar ? 'Interno (Vê tudo)' : 'Campo (Vê apenas as dele)'}`);
    });

  } catch (error) {
    console.error('❌ Falha ao rodar o script de seed:', error.message);
    process.exit(1);
  }
}

runSeed();
