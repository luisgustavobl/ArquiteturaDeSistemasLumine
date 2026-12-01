-- =========================================================
-- Luminé Beauty Club — estrutura do banco (PostgreSQL / Supabase)
-- Executado por `npm run db:migrar`. Idempotente: pode rodar de novo.
-- =========================================================

-- ---------- Conteúdo do site (editável no painel) ----------

create table if not exists profissionais (
  id            text primary key,                 -- slug: "gleicy", "evelyne"...
  nome          text not null,
  especialidade text not null,
  sobre         text not null default '',
  tags          text[] not null default '{}',
  instagram     text,                             -- @ sem a arroba
  whatsapp      text,                             -- só dígitos com DDI, ex.: 5585999999999
  retrato_url   text,
  formacao      text[] not null default '{}',     -- cursos/workshops (botão "Ver formação")
  ordem         int not null default 0,
  ativo         boolean not null default true
);

create table if not exists servicos (
  id            text primary key,                 -- "makes", "nails"...
  nome          text not null,
  descricao     text not null default '',
  foto_url      text,                             -- null = ilustração padrão
  rotulo_preco  text,                             -- substitui o "a partir de" do card
  ordem         int not null default 0
);

-- Quem atende cada serviço (filtra o campo "Profissional" do agendamento).
create table if not exists servico_profissional (
  servico_id      text not null references servicos(id) on delete cascade,
  profissional_id text not null references profissionais(id) on delete cascade,
  primary key (servico_id, profissional_id)
);

-- Uma tabela de preços por área (ex.: Nails e estética, de Evelyne e Kamila).
create table if not exists tabelas_preco (
  id            text primary key,
  servico_id    text not null references servicos(id) on delete cascade,
  titulo        text not null,
  ordem         int not null default 0
);

create table if not exists tabela_preco_profissional (
  tabela_id       text not null references tabelas_preco(id) on delete cascade,
  profissional_id text not null references profissionais(id) on delete cascade,
  primary key (tabela_id, profissional_id)
);

create table if not exists itens_preco (
  id            uuid primary key default gen_random_uuid(),
  tabela_id     text not null references tabelas_preco(id) on delete cascade,
  categoria     text,                             -- agrupa itens: "Cílios", "Estética"...
  nome          text not null,
  tipo          text not null check (tipo in ('fixo', 'a_partir', 'faixa', 'consulta')),
  valor         numeric(10, 2) check (valor >= 0),
  valor_max     numeric(10, 2) check (valor_max >= 0),
  duracao_min   int check (duracao_min > 0),
  obs           text,
  adicional     boolean not null default false,   -- não entra no "a partir de" do card
  ordem         int not null default 0,
  constraint faixa_valida check (tipo <> 'faixa' or (valor is not null and valor_max is not null and valor_max >= valor))
);
create index if not exists itens_preco_tabela_idx on itens_preco (tabela_id, ordem);

-- Fotos do portfólio (profissional_id preenchido) e do espaço (profissional_id nulo).
create table if not exists fotos (
  id              uuid primary key default gen_random_uuid(),
  profissional_id text references profissionais(id) on delete cascade,
  url             text not null,                  -- versão menor (cards e grade)
  url_grande      text not null,                  -- versão maior (foto ampliada)
  largura         int not null check (largura > 0),
  altura          int not null check (altura > 0),
  legenda         text not null default '',
  na_galeria      boolean not null default true,
  na_abertura     boolean not null default false, -- entra na esteira do topo do site
  ordem           int not null default 0,
  criado_em       timestamptz not null default now()
);
create index if not exists fotos_profissional_idx on fotos (profissional_id, ordem);

-- ---------- Segurança (Row Level Security) ----------
-- Com o RLS ligado, ninguém acessa a tabela, a não ser o que uma regra (policy) permitir.
-- Visitante (anon): só LÊ o conteúdo público.
-- Equipe logada: as regras de escrita ficam em 003_equipe.sql (só quem está na tabela equipe).

alter table profissionais             enable row level security;
alter table servicos                  enable row level security;
alter table servico_profissional      enable row level security;
alter table tabelas_preco             enable row level security;
alter table tabela_preco_profissional enable row level security;
alter table itens_preco               enable row level security;
alter table fotos                     enable row level security;

drop policy if exists publico_le on profissionais;
create policy publico_le on profissionais for select to anon using (true);
drop policy if exists publico_le on servicos;
create policy publico_le on servicos for select to anon using (true);
drop policy if exists publico_le on servico_profissional;
create policy publico_le on servico_profissional for select to anon using (true);
drop policy if exists publico_le on tabelas_preco;
create policy publico_le on tabelas_preco for select to anon using (true);
drop policy if exists publico_le on tabela_preco_profissional;
create policy publico_le on tabela_preco_profissional for select to anon using (true);
drop policy if exists publico_le on itens_preco;
create policy publico_le on itens_preco for select to anon using (true);
drop policy if exists publico_le on fotos;
create policy publico_le on fotos for select to anon using (true);

-- ---------- Arquivos (fotos enviadas pelo painel) ----------
-- Bucket público para leitura; quem pode enviar/apagar está em 003_equipe.sql.
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

drop policy if exists "fotos_publicas_leitura" on storage.objects;
create policy "fotos_publicas_leitura" on storage.objects for select to anon, authenticated using (bucket_id = 'fotos');
