# DemandaPro — Especificação Técnica Completa
**Sistema de Gestão de Demandas Parlamentares**
Versão 1.1 | Desenvolvido com Anthropic Claude via Antigravity

---

## 1. Visão Geral do Produto

O **DemandaPro** é uma plataforma web progressiva (PWA) para gestão de demandas parlamentares em Câmaras Municipais. Permite que assessores registrem solicitações da população em campo via celular, com geração automática de relatórios padronizados, acompanhamento de status e painel público de transparência.

**Primeiro mercado-alvo:** Câmara Municipal de Belo Horizonte — 41 vereadores, 1 gabinete por vereador.
**Primeiro cliente:** Gabinete do Vereador Neném da Farmácia — BH/MG.
**Modelo de negócio:** Assinatura mensal por gabinete. Expansão futura para outras câmaras municipais do Brasil.

---

## 2. Stack Tecnológico

| Camada | Tecnologia |
|---|---|
| Frontend / PWA | Next.js 14+ (App Router) |
| Banco de dados | Supabase (PostgreSQL) |
| Autenticação | Supabase Auth |
| Armazenamento de arquivos | Supabase Storage |
| Hospedagem | Vercel |
| E-mail transacional | Resend (ou SendGrid) |
| Geração de PDF | @react-pdf/renderer ou Puppeteer |
| Geração de Excel | ExcelJS |
| Estilo | Tailwind CSS |
| Ícones | Lucide React |

---

## 3. Perfis de Acesso (4 níveis)

### 3.1 Master (Leonardo — único)
- Acesso total ao sistema inteiro
- Visualiza todos os gabinetes de todas as câmaras
- Cria, edita e desativa contas de Admin Principal
- Acessa métricas globais de uso do sistema
- Gerencia planos e faturamento por gabinete
- Configura parâmetros globais do sistema
- Único com acesso ao código-fonte

### 3.2 Admin Principal (1 por gabinete — cliente comprador)
- Gerencia seu próprio gabinete
- Cria, edita e desativa contas de Assessor e Admin Gestor
- Configura identidade visual do gabinete (logo, foto do vereador, cores)
- Configura e-mail de notificação do gabinete
- Gerencia categorias de demanda (adicionar, editar, desativar)
- Atualiza status de qualquer demanda
- Emite relatórios (PDF e Excel)
- Visualiza painel de produtividade dos assessores
- Visualiza todas as demandas do gabinete com filtros

### 3.3 Admin Gestor (criado pelo Admin Principal, múltiplos)
- Visualiza todas as demandas do gabinete
- Emite relatórios (PDF e Excel)
- Atualiza status de demandas
- **Não pode:** criar/editar assessores, alterar configurações do gabinete, criar outros admins

### 3.4 Assessor (criado pelo Admin Principal, múltiplos)
- Registra novas demandas via formulário mobile
- Visualiza apenas suas próprias demandas registradas (histórico simples)
- **Não pode:** ver outros assessores, emitir relatórios, alterar status, acessar configurações
- Interface ultra-simplificada, projetada para baixa familiaridade com tecnologia
- Opção "manter logado" para não exigir login repetido em campo

### 3.5 Público Geral (sem login)
- Acessa portal de transparência
- Visualiza estatísticas agregadas por gabinete
- Consulta ranking de produtividade entre vereadores
- Não vê dados pessoais de cidadãos nem detalhes de demandas individuais

---

## 4. Banco de Dados — Estrutura das Tabelas

### 4.1 `gabinetes`
```
id (uuid, PK)
nome_vereador (text)
partido (text)
numero_partido (text)
foto_vereador_url (text)
logo_url (text)
cor_primaria (text) — hex, ex: #1A3C6B
cor_secundaria (text) — hex
email_gabinete (text)
ativo (boolean)
camara_id (uuid, FK → camaras)
created_at (timestamp)
updated_at (timestamp)
```

### 4.2 `camaras`
```
id (uuid, PK)
nome (text) — ex: "Câmara Municipal de Belo Horizonte"
cidade (text)
estado (text)
ativo (boolean)
created_at (timestamp)
```

### 4.3 `usuarios`
```
id (uuid, PK)
nome (text)
cpf (text, unique)
email (text)
role (enum: master | admin_principal | admin_gestor | assessor)
gabinete_id (uuid, FK → gabinetes, nullable para master)
ativo (boolean)
ultimo_login (timestamp)
created_at (timestamp)
```

