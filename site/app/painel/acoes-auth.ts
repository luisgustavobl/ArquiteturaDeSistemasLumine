"use server";

import { redirect } from "next/navigation";
import { clienteSessao, loginParaEmail } from "@/lib/sessao";

export type EstadoForm = { erro?: string; ok?: string };

const campo = (form: FormData, nome: string) => String(form.get(nome) ?? "").trim();

export async function entrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = campo(form, "usuario");
  const senha = String(form.get("senha") ?? "");
  if (!usuario || !senha) return { erro: "Preencha usuário e senha." };

  try {
    const db = await clienteSessao();
    const { error } = await db.auth.signInWithPassword({ email: loginParaEmail(usuario), password: senha });
    if (error) return { erro: "Usuário ou senha incorretos." };
    const { data } = await db.auth.getUser();
    const { data: membro } = await db.from("equipe").select("user_id").eq("user_id", data.user!.id).maybeSingle();
    if (!membro) {
      await db.auth.signOut();
      return { erro: "Esta conta não tem acesso ao painel." };
    }
  } catch (erro) {
    console.error("[painel/entrar]", (erro as Error).message);
    return { erro: "Não foi possível entrar agora. Tente de novo." };
  }
  redirect("/painel");
}

export async function sair() {
  const db = await clienteSessao();
  await db.auth.signOut();
  redirect("/painel/entrar");
}
