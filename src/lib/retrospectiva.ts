import { calcularNivelMomento } from "./sanitize";
import type {
  CapsulaMeta,
  CartaMembro,
  Giria,
  Momento,
  Turma,
  VotoGiria,
  VotoMomento,
} from "../types/models";

export interface RetrospectivaResumo {
  totalMomentos: number;
  tagMaisUsada: { tag: string; total: number } | null;
  giriaMaisVotada: { termo: string; votos: number } | null;
  momentoLendario: Momento | null;
  capsulasAbertas: number;
  cartasNovas: number;
}

export function calcularRetrospectiva(params: {
  turma: Turma;
  momentos: Momento[];
  votosPorMomento: Record<string, VotoMomento[]>;
  girias: Giria[];
  votosPorGiria: Record<string, VotoGiria[]>;
  capsulas: CapsulaMeta[];
  cartas: CartaMembro[];
  agoraMs?: number;
}): RetrospectivaResumo {
  const agoraMs = params.agoraMs ?? Date.now();
  const contagemTags = new Map<string, number>();
  let momentoLendario: Momento | null = null;

  for (const m of params.momentos) {
    for (const t of m.tags) {
      contagemTags.set(t, (contagemTags.get(t) ?? 0) + 1);
    }
    const votos = params.votosPorMomento[m.id] ?? [];
    if (!momentoLendario && calcularNivelMomento(votos, params.turma.membrosCount) === "lendario") {
      momentoLendario = m;
    }
  }

  let tagMaisUsada: { tag: string; total: number } | null = null;
  for (const [tag, total] of contagemTags.entries()) {
    if (!tagMaisUsada || total > tagMaisUsada.total) {
      tagMaisUsada = { tag, total };
    }
  }

  let giriaMaisVotada: { termo: string; votos: number } | null = null;
  for (const g of params.girias) {
    const votos = (params.votosPorGiria[g.id] ?? []).length;
    if (!giriaMaisVotada || votos > giriaMaisVotada.votos) {
      giriaMaisVotada = { termo: g.termo, votos };
    }
  }

  const capsulasAbertas = params.capsulas.filter(
    (c) => c.abreEm?.toMillis && c.abreEm.toMillis() <= agoraMs
  ).length;

  return {
    totalMomentos: params.momentos.length,
    tagMaisUsada,
    giriaMaisVotada,
    momentoLendario,
    capsulasAbertas,
    cartasNovas: params.cartas.length,
  };
}

/**
 * Gera uma imagem PNG da Retrospectiva inteiramente no navegador (sem servidor).
 */
export function baixarImagemRetrospectiva(
  turma: Turma,
  tituloPeriodo: string,
  resumo: RetrospectivaResumo
): void {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Fundo papel
  ctx.fillStyle = "#FFFBF2";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Cartão tinta principal
  ctx.fillStyle = "#14142B";
  ctx.fillRect(54, 54, 972, 1242);

  // Cabeçalho limão
  ctx.fillStyle = "#C8F31D";
  ctx.fillRect(94, 94, 892, 170);
  ctx.fillStyle = "#14142B";
  ctx.font = "bold 44px sans-serif";
  ctx.fillText(`${turma.emoji} ${turma.nome}`, 128, 165);
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(`Retrospectiva da Turma • ${tituloPeriodo}`, 128, 222);

  const blocos: Array<[string, string, string]> = [
    ["MOMENTOS COLADOS", `${resumo.totalMomentos}`, "#6C3BFF"],
    [
      "TAG MAIS USADA",
      resumo.tagMaisUsada ? `#${resumo.tagMaisUsada.tag} (${resumo.tagMaisUsada.total}x)` : "Nenhuma ainda",
      "#FF4FA3",
    ],
    [
      "GÍRIA CAMPEÃ",
      resumo.giriaMaisVotada ? `"${resumo.giriaMaisVotada.termo}"` : "Nenhuma ainda",
      "#19C2B0",
    ],
    [
      "MOMENTO LENDÁRIO",
      resumo.momentoLendario ? resumo.momentoLendario.titulo : "Em votação pela turma",
      "#3AA0FF",
    ],
    ["CÁPSULAS ABERTAS", `${resumo.capsulasAbertas}`, "#C8F31D"],
    ["CARTAS NO ÁLBUM", `${resumo.cartasNovas}`, "#FFFBF2"],
  ];

  let y = 305;
  for (const [label, valor, cor] of blocos) {
    ctx.fillStyle = cor;
    ctx.fillRect(94, y, 892, 134);
    const textoEscuro = cor !== "#6C3BFF";
    ctx.fillStyle = textoEscuro ? "#14142B" : "#FFFBF2";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(label, 126, y + 48);
    ctx.font = "bold 36px sans-serif";
    ctx.fillText(valor.slice(0, 38), 126, y + 100);
    y += 156;
  }

  ctx.fillStyle = "#FFFBF2";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("Cola Aí • Álbum privado da turma", 94, 1265);

  const link = document.createElement("a");
  link.download = `retrospectiva-${turma.nome.toLowerCase().replace(/\s+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