### 4.4 `categorias_demanda`
```
id (uuid, PK)
nome (text)
descricao (text)
icone (text) — nome do ícone Lucide
is_padrao (boolean) — true = categoria padrão do sistema
gabinete_id (uuid, FK → gabinetes, nullable para categorias padrão)
ativo (boolean)
created_at (timestamp)
```

### 4.5 `cidadaos`
Tabela separada para CRM — um cidadão pode ter múltiplas demandas ao longo do tempo.
```
id (uuid, PK)
gabinete_id (uuid, FK → gabinetes)
nome (text)
data_nascimento (date)
rua (text)
numero (text)
bairro (text)
cep (text)
cidade (text)
estado (text)
telefone_comercial (text)
telefone_celular (text)
email (text)
profissao (text)
indicacao (text)
created_at (timestamp)
updated_at (timestamp)
```

### 4.7 `demandas`
```
id (uuid, PK)
numero_sequencial (integer, gerado por gabinete)
gabinete_id (uuid, FK → gabinetes)
assessor_id (uuid, FK → usuarios)
cidadao_id (uuid, FK → cidadaos)
categoria_id (uuid, FK → categorias_demanda)
encaminhado_para (text)
descricao (text)
providencias_tomadas (text)
foto_url (text)
status (enum: em_aberto | encaminhado_prefeitura | em_andamento | concluido | arquivado)
pdf_url (text)
data_criacao (timestamp, automático)
updated_at (timestamp)
```

### 4.7 `historico_status`
```
id (uuid, PK)
demanda_id (uuid, FK → demandas)
status_anterior (text)
status_novo (text)
alterado_por (uuid, FK → usuarios)
observacao (text)
created_at (timestamp)
```

### 4.8 `solicitacoes_cidadaos`
Solicitações enviadas por cidadãos pelo portal público. Ficam em triagem até o admin aceitar (e converter em demanda oficial) ou arquivar.
```
id (uuid, PK)
protocolo (text, unique) — ex: BH-2025-00423, gerado automaticamente
gabinete_id (uuid, FK → gabinetes)
nome_cidadao (text)
telefone (text, opcional)
email (text, opcional)
endereco (text)
descricao (text)
foto_url (text, opcional)
quer_notificacao (boolean)
status (enum: aguardando_triagem | aceita | em_andamento | concluida | arquivada)
demanda_id (uuid, FK → demandas, nullable) — preenchido se admin converter em demanda oficial
avaliado_por (uuid, FK → usuarios, nullable)
observacao_admin (text, nullable)
created_at (timestamp)
updated_at (timestamp)
```


---

## 5. Categorias Padrão de Demanda

O sistema virá com as seguintes categorias pré-cadastradas (editáveis pelo Admin Principal):

| # | Categoria | Ícone sugerido |
|---|---|---|
| 1 | Tapa-buraco / Pavimentação | construction |
| 2 | Poda de árvore | tree-pine |
| 3 | Iluminação pública | lamp |
| 4 | Limpeza urbana / Coleta de lixo | trash-2 |
| 5 | Esgoto e drenagem | droplets |
| 6 | Calçada danificada | alert-triangle |
| 7 | Sinalização de trânsito | traffic-cone |
| 8 | Manutenção de parques e praças | park |
| 9 | Saúde (UBS, encaminhamentos) | heart-pulse |
| 10 | Educação (escolas, creches) | school |
| 11 | Segurança pública | shield |
| 12 | Transporte público | bus |
| 13 | Meio ambiente | leaf |
| 14 | Assistência social | users |
| 15 | Habitação | home |

---

## 6. Fluxo de Status das Demandas

```
Em Aberto → Encaminhado à Prefeitura → Em Andamento → Concluído
                                                      ↓
                                                  Arquivado
```

Qualquer demanda pode ser arquivada a partir de qualquer status.
O histórico de alterações de status é sempre registrado com data, hora e responsável.

---

## 7. Telas e Funcionalidades por Perfil

### 7.1 Assessor (Mobile-first — prioridade máxima de simplicidade)

**Login**
- Campo CPF + senha
- Checkbox "Manter logado" (token de longa duração — 30 dias)
- Sem recuperação de senha pelo assessor (admin reseta)

**Tela inicial do Assessor**
- Botão grande: "Registrar Demanda"
- Lista simples das últimas demandas registradas por ele (somente leitura)

**Tela de Registro de Demanda**

