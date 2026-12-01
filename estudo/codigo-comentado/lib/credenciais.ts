/*
 * ============================================================================
 * lib/credenciais.ts — REGRAS DE USUÁRIO E SENHA DO PAINEL
 * ============================================================================
 * Onde roda: no servidor (ações de login) e no terminal (scripts/usuarios.ts).
 *
 * Problema que resolve: o Supabase Auth só aceita login com E-MAIL. Mas para as
 * profissionais é mais fácil entrar com um usuário curto, tipo "gleicy".
 * Solução: transformamos "gleicy" num e-mail "falso" interno
 * ("gleicy@equipe.lumine.app"). Ninguém precisa saber desse e-mail; ele nunca
 * recebe mensagens, serve só de "nome de login" para o Supabase.
 * ============================================================================
 */

// Regras de usuário e senha do painel, usadas no primeiro acesso e no comando `npm run usuarios`.

/** Domínio usado quando a pessoa entra com um usuário curto ("gleicy") em vez de e-mail. */
const DOMINIO_USUARIO = "equipe.lumine.app";

/** "gleicy" -> "gleicy@equipe.lumine.app"; e-mails passam direto. */
// trim() tira espaços do começo/fim; toLowerCase() deixa minúsculo ("Gleicy" = "gleicy").
// Se já tem "@", é um e-mail de verdade e usamos como está.
export const loginParaEmail = (login: string) => {
  const limpo = login.trim().toLowerCase();
  return limpo.includes("@") ? limpo : `${limpo}@${DOMINIO_USUARIO}`;
};

/** Devolve o problema encontrado, ou null se usuário e senha são válidos. */
// Padrão usado no projeto: em vez de lançar erro, a função DEVOLVE a mensagem do
// problema (texto) ou null (= tudo certo). Quem chama faz: if (problema) mostra.
export function problemaNasCredenciais(usuario: string, senha: string): string | null {
  // Expressão 1: de 3 a 30 caracteres entre letras, números, ponto, sublinhado e hífen.
  //   [a-z0-9._-] = conjunto de caracteres permitidos; {3,30} = quantidade; /i = ignora maiúsculas.
  // Expressão 2: formato básico de e-mail -> algo@algo.algo (sem espaços).
  // Se NÃO bate com nenhuma das duas, o usuário é inválido.
  if (!/^[a-z0-9._-]{3,30}$/i.test(usuario) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(usuario)) {
    return "Usuário: 3 a 30 letras, números, ponto, hífen ou sublinhado (ou um e-mail).";
  }
  if (senha.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  return null; // nenhum problema
}
