# Derma Check

Aplicativo mobile para registrar observações da pele e organizar informações para consultas dermatológicas.

> ⚠️ **Aviso importante:** o Derma Check é uma ferramenta de apoio e organização. Ele **não substitui diagnóstico, tratamento ou atendimento médico**. Diante de qualquer alteração suspeita na pele, procure um dermatologista.

## Sumário

- [Visão geral](#visão-geral)
- [Tecnologias](#tecnologias)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Pré-requisitos](#pré-requisitos)
- [Primeiros passos](#primeiros-passos)
- [Configuração do banco de dados (MySQL)](#configuração-do-banco-de-dados-mysql)
- [Configuração do Supabase (mensagens)](#configuração-do-supabase-mensagens)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Executando o projeto](#executando-o-projeto)
- [Validando a instalação](#validando-a-instalação)
- [API de autenticação](#api-de-autenticação)
- [Contas de teste](#contas-de-teste)
- [Scripts disponíveis](#scripts-disponíveis)
- [Solução de problemas](#solução-de-problemas)
- [Como contribuir](#como-contribuir)

## Visão geral

O Derma Check permite que o usuário acompanhe e registre observações sobre a pele ao longo do tempo, reunindo informações úteis para levar a uma consulta dermatológica. O projeto é dividido em duas partes:

| Pasta | Descrição |
| --- | --- |
| `frontend/` | Aplicativo Expo Router para Android, iOS e web |
| `backend/` | API Express em TypeScript com acesso ao MySQL |

## Tecnologias

- **Frontend:** Expo Router (React Native), com suporte a Android, iOS e web
- **Backend:** Node.js, Express e TypeScript
- **Banco de dados:** MySQL 8
- **Autenticação:** JWT

## Estrutura do projeto

```text
derma-check/
├── frontend/              # App Expo Router
│   └── .env.example       # Modelo de configuração do app
├── backend/               # API Express + TypeScript
│   ├── database/
│   │   └── schema.sql     # Criação do banco e das tabelas
│   ├── src/
│   └── .env.example       # Modelo de configuração da API
└── README.md
```

## Pré-requisitos

- [Node.js](https://nodejs.org/) (versão LTS) e npm
- [MySQL Server](https://dev.mysql.com/downloads/mysql/) 8 e, opcionalmente, o MySQL Workbench
- [Git](https://git-scm.com/)
- Para testar em dispositivo físico: celular na mesma rede Wi-Fi do computador

## Primeiros passos

1. Clone o repositório e acesse a pasta do projeto.
2. Instale as dependências de cada pacote:

   ```bash
   npm install --prefix frontend
   npm install --prefix backend
   ```

3. Configure o MySQL, o Supabase (usado só pelas mensagens) e as variáveis de ambiente (seções a seguir).
4. Inicie o backend e o frontend (veja [Executando o projeto](#executando-o-projeto)).

## Configuração do banco de dados (MySQL)

1. **Inicie o MySQL.** Confirme que ele está ouvindo na porta `3306`. O banco precisa estar disponível na mesma máquina do backend.
2. **Crie o banco e as tabelas.** No MySQL Workbench, abra `backend/database/schema.sql` e execute o script. Ele cria o banco `derma_check` e suas tabelas.

   > ⚠️ O script apaga e recria as tabelas `diario_pele`, `fotos_lesao`, `lesoes` e `usuarios`. Execute-o apenas na primeira configuração ou se puder perder todos os dados dessas tabelas.

3. **Crie um usuário próprio para a API** no MySQL Workbench, usando uma senha local escolhida por você:

   ```sql
   CREATE USER IF NOT EXISTS 'derma_app'@'localhost'
     IDENTIFIED BY 'escolha-uma-senha-local';
   GRANT ALL PRIVILEGES ON derma_check.* TO 'derma_app'@'localhost';
   FLUSH PRIVILEGES;
   ```

   Se o usuário já existir e precisar atualizar a senha, use `ALTER USER` no lugar de `CREATE USER`.

4. **Crie o arquivo de ambiente do backend** (PowerShell):

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

   Em Linux/macOS:

   ```bash
   cp backend/.env.example backend/.env
   ```

5. **Edite `backend/.env`** com a mesma senha escolhida para `derma_app` e um `JWT_SECRET` longo, aleatório e exclusivo (veja a tabela abaixo).

> 🔒 Nunca compartilhe nem versione o arquivo `.env`.

## Configuração do Supabase (mensagens)

A troca de mensagens entre paciente e médico usa **Socket.IO** (entrega em tempo real) e **Supabase** (armazenamento). O Supabase guarda **somente a tabela `mensagens`**; usuários, vínculos, lesões e o restante continuam no MySQL.

```
App (socket.io-client) ──JWT──► Backend (Express + Socket.IO, porta 3000)
                                   ├── MySQL: valida usuário e vínculo
                                   └── Supabase: grava/lista mensagens
```

> ⚠️ Sem `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no `backend/.env`, **o backend não inicia**.

Escolha **uma** das opções:

- **Usar o projeto Supabase da equipe:** peça a quem administra o projeto a URL e a chave secreta **por mensagem privada** (nunca em issue, PR ou commit) e pule para o passo 4.
- **Criar seu próprio projeto** (plano gratuito): siga todos os passos.

1. **Crie o projeto.** Em [supabase.com](https://supabase.com), entre e clique em **New project**. Região sugerida: *South America (São Paulo)*. Aguarde a criação (cerca de 2 minutos).
2. **Crie a tabela.** No menu lateral, abra **SQL Editor**, cole todo o conteúdo de `backend/database/supabase.sql` e clique em **Run**. O script cria a tabela `mensagens`, liga o RLS e dá permissão à `service_role` (o `GRANT` no final é obrigatório: sem ele o backend recebe `permission denied for table mensagens`).
3. **Copie as credenciais:**
   - **URL:** `https://<codigo-do-projeto>.supabase.co`. O código é o trecho depois de `/project/` na barra de endereço do painel (`https://supabase.com/dashboard/project/<codigo-do-projeto>`). Não use o link do painel nem a connection string `postgresql://`.
   - **Chave:** **Project Settings → API Keys**. Use uma **Secret key** (`sb_secret_...`) ou, na aba *Legacy API Keys*, a **`service_role`** (`eyJ...`). **Não** use a `publishable`/`anon`: ela não tem acesso à tabela.
4. **Adicione ao `backend/.env`:**

   ```env
   SUPABASE_URL=https://<codigo-do-projeto>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
   ```

   > 🔒 Essa chave dá acesso total ao banco do Supabase. Ela fica **somente** no `backend/.env` — nunca no `frontend/.env` (que vai junto com o app) nem no Git.

5. **Instale as dependências novas** (`socket.io`, `@supabase/supabase-js` e `socket.io-client`), se você já tinha o projeto instalado:

   ```bash
   npm install --prefix backend
   npm install --prefix frontend
   ```

6. **Reinicie o backend** (`npm run dev` dentro de `backend`) e teste com as [contas de teste de mensagens](#teste-de-mensagens): abra a conversa nas duas contas e envie uma mensagem — ela deve aparecer na outra tela sem recarregar.

No app, **Enter** envia a mensagem (no web, **Shift+Enter** quebra a linha).

> 💡 Projetos gratuitos do Supabase são **pausados após cerca de 1 semana sem uso**. Se as mensagens pararem de carregar, abra o painel do projeto e clique em **Restore**.

## Variáveis de ambiente

### Backend (`backend/.env`)

| Variável | Descrição | Exemplo |
| --- | --- | --- |
| `DB_HOST` | Endereço do servidor MySQL | `localhost` |
| `DB_PORT` | Porta do MySQL | `3306` |
| `DB_USER` | Usuário do MySQL | `root` |
| `DB_PASSWORD` | Senha do MySQL | *(sua senha)* |
| `DB_NAME` | Nome do banco | `derma_check` |
| `JWT_SECRET` | Segredo usado para assinar os tokens | *(string longa e aleatória)* |
| `SUPABASE_URL` | URL do projeto Supabase onde ficam as mensagens | `https://xyz.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave `service_role` (Project Settings > API). Só no backend, nunca no app | *(chave secreta)* |

### Frontend (`frontend/.env`)

Copie `frontend/.env.example` para `frontend/.env` e ajuste `EXPO_PUBLIC_API_URL` conforme o ambiente:

| Ambiente | Valor de `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Web ou simulador iOS | `http://localhost:3000` |
| Emulador Android | `http://10.0.2.2:3000` |
| Celular físico (mesma rede Wi-Fi) | `http://<IP-local-do-computador>:3000` |

> Para usar um celular físico, o firewall do computador deve permitir conexões na porta `3000`.

## Executando o projeto

Em terminais separados:

```bash
npm run dev:backend
npm run dev:frontend
```

## Validando a instalação

1. Acesse `http://localhost:3000/health`. A resposta `status: "OK"` confirma que a API está ativa.
2. Crie uma conta pelo app (ou via `POST /api/auth/register`) e entre com o mesmo e-mail e senha (ou via `POST /api/auth/login`). O primeiro cadastro ou login também testa a conexão com o MySQL.

## API de autenticação

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/health` | Verifica se a API está ativa |
| `POST` | `/api/auth/register` | Cadastra um novo usuário |
| `POST` | `/api/auth/login` | Autentica um usuário |

> **Perfis:** o cadastro aceita o perfil `PACIENTE`, que é convertido internamente para `CLIENTE`.

## Contas de teste

Contas disponíveis **apenas para desenvolvimento local**:

| Perfil | E-mail | Senha |
| --- | --- | --- |
| Paciente | `paciente.teste@dermacheck.com` | `Senha123` |
| Médico | `medico.teste@dermacheck.com` | `Senha123` |

> ⚠️ Nunca use essas credenciais em ambientes de produção ou homologação acessíveis publicamente.

### Teste de mensagens

Para testar a troca de mensagens, use estas duas contas, já vinculadas entre si (vínculo `ATIVO`). Entre com uma no app e com a outra em outro dispositivo ou navegador:

| Perfil | Nome | E-mail | Senha |
| --- | --- | --- | --- |
| Paciente | Maria Oliveira | `maria.oliveira@dermacheck.com` | `Senha123` |
| Médica | Dra. Ana Ribeiro | `ana.ribeiro@dermacheck.com` | `Senha123` |

Essas contas **não** são criadas pelo `npm run seed`. Depois de um `npm run db:setup`, recrie e vincule as duas com o backend rodando (PowerShell):

```powershell
$api = "http://localhost:3000"
Invoke-RestMethod -Method Post "$api/api/auth/register" -ContentType 'application/json' -Body '{"nome":"Dra. Ana Ribeiro","email":"ana.ribeiro@dermacheck.com","senha":"Senha123","tipo_usuario":"PROFISSIONAL","crm":"54321/CE","especialidade":"Dermatologia","consentimento_dados":true}'
Invoke-RestMethod -Method Post "$api/api/auth/register" -ContentType 'application/json' -Body '{"nome":"Maria Oliveira","email":"maria.oliveira@dermacheck.com","senha":"Senha123","tipo_usuario":"PACIENTE","consentimento_dados":true}'
$h = @{ Authorization = "Bearer " + (Invoke-RestMethod -Method Post "$api/api/auth/login" -ContentType 'application/json' -Body '{"email":"ana.ribeiro@dermacheck.com","senha":"Senha123"}').token }
$id = (Invoke-RestMethod "$api/api/vinculos/buscar-pacientes?q=Maria%20Oliveira" -Headers $h).pacientes[0].id
Invoke-RestMethod -Method Post "$api/api/vinculos/adicionar-paciente" -Headers $h -ContentType 'application/json' -Body "{`"paciente_id`":$id}"
```

## Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev:frontend` | Inicia o app em modo de desenvolvimento |
| `npm run dev:backend` | Inicia a API em modo de desenvolvimento |
| `npm run lint` | Executa a verificação de código |
| `npm run build:frontend` | Gera o build do frontend |
| `npm run build:backend` | Gera o build do backend |

Antes de abrir um Pull Request, execute:

```bash
npm run lint
npm run build:frontend
npm run build:backend
```

## Solução de problemas

Se o cadastro ou login falhar, confira nesta ordem:

1. O terminal do backend mostra algum erro?
2. As credenciais em `backend/.env` estão corretas?
3. O script `schema.sql` foi executado?
4. O MySQL está ativo na porta `3306`?
5. O `EXPO_PUBLIC_API_URL` do frontend aponta para o endereço certo para o seu ambiente?
6. (Celular físico) O firewall permite a porta `3000`?

Se o backend não iniciar ou as mensagens falharem:

| Sintoma | Causa provável |
| --- | --- |
| `Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env do backend.` | Variáveis do Supabase ausentes ou vazias no `backend/.env` |
| `permission denied for table mensagens` | Faltou rodar o `GRANT` do final de `backend/database/supabase.sql` |
| `Invalid API key` | Chave errada: use a Secret/`service_role`, não a `publishable`/`anon` |
| Mensagens não carregam e o backend mostra erro de conexão com o Supabase | Projeto gratuito pausado: clique em **Restore** no painel |
| Login falha com `ECONNREFUSED ...:3306` | MySQL parado. No Windows: `Start-Service MySQL80` (PowerShell como administrador) |

## Como contribuir

Não faça commit diretamente em `master` nem envie alterações para a branch de outra pessoa. Use uma branch própria para cada tarefa e abra um Pull Request.

1. **Atualize sua base e confira o estado do repositório:**

   ```bash
   git status
   git fetch origin
   git log --oneline HEAD..origin/master
   ```

   Se o último comando listar commits novos, atualize sua base antes de começar. Caso tenha alterações locais pendentes, preserve-as primeiro (em uma branch ou commit próprio).

2. **Crie uma branch** com um nome descritivo:

   ```bash
   git switch -c fix/nome-da-correcao
   ```

Abra um Pull Request de `fix/backend-db-setup` para `master`, a branch de integração
atual. O responsável pelo backend deve puxar a alteração pelo Pull Request, sem
compartilhar a mesma branch para commits simultâneos. Se a equipe combinar outro
destino, como `feat/auth-backend`, confirme a branch-base antes de abrir o Pull
Request. Antes de começar outra tarefa, atualize a branch de destino e crie uma nova
branch. Isso reduz divergências, mas conflitos ainda podem ocorrer se duas pessoas
editarem as mesmas linhas; nesse caso, resolvam o conflito e validem novamente antes
do merge.

---

## 🗄️ Configuração do Banco de Dados e Usuários de Teste

Para garantir que todos os desenvolvedores utilizem a mesma estrutura de banco de dados e possuam acesso aos usuários padrão para testes (Paciente e Profissional), siga os passos abaixo.

### 1. Atualizar o Repositório Local

No terminal do VS Code, puxe as últimas alterações da branch principal:

```bash
git checkout main
git pull origin main

### 2. Instalar as Depend~encias do Back-end
Caso novas bibliotecas de banco tenham sido adicionadas, atualize a pasta do servidor:

cd backend
npm install

### 3. Criar os Usuários Globais
npm run seed

Credenciais Padrão para Testes

PERFIL      | E-mail                        | SENHA
Paciente    | paciente.teste@dermacheck.com | Senha123
Paciente    | mariamuniz@gmail.com | Senha123
Paciente    | joaochagas@gmail.com | Senha123
Médico      | medico.teste@dermacheck.com   | Senha123
## 🗄️ Configuração e Atualização do Banco de Dados

Sempre que a estrutura do banco for modificada ou você precisar recriar as tabelas e usuários de teste localmente, siga estes passos no terminal do VS Code:

### 1. Criar/Atualizar as Tabelas (`schema.sql`)
Acesse a pasta do backend e execute o script automático que lê o arquivo `schema.sql` e cria todas as tabelas no MySQL:

```bash
cd backend
npm run db:setup

### 2. Popular o Banco com Usuários e Dados de Teste(seed.ts)

Para criar os usuários globais de teste (Paciente e Médico) juntamente com registros de exemplo: npm run seed
3. **Prepare apenas o que pertence à tarefa.** Evite `git add .`:

   ```bash
   git add caminho/do/arquivo
   git add -p            # selecione apenas os trechos relevantes
   git diff --cached     # revise antes de commitar
   ```

4. **Faça o commit e envie a branch:**

   ```bash
   git commit -m "fix(backend): descreve a alteração"
   git push -u origin fix/nome-da-correcao
   ```

5. **Abra um Pull Request** para `master` (a branch de integração atual). Se a equipe combinar outro destino, como `feat/auth-backend`, confirme a branch-base antes de abrir o PR.

Boas práticas:

- Quem for responsável pelo backend deve puxar as alterações pelo Pull Request, sem compartilhar a mesma branch para commits simultâneos.
- Antes de começar outra tarefa, atualize a branch de destino e crie uma nova branch.
- Se houver conflito (duas pessoas editando as mesmas linhas), resolvam e validem novamente antes do merge.

### Convenção de commits

Sugestão de prefixos: `feat`, `fix`, `docs`, `refactor`, `chore`. Exemplo: `fix(backend): documenta e prepara banco MySQL local`.

---

**Lembrete:** o Derma Check não realiza diagnósticos. Consulte sempre um profissional de saúde.
