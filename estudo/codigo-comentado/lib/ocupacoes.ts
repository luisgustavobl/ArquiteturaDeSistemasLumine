/*
 * ============================================================================
 * lib/ocupacoes.ts — CONSULTAS DE AGENDA NO BANCO
 * ============================================================================
 * Usado SÓ pelo agendamento online (hoje desligado em lib/recursos.ts),
 * pelas rotas app/api/horarios e app/api/pedidos.
 * Roda só no servidor ("server-only").
 * ============================================================================
 */
import "server-only";
import { clientePublico } from "./supabase";
import type { Ocupacao } from "./tipos";

/** Intervalos indisponíveis numa data (pedidos confirmados + bloqueios), sem dados pessoais. */
// Lê a VIEW "horarios_ocupados" (criada em supabase/migrations/001_schema.sql).
// Uma view é uma "consulta salva" que se comporta como tabela. Esta junta pedidos
// confirmados + bloqueios e mostra SÓ profissional e horário — nunca nome ou telefone
// da cliente. Por isso o visitante pode lê-la sem expor dados pessoais (LGPD).
export async function buscarOcupacoes(dataIso: string): Promise<Ocupacao[]> {
  const { data, error } = await clientePublico()
    .from("horarios_ocupados")
    .select("profissional_id, hora_inicio, hora_fim")
    .eq("data", dataIso); // .eq = WHERE data = dataIso
  if (error) throw new Error(`Não foi possível ler a agenda: ${error.message}`);
  // O banco devolve hora como "10:00:00"; o site usa "10:00". slice(0, 5) corta os segundos.
  const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null); // "10:00:00" -> "10:00"
  return data.map((o) => ({ profissionalId: o.profissional_id, inicio: hhmm(o.hora_inicio), fim: hhmm(o.hora_fim) }));
}

/** Quem pode atender o pedido: a profissional escolhida ou todas que fazem o serviço. */
// Devolve:
//   - null          -> serviço não existe, ou a profissional escolhida não faz esse serviço (pedido inválido)
//   - ["gleicy"]    -> a profissional escolhida (se ela atende o serviço)
//   - [..todas..]   -> "sem preferência": todas que atendem o serviço
export async function candidatasDoServico(servicoId: string, profissionalId: string | null): Promise<string[] | null> {
  const { data, error } = await clientePublico()
    .from("servico_profissional")
    .select("profissional_id")
    .eq("servico_id", servicoId);
  if (error) throw new Error(`Não foi possível ler os serviços: ${error.message}`);
  const atendem = data.map((x) => x.profissional_id as string);
  if (!atendem.length) return null; // serviço inexistente
  if (profissionalId) return atendem.includes(profissionalId) ? [profissionalId] : null;
  return atendem;
}
