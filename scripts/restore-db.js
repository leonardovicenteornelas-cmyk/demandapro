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

async function runRestore() {
  console.log('🔄 Iniciando restauração do banco de dados...');

  const backupFilePath = path.join(__dirname, 'backup_dados.json');
  if (!fs.existsSync(backupFilePath)) {
    console.error(`❌ Arquivo de backup não encontrado em: ${backupFilePath}`);
    console.error('Execute "node scripts/backup-db.js" primeiro.');
    process.exit(1);
  }

  const backupData = JSON.parse(fs.readFileSync(backupFilePath, 'utf8'));
  console.log(`📂 Backup carregado. Criado em: ${backupData.timestamp}`);

  let env;
  try {
    env = loadEnv();
  } catch (err) {
    console.error('❌ Erro ao carregar variáveis de ambiente:', err.message);
    process.exit(1);
  }

  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('❌ NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY não definidos no .env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  try {
    // 1. Limpar usuários extras do Auth
    console.log('👥 Limpando usuários de teste do Supabase Auth...');
    const { data: { users: currentUsers }, error: authListError } = await supabase.auth.admin.listUsers({
      perPage: 1000
    });

    if (authListError) {
      throw new Error(`Erro ao listar usuários auth: ${authListError.message}`);
    }

    const backupAuthUserIds = new Set(backupData.authUsers.map(u => u.id));
    let deletedAuthCount = 0;

    for (const user of currentUsers) {
      if (!backupAuthUserIds.has(user.id)) {
        console.log(`   └─ Deletando usuário auth: ${user.email} (${user.id})...`);
        const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id);
        if (deleteError) {
          console.warn(`      ⚠️ Não foi possível deletar ${user.email}: ${deleteError.message}`);
        } else {
          deletedAuthCount++;
        }
      }
    }
    console.log(`✅ ${deletedAuthCount} usuários de teste deletados do Auth.`);

    // 2. Limpar tabelas públicas na ordem inversa de dependências
    const tablesToDelete = [
      'historico_status',
      'solicitacoes_cidadaos',
      'demandas',
      'cidadaos',
      'categorias_demanda',
      'usuarios',
      'parametros_oficio',
      'gabinetes',
      'camaras'
    ];

    console.log('\n🧹 Limpando dados atuais das tabelas públicas...');
    for (const table of tablesToDelete) {
      console.log(`   └─ Limpando tabela: ${table}...`);
      const { error } = await supabase
        .from(table)
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // Deleta todas as linhas
      
      if (error) {
        if (error.message.includes('Could not find the table') || error.message.includes('relation') || error.message.includes('does not exist')) {
          console.warn(`      ⚠️ Tabela ${table} não existe no banco de dados. Ignorando.`);
          continue;
        }
        throw new Error(`Erro ao limpar tabela ${table}: ${error.message}`);
      }
    }
    console.log('✅ Todas as tabelas tratadas foram limpas.');

    // 3. Restaurar dados na ordem correta de dependências
    const tablesToRestore = [
      'camaras',
      'gabinetes',
      'parametros_oficio',
      'usuarios',
      'categorias_demanda',
      'cidadaos',
      'demandas',
      'solicitacoes_cidadaos',
      'historico_status'
    ];

    console.log('\n📥 Reincorporando dados originais do backup...');
    for (const table of tablesToRestore) {
      const rows = backupData.tables[table];
      if (!rows || rows.length === 0) {
        console.log(`   └─ Tabela ${table} não possui dados ou não foi incluída no backup.`);
        continue;
      }

      console.log(`   └─ Restaurando ${rows.length} linhas na tabela: ${table}...`);
      const { error } = await supabase.from(table).insert(rows);
      if (error) {
        if (error.message.includes('Could not find the table') || error.message.includes('relation') || error.message.includes('does not exist')) {
          console.warn(`      ⚠️ Tabela ${table} não existe no banco de dados. Ignorando restauração.`);
          continue;
        }
        throw new Error(`Erro ao restaurar dados da tabela ${table}: ${error.message}`);
      }
    }

    console.log('\n🎉 Restauração concluída com sucesso! Banco de dados voltou ao estado original.');

  } catch (error) {
    console.error('❌ Falha no processo de restauração:', error.message);
    process.exit(1);
  }
}

runRestore();
