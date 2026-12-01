# Luminé Beauty Club

Plataforma web do **Luminé Beauty Club**, espaço de beleza da maquiadora e educadora **Gleicy Lima** na Praia de Iracema, Fortaleza/CE. Reúne maquiagem, penteados, nails, estética, tattoo e cursos de várias profissionais.

Versão do projeto usada no trabalho de **Projeto e Arquitetura de Sistemas**: o site original reorganizado nos padrões MVC, Camadas e Microservices, com um microsserviço de catálogo em Python.

Esta versão é **separada** do site oficial (https://luminebeauty.vercel.app/): outro repositório, outro banco Supabase e outro deploy. Nada feito aqui altera o site no ar.

---

## Problema

O espaço não tinha um canal digital próprio: portfólio espalhado no Instagram, dúvidas repetidas sobre preços e horários e agendamento todo feito à mão pelo WhatsApp.

## Objetivo

Um site responsivo que apresente a equipe e os trabalhos, mostre as tabelas de preços e receba pedidos de agendamento. E um painel onde as próprias profissionais mantêm preços, fotos e perfis atualizados, sem depender de programador.

---

## Arquitetura

```
Navegador ──► Site Next.js (Vercel) ──REST──► Serviço de Catálogo, Python/FastAPI (Railway)
                    │                                     │
                    └──── painel (login, edição) ─────────┴──► Supabase (PostgreSQL, Auth, Storage)
```

- **Site** (`site/`): páginas e painel. A página inicial pede o catálogo ao serviço (`GET /catalogo`). Sem a variável `CATALOGO_URL`, lê direto do banco; se tudo falhar, usa `content.ts`.
- **Serviço de Catálogo** (`catalogo/`): API REST só de leitura, com deploy próprio, em três camadas: `main.py` (rotas) → `servico.py` (regras) → `repositorio.py` (acesso ao banco).
- **Supabase:** banco, login do painel e fotos.

---

## Funcionalidades

### Site público
- **Abertura** com esteira de fotos do espaço.
- **Serviços:** ao tocar em um serviço abre a **tabela de preços** daquela área (fixo, "a partir de", faixa ou sob consulta), com botão para já agendar.
- **Profissionais:** card de cada uma com foto, especialidade, formação, Instagram e WhatsApp.
- **Galeria** com filtros (makes, unhas, tattoo, espaço).
- **Depoimentos** reais do Google.
- **Contato:** endereço, mapa, WhatsApp por área e **formulário de agendamento**: a cliente escolhe serviço, profissional, data e horário, o site monta a mensagem e abre o WhatsApp **da profissional** (número cadastrado no painel). Nada é gravado.
- **Tema automático:** *Noir & dourado* no modo escuro e *Pérola* no modo claro, conforme o sistema do visitante.

### Backend
- **Banco PostgreSQL (Supabase)** com profissionais, serviços, tabelas de preço e fotos. O site lê o conteúdo do banco e, se ele cair, usa o conteúdo de reserva de `content.ts` (o site nunca fica fora do ar).
- **Segurança (RLS):** o visitante só lê o conteúdo público; só a equipe logada altera.
- **Storage:** fotos enviadas pelo painel ficam no Supabase Storage.

#### Agendamento online (pronto, mas desligado)
Também existe um agendamento completo, **desligado** em [`site/lib/recursos.ts`](./site/lib/recursos.ts) (`AGENDAMENTO_ONLINE = false`) porque as profissionais já usam o MinhaAgenda e duas agendas gerariam conflito. Ligado, ele oferece pedido gravado no banco com código, `POST /api/pedidos` e `GET /api/horarios`, Agenda e Bloqueios no painel, anti-spam e LGPD (consentimento e exclusão automática com `pg_cron`). As tabelas ficam em `supabase/migrations/007_agendamento_online.sql`.

### Painel da equipe (`/painel`)
- **Login** com usuário e senha. As contas são criadas pelo responsável pelo site (`npm run usuarios`, veja abaixo); não existe cadastro aberto.
- **Feito para o celular:** abas fixas embaixo da tela (como um app), letra maior, botões grandes; no computador vira barra lateral.
- **Preços:** por serviço (nome, descrição e foto do cartão) e por tabela (fixo, a partir de, faixa ou sob consulta, duração, grupo e observação). Um único **Salvar** grava a página inteira numa função do banco (tudo ou nada); até lá, as edições ficam guardadas no aparelho.
- **Profissionais:** foto de perfil, textos do card, Instagram, **WhatsApp que recebe os pedidos**, formação, serviços que atende e **Visível no site**.
- **Fotos:** grade no estilo Instagram por profissional e do espaço, com o **número da posição** em cada foto. **Segure e arraste** para reordenar (funciona no celular). Envio de várias fotos (reduzidas e convertidas para WebP no navegador), legenda, galeria e abertura. Apagar pede confirmação com 5 s de espera.
- **Segurança:** só quem está na tabela `equipe` acessa (RLS no banco + middleware nas páginas + checagem em cada ação). Ter uma conta no Supabase não basta. O site envia cabeçalhos de segurança (anti-iframe, `nosniff`) e as chaves ficam só em variáveis de ambiente, nunca no repositório.

---

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Front-end | [Next.js 15](https://nextjs.org/) (App Router) + React 19 + TypeScript |
| Estilo | CSS puro com variáveis (tokens de tema) |
| Backend | Rotas de API e server actions do Next.js |
| Microsserviço | [Python](https://www.python.org/) + [FastAPI](https://fastapi.tiangolo.com/) (serviço de catálogo, REST) |
| Banco, login e fotos | [Supabase](https://supabase.com/) (PostgreSQL, Auth e Storage) |
| Hospedagem | [Vercel](https://vercel.com/) (site) e [Railway](https://railway.com/) (serviço, em container Docker) |

---

## Como rodar

O site fica na pasta [`site/`](./site).

```bash
cd site
npm install
npm run dev
```

Acesse [http://localhost:3001](http://localhost:3001).

### Serviço de catálogo (Python)

```bash
cd catalogo
python -m venv .venv
.venv\Scripts\activate      # Windows (Linux/Mac: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env      # preencha SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY
uvicorn main:app --reload --port 8000
```

Rotas: `GET /catalogo`, `/profissionais`, `/servicos`, `/precos` e `/saude`. Documentação automática em [http://localhost:8000/docs](http://localhost:8000/docs). Para o site usar o serviço, adicione `CATALOGO_URL=http://localhost:8000` no `site/.env.local`.

### Banco de dados

1. Crie um projeto no [Supabase](https://supabase.com/) e preencha `site/.env.local`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` e `SUPABASE_DB_URL` (Connect → Session pooler).
2. Crie as tabelas e a carga inicial:

```bash
npm run db:migrar
```

As migrações ficam em `site/supabase/migrations/`. Rodar de novo é seguro: a carga inicial só acontece com o banco vazio.

> O `.env.local` está no `.gitignore` e **nunca** deve ser commitado: a chave secreta ignora todas as regras de segurança do banco.

### Deploy (serviço e site em máquinas separadas)

Primeiro o serviço, porque a página inicial do site é gerada no build e já busca o catálogo.

1. **Railway (serviço):** *New Project → Deploy from GitHub repo*, com **Root Directory = `catalogo`** (usa o `Dockerfile`). Em *Variables*: `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY`. Em *Settings → Networking*, gere o domínio público e, em *Healthcheck Path*, use `/saude`.
2. **Vercel (site):** importe o repositório com **Root Directory = `site`**. Em *Environment Variables*: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` e `CATALOGO_URL` (o endereço do Railway, sem `/` no final). A `SUPABASE_DB_URL` só é usada localmente, pelas migrações.

### Contas do painel

Só quem tem o `.env.local` (com a chave secreta) gerencia as contas:

```bash
npm run usuarios -- listar
npm run usuarios -- criar <usuario> "<Nome>" [profissional]
npm run usuarios -- senha <usuario>
npm run usuarios -- remover <usuario>
```

`criar` e `senha` pedem a senha no terminal (ela não aparece na tela). Quem recebe a conta entra em `/painel` com o usuário e a senha.

### Estrutura

```
catalogo/                 # microsserviço Python (FastAPI)
├── main.py               # rotas HTTP (controle)
├── servico.py            # regras: monta o catálogo
├── repositorio.py        # acesso ao Supabase
├── requirements.txt
└── Dockerfile            # container usado no Railway

site/
├── app/
│   ├── layout.tsx        # fontes, metadados e cor do tema
│   ├── page.tsx          # página única (seções)
│   └── globals.css       # estilos e tokens Noir/Pérola
├── app/painel/           # painel da equipe (login, preços, profissionais, fotos)
├── middleware.ts         # protege /painel e renova o login
├── app/privacidade/      # aviso de privacidade (LGPD)
├── components/           # Navbar, Servicos (tabela de preços), Profissionais, Carrossel,
│                         # Galeria, Lightbox, Depoimentos, Agendamento, Modal, Logo
├── lib/
│   ├── dados.ts          # pede o catálogo ao serviço (ou ao banco; reserva estática)
│   ├── agenda.ts         # regras de data e horário do formulário
│   ├── validacao.ts      # validação do WhatsApp cadastrado no painel
│   ├── supabase.ts       # clientes do banco (só no servidor)
│   └── util.ts           # imagens, preços, link do WhatsApp
├── scripts/migrar.ts     # aplica migrações e carga inicial
├── scripts/usuarios.ts   # cria/lista/remove contas do painel e troca senhas
├── scripts/copiar-banco.ts # cópia única do conteúdo do banco oficial para o desta versão
├── supabase/migrations/  # estrutura do banco (SQL)
├── content.ts            # conteúdo inicial: profissionais, serviços, preços, fotos
└── public/img/           # fotos em WebP (480 e 960 px)
```

Os preços em `content.ts` vêm das agendas online da Gleicy e da Evelyne. O que não tem preço publicado aparece como "sob consulta" até a equipe definir no painel.

---

## Equipe de desenvolvimento

* Luís Gustavo
* Wanessa Vieira
* Yeimar Mendez
* Ângelo Mendonça

---

## Apresentação do projeto

Slides da apresentação inicial: [docs/ProjetoLumine_comprimido.pdf](./docs/ProjetoLumine_comprimido.pdf).
