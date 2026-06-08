# DemandaPro — Guia de Execução Passo a Passo
**Como desenvolver o sistema usando Antigravity + Claude**
Proprietário: Leonardo | Versão 1.0

---

## COMO USAR ESTE GUIA

Este documento contém os prompts exatos que você deve colar no Antigravity em cada etapa do desenvolvimento. A ideia é simples:

1. **No início de cada sessão nova no Antigravity**, cole o "Prompt de Contexto Global" (logo abaixo) + o prompt específico da etapa que você vai executar.
2. **Execute o que o Claude gerar**, teste, e só avance para o próximo passo quando estiver funcionando.
3. **Se travar em algum passo**, não pule — peça ao Claude para detalhar mais ou resolver o erro antes de continuar.

---

## PROMPT DE CONTEXTO GLOBAL
*(Cole sempre no início de cada sessão nova no Antigravity, antes do prompt da etapa)*

```
Você está me ajudando a desenvolver o DemandaPro, um sistema de gestão de demandas parlamentares para câmaras municipais brasileiras.

Vou te enviar dois documentos de referência:
1. Especificação Técnica Completa — descreve tudo que o sistema deve fazer
2. Guia de Execução — lista todas as etapas de desenvolvimento em ordem

Preciso que você leia e entenda os dois documentos antes de começar qualquer coisa. Após lê-los, me confirme que entendeu o projeto respondendo com um resumo em 5 linhas do que é o DemandaPro e o que vamos construir juntos.

Sou iniciante em programação. Me explique tudo de forma simples, sempre me dizendo exatamente o que fazer, em qual pasta, em qual arquivo, e qual comando rodar. Nunca assuma que eu sei algo — sempre mostre o passo completo.

[COLE AQUI O CONTEÚDO COMPLETO DA ESPECIFICAÇÃO TÉCNICA]

[COLE AQUI O CONTEÚDO COMPLETO DESTE GUIA]
```

---

## PRÉ-REQUISITOS
*(Fazer antes de abrir o Antigravity — apenas uma vez)*

### O que instalar na sua máquina

**1. Node.js**
- Acesse: nodejs.org
- Baixe a versão "LTS" (a recomendada)
- Instale normalmente, clicando em avançar em tudo
- Para verificar se funcionou: abra o terminal e digite `node --version`

**2. Git**
- Acesse: git-scm.com
- Baixe e instale (pode deixar todas as opções padrão)
- Para verificar: no terminal, `git --version`

**3. VS Code / Antigravity**
- Certifique-se de que o Antigravity está aberto e funcionando

### Contas que precisa criar (gratuitas)

| Serviço | Site | Para que serve |
|---|---|---|
| Supabase | supabase.com | Banco de dados (você já tem) |
| Vercel | vercel.com | Hospedagem do sistema |
| Resend | resend.com | Envio de e-mails automáticos |

---

## FASE 1 — MVP (Primeiro cliente: Neném da Farmácia)

---

### PASSO 1 — Criar o projeto Next.js

**O que vai acontecer:** O Claude vai gerar o comando para criar o projeto e configurar tudo que é necessário (Tailwind, estrutura de pastas, dependências).

**Prompt para colar no Antigravity:**
```
Vamos começar o desenvolvimento do DemandaPro. 

Crie o projeto Next.js 14 com App Router, Tailwind CSS e TypeScript. 
O projeto deve se chamar "demandapro".
Inclua também as seguintes dependências já instaladas:
- @supabase/supabase-js
- @supabase/ssr
- lucide-react
- @react-pdf/renderer
- resend
- exceljs
- react-hook-form
- zod

Após criar o projeto, configure o arquivo manifest.json para PWA com nome "DemandaPro", cor de tema azul escuro (#1A3C6B) e display standalone.

Me mostre o comando exato para criar o projeto e depois a estrutura de pastas que devo ter.
```

**O que fazer depois:** Cole o comando gerado no seu terminal dentro da pasta onde quer criar o projeto. Quando terminar, abra a pasta no Antigravity.

---

### PASSO 2 — Configurar o Supabase e criar as tabelas

**O que vai acontecer:** O Claude vai gerar os scripts SQL para criar todas as tabelas do banco de dados no Supabase, incluindo as regras de segurança (RLS).

