/*
 * ============================================================================
 * lib/agenda.ts — REGRAS DE DATA E HORÁRIO
 * ============================================================================
 * Onde roda: nos DOIS lados.
 *   - No navegador: o formulário (components/Agendamento.tsx) usa para montar a
 *     lista de horários e limitar o calendário.
 *   - No servidor: a API (app/api/pedidos) usa para validar o pedido.
 * Ter as regras num arquivo só garante que o formulário e o servidor nunca
 * discordem ("o site mostrou 19h mas o servidor recusou").
 *
 * Datas aqui são sempre texto no formato "AAAA-MM-DD" (ISO), ex.: "2026-12-01".
 * Vantagem: dá para comparar com < e > como texto ("2026-12-01" < "2026-12-15").
 * ============================================================================
 */
import { funcionamento } from "@/content"; // dias fechados e primeira/última hora
import type { Ocupacao } from "./tipos"; // "import type" = só o tipo, não vira código no navegador

// Regras de agenda compartilhadas pelo formulário (navegador) e pela API (servidor),
// para que os dois lados validem exatamente da mesma forma.

// Fuso horário oficial do salão. O servidor da Vercel roda em outro fuso (UTC),
// então sempre calculamos "hoje" no fuso de Fortaleza.
const FUSO = "America/Fortaleza";

/** Data de hoje (AAAA-MM-DD) no fuso de Fortaleza, independente do fuso do servidor. */
// Truque: o formato de data do Canadá em inglês ("en-CA") já é AAAA-MM-DD.
// Intl.DateTimeFormat converte o "agora" para o fuso de Fortaleza e devolve nesse formato.
// `agora = new Date()` é um parâmetro com valor padrão (útil para testar com outra data).
export function hojeEmFortaleza(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** Soma dias a uma data AAAA-MM-DD. */
// Usamos meio-dia UTC (T12:00:00Z) de propósito: longe da meia-noite, a troca de
// fuso nunca faz a data "voltar" ou "avançar" um dia por engano.
// toISOString() devolve "2026-12-02T12:00:00.000Z"; slice(0, 10) pega só "2026-12-02".
export function somarDias(dataIso: string, dias: number): string {
  const d = new Date(`${dataIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias); // setUTCDate lida sozinho com virada de mês/ano
  return d.toISOString().slice(0, 10);
}

/** Primeira data que pode ser pedida: amanhã (pedidos para o mesmo dia são pelo WhatsApp). */
export const dataMinima = () => somarDias(hojeEmFortaleza(), 1);
/** Última data que pode ser pedida (agenda aberta para os próximos 3 meses). */
export const dataMaxima = () => somarDias(hojeEmFortaleza(), 90);

// Data válida = tem o formato AAAA-MM-DD (expressão regular) E o JavaScript consegue
// interpretá-la (Date.parse devolve NaN para coisas como "2026-13-45").
// \d{4} = 4 dígitos; ^ e $ = início e fim do texto (nada antes nem depois).
export const dataValida = (dataIso: string) => /^\d{4}-\d{2}-\d{2}$/.test(dataIso) && !Number.isNaN(Date.parse(`${dataIso}T12:00:00Z`));

/** Horários de início oferecidos na data (vazio se o salão não abre nesse dia). */
export function horariosDoDia(dataIso: string): string[] {
  if (!dataValida(dataIso)) return [];
  const diaDaSemana = new Date(`${dataIso}T12:00:00Z`).getUTCDay(); // 0 = domingo, 1 = segunda... 6 = sábado
  if (funcionamento.diasFechados.includes(diaDaSemana)) return []; // domingo: lista vazia = "Fechado neste dia"
  const horas: string[] = [];
  // De 9 até 18: gera "09:00", "10:00", ... "18:00".
  // padStart(2, "0") coloca zero à esquerda: 9 -> "09".
  for (let h = funcionamento.primeiraHora; h <= funcionamento.ultimaHora; h++) horas.push(`${String(h).padStart(2, "0")}:00`);
  return horas;
}

// ---------------------------------------------------------------------------
// A PARTIR DAQUI: usado só pelo AGENDAMENTO ONLINE (hoje desligado em lib/recursos.ts).
// ---------------------------------------------------------------------------

// Uma ocupação "cobre" a hora se:
//  - não tem início (inicio === null) -> é o dia inteiro bloqueado; OU
//  - a hora está entre o início (incluído) e o fim (excluído).
// Comparar "10:00" <= "10:30" como texto funciona porque o formato é sempre HH:MM.
// `o.fim ?? "24:00"`: se o fim for null/undefined, usa "24:00" (operador ?? = "valor padrão").
const sobrepoe = (hora: string, o: Ocupacao) => o.inicio === null || (o.inicio <= hora && hora < (o.fim ?? "24:00"));

/**
 * Um horário está ocupado se TODAS as candidatas estão indisponíveis nele.
 * Candidatas = a profissional escolhida ou, em "sem preferência", todas que atendem o serviço.
 * Uma ocupação sem profissional (ex.: feriado) vale para todas.
 */
export function horarioOcupado(hora: string, candidatas: string[], ocupacoes: Ocupacao[]): boolean {
  // `afeta`: esta ocupação atrapalha esta profissional nesta hora?
  // Atrapalha se for "para todas" (profissionalId null) ou para ela, e cobrir a hora.
  const afeta = (o: Ocupacao, prof: string | null) => (o.profissionalId === null || o.profissionalId === prof) && sobrepoe(hora, o);
  // Sem candidatas (serviço não escolhido): só conta o que vale para todas.
  if (candidatas.length === 0) return ocupacoes.some((o) => afeta(o, null));
  // every = "para todas as candidatas..."; some = "existe pelo menos uma ocupação que...".
  // Ou seja: ocupado só se NENHUMA candidata estiver livre.
  return candidatas.every((prof) => ocupacoes.some((o) => afeta(o, prof)));
}

// Lista das horas ocupadas do dia: pega todas as horas e filtra as ocupadas.
export const horasOcupadas = (dataIso: string, candidatas: string[], ocupacoes: Ocupacao[]) =>
  horariosDoDia(dataIso).filter((h) => horarioOcupado(h, candidatas, ocupacoes));
