import { describe, expect, it } from "vitest";
import { PAUTAS_MOMENTO } from "../../constants/pautas";
import { SELOS_CATALOGO, SELOS_IDS } from "../../constants/selos";
import { TAGS_MOMENTO } from "../../constants/tags";
import { calcularRetrospectiva } from "../retrospectiva";
import {
  calcularNivelMomento,
  contemLinkOuHtml,
  gerarLinkWhatsApp,
  gerarTokenConvite128Bits,
  limparTextoSeguro,
} from "../sanitize";
import type { Timestamp } from "firebase/firestore";
import type { CapsulaMeta, CartaMembro, Giria, Momento, Turma } from "../../types/models";

function fakeTs(ms: number): Timestamp {
  return {
    toMillis: () => ms,
    toDate: () => new Date(ms),
  } as unknown as Timestamp;
}

describe("Catálogos fixos do Cola Aí", () => {
  it("contém exatamente 40 selos únicos e sem conteúdo ofensivo", () => {
    expect(SELOS_CATALOGO).toHaveLength(40);
    expect(new Set(SELOS_IDS).size).toBe(40);
    for (const s of SELOS_CATALOGO) {
      expect(s.id.length).toBeGreaterThan(2);
      expect(contemLinkOuHtml(s.nome)).toBe(false);
    }
  });

  it("contém 30 pautas curtas e 9 tags fixas", () => {
    expect(PAUTAS_MOMENTO).toHaveLength(30);
    expect(TAGS_MOMENTO).toHaveLength(9);
  });
});

describe("Segurança de texto e convites", () => {
  it("detecta links, esquemas perigosos e HTML", () => {
    expect(contemLinkOuHtml("https://exemplo.com")).toBe(true);
    expect(contemLinkOuHtml("acesse www.site.com.br")).toBe(true);
    expect(contemLinkOuHtml("<script>alert(1)</script>")).toBe(true);
    expect(contemLinkOuHtml("Rolê no parque sábado!")).toBe(false);
    expect(limparTextoSeguro("Olha https://x.com <b>oi</b>")).toBe("Olha  oi");
  });

  it("gera tokens de convite aleatórios com pelo menos 128 bits", () => {
    const t1 = gerarTokenConvite128Bits();
    const t2 = gerarTokenConvite128Bits();
    expect(t1).toMatch(/^[0-9a-f]{32}$/);
    expect(t1).not.toBe(t2);
  });

  it("gera link wa.me sem API externa", () => {
    const url = gerarLinkWhatsApp("https://colaai.app/?convite=abc", "Bonde");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url)).toContain("Bonde");
  });
});

describe("Nível do momento e retrospectiva", () => {
  it("calcula comum, épico (>= 1/3) e lendário (> 1/2)", () => {
    expect(calcularNivelMomento([], 9)).toBe("comum");
    expect(
      calcularNivelMomento([{ nivel: "epico" }, { nivel: "epico" }], 9)
    ).toBe("comum");
    expect(
      calcularNivelMomento(
        [{ nivel: "epico" }, { nivel: "epico" }, { nivel: "lendario" }],
        9
      )
    ).toBe("epico");
    expect(
      calcularNivelMomento(
        [
          { nivel: "lendario" },
          { nivel: "lendario" },
          { nivel: "lendario" },
          { nivel: "lendario" },
          { nivel: "lendario" },
        ],
        9
      )
    ).toBe("lendario");
  });

  it("calcula retrospectiva da turma sem ranking de pessoas", () => {
    const turma: Turma = {
      id: "t1",
      nome: "Terceirão",
      emoji: "🎓",
      donoUid: "u1",
      membrosCount: 4,
      criadoEm: fakeTs(1000),
    };
    const momentos: Momento[] = [
      {
        id: "m1",
        titulo: "Churrasco na laje",
        data: "2026-05-01",
        tags: ["comida", "festa"],
        descricao: "",
        pessoas: ["u1", "u2"],
        temporadaId: "temp1",
        autorUid: "u1",
        criadoEm: fakeTs(2000),
      },
      {
        id: "m2",
        titulo: "Trilha na chuva",
        data: "2026-06-01",
        tags: ["perrengue", "comida"],
        descricao: "",
        pessoas: ["u1", "u3"],
        temporadaId: "temp1",
        autorUid: "u2",
        criadoEm: fakeTs(3000),
      },
    ];
    const girias: Giria[] = [
      {
        id: "g1",
        termo: "modo avião",
        significado: "sumiu no rolê",
        origem: "",
        exemplo: "",
        origemMomentoId: "m1",
        autorUid: "u1",
        criadoEm: fakeTs(4000),
      },
    ];
    const capsulas: CapsulaMeta[] = [
      {
        id: "c1",
        autorUid: "u1",
        autorApelido: "Gabi",
        temporadaId: "temp1",
        abreEm: fakeTs(5000),
        criadoEm: fakeTs(1000),
      },
      {
        id: "c2",
        autorUid: "u2",
        autorApelido: "Jão",
        temporadaId: "temp1",
        abreEm: fakeTs(9999999999999),
        criadoEm: fakeTs(1000),
      },
    ];
    const cartas: CartaMembro[] = [];

    const resumo = calcularRetrospectiva({
      turma,
      momentos,
      votosPorMomento: {
        m1: [
          { uid: "u1", nivel: "lendario", criadoEm: fakeTs(1) },
          { uid: "u2", nivel: "lendario", criadoEm: fakeTs(1) },
          { uid: "u3", nivel: "lendario", criadoEm: fakeTs(1) },
        ],
      },
      girias,
      votosPorGiria: {
        g1: [{ uid: "u1", criadoEm: fakeTs(1) }],
      },
      capsulas,
      cartas,
      agoraMs: 10_000,
    });

    expect(resumo.totalMomentos).toBe(2);
    expect(resumo.tagMaisUsada).toEqual({ tag: "comida", total: 2 });
    expect(resumo.giriaMaisVotada).toEqual({ termo: "modo avião", votos: 1 });
    expect(resumo.momentoLendario?.id).toBe("m1");
    expect(resumo.capsulasAbertas).toBe(1);
    expect(resumo.cartasNovas).toBe(0);
  });
});