**Prompt para colar no Antigravity:**
```
Agora vamos configurar o banco de dados no Supabase.

Gere o script SQL completo para criar todas as tabelas do DemandaPro conforme a especificação:
- camaras
- gabinetes
- usuarios
- categorias_demanda (já com as 15 categorias padrão inseridas)
- cidadaos
- demandas
- historico_status
- solicitacoes_cidadaos

Para cada tabela, inclua:
1. A criação da tabela com todos os campos e tipos corretos
2. As policies de Row Level Security (RLS) — cada usuário só acessa dados do seu próprio gabinete. O Master (role = 'master') acessa tudo via service role.
3. Os índices necessários para performance (busca por gabinete_id, CPF, protocolo)

Também gere o script para criar o bucket de armazenamento no Supabase Storage para: fotos de demandas, logos de gabinetes e fotos de vereadores.

Me explique passo a passo onde rodar esse script no painel do Supabase.
```

**O que fazer depois:** Acesse seu projeto no supabase.com → SQL Editor → cole e rode o script gerado. Depois configure as variáveis de ambiente no arquivo `.env.local` com as chaves do seu Supabase.

---

### PASSO 3 — Sistema de autenticação e perfis de acesso

**O que vai acontecer:** O Claude vai criar o sistema de login com CPF e senha, proteger as rotas por perfil e configurar o "manter logado" para assessores.

**Prompt para colar no Antigravity:**
```
Crie o sistema completo de autenticação do DemandaPro.

Preciso de:
1. Página de login (/login) — campo CPF (com máscara) + senha + checkbox "Manter logado" (30 dias para assessores, 8 horas para admins)
2. Middleware do Next.js que protege as rotas por perfil:
   - /assessor/* → somente role = assessor
   - /admin/* → somente role = admin_principal ou admin_gestor
   - /master/* → somente role = master
   - /transparencia/* e /protocolo → público, sem login
3. Hook useUser() que retorna o usuário logado com role e gabinete_id
4. Função de logout

O login deve ser feito com CPF (não e-mail). O CPF deve ser validado com máscara (000.000.000-00) antes de enviar.

Use Supabase Auth com e-mail como identificador interno, mas a interface só mostra campo CPF para o usuário. O e-mail interno pode ser cpf@demandapro.internal.

Crie também uma página /master/setup para eu criar o primeiro usuário Master manualmente (acessada apenas uma vez, depois desabilitada).
```

**O que fazer depois:** Teste o login criando seu usuário Master pela página /master/setup. Verifique se o redirecionamento por perfil está funcionando.

---

### PASSO 4 — Painel Master e primeiro gabinete

**O que vai acontecer:** O Claude vai criar o painel do Master com as funções de criar câmaras, gabinetes e o primeiro Admin Principal.

**Prompt para colar no Antigravity:**
```
Crie o painel Master do DemandaPro (/master).

Preciso das seguintes páginas:

1. /master/dashboard — painel com totais gerais: câmaras cadastradas, gabinetes ativos, total de demandas no sistema, usuários ativos

2. /master/camaras — listagem e criação de câmaras (nome, cidade, estado)

3. /master/gabinetes — listagem de todos os gabinetes com:
   - Nome do vereador, câmara, status (ativo/inativo)
   - Botão para criar novo gabinete
   - Ao criar: nome do vereador, partido, número, câmara vinculada, e-mail do gabinete, e criação automática do Admin Principal (nome, CPF, senha temporária)

4. /master/usuarios — listagem de todos os usuários do sistema com filtros por role e gabinete. Opção de resetar senha.

O layout do Master deve ser simples e funcional — sidebar com navegação, sem identidade visual personalizada (é o painel interno do dono do sistema).
```

**O que fazer depois:** Crie a Câmara Municipal de Belo Horizonte e o gabinete do Neném da Farmácia com o Admin Principal dele. Faça login com esse admin para testar o próximo passo.

---

### PASSO 5 — Configurações de identidade visual do gabinete

**O que vai acontecer:** O Admin Principal vai poder personalizar o gabinete com logo, foto do vereador e cores.

**Prompt para colar no Antigravity:**
```
Crie a página de configurações de identidade visual do gabinete (/admin/configuracoes).

Campos:
- Upload de logo (PNG/JPG, máx 2MB, preview ao vivo)
- Upload de foto do vereador (PNG/JPG, máx 2MB, preview ao vivo)
- Nome do vereador
- Partido e número do partido
- Cor primária (color picker)
- Cor secundária (color picker)
- E-mail de notificação (para onde os PDFs das demandas serão enviados)

As imagens devem ser salvas no Supabase Storage.

Ao salvar, as cores devem ser aplicadas imediatamente como variáveis CSS globais para aquele gabinete — botões, cabeçalhos e elementos principais da interface do admin e assessor devem usar essas cores.

Inclua um preview em tempo real mostrando como ficará o cabeçalho dos documentos PDF: logo à esquerda, foto do vereador à direita, nome e partido centralizado.
```

