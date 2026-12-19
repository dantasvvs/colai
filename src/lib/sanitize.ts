import type { NivelMomentoCalculado, VotoMomento } from "../types/models";

const LINK_OR_HTML_RE =
  /(https?:\/\/|ftp:\/\/|www\.|mailto:|javascript:|data:|<|>|\.(com|net|org|br|io|ly|gg|tv)(\/|\?|\s|$))/i;

/**
 * Remove links e tags HTML no cliente para feedback imediato;
 * o firestore.rules rejeita de forma definitiva no servidor.
 */
export function limparTextoSeguro(texto: string): string {
  return texto
    .replace(/(https?:\/\/|ftp:\/\/)\S+/gi, "")
    .replace(/www\.\S+/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .trim();
}

export function contemLinkOuHtml(texto: string): boolean {
  return LINK_OR_HTML_RE.test(texto);
}

/**
 * Gera um token aleatório criptográfico de 128 bits (32 hex chars).
 */
export function gerarTokenConvite128Bits(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Calcula o nível do momento no cliente a partir dos votos e do total de membros.
 * - Comum por padrão
 * - Épico quando pelo menos 1/3 da turma votou épico ou lendário
 * - Lendário quando a maioria (> 50%) votou lendário
 */
export function calcularNivelMomento(
  votos: readonly Pick<VotoMomento, "nivel">[],
  membrosCount: number
): NivelMomentoCalculado {
  if (membrosCount <= 0 || votos.length === 0) return "comum";
  const lendarios = votos.filter((v) => v.nivel === "lendario").length;
  if (lendarios > membrosCount / 2) return "lendario";
  const minimoEpico = Math.ceil(membrosCount / 3);
  if (votos.length >= minimoEpico) return "epico";
  return "comum";
}

export function formatarDataPtBr(isoOuDate: string | Date): string {
  const date =
    typeof isoOuDate === "string"
      ? new Date(isoOuDate.includes("T") ? isoOuDate : `${isoOuDate}T12:00:00`)
      : isoOuDate;
  if (Number.isNaN(date.getTime())) return String(isoOuDate);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function gerarLinkWhatsApp(conviteUrl: string, nomeTurma: string): string {
  const msg = `Cola aí no álbum da nossa turma "${nomeTurma}"! Abre o convite para entrar: ${conviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}
