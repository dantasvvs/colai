import React, { useEffect, useState } from "react";
import type { Firestore } from "firebase/firestore";
import { SELOS_CATALOGO } from "../constants/selos";
import { MOLDURAS_CARTA } from "../constants/tags";
import { contemLinkOuHtml } from "../lib/sanitize";
import {
  alternarSeloEscondido,
  darSelo,
  listarSelosVisiveis,
  retirarSelo,
  salvarCarta,
} from "../services/firestoreApi";
import type {
  CartaMembro,
  MembroTurma,
  MolduraCarta,
  SeloCarta,
} from "../types/models";

interface CartasTabProps {
  db: Firestore;
  turmaId: string;
  meuUid: string;
  meuApelido: string;
  membros: MembroTurma[];
  cartas: CartaMembro[];
  onRecarregar: () => Promise<void>;
}

export const CartasTab: React.FC<CartasTabProps> = ({
  db,
  turmaId,
  meuUid,
  meuApelido,
  membros,
  cartas,
  onRecarregar,
}) => {
  const minhaCarta = cartas.find((c) => c.uid === meuUid) ?? null;
  const [editando, setEditando] = useState(false);
  const [apelidoDeGuerra, setApelidoDeGuerra] = useState(minhaCarta?.apelidoDeGuerra ?? "");
  const [posicao, setPosicao] = useState(minhaCarta?.posicao ?? "");
  const [poder1, setPoder1] = useState(minhaCarta?.superpoderes[0] ?? "");
  const [poder2, setPoder2] = useState(minhaCarta?.superpoderes[1] ?? "");
  const [poder3, setPoder3] = useState(minhaCarta?.superpoderes[2] ?? "");
  const [fraquezaFofa, setFraquezaFofa] = useState(minhaCarta?.fraquezaFofa ?? "");
  const [fraseDeEfeito, setFraseDeEfeito] = useState(minhaCarta?.fraseDeEfeito ?? "");
  const [moldura, setMoldura] = useState<MolduraCarta>(minhaCarta?.moldura ?? "uva");

  const [selosPorCarta, setSelosPorCarta] = useState<Record<string, SeloCarta[]>>({});
  const [cartaSeloAlvo, setCartaSeloAlvo] = useState<string | null>(null);
  const [seloSelecionado, setSeloSelecionado] = useState<string>(SELOS_CATALOGO[0].id);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setApelidoDeGuerra(minhaCarta?.apelidoDeGuerra ?? "");
    setPosicao(minhaCarta?.posicao ?? "");
    setPoder1(minhaCarta?.superpoderes[0] ?? "");
    setPoder2(minhaCarta?.superpoderes[1] ?? "");
    setPoder3(minhaCarta?.superpoderes[2] ?? "");
    setFraquezaFofa(minhaCarta?.fraquezaFofa ?? "");
    setFraseDeEfeito(minhaCarta?.fraseDeEfeito ?? "");
    setMoldura(minhaCarta?.moldura ?? "uva");
  }, [minhaCarta]);

  useEffect(() => {
    let ativo = true;
    async function carregarSelos() {
      const mapa: Record<string, SeloCarta[]> = {};
      for (const c of cartas) {
        try {
          mapa[c.uid] = await listarSelosVisiveis(db, turmaId, c.uid, meuUid);
        } catch {
          mapa[c.uid] = [];
        }
      }
      if (ativo) setSelosPorCarta(mapa);
    }
    carregarSelos();
    return () => {
      ativo = false;
    };
  }, [db, turmaId, meuUid, cartas]);

  async function handleSalvarCarta(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const textos = [apelidoDeGuerra, posicao, poder1, poder2, poder3, fraquezaFofa, fraseDeEfeito];
    if (textos.some(contemLinkOuHtml)) {
      setErro("Links e HTML não são permitidos nas cartas.");
      return;
    }
    if (!apelidoDeGuerra.trim() || !posicao.trim()) {
      setErro("Preencha apelido de guerra e posição na turma.");
      return;
    }

    setSalvando(true);
    try {
      await salvarCarta(db, turmaId, meuUid, {
        apelidoDeGuerra,
        posicao,
        superpoderes: [poder1, poder2, poder3].filter((p) => p.trim()),
        fraquezaFofa,
        fraseDeEfeito,
        moldura,
      });
      setEditando(false);
      await onRecarregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar sua carta.");
    } finally {
      setSalvando(false);
    }
  }

  async function handleDarSelo(paraUid: string) {
    setErro(null);
    setSalvando(true);
    try {
      await darSelo(db, turmaId, paraUid, meuUid, meuApelido, seloSelecionado);
      setCartaSeloAlvo(null);
      const atualizados = await listarSelosVisiveis(db, turmaId, paraUid, meuUid);
      setSelosPorCarta((prev) => ({ ...prev, [paraUid]: atualizados }));
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível colar esse selo (talvez você já tenha dado esse mesmo selo para essa pessoa)."
      );
    } finally {
      setSalvando(false);
    }
  }

  async function handleEsconderSelo(cartaUid: string, selo: SeloCarta) {
    await alternarSeloEscondido(db, turmaId, cartaUid, selo.id, !selo.escondido);
    const atualizados = await listarSelosVisiveis(db, turmaId, cartaUid, meuUid);
    setSelosPorCarta((prev) => ({ ...prev, [cartaUid]: atualizados }));
  }

  async function handleRetirarSelo(cartaUid: string, seloId: string) {
    await retirarSelo(db, turmaId, cartaUid, seloId);
    const atualizados = await listarSelosVisiveis(db, turmaId, cartaUid, meuUid);
    setSelosPorCarta((prev) => ({ ...prev, [cartaUid]: atualizados }));
  }

  return (
    <section className="stack-md">
      <div className="row-wrap" style={{ justifyContent: "space-between" }}>
        <div>
          <h2>Cartas da turma</h2>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Cada pessoa monta sua própria figurinha. Selos são só positivos, sem ranking.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-uva"
          onClick={() => setEditando((v) => !v)}
        >
          {editando ? "Fechar edição" : minhaCarta ? "Editar minha carta" : "Criar minha carta"}
        </button>
      </div>

      {erro && (
        <div className="alert-erro" role="alert">
          {erro}
        </div>
      )}

      {editando && (
        <form className="panel stack-sm" onSubmit={handleSalvarCarta}>
          <h3>Minha carta na turma</h3>
          <div className="row-wrap">
            <div className="field" style={{ flex: "1 1 200px" }}>
              <label htmlFor="carta-apelido">Apelido de guerra</label>
              <input
                id="carta-apelido"
                className="input"
                maxLength={40}
                value={apelidoDeGuerra}
                onChange={(e) => setApelidoDeGuerra(e.target.value)}
                placeholder="Ex.: Capitão Café"
                required
              />
            </div>
            <div className="field" style={{ flex: "1 1 200px" }}>
              <label htmlFor="carta-posicao">Posição na turma</label>
              <input
                id="carta-posicao"
                className="input"
                maxLength={40}
                value={posicao}
                onChange={(e) => setPosicao(e.target.value)}
                placeholder="Ex.: Volante da resenha"
                required
              />
            </div>
          </div>

          <div className="row-wrap">
            <div className="field" style={{ flex: "1 1 180px" }}>
              <label htmlFor="carta-p1">Superpoder 1</label>
              <input
                id="carta-p1"
                className="input"
                maxLength={40}
                value={poder1}
                onChange={(e) => setPoder1(e.target.value)}
                placeholder="Acha vaga no shopping"
              />
            </div>
            <div className="field" style={{ flex: "1 1 180px" }}>
              <label htmlFor="carta-p2">Superpoder 2</label>
              <input
                id="carta-p2"
                className="input"
                maxLength={40}
                value={poder2}
                onChange={(e) => setPoder2(e.target.value)}
                placeholder="Playlist sem erro"
              />
            </div>
            <div className="field" style={{ flex: "1 1 180px" }}>
              <label htmlFor="carta-p3">Superpoder 3</label>
              <input
                id="carta-p3"
                className="input"
                maxLength={40}
                value={poder3}
                onChange={(e) => setPoder3(e.target.value)}
                placeholder="Lembra de todo aniversário"
              />
            </div>
          </div>

          <div className="row-wrap">
            <div className="field" style={{ flex: "1 1 220px" }}>
              <label htmlFor="carta-fraqueza">Fraqueza fofa</label>
              <input
                id="carta-fraqueza"
                className="input"
                maxLength={100}
                value={fraquezaFofa}
                onChange={(e) => setFraquezaFofa(e.target.value)}
                placeholder="Ex.: Não resiste a um cachorro na rua"
              />
            </div>
            <div className="field" style={{ flex: "1 1 220px" }}>
              <label htmlFor="carta-frase">Frase de efeito</label>
              <input
                id="carta-frase"
                className="input"
                maxLength={140}
                value={fraseDeEfeito}
                onChange={(e) => setFraseDeEfeito(e.target.value)}
                placeholder="Ex.: Vai dar certo, confia!"
              />
            </div>
          </div>

          <div className="field">
            <label>Moldura</label>
            <div className="row-wrap">
              {MOLDURAS_CARTA.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="btn btn-sm"
                  style={{
                    background: m.cor,
                    color: m.id === "uva" ? "#FFFBF2" : "#14142B",
                    outline: moldura === m.id ? "3px solid var(--border)" : "none",
                  }}
                  onClick={() => setMoldura(m.id)}
                >
                  {m.nome}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-turquesa" disabled={salvando}>
            {salvando ? "Colando carta..." : "Salvar minha carta"}
          </button>
        </form>
      )}

      {membros.length === 0 ? (
        <div className="album-slot-vazio">Nenhum membro carregado ainda.</div>
      ) : (
        <div className="album-grid">
          {membros.map((m) => {
            const carta = cartas.find((c) => c.uid === m.uid);
            const molduraCor =
              MOLDURAS_CARTA.find((x) => x.id === carta?.moldura)?.cor ?? "#6C3BFF";
            const selos = selosPorCarta[m.uid] ?? [];

            if (!carta) {
              return (
                <div key={m.uid} className="album-slot-vazio">
                  <div>
                    <div style={{ fontSize: "2rem" }}>{m.emoji}</div>
                    <div>{m.apelido} ainda não colou a carta</div>
                  </div>
                </div>
              );
            }

            return (
              <article
                key={m.uid}
                className="sticker sticker-colar stack-sm"
                style={{ borderTop: `10px solid ${molduraCor}` }}
              >
                <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                  <span className="tag-pill" style={{ background: m.cor, color: m.cor === "#6C3BFF" ? "#FFFBF2" : "#14142B" }}>
                    {m.emoji} {m.apelido}
                  </span>
                  <span className="tag-pill">{carta.posicao}</span>
                </div>

                <div>
                  <h3 style={{ fontSize: "1.15rem" }}>{carta.apelidoDeGuerra}</h3>
                  {carta.fraseDeEfeito && (
                    <p style={{ margin: "4px 0 0", fontStyle: "italic", fontSize: "0.88rem" }}>
                      “{carta.fraseDeEfeito}”
                    </p>
                  )}
                </div>

                {carta.superpoderes.length > 0 && (
                  <div className="stack-sm" style={{ gap: 4 }}>
                    <strong style={{ fontSize: "0.8rem" }}>Superpoderes</strong>
                    <div className="row-wrap" style={{ gap: 5 }}>
                      {carta.superpoderes.map((p, i) => (
                        <span key={i} className="tag-pill tag-limao">
                          ⚡ {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {carta.fraquezaFofa && (
                  <p style={{ margin: 0, fontSize: "0.85rem" }}>
                    <strong>Fraqueza fofa:</strong> {carta.fraquezaFofa}
                  </p>
                )}

                <div className="stack-sm" style={{ gap: 6 }}>
                  <strong style={{ fontSize: "0.8rem" }}>Selos colados</strong>
                  {selos.length === 0 ? (
                    <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                      Nenhum selo visível ainda.
                    </span>
                  ) : (
                    <div className="stack-sm" style={{ gap: 6 }}>
                      {selos.map((s) => {
                        const cat = SELOS_CATALOGO.find((x) => x.id === s.catalogoId);
                        return (
                          <div
                            key={s.id}
                            className="row-wrap"
                            style={{
                              justifyContent: "space-between",
                              fontSize: "0.8rem",
                              opacity: s.escondido ? 0.55 : 1,
                            }}
                          >
                            <span>
                              {cat?.emoji ?? "🏅"} <strong>{cat?.nome ?? s.catalogoId}</strong>{" "}
                              <em>por {s.deApelido}</em>
                              {s.escondido ? " (escondido)" : ""}
                            </span>
                            <span className="row-wrap" style={{ gap: 4 }}>
                              {m.uid === meuUid && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => handleEsconderSelo(m.uid, s)}
                                >
                                  {s.escondido ? "Mostrar" : "Esconder"}
                                </button>
                              )}
                              {s.deUid === meuUid && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => handleRetirarSelo(m.uid, s.id)}
                                >
                                  Retirar
                                </button>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {m.uid !== meuUid && (
                  <div>
                    <button
                      type="button"
                      className="btn btn-sm btn-chiclete"
                      onClick={() =>
                        setCartaSeloAlvo((atual) => (atual === m.uid ? null : m.uid))
                      }
                    >
                      + Colar selo positivo
                    </button>
                    {cartaSeloAlvo === m.uid && (
                      <div className="stack-sm" style={{ marginTop: 8 }}>
                        <select
                          className="select"
                          aria-label={`Escolher selo para ${m.apelido}`}
                          value={seloSelecionado}
                          onChange={(e) => setSeloSelecionado(e.target.value)}
                        >
                          {SELOS_CATALOGO.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.emoji} {item.nome} — {item.descricao}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-sm btn-turquesa"
                          disabled={salvando}
                          onClick={() => handleDarSelo(m.uid)}
                        >
                          Confirmar selo
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