**O que fazer depois:** Configure o gabinete do Neném da Farmácia com logo e cores reais para testar a personalização.

---

### PASSO 6 — Gestão de assessores e categorias

**O que vai acontecer:** O Admin Principal vai poder criar assessores e gerenciar as categorias de demanda.

**Prompt para colar no Antigravity:**
```
Crie as páginas de gestão de assessores e categorias para o Admin Principal.

1. /admin/assessores:
   - Listagem com nome, CPF, status (ativo/inativo), última atividade
   - Criar assessor: nome, CPF, senha temporária (gerada automaticamente e exibida uma vez)
   - Criar Admin Gestor: mesmos campos + role admin_gestor
   - Ativar/desativar assessor
   - Resetar senha

2. /admin/categorias:
   - Listagem das 15 categorias padrão + categorias personalizadas do gabinete
   - Categorias padrão mostram tag "Padrão do sistema" e não podem ser deletadas
   - Criar categoria personalizada: nome + ícone (select de ícones Lucide)
   - Ativar/desativar categoria (não deleta, preserva histórico)

As senhas temporárias dos assessores devem ser simples (ex: 4 dígitos numéricos) para facilitar o repasse a pessoas com menos familiaridade com tecnologia.
```

**O que fazer depois:** Crie 2 assessores de teste. Faça login com um deles para testar o próximo passo.

---

### PASSO 7 — Tela de registro de demanda (Assessor)

**O que vai acontecer:** A tela mais importante do sistema — o formulário mobile que os assessores usam em campo. Deve ser ultra simples.

**Prompt para colar no Antigravity:**
```
Crie a interface completa do assessor, com foco total em mobile (tela de 375px+).

Páginas:

1. /assessor — tela inicial com:
   - Saudação com nome do assessor
   - Botão grande e centralizado: "Registrar Nova Demanda"
   - Lista simples das últimas 10 demandas registradas por este assessor (categoria, endereço, data, status como badge colorido)

2. /assessor/nova-demanda — formulário dividido em duas seções:

SEÇÃO 1 — DADOS DO CIDADÃO:
- Nome completo (obrigatório)
- Data de nascimento
- Rua (obrigatório)
- Número
- Bairro (obrigatório)
- CEP (máscara)
- Cidade (pré-preenchida, editável)
- Estado (pré-preenchido, editável)
- Telefone comercial (máscara)
- Telefone celular (máscara)
- E-mail
- Profissão
- Indicação (quem indicou o cidadão a procurar o gabinete)

SEÇÃO 2 — DADOS DA SOLICITAÇÃO:
- Categoria (cards visuais com ícone e nome — não dropdown)
- Encaminhado para (texto livre)
- Descrição/solicitação (textarea, obrigatório)
- Providências tomadas (textarea)
- Foto (botão com câmera — abre câmera do celular diretamente)

Campos automáticos (não visíveis): data/hora, assessor, vereador, número sequencial.

Botão "Salvar Demanda" fixo no rodapé da tela.

Após salvar: tela de confirmação com animação de sucesso, número do atendimento gerado, e botão "Registrar outra demanda".

Design: simples, fonte grande (18px mínimo), botões com altura mínima de 56px, cores do gabinete aplicadas.
```

**O que fazer depois:** Acesse pelo celular (abra o link do localhost no Wi-Fi ou use o túnel do Vercel). Teste registrar uma demanda do início ao fim como se fosse um assessor em campo.

---

### PASSO 8 — Geração de PDF e envio por e-mail

**O que vai acontecer:** Cada demanda salva vai gerar automaticamente um PDF padronizado com a identidade do gabinete e enviar por e-mail.

