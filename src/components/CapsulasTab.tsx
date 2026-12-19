import React, { useMemo, useState } from "react";
import type { Firestore } from "firebase/firestore";
import { contemLinkOuHtml, formatarDataPtBr } from "../lib/sanitize";
import {
  criarCapsula,
  editarCapsula,
  excluirCapsula,
} from "../services/firestoreApi";
import type {
  CapsulaConteudo,
  CapsulaMeta,
  Temporada,
} from "../types/models";

interface CapsulasTabProps {
  db: Firestore;
  turmaId: string;
  meuUid: string;
  meuApelido: string;
  temporadas: Temporada[];
  capsulas: CapsulaMeta[];
  conteudosCapsulas: Record<string, CapsulaConteudo>;
  onRecarregar: () => Promise<void>;
}

function defaultDataAbertura(): string {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export const CapsulasTab: React.FC<CapsulasTabProps> = ({
  db,
  turmaId,
  meuUid,
  meuApelido,
  temporadas,
  capsulas,
  conteudosCapsulas,
  onRecarregar,
}) => {
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [titulo, setTitulo] = useState("");
  const [corpo, setCorpo] = useState("");
  const [dataAbertura, setDataAbertura] = useState(defaultDataAbertura);
  const [temporadaId, setTemporadaId] = useState(temporadas[0]?.id ?? "temporada-1");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const minDate = useMemo(
    () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    []
  );
  const maxDate = useMemo(
    () => new Date(Date.now() + 3 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    []
  );

  function abrirNova() {
    setEditandoId(null);
    setTitulo("");
    setCorpo("");
    setDataAbertura(defaultDataAbertura());
    setTemporadaId(temporadas[0]?.id ?? "temporada-1");
    setMostrarForm(true);
    setErro(null);
  }

  function abrirEdicao(cap: CapsulaMeta, conteudo: CapsulaConteudo) {
    setEditandoId(cap.id);
    setTitulo(conteudo.titulo);
    setCorpo(conteudo.corpo);
    setDataAbertura(cap.abreEm.toDate().toISOString().slice(0, 10));
    setTemporadaId(cap.temporadaId);
    setMostrarForm(true);
    setErro(null);
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (contemLinkOuHtml(titulo) || contemLinkOuHtml(corpo)) {
      setErro("Links e HTML não são permitidos nas cápsulas.");
      return;
    }
    if (!titulo.trim() || titulo.trim().length > 60) {
      setErro("Título precisa ter entre 1 e 60 caracteres.");
      return;
    }
    if (!corpo.trim() || corpo.trim().length > 1000) {
      setErro("Mensagem precisa ter entre 1 e 1000 caracteres.");
      return;
    }

    const abreEm = new Date(`${dataAbertura}T12:00:00`);
    const diffMs = abreEm.getTime() - Date.now();
    if (diffMs < 23 * 60 * 60 * 1000 || diffMs > 1096 * 24 * 60 * 60 * 1000) {
      setErro("Escolha uma data de abertura entre 1 dia e 3 anos à frente.");
      return;
    }

    setSalvando(true);
    try {
      if (editandoId) {
        await editarCapsula(db, turmaId, editandoId, { titulo, corpo, abreEm });
      } else {
        await criarCapsula(db, turmaId, meuUid, meuApelido, {
          temporadaId,
          abreEm,
          titulo,
          corpo,
        });
      }
      setMostrarForm(false);
      await onRecarregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao selar cápsula.");
    } finally {
      setSalvando(false);
    }
  }

  async function handleExcluir(capsulaId: string) {
    if (!window.confirm("Apagar esta cápsula antes de abrir?")) return;
    await excluirCapsula(db, turmaId, capsulaId);
    await onRecarregar();
  }

  const agoraMs = Date.now();

  return (
    <section className="stack-md">
      <div className="row-wrap" style={{ justifyContent: "space-between" }}>
        <div>
          <h2>Cápsulas do tempo</h2>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            O conteúdo fica trancado no servidor até a data marcada. Depois de aberta, vira figurinha imutável.
          </p>
        </div>
        <button type="button" className="btn btn-uva" onClick={abrirNova}>
          + Selar cápsula
        </button>
      </div>

      {erro && (
        <div className="alert-erro" role="alert">
          {erro}
        </div>
      )}

      {mostrarForm && (
        <form className="panel stack-sm" onSubmit={handleSalvar}>
          <h3>{editandoId ? "Editar cápsula selada" : "Nova cápsula do tempo"}</h3>
          <div className="row-wrap">
            <div className="field" style={{ flex: "2 1 240px" }}>
              <label htmlFor="cap-titulo">Título (até 60 caracteres)</label>
              <input
                id="cap-titulo"
                className="input"
                maxLength={60}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                required
              />
            </div>
            <div className="field" style={{ flex: "1 1 160px" }}>
              <label htmlFor="cap-data">Abre em</label>
              <input
                id="cap-data"
                type="date"
                className="input"
                min={minDate}
                max={maxDate}
                value={dataAbertura}
                onChange={(e) => setDataAbertura(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="cap-corpo">Mensagem para o futuro (até 1000 caracteres)</label>
            <textarea
              id="cap-corpo"
              className="textarea"
              maxLength={1000}
              value={corpo}
              onChange={(e) => setCorpo(e.target.value)}
              required
            />
          </div>

          <div className="row-wrap">
            <button type="submit" className="btn btn-turquesa" disabled={salvando}>
              {salvando ? "Selando..." : "Selar cápsula"}
            </button>
            <button type="button" className="btn" onClick={() => setMostrarForm(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {capsulas.length === 0 ? (
        <div className="album-slot-vazio">
          Nenhuma cápsula selada ainda. Escreva um recado para a turma abrir no futuro!
        </div>
      ) : (
        <div className="album-grid">
          {capsulas.map((cap) => {
            const aberta = cap.abreEm?.toMillis ? cap.abreEm.toMillis() <= agoraMs : false;
            const souAutor = cap.autorUid === meuUid;
            const conteudo = conteudosCapsulas[cap.id];
            const dataTexto = cap.abreEm?.toDate
              ? formatarDataPtBr(cap.abreEm.toDate())
              : "";

            return (
              <article
                key={cap.id}
                className="sticker stack-sm"
                style={{
                  borderTop: `10px solid ${aberta ? "var(--turquesa)" : "var(--uva)"}`,
                }}
              >
                <span className={`tag-pill ${aberta ? "tag-turquesa" : "tag-uva"}`}>
                  {aberta ? "🔓 Aberta" : "🔒 Selada"}
                </span>

                {!aberta && !souAutor && (
                  <p style={{ margin: 0, fontWeight: 700 }}>
                    Cápsula de {cap.autorApelido}, abre em {dataTexto}.
                  </p>
                )}

                {(aberta || souAutor) && conteudo && (
                  <>
                    <h3 style={{ fontSize: "1.1rem" }}>{conteudo.titulo}</h3>
                    <p style={{ margin: 0, fontSize: "0.9rem" }}>{conteudo.corpo}</p>
                    <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      De {cap.autorApelido} •{" "}
                      {aberta ? `aberta em ${dataTexto}` : `abre em ${dataTexto} (visível só para você)`}
                    </span>
                  </>
                )}

                {souAutor && !aberta && conteudo && (
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => abrirEdicao(cap, conteudo)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleExcluir(cap.id)}
                    >
                      Excluir
                    </button>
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
