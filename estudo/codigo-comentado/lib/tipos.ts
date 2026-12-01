/*
 * ============================================================================
 * lib/tipos.ts — OS "MOLDES" DOS DADOS DO SITE
 * ============================================================================
 * Em TypeScript, um `type` descreve o formato de um objeto: quais campos ele tem
 * e o tipo de cada campo. Não vira código no navegador; serve para o editor e o
 * compilador acusarem erros ANTES de rodar (ex.: escrever "nmoe" em vez de "nome").
 *
 * Notação usada:
 *   string | null  -> pode ser texto OU null (vazio/ausente)
 *   string[]       -> lista de textos
 *   "a" | "b"      -> só pode ser exatamente "a" ou "b"
 *   A & { x: ... } -> tudo que A tem, mais o campo x
 * ============================================================================
 */

// Tipos do domínio usados pelo site e pelo painel (já no formato que vem do banco).

export type Foto = {
  id: string;
  url: string; // versão menor (cards e grade)
  urlGrande: string; // versão maior (foto ampliada)
  largura: number;
  altura: number;
  legenda: string;
};

export type Profissional = {
  id: string; // ex.: "gleicy" (usado também como "categoria" nos filtros da galeria)
  nome: string;
  especialidade: string;
  sobre: string;
  tags: string[];
  instagram: string | null;
  whatsapp: string | null; // número que recebe a mensagem do formulário; null = usa o do espaço
  retratoUrl: string | null;
  formacao: string[]; // lista vazia = não mostra o botão "Ver formação"
  fotos: Foto[];
};

export type Servico = {
  id: string;
  nome: string;
  descricao: string;
  fotoUrl: string | null; // null = ilustração padrão
  rotuloPreco: string | null; // substitui o "a partir de" calculado
  profissionais: string[]; // ids de quem atende
};

// Os 4 jeitos de exibir um preço (ver formatarPreco em lib/util.ts).
export type TipoPreco = "fixo" | "a_partir" | "faixa" | "consulta";

export type ItemPreco = {
  nome: string;
  tipo: TipoPreco;
  valor: number | null; // "fixo"/"a_partir": o valor; "faixa": o mínimo
  valorMax: number | null; // só na "faixa"
  duracaoMin: number | null;
  obs: string | null;
  adicional: boolean; // true = complemento (não entra no "a partir de" do cartão)
  categoria: string | null; // agrupa os itens dentro da tabela (ex.: "Cílios")
};

export type TabelaPreco = {
  id: string;
  servicoId: string; // a qual serviço esta tabela pertence
  titulo: string;
  profissionais: string[];
  itens: ItemPreco[];
};

// `Foto & { categoria: string }` = uma Foto com um campo a mais.
export type FotoGaleria = Foto & { categoria: string }; // id da profissional ou "geral"

// Tudo que a página inicial precisa, num objeto só (devolvido por carregarSite em lib/dados.ts).
export type DadosSite = {
  profissionais: Profissional[];
  servicos: Servico[];
  tabelas: TabelaPreco[];
  fotosAbertura: Foto[];
  galeria: FotoGaleria[];
  origem: "banco" | "reserva"; // "reserva" = banco indisponível, usando content.ts
};

/** Intervalo indisponível de um dia (pedido confirmado ou bloqueio). */
// Usado só pelo agendamento online (desligado).
export type Ocupacao = {
  profissionalId: string | null; // null = vale para todas
  inicio: string | null; // "HH:MM"; null = dia inteiro
  fim: string | null;
};