**Prompt para colar no Antigravity:**
```
Implemente a geração automática de PDF e o envio por e-mail ao salvar uma demanda.

1. TEMPLATE DO PDF (usando @react-pdf/renderer):
Cabeçalho:
- Logo do gabinete (esquerda)
- Foto do vereador (direita)
- Nome do vereador + partido + número (centro)
- Linha colorida com a cor primária do gabinete

Corpo:
- Título: "CONTROLE DE ATENDIMENTO Nº [sequencial]"
- Data e hora do registro
- DADOS PESSOAIS: todos os campos do cidadão preenchidos em layout de ficha
- DADOS DO ATENDIMENTO: categoria, encaminhado para, descrição, providências tomadas
- FOTO: se houver, exibir em tamanho adequado (máx metade da largura)

Rodapé:
- "Registrado por: [nome do assessor]"
- "Gabinete Vereador [nome] — Câmara Municipal de [cidade]"
- "Gerado pelo DemandaPro"
- Linha colorida com cor secundária do gabinete

2. ENVIO POR E-MAIL (usando Resend):
- Destinatário: e-mail configurado nas configurações do gabinete
- Assunto: "DemandaPro | Nova demanda — [Categoria] | Nº [sequencial] | [Data]"
- Corpo: resumo simples com categoria, endereço, nome do cidadão e nome do assessor
- Anexo: PDF gerado

3. O PDF deve ser salvo no Supabase Storage e o link salvo no campo pdf_url da demanda.

Configure a variável de ambiente RESEND_API_KEY e me explique como obter a chave no site do Resend.
```

**O que fazer depois:** Registre uma demanda e verifique se o e-mail chegou com o PDF anexado. Abra o PDF e confira se a identidade visual está correta.

---

### PASSO 9 — Painel do Admin (demandas, status e filtros)

**O que vai acontecer:** O painel administrativo com todas as demandas, filtros e atualização de status.

**Prompt para colar no Antigravity:**
```
Crie o painel administrativo completo do DemandaPro.

1. /admin/dashboard:
   - Cards com totais: Em Aberto / Em Andamento / Concluídas / Total do mês
   - Gráfico de barras: demandas por categoria (últimos 30 dias)
   - Gráfico de barras: demandas por assessor (produtividade)
   - Lista das últimas 5 demandas registradas

2. /admin/demandas:
   - Tabela com: nº, categoria (ícone + nome), cidadão, endereço, assessor, data, status (badge colorido)
   - Filtros: status / assessor / categoria / período (data início e fim) / busca por texto
   - Paginação (20 por página)
   - Botão exportar lista (PDF ou Excel)

3. /admin/demandas/[id]:
   - Todos os dados da demanda e do cidadão
   - Foto registrada
   - Botão download PDF
   - Histórico de status: linha do tempo com data, hora, responsável e observação
   - Botão "Alterar status" → modal com select do novo status + campo de observação opcional

Os status devem ter cores distintas:
- Em Aberto: cinza
- Encaminhado à Prefeitura: azul
- Em Andamento: amarelo/laranja
- Concluído: verde
- Arquivado: vermelho apagado
```

**O que fazer depois:** Acesse o painel como Admin e verifique se as demandas registradas aparecem, se os filtros funcionam e se a alteração de status registra o histórico corretamente.

---

### PASSO 10 — CRM de Cidadãos

**O que vai acontecer:** O admin vai poder buscar qualquer cidadão e ver todo o histórico de atendimentos dele.

**Prompt para colar no Antigravity:**
```
Crie a seção de CRM de cidadãos do painel admin.

1. /admin/cidadaos:
   - Busca por nome, telefone, bairro ou e-mail
   - Listagem com: nome, telefone celular, bairro, total de atendimentos, data do último atendimento
   - Clique no cidadão → ficha completa

2. /admin/cidadaos/[id]:
   - Todos os dados pessoais do cidadão
   - Histórico completo de demandas: lista cronológica com categoria, descrição resumida, assessor, status atual e data
   - Clique em qualquer demanda → vai para o detalhe da demanda
   - Botão para exportar ficha do cidadão em PDF

Este módulo permite ao gabinete saber quantas vezes um cidadão já foi atendido, por qual assessor, e quais problemas foram resolvidos — essencial para a gestão política do mandato.
```

**O que fazer depois:** Busque o cidadão registrado no passo anterior. Verifique se o histórico aparece corretamente.

---

### PASSO 11 — Deploy no Vercel

**O que vai acontecer:** O sistema vai para o ar e poderá ser acessado de qualquer celular via internet.

