/*
 * ============================================================================
 * lib/mensagens.ts — TEXTOS PRONTOS DE WHATSAPP PARA A CLIENTE
 * ============================================================================
 * Usado SÓ pelo agendamento online (hoje desligado em lib/recursos.ts):
 * o cartão do pedido na Agenda do painel (PedidoCartao.tsx) monta a mensagem
 * que a profissional manda para a cliente ("seu horário está confirmado...").
 * `dataPorExtenso` também é usado na página de Bloqueios.
 * ============================================================================
 */
import { contato } from "@/content"; // endereço do salão (entra na mensagem de confirmação)

// Mensagens prontas que a profissional envia à cliente pelo WhatsApp, a partir do painel.

// Dados que a mensagem precisa (tipo = "formato do objeto").
export type DadosMensagem = {
  nomeCliente: string;
  codigo: string;
  servico: string;
  profissional: string | null;
  data: string; // AAAA-MM-DD
  hora: string; // HH:MM
};

// "2026-12-01" -> "terça-feira, 01 de dezembro".
// toLocaleDateString("pt-BR", ...) formata a data em português.
export const dataPorExtenso = (dataIso: string) =>
  new Date(`${dataIso}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

// "Ana Beatriz Souza" -> "Ana": separa por espaço e pega o primeiro pedaço.
const primeiroNome = (nome: string) => nome.split(" ")[0];

// Escolhe o texto conforme o status do pedido. Template strings (`...${x}...`) inserem valores no texto;
// \n = quebra de linha na mensagem.
export function mensagemParaCliente(status: string, d: DadosMensagem): string {
  const quem = d.profissional ? `${d.profissional}, do Luminé Beauty Club` : "a equipe do Luminé Beauty Club";
  const quando = `${dataPorExtenso(d.data)}, às ${d.hora}`;
  const saudacao = `Olá, ${primeiroNome(d.nomeCliente)}! Aqui é ${quem}.`;

  if (status === "confirmado") {
    return `${saudacao}\nSeu horário de ${d.servico} está CONFIRMADO para ${quando} (pedido ${d.codigo}).\n` +
      `Endereço: ${contato.endereco}, ${contato.cidade}.\nAté lá! 💛`;
  }
  if (status === "recusado" || status === "cancelado") {
    return `${saudacao}\nInfelizmente não conseguiremos atender o pedido ${d.codigo} (${d.servico} em ${quando}).\n` +
      `Podemos combinar outro horário?`;
  }
  // Qualquer outro status (pendente): mensagem de "recebemos seu pedido".
  return `${saudacao}\nRecebemos seu pedido ${d.codigo}: ${d.servico} em ${quando}. Vamos conversar sobre os detalhes?`;
}
