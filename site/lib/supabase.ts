// Configuração da conexão com o Supabase.
// Gerencia o acesso público e administrativo ao banco de dados.

import "server-only";
import { createClient } from "@supabase/supabase-js";

// Clientes do Supabase usados SOMENTE no servidor ("server-only" impede import no navegador).

function variavel(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável de ambiente ausente: ${nome} (veja site/.env.local)`);
  return valor;
}

/** Cliente com a chave pública: obedece às regras de RLS como um visitante. */
export function clientePublico() {
  return createClient(variavel("NEXT_PUBLIC_SUPABASE_URL"), variavel("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false },
  });
}

/**
 * Cliente com a chave secreta: ignora RLS. Usado só no servidor, em consultas
 * que não dependem de login (ex.: contar a equipe na tela de entrada ou gravar um pedido
 * do agendamento online, que a API já validou). Nunca vai ao navegador.
 */
export function clienteAdmin() {
  return createClient(variavel("NEXT_PUBLIC_SUPABASE_URL"), variavel("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
