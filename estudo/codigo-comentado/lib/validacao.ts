/*
 * ============================================================================
 * lib/validacao.ts — CONFERE OS DADOS DO PEDIDO DE AGENDAMENTO
 * ============================================================================
 * Usado pela API POST /api/pedidos (agendamento online, hoje desligado).
 * `normalizarTelefone` também é usado no painel, ao salvar o WhatsApp da
 * profissional (acoes-profissionais.ts) -> essa parte ESTÁ em uso.
 *
 * Regra de ouro de segurança: NUNCA confiar no que vem do navegador. Mesmo que o
 * formulário já confira os campos, alguém pode enviar dados direto para a API.
 * Por isso o servidor valida tudo de novo aqui.
 * ============================================================================
 */
import { dataMaxima, dataMinima, dataValida, horariosDoDia } from "./agenda";

// Validação do pedido de agendamento. Função pura (sem banco), usada pela API.

// Formato do pedido DEPOIS de validado e limpo.
export type PedidoValido = {
  nome: string;
  telefone: string; // só dígitos, com DDI 55
  servicoId: string;
  profissionalId: string | null;
  data: string; // AAAA-MM-DD
  hora: string; // HH:MM
  observacoes: string | null;
};

// "União discriminada": o resultado OU é { ok: true, pedido } OU é { ok: false, erro, campo }.
// Testando `if (!validacao.ok)`, o TypeScript sabe qual dos dois formatos temos.
// `campo` diz qual campo do formulário está errado (para destacá-lo em vermelho).
export type ResultadoValidacao = { ok: true; pedido: PedidoValido } | { ok: false; erro: string; campo?: string };

// Converte qualquer valor em texto limpo: se for string, tira espaços das pontas; senão, "".
// `unknown` = "não sei o tipo" (o corpo da requisição pode ter qualquer coisa).
const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Aceita "(85) 9 9999-9999", "85999999999" ou "+55 85 99999-9999" e devolve "5585999999999". */
export function normalizarTelefone(bruto: string): string | null {
  let digitos = bruto.replace(/\D/g, ""); // \D = tudo que NÃO é dígito; g = todas as ocorrências -> remove
  // 12 ou 13 dígitos = veio com o 55 do Brasil na frente: confere e remove.
  if (digitos.length === 12 || digitos.length === 13) {
    if (!digitos.startsWith("55")) return null;
    digitos = digitos.slice(2);
  }
  if (digitos.length !== 10 && digitos.length !== 11) return null; // DDD + 8 ou 9 dígitos
  if (digitos.startsWith("0")) return null; // DDD não começa com 0
  return `55${digitos}`; // formato que o link do WhatsApp (wa.me) exige
}

// Recebe o corpo do pedido (o JSON que o navegador mandou) e confere campo por campo.
// No primeiro problema, já devolve o erro (padrão "retorno antecipado").
// Record<string, unknown> = objeto com chaves de texto e valores de tipo desconhecido.
export function validarPedido(corpo: Record<string, unknown>): ResultadoValidacao {
  const nome = texto(corpo.nome).replace(/\s+/g, " "); // vários espaços seguidos viram um só
  if (nome.length < 2 || nome.length > 80) return { ok: false, erro: "Escreva seu nome (2 a 80 letras).", campo: "nome" };

  const telefone = normalizarTelefone(texto(corpo.telefone));
  if (!telefone) return { ok: false, erro: "WhatsApp inválido. Use DDD + número, ex.: (85) 9 9999-9999.", campo: "telefone" };

  const servicoId = texto(corpo.servico);
  if (!servicoId) return { ok: false, erro: "Escolha o serviço que você quer agendar.", campo: "servico" };

  // Datas: formato válido, a partir de amanhã e até 90 dias (regras de lib/agenda.ts).
  const data = texto(corpo.data);
  if (!dataValida(data)) return { ok: false, erro: "Escolha uma data válida.", campo: "data" };
  if (data < dataMinima()) return { ok: false, erro: "Para hoje, fale direto pelo WhatsApp. Pelo site, a partir de amanhã.", campo: "data" };
  if (data > dataMaxima()) return { ok: false, erro: "A agenda está aberta para os próximos 3 meses.", campo: "data" };

  // A hora precisa ser uma das horas oferecidas naquele dia (domingo = nenhuma).
  const hora = texto(corpo.hora);
  const horarios = horariosDoDia(data);
  if (!horarios.length) return { ok: false, erro: "Não atendemos aos domingos. Escolha outra data.", campo: "data" };
  if (!horarios.includes(hora)) return { ok: false, erro: "Escolha um horário da lista.", campo: "hora" };

  const observacoes = texto(corpo.observacoes);
  if (observacoes.length > 500) return { ok: false, erro: "As observações podem ter até 500 caracteres.", campo: "observacoes" };

  // LGPD: sem o "aceito o aviso de privacidade" marcado, não gravamos nada.
  // `!== true` (e não só `!corpo.consentimento`) para aceitar SOMENTE o valor booleano true.
  if (corpo.consentimento !== true) {
    return { ok: false, erro: "Para enviar, é preciso aceitar o aviso de privacidade.", campo: "consentimento" };
  }

  // Tudo certo: devolve o pedido limpo. `|| null` transforma texto vazio em null.
  return {
    ok: true,
    pedido: {
      nome, telefone, servicoId, data, hora,
      profissionalId: texto(corpo.profissional) || null,
      observacoes: observacoes || null,
    },
  };
}