**Prompt para colar no Antigravity:**
```
Me guie no processo completo de deploy do DemandaPro no Vercel.

Preciso saber:
1. Como conectar o repositório Git ao Vercel (passo a passo)
2. Quais variáveis de ambiente configurar no painel do Vercel (as mesmas do .env.local)
3. Como configurar o domínio personalizado quando eu comprar (ex: demandapro.com.br)
4. Como verificar se o deploy funcionou corretamente
5. Como fazer updates futuros (quando modificar o código, como enviar a atualização)

Me explique como criar o repositório no GitHub se eu ainda não tiver feito isso.
```

**O que fazer depois:** Acesse a URL gerada pelo Vercel no seu celular e teste o login e o registro de demanda. Envie o link para o Neném da Farmácia testar com assessores reais.

---

## FASE 2 — Produto Comercializável

---

### PASSO 12 — Portal público de transparência e ranking

**Prompt para colar no Antigravity:**
```
Crie o portal público de transparência do DemandaPro, acessível sem login.

1. /transparencia — página principal:
   - Título: "Transparência Parlamentar — Câmara Municipal de [cidade]"
   - Ranking de vereadores por demandas concluídas no mês atual (cards com foto, nome, partido, número de concluídas)
   - Filtro por período: mês atual / trimestre / ano / personalizado
   - Totalizador geral da câmara: total de demandas, total concluídas, total de gabinetes ativos
   - Ranking secundário: total de solicitações de cidadãos recebidas e convertidas

2. /transparencia/[slug-do-vereador]:
   - Foto e logo do vereador (identidade visual do gabinete)
   - Cards de totais por status
   - Gráfico de demandas por categoria
   - Gráfico de evolução mensal (linha do tempo)
   - Botão: "Solicitar atendimento" → leva ao formulário do cidadão
   - Não exibe dados pessoais de cidadãos nem nomes de assessores

O slug do vereador deve ser gerado automaticamente a partir do nome (ex: "Neném da Farmácia" → "nenem-da-farmacia").

O design deve ser limpo, moderno e transmitir credibilidade institucional.
```

---

### PASSO 13 — Portal do Cidadão e sistema de protocolo

**Prompt para colar no Antigravity:**
```
Implemente o portal do cidadão com sistema de protocolo.

1. /solicitar/[slug-gabinete] — formulário público:
   - Nome completo (obrigatório)
   - Telefone
   - E-mail
   - Endereço do problema (obrigatório)
   - Descrição da solicitação (obrigatório)
   - Foto (opcional)
   - Checkbox: "Quero receber atualizações" → se marcado, exige e-mail ou telefone

   Ao enviar:
   - Gera número de protocolo no formato BH-2025-00423 (sigla cidade + ano + sequencial)
   - Exibe protocolo em destaque com instrução para anotar
   - Envia e-mail de confirmação se o cidadão optou por notificações
   - Salva na tabela solicitacoes_cidadaos com status "aguardando_triagem"

2. /protocolo — consulta pública:
   - Campo único: número do protocolo
   - Exibe: status atual, data do envio, nome do gabinete, histórico de atualizações com datas, observação do admin (se houver)
   - Não exibe dados internos

3. /admin/solicitacoes — painel de triagem (aba separada das demandas):
   - Lista de solicitações com badge de novas não lidas
   - Filtros: status / período
   - Ao clicar: dados completos + opções:
     → Aceitar e converter em demanda (abre formulário pré-preenchido)
     → Arquivar (campo obrigatório de motivo)
   - Campo de observação pública (aparece para o cidadão no protocolo)

4. Notificações automáticas por e-mail ao cidadão (via Resend) a cada mudança de status, para quem optou por receber.
```

---

### PASSO 14 — Relatórios em PDF e Excel

**Prompt para colar no Antigravity:**
```
Crie o módulo de relatórios do DemandaPro (/admin/relatorios).

Tipos de relatório:
1. Relatório mensal geral do gabinete
2. Relatório por assessor (produtividade individual)
3. Relatório por categoria
4. Relatório por período personalizado

Filtros: período / assessor / categoria / status

Cada relatório deve poder ser exportado em:
- PDF: com cabeçalho do gabinete (logo, foto do vereador, cores), tabela de dados, gráficos simples, rodapé com data de geração
- Excel: dados brutos em planilha formatada, uma aba por tipo de dado

O relatório de produtividade por assessor deve mostrar:
- Nome do assessor
- Total de demandas registradas
- Total por status (em aberto, concluídas, etc.)
- Tempo médio de resolução
- Ranking do assessor no gabinete
```

---

### PASSO 15 — PWA completo