*Seção 1 — Dados Pessoais do Cidadão*
1. Nome completo (texto) — **obrigatório padrão**
2. Data de nascimento (data)
3. Rua (texto) — **obrigatório padrão**
4. Número (texto)
5. Bairro (texto) — **obrigatório padrão**
6. CEP (texto, máscara)
7. Cidade (texto, pré-preenchida com cidade do gabinete)
8. Estado (texto, pré-preenchido)
9. Telefone comercial (texto, máscara)
10. Telefone celular (texto, máscara)
11. E-mail do cidadão (texto)
12. Profissão (texto)
13. Indicação — quem indicou o cidadão a procurar o gabinete (texto livre, ex: líder comunitário, pastor, associação de bairro). Campo politicamente estratégico para mapear redes de influência.

*Seção 2 — Dados do Atendimento*
14. Categoria da demanda (select com ícone visual) — **obrigatório padrão**
15. Encaminhado para — órgão/setor para onde a demanda será direcionada (texto livre, ex: SUDECAP, SLU, CEMIG)
16. Solicitação / descrição do problema (textarea) — **obrigatório padrão**
17. Providências tomadas — campo livre para registrar ações já realizadas ou em curso
18. Foto (botão para tirar foto com câmera OU carregar da galeria)

*Seção 3 — Preenchimento automático (não editável pelo assessor)*
19. Data e hora do registro (automático)
20. Assessor responsável (via login)
21. Vereador responsável (via gabinete)
22. Número sequencial do atendimento (gerado automaticamente)

**Configuração de obrigatoriedade:** O Admin Principal pode definir quais campos são obrigatórios nas configurações do gabinete. Os campos marcados como "obrigatório padrão" vêm ativados, mas o admin pode ajustar conforme a realidade do seu gabinete.

Botão: "Salvar Demanda"

**Ao salvar:**
- Exibe confirmação visual clara ("Demanda registrada com sucesso!")
- Gera PDF padronizado com identidade visual do gabinete
- Envia PDF por e-mail ao gabinete automaticamente
- Armazena no banco como "Em Aberto"

---

### 7.2 Admin Principal e Admin Gestor

**Dashboard (visão geral do gabinete)**
- Totais: Em Aberto / Em Andamento / Concluídas / Total do mês
- Gráfico de demandas por categoria
- Gráfico de demandas por assessor (produtividade)
- Últimas demandas registradas

**Lista de Demandas**
- Filtros: Status / Assessor / Categoria / Período / Palavra-chave
- Exportar lista (PDF ou Excel)
- Clique em demanda → detalhes completos

**Detalhes da Demanda**
- Todos os campos preenchidos
- Foto registrada
- Histórico completo de status com data/hora/responsável
- Botão para alterar status (com campo de observação opcional)
- Download do PDF gerado


**CRM de Cidadãos** (Admin Principal e Gestor)
- Busca de cidadão por nome, CPF, telefone ou bairro
- Ficha completa do cidadão com todos os atendimentos históricos
- Visualização de quantas vezes o cidadão foi atendido, por qual assessor, e quais demandas fez
- Exportação da ficha individual do cidadão

**Relatórios** (Admin Principal e Gestor)
- Relatório mensal por assessor
- Relatório por categoria
- Relatório por período personalizado
- Relatório de produtividade geral do gabinete
- Formatos: PDF e Excel

**Gestão de Assessores** (apenas Admin Principal)
- Listar assessores do gabinete
- Criar novo assessor (nome, CPF, e-mail, senha temporária)
- Editar assessor
- Ativar / Desativar assessor
- Criar Admin Gestor

**Gestão de Categorias** (apenas Admin Principal)
- Listar categorias ativas (padrão + personalizadas)
- Adicionar categoria personalizada
- Editar nome e ícone
- Desativar categoria (não deleta, preserva histórico)

**Configurações do Gabinete** (apenas Admin Principal)
- Upload de logo do gabinete
- Upload de foto do vereador
- Nome do vereador e partido
- Número do partido
- Cor primária (color picker)
- Cor secundária (color picker)
- E-mail de notificação (para onde o PDF é enviado)
- Preview em tempo real de como ficará o cabeçalho dos documentos
- Botão salvar — replica imediatamente para todos os PDFs e telas

---

### 7.3 Master (Leonardo)

**Painel Global**
- Total de câmaras cadastradas
- Total de gabinetes ativos
- Total de demandas no sistema (todos os gabinetes)
- Usuários ativos / total
- Gabinetes por status de plano

**Gestão de Câmaras**
- Criar câmara (nome, cidade, estado)
- Ativar / desativar

**Gestão de Gabinetes**
- Listar todos os gabinetes de todas as câmaras
- Criar gabinete e Admin Principal vinculado
- Editar gabinete
- Ativar / desativar gabinete
- Ver estatísticas individuais de cada gabinete
- Resetar senha de qualquer admin

