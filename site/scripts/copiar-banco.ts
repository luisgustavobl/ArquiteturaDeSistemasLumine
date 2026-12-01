/**
 * Copia o CONTEÚDO do banco oficial (origem) para o banco deste projeto (destino). Uso único.
 *
 *   npx tsx scripts/copiar-banco.ts
 *
 * Lê do .env.local:
 *   - origem:  SUPABASE_DB_URL_ORIGEM e NEXT_PUBLIC_SUPABASE_URL_ORIGEM (só leitura)
 *   - destino: SUPABASE_DB_URL, NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY
 *
 * 1. Lê as tabelas de conteúdo na origem (numa transação somente leitura).
 * 2. Copia para o Storage do destino as fotos que o painel enviou e troca os endereços.
 * 3. No destino, apaga o conteúdo da carga inicial e grava o da origem (tudo ou nada).
 *
 * Não copia contas do painel (equipe/login) nem pedidos de clientes.
 * Antes: rode `npm run db:migrar` para criar as tabelas no destino.
 */
import { config } from "dotenv";
import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

function variavel(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável ausente no .env.local: ${nome}`);
  return valor;
}

// Ordem que respeita as chaves estrangeiras (pais antes dos filhos).
const TABELAS = [
  "profissionais",
  "servicos",
  "servico_profissional",
  "tabelas_preco",
  "tabela_preco_profissional",
  "itens_preco",
  "fotos",
];

const PASTA_STORAGE = "/storage/v1/object/public/fotos/";

async function main() {
  const urlOrigem = variavel("NEXT_PUBLIC_SUPABASE_URL_ORIGEM");
  const urlDestino = variavel("NEXT_PUBLIC_SUPABASE_URL");
  if (urlOrigem === urlDestino) throw new Error("Origem e destino são o mesmo projeto. Nada foi feito.");

  const origem = new Client({ connectionString: variavel("SUPABASE_DB_URL_ORIGEM") });
  const destino = new Client({ connectionString: variavel("SUPABASE_DB_URL") });
  await origem.connect();
  await destino.connect();

  try {
    // 1) Leitura na origem: transação somente leitura, o banco oficial não pode ser alterado.
    console.log("Lendo o banco oficial…");
    const dados: Record<string, Record<string, unknown>[]> = {};
    await origem.query("begin transaction read only");
    for (const tabela of TABELAS) {
      dados[tabela] = (await origem.query(`select * from ${tabela}`)).rows;
      console.log(`  • ${tabela}: ${dados[tabela].length}`);
    }
    await origem.query("rollback");

    // 2) Fotos enviadas pelo painel: ficam no Storage da origem. Copia cada arquivo
    //    para o Storage do destino e troca o começo do endereço nas linhas.
    const prefixoOrigem = urlOrigem + PASTA_STORAGE;
    const prefixoDestino = urlDestino + PASTA_STORAGE;
    const arquivos = new Set<string>();
    for (const linhas of Object.values(dados)) {
      for (const linha of linhas) {
        for (const [coluna, valor] of Object.entries(linha)) {
          if (typeof valor === "string" && valor.startsWith(prefixoOrigem)) {
            arquivos.add(valor.slice(prefixoOrigem.length));
            linha[coluna] = prefixoDestino + valor.slice(prefixoOrigem.length);
          }
        }
      }
    }

    console.log(`Copiando ${arquivos.size} arquivos de foto…`);
    const storage = createClient(urlDestino, variavel("SUPABASE_SECRET_KEY"), { auth: { persistSession: false } }).storage;
    for (const caminho of arquivos) {
      const resposta = await fetch(prefixoOrigem + caminho); // o bucket é público: basta baixar
      if (!resposta.ok) throw new Error(`Não consegui baixar ${caminho} (${resposta.status})`);
      const arquivo = await resposta.blob();
      const { error } = await storage.from("fotos").upload(caminho, arquivo, { contentType: arquivo.type, upsert: true });
      if (error) throw new Error(`Não consegui enviar ${caminho}: ${error.message}`);
    }

    // 3) Gravação no destino, numa transação: se algo falhar, nada muda.
    console.log("Gravando no banco novo…");
    await destino.query("begin");
    for (const tabela of [...TABELAS].reverse()) await destino.query(`delete from ${tabela}`);
    for (const tabela of TABELAS) {
      for (const linha of dados[tabela]) {
        const colunas = Object.keys(linha);
        const marcadores = colunas.map((_, i) => `$${i + 1}`).join(", ");
        await destino.query(
          `insert into ${tabela} (${colunas.join(", ")}) values (${marcadores})`,
          colunas.map((c) => linha[c])
        );
      }
    }
    await destino.query("commit");

    // Conferência: mesma quantidade de linhas nos dois bancos.
    console.log("Conferindo…");
    let tudoCerto = true;
    for (const tabela of TABELAS) {
      const { rows } = await destino.query<{ total: number }>(`select count(*)::int as total from ${tabela}`);
      const igual = rows[0].total === dados[tabela].length;
      tudoCerto &&= igual;
      console.log(`  ${igual ? "✓" : "✗"} ${tabela}: origem ${dados[tabela].length}, destino ${rows[0].total}`);
    }
    console.log(tudoCerto ? "Cópia concluída." : "ATENÇÃO: contagens diferentes.");
  } catch (erro) {
    await destino.query("rollback").catch(() => {});
    throw erro;
  } finally {
    await origem.end();
    await destino.end();
  }
}

main().catch((erro) => {
  console.error("Erro:", (erro as Error).message);
  process.exit(1);
});
