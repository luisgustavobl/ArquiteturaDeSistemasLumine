-- =========================================================
-- Agendamento online (pedidos e bloqueios de horário).
-- Só é usado com AGENDAMENTO_ONLINE = true em lib/recursos.ts.
-- No site oficial fica desligado: as profissionais usam o MinhaAgenda.
-- =========================================================

create table if not exists pedidos (
  id                uuid primary key default gen_random_uuid(),
  codigo            text not null unique,         -- código curto mostrado à cliente, ex.: LUM-7KQ2M
  nome              text not null check (char_length(nome) between 2 and 80),
  telefone          text not null check (char_length(telefone) between 10 and 15), -- só dígitos
  servico_id        text not null references servicos(id),
  profissional_id   text references profissionais(id),
  data              date not null,
  hora              time not null,
  observacoes       text check (char_length(observacoes) <= 500),
  status            text not null default 'pendente'
                    check (status in ('pendente', 'confirmado', 'recusado', 'cancelado')),
  consentimento_em  timestamptz not null,         -- LGPD: quando a cliente aceitou o aviso de privacidade
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);
create index if not exists pedidos_data_idx on pedidos (data, hora);
create index if not exists pedidos_status_idx on pedidos (status, criado_em desc);
-- Impede dois agendamentos confirmados para a mesma profissional no mesmo horário.
create unique index if not exists pedidos_sem_conflito
  on pedidos (profissional_id, data, hora) where status = 'confirmado' and profissional_id is not null;

-- Horários indisponíveis definidos no painel (folga, compromisso, feriado...).
create table if not exists bloqueios (
  id               uuid primary key default gen_random_uuid(),
  profissional_id  text references profissionais(id) on delete cascade, -- nulo = vale para todas
  data             date not null,
  hora_inicio      time,                          -- nulo = dia inteiro
  hora_fim         time,
  motivo           text,
  criado_em        timestamptz not null default now(),
  constraint intervalo_valido check (
    (hora_inicio is null and hora_fim is null) or (hora_inicio is not null and hora_fim is not null and hora_fim > hora_inicio)
  )
);
create index if not exists bloqueios_data_idx on bloqueios (data);

-- Mantém atualizado_em em dia sempre que um pedido muda.
create or replace function tocar_atualizado_em() returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists pedidos_atualizado_em on pedidos;
create trigger pedidos_atualizado_em before update on pedidos
  for each row execute function tocar_atualizado_em();

-- ---------- Segurança (Row Level Security) ----------
-- Visitante não acessa pedidos: eles são gravados pela API do site (servidor, com validação e anti-spam).
-- Só a equipe (eh_equipe(), de 003_equipe.sql) lê e altera.
alter table pedidos   enable row level security;
alter table bloqueios enable row level security;
drop policy if exists equipe_tudo on pedidos;
create policy equipe_tudo on pedidos for all to authenticated using (eh_equipe()) with check (eh_equipe());
drop policy if exists equipe_tudo on bloqueios;
create policy equipe_tudo on bloqueios for all to authenticated using (eh_equipe()) with check (eh_equipe());

-- Horários ocupados, SEM dados pessoais: o site usa para esconder horários indisponíveis.
-- Roda com as permissões do dono (security_invoker = false) para ler pedidos sem expô-los.
-- profissional_id nulo = vale para todas; hora_inicio nula = dia inteiro.
drop view if exists horarios_ocupados;
create view horarios_ocupados with (security_invoker = false) as
  select profissional_id, data, hora as hora_inicio, (hora + interval '1 hour')::time as hora_fim
    from pedidos where status = 'confirmado'
  union all
  select profissional_id, data, hora_inicio, hora_fim from bloqueios;
grant select on horarios_ocupados to anon, authenticated;

-- =========================================================
-- LGPD: dados pessoais guardados só pelo tempo necessário.
-- - Pedidos recusados/cancelados: apagados 30 dias depois do pedido.
-- - Demais pedidos: apagados 180 dias depois da data do atendimento.
-- A limpeza roda todo dia às 3h (horário de Brasília = 6h UTC) via pg_cron.
-- =========================================================

create or replace function limpar_pedidos_antigos() returns int
language plpgsql security definer set search_path = public as $$
declare
  apagados int;
begin
  delete from pedidos
   where (status in ('recusado', 'cancelado') and criado_em < now() - interval '30 days')
      or data < current_date - interval '180 days';
  get diagnostics apagados = row_count;
  return apagados;
end $$;

revoke all on function limpar_pedidos_antigos() from public, anon, authenticated;

create extension if not exists pg_cron;

-- Reagenda sem duplicar se a migração rodar de novo.
select cron.unschedule(jobid) from cron.job where jobname = 'limpar-pedidos-antigos';
select cron.schedule('limpar-pedidos-antigos', '0 6 * * *', 'select public.limpar_pedidos_antigos()');
