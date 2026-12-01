/*
 * ============================================================================
 * lib/dados.ts — LÊ O CONTEÚDO DO SITE (BANCO, COM PLANO B)
 * ============================================================================
 * Onde roda: SÓ no servidor (a primeira linha garante isso).
 * Quem usa: app/page.tsx (a página inicial) chama carregarSite().
 *
 * Fluxo:
 *   carregarSite()
 *     ├── tenta carregarDoBanco()   -> lê do Supabase e converte para o formato do site
 *     └── se der erro: carregarReserva() -> usa content.ts (o site nunca cai)
 *
 * Por que converter? O banco usa nomes "snake_case" (retrato_url, url_grande),
 * que é o costume do SQL. O código TypeScript usa "camelCase" (retratoUrl,
 * urlGrande). As funções abaixo fazem essa tradução num lugar só, e o resto do
 * site nunca precisa saber como o banco nomeia as colunas.
 * ============================================================================
 */
// "server-only": se algum componente do navegador importar este arquivo por engano,
// o build quebra. Protege a lógica do servidor de ir parar no navegador.
import "server-only";
import * as conteudo from "@/content"; // importa tudo de content.ts como "conteudo.xxx"
import { clientePublico } from "./supabase"; // cliente do banco com a chave pública (respeita o RLS)
import type { DadosSite, Foto, FotoGaleria, Profissional, Servico, TabelaPreco, TipoPreco } from "./tipos";

// ---------- Linhas como vêm do banco (snake_case) ----------
// Estes tipos descrevem EXATAMENTE o que o Supabase devolve em cada consulta.
// Servem para o TypeScript nos avisar se escrevermos o nome de uma coluna errado.
type LinhaFoto = {
  id: string; profissional_id: string | null; url: string; url_grande: string; largura: number; altura: number;
  legenda: string; na_galeria: boolean; na_abertura: boolean; ordem: number;
};
// `fotos: LinhaFoto[]`: a consulta pede "*, fotos(*)", então cada profissional vem com a lista de fotos dela dentro.
type LinhaProfissional = {
  id: string; nome: string; especialidade: string; sobre: string; tags: string[]; instagram: string | null;
  whatsapp: string | null; retrato_url: string | null; formacao: string[]; fotos: LinhaFoto[];
};
// `servico_profissional`: a tabela de ligação (quem atende o serviço) vem embutida em cada serviço.
type LinhaServico = {
  id: string; nome: string; descricao: string; foto_url: string | null; rotulo_preco: string | null;
  servico_profissional: { profissional_id: string }[];
};
// `valor: string | null`: o tipo "numeric" do PostgreSQL chega como TEXTO no JavaScript
// (para não perder precisão). Por isso existe a função `numero` mais abaixo.
type LinhaItem = {
  nome: string; tipo: TipoPreco; valor: string | null; valor_max: string | null; duracao_min: number | null;
  obs: string | null; adicional: boolean; categoria: string | null; ordem: number;
};
type LinhaTabela = {
  id: string; servico_id: string; titulo: string;
  tabela_preco_profissional: { profissional_id: string }[]; itens_preco: LinhaItem[];
};

// Converte UMA linha de foto do banco para o formato Foto do site (snake_case -> camelCase).
const paraFoto = (f: LinhaFoto): Foto => ({
  id: f.id, url: f.url, urlGrande: f.url_grande, largura: f.largura, altura: f.altura, legenda: f.legenda,
});
// Converte o texto do "numeric" em número. `v == null` pega null E undefined.
const numero = (v: string | null) => (v == null ? null : Number(v)); // numeric chega como texto

/** Intercala as categorias da galeria para não ficarem todas as fotos de uma pessoa juntas. */
// Como funciona: dá a cada foto uma "chave" = (posição × 7) dividido pelo total, pegando o RESTO (%).
// Ordenando por essa chave, fotos vizinhas na lista original vão parar longe uma da outra.
// Ex.: 10 fotos -> chaves 0,7,4,1,8,5,2,9,6,3 -> a ordem fica embaralhada, mas sempre igual
// (não é aleatório: o site mostra sempre a mesma ordem).
// <T> = "genérico": a função serve para lista de qualquer tipo (aqui, FotoGaleria).
// (Ver AVALIACAO-DE-COMPLEXIDADE.md: esta é uma das partes candidatas a simplificar.)
function misturar<T>(lista: T[]): T[] {
  return lista
    .map((item, i) => ({ item, chave: (i * 7) % lista.length })) // 1) anota a chave de cada item
    .sort((a, b) => a.chave - b.chave) // 2) ordena pela chave (menor primeiro)
    .map((x) => x.item); // 3) joga a chave fora e devolve só os itens
}

