/*
 * ============================================================================
 * lib/supabase.ts — CONEXÕES COM O BANCO (LADO DO SERVIDOR)
 * ============================================================================
 * O Supabase é o nosso backend pronto: banco PostgreSQL + login (Auth) +
 * arquivos (Storage). A biblioteca @supabase/supabase-js conversa com ele.
 *
 * Existem DUAS chaves, e a diferença é muito importante:
 *   - Chave PÚBLICA (publishable): qualquer um pode ter. O banco aplica as
 *     regras de RLS (Row Level Security): visitante só LÊ o conteúdo público.
 *   - Chave SECRETA: ignora o RLS, pode tudo. Só existe no servidor
 *     (variável de ambiente) e NUNCA vai para o navegador nem para o GitHub.
 * ============================================================================
 */
import "server-only";
import { createClient } from "@supabase/supabase-js";

// Clientes do Supabase usados SOMENTE no servidor ("server-only" impede import no navegador).

// Lê uma variável de ambiente (do arquivo .env.local no computador, ou das configurações da Vercel).
// Se faltar, lança um erro com mensagem clara, em vez de falhar de um jeito misterioso depois.
function variavel(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável de ambiente ausente: ${nome} (veja site/.env.local)`);
  return valor;
}

/** Cliente com a chave pública: obedece às regras de RLS como um visitante. */
// persistSession: false = não guarda login (no servidor, cada requisição é independente).
export function clientePublico() {
  return createClient(variavel("NEXT_PUBLIC_SUPABASE_URL"), variavel("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false },
  });
}

/**
 * Cliente com a chave secreta: ignora RLS. Usado só em rotas de API que já
 * validaram tudo (ex.: gravar um pedido) e nunca enviado ao navegador.
 */
// Onde é usado: gravar pedido (API), contar a equipe e criar a conta no primeiro acesso.
export function clienteAdmin() {
  return createClient(variavel("NEXT_PUBLIC_SUPABASE_URL"), variavel("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
