/*
 * ============================================================================
 * lib/util.ts — FUNÇÕES PEQUENAS USADAS EM VÁRIOS LUGARES
 * ============================================================================
 * Onde roda: navegador e servidor. São "funções puras" (recebem dados e
 * devolvem um resultado, sem acessar banco nem tela), exceto pedirAgendamento,
 * que dispara um evento no navegador.
 * ============================================================================
 */
import type { Foto, ItemPreco, TabelaPreco } from "./tipos";

/**
 * Atributos de <img> responsivos. Fotos da carga inicial têm duas versões (480/960 px);
 * fotos enviadas pelo painel têm uma só, então o srcset é omitido.
 */
// Devolve um objeto que é "espalhado" no <img> com {...atributosFoto(foto, "...")}.
//   srcSet -> lista de versões da foto com a largura de cada uma ("480w", "960w")
//   sizes  -> quanto espaço a foto ocupa na tela (ex.: "48vw" = 48% da largura da tela)
// Com os dois, o NAVEGADOR escolhe a versão certa: celular baixa a de 480, telas grandes a de 960.
// width/height -> o navegador reserva o espaço antes de a foto carregar (a página não "pula").
export function atributosFoto(foto: Foto, sizes: string) {
  const temDuasVersoes = foto.url !== foto.urlGrande;
  return {
    src: foto.url,
    srcSet: temDuasVersoes ? `${foto.url} 480w, ${foto.urlGrande} 960w` : undefined, // undefined = o atributo nem aparece
    sizes: temDuasVersoes ? sizes : undefined,
    width: foto.largura,
    height: foto.altura,
  };
}

// 80 -> "R$ 80". toLocaleString com style "currency" formata como dinheiro brasileiro.
// maximumFractionDigits: 0 = sem centavos.
const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/** Texto do preço de um item: "R$ 80", "a partir de R$ 180", "R$ 120 – R$ 250" ou "sob consulta". */
// switch escolhe o caminho conforme o tipo. Em todos os casos, se faltar o valor, cai em "sob consulta".
// `!= null` (com um só =) é verdadeiro quando o valor NÃO é null nem undefined.
export function formatarPreco(item: ItemPreco): string {
  switch (item.tipo) {
    case "fixo":
      return item.valor != null ? reais(item.valor) : "sob consulta";
    case "a_partir":
      return item.valor != null ? `a partir de ${reais(item.valor)}` : "sob consulta";
    case "faixa":
      return item.valor != null && item.valorMax != null ? `${reais(item.valor)} – ${reais(item.valorMax)}` : "sob consulta";
    default: // "consulta"
      return "sob consulta";
  }
}

/** Menor preço entre as tabelas de um serviço (usado no card: "a partir de R$ X"). */
// Passo a passo:
//  1) flatMap: junta os itens de todas as tabelas numa lista só
//  2) filter: ignora "sob consulta", itens adicionais e itens sem valor
//  3) map: fica só com os números
//  4) Math.min(...valores): o menor número ("..." espalha a lista como argumentos)
// Se não sobrar nenhum valor, devolve null (o card mostra "sob consulta").
export function menorPreco(tabelas: TabelaPreco[]): string | null {
  const valores = tabelas
    .flatMap((t) => t.itens)
    .filter((i) => i.tipo !== "consulta" && !i.adicional && i.valor != null)
    .map((i) => i.valor as number);
  return valores.length ? `a partir de ${reais(Math.min(...valores))}` : null;
}

// 45 -> "45 min"; 60 -> "1h"; 90 -> "1h30".
// Math.floor(min / 60) = horas inteiras; min % 60 = minutos que sobram (resto da divisão).
export const formatarDuracao = (min: number) =>
  min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}`;

// Link que abre o WhatsApp com a mensagem já escrita. encodeURIComponent troca espaços,
// acentos e quebras de linha por códigos que podem ir numa URL (ex.: espaço vira %20).
export const linkWhatsapp = (numero: string, texto: string) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;

/** Evento global usado pelos cards/botões para escolher serviço e profissional no formulário. */
// PROBLEMA: o botão "Agendar com Gleicy" (em Profissionais.tsx) e o formulário (Agendamento.tsx)
// são componentes separados, longe um do outro na página. Como um avisa o outro?
// SOLUÇÃO: um "evento personalizado" na janela (window). O botão DISPARA o evento
// "lumine:agendar" com os dados; o formulário ESCUTA esse evento e preenche os campos.
// É como um aviso no alto-falante: quem estiver ouvindo, reage.
export const EVENTO_AGENDAR = "lumine:agendar";
export type DetalheAgendar = { servico: string; profissional?: string };
export function pedirAgendamento(detalhe: DetalheAgendar) {
  window.dispatchEvent(new CustomEvent<DetalheAgendar>(EVENTO_AGENDAR, { detail: detalhe }));
}