// Lê tudo do Supabase. "async" porque esperar o banco leva tempo (usa await).
async function carregarDoBanco(): Promise<DadosSite> {
  const db = clientePublico();
  // Promise.all faz as 4 consultas AO MESMO TEMPO (em paralelo) e espera todas terminarem.
  // É mais rápido do que fazer uma depois da outra.
  // Desestruturação [profs, servs, tabs, espaco] = cada resultado numa variável, na mesma ordem.
  const [profs, servs, tabs, espaco] = await Promise.all([
    // Profissionais visíveis (ativo = true) com as fotos de cada uma, tudo em ordem.
    // "*, fotos(*)" = todas as colunas + as fotos relacionadas (o Supabase faz o JOIN pela chave estrangeira).
    // O segundo .order com referencedTable ordena as fotos DENTRO de cada profissional.
    db.from("profissionais").select("*, fotos(*)").eq("ativo", true).order("ordem").order("ordem", { referencedTable: "fotos" }),
    // Serviços + quem atende cada um.
    db.from("servicos").select("*, servico_profissional(profissional_id)").order("ordem"),
    // Tabelas de preço + profissionais de cada tabela + itens (ordenados).
    db.from("tabelas_preco").select("*, tabela_preco_profissional(profissional_id), itens_preco(*)").order("ordem")
      .order("ordem", { referencedTable: "itens_preco" }),
    // Fotos do espaço: as que NÃO têm profissional (profissional_id é null).
    db.from("fotos").select("*").is("profissional_id", null).order("ordem"),
  ]);
  // O Supabase NÃO lança erro: ele devolve { data, error }. Pegamos o primeiro erro que existir.
  // `a ?? b` = "a, ou b se a for null/undefined".
  const erro = profs.error ?? servs.error ?? tabs.error ?? espaco.error;
  if (erro) throw new Error(erro.message); // lançar aqui faz o carregarSite() cair no plano B

  // "as LinhaProfissional[]" = dizemos ao TypeScript o formato dos dados (ele não sabe sozinho).
  const linhasProf = profs.data as LinhaProfissional[];
  // .map cria uma lista nova convertendo cada linha do banco para o tipo Profissional.
  const profissionais: Profissional[] = linhasProf.map((p) => ({
    id: p.id, nome: p.nome, especialidade: p.especialidade, sobre: p.sobre, tags: p.tags, instagram: p.instagram,
    whatsapp: p.whatsapp, retratoUrl: p.retrato_url, formacao: p.formacao, fotos: p.fotos.map(paraFoto),
  }));
  const servicos: Servico[] = (servs.data as LinhaServico[]).map((s) => ({
    id: s.id, nome: s.nome, descricao: s.descricao, fotoUrl: s.foto_url, rotuloPreco: s.rotulo_preco,
    // de [{ profissional_id: "gleicy" }] para ["gleicy"]: só os ids.
    profissionais: s.servico_profissional.map((x) => x.profissional_id),
  }));
  const tabelas: TabelaPreco[] = (tabs.data as LinhaTabela[]).map((t) => ({
    id: t.id, servicoId: t.servico_id, titulo: t.titulo,
    profissionais: t.tabela_preco_profissional.map((x) => x.profissional_id),
    itens: t.itens_preco.map((i) => ({
      nome: i.nome, tipo: i.tipo, valor: numero(i.valor), valorMax: numero(i.valor_max), duracaoMin: i.duracao_min,
      obs: i.obs, adicional: i.adicional, categoria: i.categoria,
    })),
  }));
  const fotosEspaco = espaco.data as LinhaFoto[];
  // Galeria = fotos marcadas "na galeria" de todas as profissionais + do espaço.
  // `categoria` guarda de quem é a foto (id da profissional ou "geral"); a Galeria usa isso nos filtros.
  // flatMap = map + "achatar": junta as listas de fotos de cada profissional numa lista só.
  // `...` (spread) = espalha os itens de uma lista dentro de outra.
  const galeria: FotoGaleria[] = misturar([
    ...linhasProf.flatMap((p) => p.fotos.filter((f) => f.na_galeria).map((f) => ({ ...paraFoto(f), categoria: p.id }))),
    ...fotosEspaco.filter((f) => f.na_galeria).map((f) => ({ ...paraFoto(f), categoria: "geral" })),
  ]);
  // Abertura (esteira do topo) = todas as fotos marcadas "na abertura", de qualquer dono.
  const fotosAbertura = [...linhasProf.flatMap((p) => p.fotos), ...fotosEspaco].filter((f) => f.na_abertura).map(paraFoto);

  return { profissionais, servicos, tabelas, fotosAbertura, galeria, origem: "banco" };
}

