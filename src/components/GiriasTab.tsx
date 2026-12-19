import React, { useEffect, useMemo, useState } from "react";
import type { Firestore } from "firebase/firestore";
import { contemLinkOuHtml } from "../lib/sanitize";
import {
  alternarVotoGiria,
  criarGiria,
  editarGiria,
  enviarDenuncia,
  excluirGiria,
  listarVotosGiria,
} from "../services/firestoreApi";
import type { Giria, MembroTurma, Momento, VotoGiria } from "../types/models";

interface GiriasTabProps {
  db: Firestore;
  turmaId: string;
  meuUid: string;
  souDono: boolean;
  membros: MembroTurma[];
  momentos: Momento[];
  girias: Giria[];
  onRecarregar: () => Promise<void>;
}

export const GiriasTab: React.FC<GiriasTabProps> = ({
  db,
  turmaId,
  meuUid,
  souDono,
  membros,
  momentos,
  girias,
  onRecarregar,
}) => {
  const [busca, setBusca] = useState("");
  const [apenasEmAlta, setApenasEmAlta] = useState(false);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [termo, setTermo] = useState("");
  const [significado, setSignificado] = useState("");
  const [origem, setOrigem] = useState("");
  const [exemplo, setExemplo] = useState("");
  const [origemMomentoId, setOrigemMomentoId] = useState("");
  const [votosPorGiria, setVotosPorGiria] = useState<Record<string, VotoGiria[]>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    async function carregarVotos() {
      const mapa: Record<string, VotoGiria[]> = {};
      for (const g of girias) {
        try {
          mapa[g.id] = await listarVotosGiria(db, turmaId, g.id);
        } catch {
          mapa[g.id] = [];
        }
      }
      if (ativo) setVotosPorGiria(mapa);
    }
    carregarVotos();
    return () => {
      ativo = false;
    };
  }, [db, turmaId, girias]);

  const giriasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const trintaDiasAtras = Date.now() - 30 * 24 * 60 * 60 * 1000;

    let lista = girias.filter(
      (g) =>
        !q ||
        g.termo.toLowerCase().includes(q) ||
        g.significado.toLowerCase().includes(q)
    );

    if (apenasEmAlta) {
      lista = [...lista].sort((a, b) => {
        const votosA = (votosPorGiria[a.id] ?? []).filter(
          (v) => v.criadoEm?.toMillis && v.criadoEm.toMillis() >= trintaDiasAtras
        ).length;
        const votosB = (votosPorGiria[b.id] ?? []).filter(
          (v) => v.criadoEm?.toMillis && v.criadoEm.toMillis() >= trintaDiasAtras
        ).length;
        return votosB - votosA;
      });
    }
    return lista;
  }, [girias, busca, apenasEmAlta, votosPorGiria]);

  function abrirNova() {
    setEditandoId(null);
    setTermo("");
    setSignificado("");
    setOrigem("");
    setExemplo("");
    setOrigemMomentoId("");
    setMostrarForm(true);
    setErro(null);
  }

  function abrirEdicao(g: Giria) {
    setEditandoId(g.id);
    setTermo(g.termo);
    setSignificado(g.significado);
    setOrigem(g.origem);
    setExemplo(g.exemplo);
    setOrigemMomentoId(g.origemMomentoId);
    setMostrarForm(true);
    setErro(null);
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if ([termo, significado, origem, exemplo].some(contemLinkOuHtml)) {
      setErro("Links e HTML não são permitidos no dicionário.");
      return;
    }
    if (!termo.trim() || !significado.trim()) {
      setErro("Preencha o termo e o significado.");
      return;
    }

    setSalvando(true);
    try {
      const dados = { termo, significado, origem, exemplo, origemMomentoId };
      if (editandoId) {
        await editarGiria(db, turmaId, editandoId, dados);
      } else {
        await criarGiria(db, turmaId, meuUid, dados);
      }
      setMostrarForm(false);
      await onRecarregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar gíria.");
    } finally {
      setSalvando(false);
    }
  }

  async function handleToggleVoto(giriaId: string) {
    const votos = votosPorGiria[giriaId] ?? [];
    const jaVotou = votos.some((v) => v.uid === meuUid);
    await alternarVotoGiria(db, turmaId, giriaId, meuUid, jaVotou);
    const atualizados = await listarVotosGiria(db, turmaId, giriaId);
    setVotosPorGiria((prev) => ({ ...prev, [giriaId]: atualizados }));
  }

  async function handleExcluir(giriaId: string) {
    if (!window.confirm("Apagar esta entrada do dicionário da turma?")) return;
    await excluirGiria(db, turmaId, giriaId);
    await onRecarregar();
  }

  async function handleDenunciar(giriaId: string) {
    const motivo = window.prompt("Motivo da denúncia para o dono da turma:");
    if (!motivo || !motivo.trim()) return;
    if (contemLinkOuHtml(motivo)) {
      setErro("Não inclua links ou HTML na denúncia.");
      return;
    }
    await enviarDenuncia(db, turmaId, meuUid, `turmas/${turmaId}/girias/${giriaId}`, motivo);
    setAviso("Denúncia enviada só para o dono da turma.");
  }

  return (
    <section className="stack-md">
      <div className="row-wrap" style={{ justifyContent: "space-between" }}>
        <div className="row-wrap" style={{ flex: "1 1 280px" }}>
          <input
            className="input"
            style={{ maxWidth: 280 }}
            aria-label="Buscar gíria por termo"
            placeholder="Buscar termo na turma..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <button
            type="button"
            className={`btn btn-sm ${apenasEmAlta ? "btn-chiclete" : ""}`}
            onClick={() => setApenasEmAlta((v) => !v)}
          >
            🔥 Em alta (30 dias)
          </button>
        </div>
        <button type="button" className="btn btn-uva" onClick={abrirNova}>
          + Nova gíria
        </button>
      </div>

      {erro && (
        <div className="alert-erro" role="alert">
          {erro}
        </div>
      )}
      {aviso && (
        <div className="alert-ok" role="status">
          {aviso}
        </div>
      )}

      {mostrarForm && (
        <form className="panel stack-sm" onSubmit={handleSalvar}>
          <h3>{editandoId ? "Editar gíria" : "Novo verbete da turma"}</h3>
          <div className="field">
            <label htmlFor="gir-termo">Termo / expressão</label>
            <input
              id="gir-termo"
              className="input"
              maxLength={50}
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="gir-sig">Significado</label>
            <textarea
              id="gir-sig"
              className="textarea"
              maxLength={300}
              value={significado}
              onChange={(e) => setSignificado(e.target.value)}
              required
            />
          </div>
          <div className="row-wrap">
            <div className="field" style={{ flex: "1 1 220px" }}>
              <label htmlFor="gir-ori">Como surgiu</label>
              <input
                id="gir-ori"
                className="input"
                maxLength={200}
                value={origem}
                onChange={(e) => setOrigem(e.target.value)}
              />
            </div>
            <div className="field" style={{ flex: "1 1 220px" }}>
              <label htmlFor="gir-ex">Exemplo de uso</label>
              <input
                id="gir-ex"
                className="input"
                maxLength={200}
                value={exemplo}
                onChange={(e) => setExemplo(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="gir-mom">Nasceu em qual momento? (opcional)</label>
            <select
              id="gir-mom"
              className="select"
              value={origemMomentoId}
              onChange={(e) => setOrigemMomentoId(e.target.value)}
            >
              <option value="">Nenhum momento ligado</option>
              {momentos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.titulo} ({m.data})
                </option>
              ))}
            </select>
          </div>
          <div className="row-wrap">
            <button type="submit" className="btn btn-turquesa" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar verbete"}
            </button>
            <button type="button" className="btn" onClick={() => setMostrarForm(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {giriasFiltradas.length === 0 ? (
        <div className="album-slot-vazio">
          Nenhuma gíria encontrada ainda. Que tal registrar a primeira piada interna?
        </div>
      ) : (
        <div className="album-grid">
          {giriasFiltradas.map((g) => {
            const votos = votosPorGiria[g.id] ?? [];
            const jaVotou = votos.some((v) => v.uid === meuUid);
            const autorNome =
              membros.find((m) => m.uid === g.autorUid)?.apelido ?? "Ex-membro";
            const momOrigem = momentos.find((m) => m.id === g.origemMomentoId);

            return (
              <article key={g.id} className="sticker stack-sm">
                <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                  <h3 style={{ fontSize: "1.15rem" }}>“{g.termo}”</h3>
                  <button
                    type="button"
                    className={`btn btn-sm ${jaVotou ? "btn-limao" : ""}`}
                    onClick={() => handleToggleVoto(g.id)}
                  >
                    🏷️ é nosso ({votos.length})
                  </button>
                </div>
                <p style={{ margin: 0 }}>{g.significado}</p>
                {g.origem && (
                  <p style={{ margin: 0, fontSize: "0.85rem" }}>
                    <strong>Origem:</strong> {g.origem}
                  </p>
                )}
                {g.exemplo && (
                  <p style={{ margin: 0, fontSize: "0.85rem", fontStyle: "italic" }}>
                    “{g.exemplo}”
                  </p>
                )}
                {momOrigem && (
                  <span className="tag-pill tag-turquesa">
                    📌 Momento: {momOrigem.titulo}
                  </span>
                )}
                <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                  Por {autorNome}
                </span>
                <div className="row-wrap" style={{ gap: 6 }}>
                  {(g.autorUid === meuUid || souDono) && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => abrirEdicao(g)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => handleExcluir(g.id)}
                      >
                        Excluir
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => handleDenunciar(g.id)}
                  >
                    Denunciar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