**Gestão de Planos (futuro)**
- Definir plano por gabinete
- Controlar vigência
- Marcar como inadimplente (bloqueia acesso)

**Configurações Globais**
- Gerenciar categorias padrão do sistema (que aparecem em todos os gabinetes)

---

## 8. Portal Público de Transparência (sem login)

**URL:** demandapro.com.br/transparencia (ou subdomínio público)

**Página principal**
- Ranking de vereadores por número de demandas concluídas no mês atual
- Ranking de vereadores por total de demandas registradas
- Filtro por período (mês / trimestre / ano)
- Totalizador geral da câmara

**Página do Vereador** (ex: /transparencia/nenem-da-farmacia)
- Foto e logo do vereador
- Totais por status: Em Aberto / Em Andamento / Concluídas / Arquivadas
- Gráfico de demandas por categoria
- Histórico mensal (gráfico de linha)
- Não exibe dados pessoais de cidadãos
- Não exibe nome de assessores

**Dados exibidos publicamente (agregados apenas):**
- Quantidade de demandas por tipo/categoria
- Quantidade por status
- Evolução ao longo do tempo
- Posição no ranking geral

---

## 9. Identidade Visual por Gabinete

Cada gabinete configura:
- Logo do gabinete (PNG/JPG, proporção livre, fundo transparente recomendado)
- Foto do vereador (PNG/JPG)
- Cor primária (ex: #1A3C6B)
- Cor secundária (ex: #F5A623)

Essa identidade é aplicada automaticamente em:
- Cabeçalho de todos os PDFs de demanda
- Cabeçalho dos relatórios
- Cores dos botões e elementos da interface para assessores e admins daquele gabinete
- Portal público da página do vereador

**Preview ao vivo:** na tela de configurações, o admin vê em tempo real como ficará o cabeçalho do documento antes de salvar.

---

## 10. PDF da Demanda — Estrutura

Gerado automaticamente ao salvar demanda. Enviado por e-mail e armazenado no sistema.

```
[CABEÇALHO]
  Logo do gabinete (esquerda) | Foto do vereador (direita)
  Nome do vereador + partido + número

[TÍTULO]
  DEMANDA PARLAMENTAR — Nº [ID gerado]
  Data: DD/MM/AAAA HH:MM

[DADOS DA SOLICITAÇÃO]
  Categoria: [ex: Tapa-buraco]
  Cidadão: [nome]
  Endereço: [endereço]
  Ponto de referência: [referência]
  
[DESCRIÇÃO]
  [texto livre do assessor]

[FOTO REGISTRADA]
  [imagem em tamanho adequado]

[RODAPÉ]
  Registrado por: [nome do assessor]
  Vereador responsável: [nome]
  Gabinete — Câmara Municipal de [cidade]
  Gerado pelo DemandaPro
```

---

## 11. Envio de E-mail

**Trigger:** quando assessor salva uma demanda.

**Destinatário:** e-mail configurado pelo Admin Principal nas configurações do gabinete.

**Conteúdo do e-mail:**
- Assunto: `[DemandaPro] Nova demanda registrada — [Categoria] — [Data]`
- Corpo: resumo com categoria, endereço, assessor responsável
- Anexo: PDF gerado da demanda

**Serviço recomendado:** Resend (integração simples com Next.js, plano gratuito generoso)

---

## 12. PWA — Configuração Mobile

**Arquivos necessários:**
- `manifest.json` com nome, ícone, cores do tema, `display: standalone`
- Service Worker para cache offline básico (formulário de demanda disponível sem internet)
- Prompt de "Adicionar à tela inicial" no primeiro acesso

**Comportamento mobile:**
- Interface responsiva, otimizada para telas de 375px+
- Botões com área de toque mínima de 48px
- Formulário do assessor cabendo em 1 tela (scroll mínimo)
- Acesso à câmera via `<input type="file" accept="image/*" capture="environment">`
- Carregamento rápido (imagens comprimidas antes do upload)

---

## 13. Segurança

- Autenticação via Supabase Auth (JWT)
- Row Level Security (RLS) no Supabase: cada usuário só acessa dados do seu gabinete
- Master bypassa RLS via service_role key (apenas no servidor)
- Senhas com hash (gerenciado pelo Supabase)
- HTTPS obrigatório (Vercel fornece automaticamente)
- Token de sessão "manter logado": validade de 30 dias para assessores
- CPF como identificador único de login (não pode duplicar no sistema)
- Logs de acesso e alterações críticas

---

## 14. Estrutura de Pastas do Projeto (Next.js)

```
demandapro/
├── app/
│   ├── (public)/
│   │   └── transparencia/
│   │       ├── page.tsx            — ranking público
│   │       └── [slug]/page.tsx     — página do vereador
│   ├── (auth)/
│   │   └── login/page.tsx
│   ├── (assessor)/
│   │   ├── layout.tsx
│   │   ├── page.tsx                — tela inicial assessor
│   │   └── nova-demanda/page.tsx
│   ├── (admin)/
│   │   ├── layout.tsx
│   │   ├── dashboard/page.tsx
│   │   ├── demandas/page.tsx
│   │   ├── demandas/[id]/page.tsx
│   │   ├── assessores/page.tsx
│   │   ├── categorias/page.tsx
│   │   ├── relatorios/page.tsx
│   │   └── configuracoes/page.tsx
│   └── (master)/
│       ├── layout.tsx
│       ├── painel/page.tsx
│       ├── camaras/page.tsx
│       ├── gabinetes/page.tsx
│       └── usuarios/page.tsx
├── components/
│   ├── ui/                         — botões, inputs, modais
│   ├── pdf/                        — template do PDF de demanda
│   └── charts/                     — gráficos do dashboard
├── lib/
│   ├── supabase/                   — client e server clients
│   ├── email/                      — funções Resend
│   ├── pdf/                        — geração de PDF
│   └── excel/                      — geração de Excel
├── public/
│   ├── manifest.json
│   └── icons/                      — ícones PWA
└── middleware.ts                   — proteção de rotas por role
```

---

## 15. Rotas e Proteção por Perfil

| Rota | Acesso |
|---|---|
| `/transparencia` | Público |
| `/transparencia/[slug]` | Público |
| `/login` | Público |
| `/nova-demanda` | Assessor |
| `/minhas-demandas` | Assessor |
| `/dashboard` | Admin Principal, Admin Gestor |
| `/demandas` | Admin Principal, Admin Gestor |
| `/relatorios` | Admin Principal, Admin Gestor |
| `/assessores` | Admin Principal |
| `/categorias` | Admin Principal |
| `/configuracoes` | Admin Principal |
| `/master/*` | Master |

Proteção via `middleware.ts` no Next.js, verificando role do token JWT.

---

## 16. Variáveis de Ambiente (.env.local)

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Resend (e-mail)
RESEND_API_KEY=

# App
NEXT_PUBLIC_APP_URL=https://demandapro.com.br
```

---

## 17. Fases de Desenvolvimento Sugeridas

### Fase 1 — MVP (primeiro cliente: Neném da Farmácia)
- [ ] Configuração Supabase + Vercel + Next.js
- [ ] Sistema de autenticação (login, roles, middleware)
- [ ] Cadastro de gabinete e assessores (pelo Master)
- [ ] Tela de registro de demanda (Assessor)
- [ ] Geração de PDF padronizado
- [ ] Envio por e-mail (Resend)
- [ ] Listagem e filtros de demandas (Admin)
- [ ] Atualização de status com histórico
- [ ] Configurações de identidade visual do gabinete

### Fase 2 — Produto comercializável
- [ ] Portal público de transparência com ranking de vereadores
- [ ] Portal do cidadão — formulário de solicitação + número de protocolo
- [ ] Consulta pública de protocolo
- [ ] Notificações automáticas por e-mail ao cidadão
- [ ] Painel de triagem de solicitações de cidadãos (Admin)
- [ ] CRM de cidadãos — busca e histórico de atendimentos
- [ ] Relatórios em PDF e Excel
- [ ] Painel de produtividade de assessores
- [ ] Painel Master (todos os gabinetes)
- [ ] Gestão de categorias pelo Admin
- [ ] PWA completo (manifest + service worker)

### Fase 3 — Escala
- [ ] Onboarding de novos gabinetes via formulário
- [ ] Gestão de planos e faturamento
- [ ] Múltiplas câmaras municipais
- [ ] Notificações push (PWA)
- [ ] App nativo (React Native / Expo) se necessário

---

## 18. Proteção Intelectual (a fazer)

- **Registro de domínio:** registro.br — sugestões: demandapro.com.br / demandamunicipal.com.br
- **Registro de software:** INPI — Registro de Programa de Computador (Lei 9.609/98). Custo: ~R$180. Prazo: após versão funcional. Site: inpi.gov.br
- **Direitos autorais:** automáticos ao criar, mas o registro no INPI é a prova jurídica da autoria

---

*Documento gerado para uso no desenvolvimento com Antigravity + Anthropic Claude.*
*Proprietário: Leonardo — DemandaPro © 2025*
