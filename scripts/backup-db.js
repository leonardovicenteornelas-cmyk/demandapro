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

async function runBackup() {
  console.log('🔄 Iniciando backup do banco de dados...');
  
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

  // Create Supabase client with Service Role Key to bypass RLS and list Auth users
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  const backupData = {
    timestamp: new Date().toISOString(),
    authUsers: [],
    tables: {}
  };

  try {
    // 1. Backup Auth Users
    console.log('👥 Buscando usuários do Supabase Auth...');
    const { data: { users }, error: authError } = await supabase.auth.admin.listUsers({
      perPage: 1000
    });

    if (authError) {
      throw new Error(`Erro ao listar usuários do auth: ${authError.message}`);
    }

    backupData.authUsers = users.map(u => ({
      id: u.id,
      email: u.email
    }));
    console.log(`✅ ${backupData.authUsers.length} usuários da Auth encontrados.`);

    // 2. Backup public tables
    const tablesToBackup = [
      'camaras',
      'gabinetes',
      'usuarios',
      'categorias_demanda',
      'cidadaos',
      'demandas',
      'historico_status',
      'solicitacoes_cidadaos',
      'parametros_oficio'
    ];

    for (const table of tablesToBackup) {
      console.log(`📊 Fazendo backup da tabela: ${table}...`);
      const { data, error } = await supabase.from(table).select('*');
      if (error) {
        if (error.message.includes('Could not find the table') || error.message.includes('relation') || error.message.includes('does not exist')) {
          console.warn(`   ⚠️ Tabela ${table} não existe no banco de dados. Ignorando.`);
          continue;
        }
        throw new Error(`Erro ao ler tabela ${table}: ${error.message}`);
      }
      backupData.tables[table] = data || [];
      console.log(`   └─ ✅ ${data.length} linhas salvas.`);
    }

    // Save to backup file
    const backupFilePath = path.join(__dirname, 'backup_dados.json');
    fs.writeFileSync(backupFilePath, JSON.stringify(backupData, null, 2), 'utf8');
    console.log(`\n🎉 Backup concluído com sucesso! Salvo em: ${backupFilePath}`);

  } catch (error) {
    console.error('❌ Falha no processo de backup:', error.message);
    process.exit(1);
  }
}

runBackup();
