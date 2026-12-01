/*
 * ============================================================================
 * lib/supabase-navegador.ts — SUPABASE NO NAVEGADOR + PREPARO DE FOTOS
 * ============================================================================
 * Onde roda: no NAVEGADOR (usado por GradeFotos.tsx e TrocarFoto.tsx no painel).
 *
 * Por que enviar a foto direto do navegador para o Supabase Storage, sem passar
 * pelo nosso servidor? Porque a Vercel (hospedagem gratuita) limita o tamanho do
 * que uma requisição pode receber. Fotos grandes passariam do limite. Então:
 *   1) o navegador reduz a foto (prepararFoto)
 *   2) o navegador envia o arquivo ao Storage, usando o login da pessoa
 *   3) o servidor só grava o ENDEREÇO da foto no banco (Server Action)
 * As regras do Storage (migração 003) só deixam a equipe logada enviar.
 * ============================================================================
 */
import { createBrowserClient } from "@supabase/ssr";

// Cliente do Supabase no navegador, com a sessão da equipe (cookies do login).
// Usado só para enviar fotos direto ao Storage, sem passar o arquivo pelo servidor do site.
// Só usa a chave PÚBLICA (NEXT_PUBLIC_...). Variáveis com o prefixo NEXT_PUBLIC_ podem ir
// para o navegador; a chave secreta nunca vai.
export const clienteNavegador = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

const LADO_MAXIMO = 1600; // px: suficiente para a foto ampliada e bem mais leve que a original

/**
 * Reduz a foto no próprio navegador (fotos de celular têm 4–8 MB) e converte para WebP.
 * Devolve o arquivo pronto e as dimensões finais.
 */
// Técnica: desenhar a imagem num <canvas> menor e exportar o canvas como arquivo WebP.
// WebP é um formato de imagem moderno, bem mais leve que JPG com a mesma qualidade.
export async function prepararFoto(arquivo: File): Promise<{ blob: Blob; largura: number; altura: number }> {
  // arquivo.type é o tipo do arquivo, ex.: "image/jpeg". Se não começa com "image/", recusamos.
  if (!arquivo.type.startsWith("image/")) throw new Error(`"${arquivo.name}" não é uma imagem.`);
  const bitmap = await createImageBitmap(arquivo); // decodifica a imagem (descobre largura/altura e pixels)
  // Escala: se o maior lado passa de 1600, encolhe na proporção. Math.min(1, ...) impede AUMENTAR fotos pequenas.
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
  const largura = Math.round(bitmap.width * escala);
  const altura = Math.round(bitmap.height * escala);

  // Cria um canvas (área de desenho) invisível, do tamanho novo.
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d"); // "pincel" 2D do canvas
  if (!ctx) throw new Error("Seu navegador não conseguiu processar a imagem.");
  ctx.drawImage(bitmap, 0, 0, largura, altura); // desenha a foto já redimensionada
  bitmap.close(); // libera a memória da imagem original

  // canvas.toBlob usa "callback" (função chamada quando termina). Embrulhamos numa Promise
  // para poder usar await. 0.85 = qualidade de 85%.
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", 0.85));
  if (!blob) throw new Error("Não foi possível converter a imagem.");
  return { blob, largura, altura }; // blob = o arquivo pronto (bytes da imagem)
}