**Prompt para colar no Antigravity:**
```
Configure o DemandaPro como PWA completo.

1. Service Worker:
   - Cache do formulário de demanda para funcionar offline (o assessor pode preencher sem internet e enviar quando reconectar)
   - Cache das páginas mais acessadas

2. Manifest.json:
   - Nome: DemandaPro
   - Nome curto: DemandaPro
   - Ícones em todos os tamanhos (512x512, 192x192, 144x144)
   - Cor de tema: #1A3C6B
   - Display: standalone
   - Start URL: /assessor para assessores, /admin/dashboard para admins

3. Prompt de instalação:
   - Ao acessar pelo celular pela segunda vez, exibir banner: "Adicione o DemandaPro à sua tela inicial"
   - Instrução diferente para iPhone (Safari → Compartilhar → Adicionar à tela inicial) e Android (Chrome → instalar automaticamente)

4. Ícone do app na tela inicial deve ser o logo do DemandaPro.
```

---

### PASSO 16 — Painel Master completo

**Prompt para colar no Antigravity:**
```
Expanda o painel Master com todas as funcionalidades finais.

1. /master/dashboard — métricas globais:
   - Total de câmaras, gabinetes, usuários, demandas (todo o sistema)
   - Gráfico de crescimento mensal de demandas
   - Lista dos gabinetes mais ativos
   - Gabinetes com plano próximo do vencimento (futuro)

2. /master/gabinetes — gestão completa:
   - Ver estatísticas individuais de cada gabinete
   - Ativar/desativar gabinete
   - Editar dados do gabinete
   - Resetar senha de qualquer admin
   - Acessar o painel de qualquer gabinete como observador (sem alterar nada)

3. /master/categorias-globais:
   - Gerenciar as 15 categorias padrão que aparecem em todos os gabinetes
   - Adicionar nova categoria global
   - Desativar categoria global

4. /master/planos (estrutura para o futuro):
   - Campo de plano por gabinete (Básico / Pro / Enterprise)
   - Data de vencimento
   - Status: ativo / inadimplente / cancelado
   - Bloquear acesso de gabinetes inadimplentes
```

---

## FASE 3 — Escala

---

### PASSO 17 — Onboarding de novos gabinetes

**Prompt para colar no Antigravity:**
```
Crie o fluxo de onboarding para novos gabinetes.

1. /cadastrar — página pública de interesse:
   - Formulário: nome do vereador, câmara, cidade, telefone de contato, e-mail
   - Ao enviar: notificação para o Master (Leonardo) por e-mail
   - Mensagem ao interessado: "Recebemos seu interesse. Entraremos em contato em breve."

2. /master/leads — painel de interessados:
   - Lista de formulários recebidos
   - Botão: "Aprovar e criar gabinete" → já preenche os dados automaticamente no fluxo de criação de gabinete
   - Status: novo / em contato / aprovado / recusado

Isso cria um funil de vendas básico dentro do próprio sistema.
```

---

### PASSO 18 — Notificações push

**Prompt para colar no Antigravity:**
```
Implemente notificações push PWA para os perfis Admin Principal e Admin Gestor.

Notificações que devem ser enviadas:
- Nova demanda registrada por assessor (com nome do assessor e categoria)
- Nova solicitação de cidadão recebida
- Demanda marcada como concluída

Use a Web Push API com o pacote web-push.

Me explique como gerar as chaves VAPID necessárias e onde configurar no Vercel.

As notificações devem aparecer no celular mesmo com o navegador fechado, igual a um aplicativo nativo.
```

---

## DICAS IMPORTANTES PARA USAR O ANTIGRAVITY

**Se o Claude gerar um erro que você não entende:**
```
Estou recebendo este erro: [cole o erro aqui]
Me explique o que significa e como resolver passo a passo.
```

**Se quiser entender o que foi gerado:**
```
Explica em português simples o que esse código faz e por que foi feito dessa forma.
```

**Se quiser testar uma funcionalidade específica:**
```
Como eu testo se [funcionalidade] está funcionando corretamente? Me dê um passo a passo de teste.
```

**Se travar e precisar retomar em sessão nova:**
```
[Cole o Prompt de Contexto Global]
Travei no Passo [número]. O que foi feito até agora: [descreva]. O problema que estou enfrentando é: [descreva].
```

---

*DemandaPro © 2025 — Leonardo*
*Documento de uso interno para desenvolvimento com Antigravity + Claude*