/** Converte o conteúdo estático (content.ts) para o mesmo formato do banco. */
// Plano B: monta EXATAMENTE o mesmo objeto DadosSite, mas a partir de content.ts.
// Assim a página não precisa saber de onde vieram os dados.
function carregarReserva(): DadosSite {
  // Em content.ts a foto é só um id ("gleicy-trabalho-15"). Aqui montamos as URLs
  // das duas versões que existem em public/img (480 px e 960 px de largura).
  const foto = (f: conteudo.Foto): Foto => {
    const [largura, altura] = conteudo.DIMENSOES[f.id]; // desestruturação de lista: [largura, altura]
    return { id: f.id, url: `/img/${f.id}-480.webp`, urlGrande: `/img/${f.id}-960.webp`, largura, altura, legenda: f.legenda };
  };
  const profissionais: Profissional[] = conteudo.profissionais.map((p) => ({
    id: p.id, nome: p.nome, especialidade: p.especialidade, sobre: p.sobre, tags: p.tags, instagram: p.instagram,
    // whatsapp: null -> o formulário usa o número geral do espaço (contato.whatsapp).
    whatsapp: null, retratoUrl: `/img/${p.retrato}-960.webp`, formacao: p.temFormacao ? conteudo.formacaoGleicy : [],
    fotos: p.fotos.map(foto),
  }));
  const servicos: Servico[] = conteudo.servicos.map((s) => ({
    id: s.id, nome: s.nome, descricao: s.descricao, fotoUrl: s.foto ? `/img/${s.foto}-480.webp` : null,
    rotuloPreco: s.rotuloPreco ?? null, profissionais: conteudo.atendePor[s.id],
  }));
  // `?? null` / `?? false`: em content.ts os campos são opcionais (podem não existir);
  // no formato do site eles precisam existir, nem que seja como null/false.
  const tabelas: TabelaPreco[] = conteudo.tabelasPreco.map((t) => ({
    id: t.id, servicoId: t.servicoId, titulo: t.titulo, profissionais: t.profissionais,
    itens: t.itens.map((i) => ({
      nome: i.nome, tipo: i.tipo, valor: i.valor ?? null, valorMax: i.valorMax ?? null, duracaoMin: i.duracaoMin ?? null,
      obs: i.obs ?? null, adicional: i.adicional ?? false, categoria: i.categoria ?? null,
    })),
  }));
  const espaco = conteudo.fotosGerais.map(foto);
  // <FotoGaleria> aqui informa o tipo do genérico T da função misturar.
  const galeria = misturar<FotoGaleria>([
    ...profissionais.flatMap((p) => p.fotos.map((f) => ({ ...f, categoria: p.id }))),
    ...espaco.map((f) => ({ ...f, categoria: "geral" })),
  ]);
  return { profissionais, servicos, tabelas, fotosAbertura: espaco, galeria, origem: "reserva" };
}

/**
 * Dados da página inicial. Lê do Supabase; se o banco estiver fora do ar ou mal
 * configurado, registra o erro e usa o conteúdo estático para o site nunca cair.
 */
// try/catch: tenta o banco; qualquer erro (sem internet, chave errada, tabela faltando)
// cai no catch, que escreve o erro no log do servidor e usa a reserva.
export async function carregarSite(): Promise<DadosSite> {
  try {
    return await carregarDoBanco(); // o "await" aqui é necessário para o catch pegar o erro
  } catch (erro) {
    console.error("[dados] Banco indisponível, usando conteúdo de reserva:", (erro as Error).message);
    return carregarReserva();
  }
}
