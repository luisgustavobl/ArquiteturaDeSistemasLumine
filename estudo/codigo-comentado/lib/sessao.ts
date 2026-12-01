/*
 * ============================================================================
 * lib/sessao.ts — QUEM ESTÁ LOGADO NO PAINEL
 * ============================================================================
 * Onde roda: só no servidor.
 *
 * Como funciona o login com Supabase (resumo):
 *  1. Ao entrar, o Supabase devolve um "token" (um crachá digital assinado).
 *  2. Esse token fica guardado em COOKIES no navegador da pessoa.
 *  3. A cada página do painel, o navegador manda os cookies junto.
 *  4. Aqui no servidor, lemos os cookies e perguntamos ao Supabase "quem é?".
 *
 * Funções deste arquivo:
 *   clienteSessao()   -> conexão com o banco "em nome" de quem está logado
 *   membroAtual()     -> dados da pessoa logada, ou null
 *   exigirEquipe()    -> se não estiver logado, manda para a tela de login
 *   tamanhoDaEquipe() -> quantas contas existem (para o "primeiro acesso")
 * ============================================================================
 */
import "server-only";
import { createServerClient } from "@supabase/ssr"; // versão do Supabase para servidor, que lê/grava cookies
import { cookies } from "next/headers"; // acesso aos cookies da requisição atual (Next.js)
import { redirect } from "next/navigation"; // redirecionar para outra página
import { clienteAdmin } from "./supabase";

// Reexporta a função de lib/credenciais.ts, para quem já importa de "sessao" achar aqui também.
export { loginParaEmail } from "./credenciais";

// Dados de um membro da equipe (linha da tabela "equipe" convertida para camelCase).
export type Membro = { userId: string; nome: string; usuario: string; admin: boolean; profissionalId: string | null };

/**
 * Cliente do Supabase com a sessão da pessoa logada (cookies).
 * Respeita o RLS: só enxerga o que a equipe pode ver.
 */
// O objeto `cookies` ensina ao Supabase COMO ler (getAll) e gravar (setAll) cookies no Next.js.
// É a "receita" da documentação oficial do @supabase/ssr.
export async function clienteSessao() {
  const loja = await cookies(); // "loja" = pote de cookies desta requisição
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => loja.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => loja.set(name, value, options));
        } catch {
          // Em Server Components os cookies são só leitura; o middleware renova a sessão.
          // (Páginas não podem alterar cookies no Next.js; Server Actions podem. Por isso o try/catch.)
        }
      },
    },
  });
  // Obs.: o "!" depois de process.env.X diz ao TypeScript "confie, essa variável existe".
}

/** Membro da equipe logado, ou null. */
// Dois passos: 1) o Supabase Auth diz QUEM é (usuário válido?);
//              2) a tabela "equipe" diz se essa pessoa TEM ACESSO ao painel.
// Ter conta no Auth não basta: precisa estar na tabela equipe.
export async function membroAtual(): Promise<Membro | null> {
  const db = await clienteSessao();
  const { data: auth } = await db.auth.getUser(); // getUser confere o token com o servidor do Supabase
  if (!auth.user) return null; // ninguém logado (ou token expirado/inválido)
  // maybeSingle(): espera 0 ou 1 linha. Devolve null se não achar (em vez de erro).
  const { data } = await db.from("equipe").select("*").eq("user_id", auth.user.id).maybeSingle();
  if (!data) return null; // tem conta, mas não é da equipe
  return { userId: data.user_id, nome: data.nome, usuario: data.usuario, admin: data.admin, profissionalId: data.profissional_id };
}

/** Use no topo de páginas e ações do painel: sem login válido, manda para a tela de entrada. */
// redirect() interrompe a execução (por dentro ele lança uma exceção especial do Next.js),
// então a linha "return membro" só roda se a pessoa for da equipe.
export async function exigirEquipe(): Promise<Membro> {
  const membro = await membroAtual();
  if (!membro) redirect("/painel/entrar");
  return membro;
}

/** Quantas pessoas existem na equipe (0 = ainda não houve o primeiro acesso). */
// Usa o clienteAdmin (chave secreta) porque quem ainda não está logado não teria permissão de ler "equipe".
// { count: "exact", head: true } = "só me diga QUANTAS linhas, não precisa mandar os dados".
export async function tamanhoDaEquipe(): Promise<number> {
  const { count, error } = await clienteAdmin().from("equipe").select("user_id", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  return count ?? 0;
}
