import React, { useEffect, useMemo, useState } from "react";
import type { Firestore } from "firebase/firestore";
import { PAUTAS_MOMENTO } from "../constants/pautas";
import { TAGS_MOMENTO, type TagMomento } from "../constants/tags";
import {
  calcularNivelMomento,
  contemLinkOuHtml,
  formatarDataPtBr,
} from "../lib/sanitize";
import {
  criarMomento,
  criarTemporada,
  desmarcarMeMomento,
  editarMomento,
  enviarDenuncia,
  excluirMomento,
  listarVotosMomento,
  votarMomento,
} from "../services/firestoreApi";
import type {
  CapsulaConteudo,
  CapsulaMeta,
  MembroTurma,
  Momento,
  NivelVotoMomento,
  Temporada,
  VotoMomento,
} from "../types/models";

interface MomentosTabProps {
  db: Firestore;
  turmaId: string;
  meuUid: string;
  souDono: boolean;
  membros: MembroTurma[];
  temporadas: Temporada[];
  momentos: Momento[];
  capsulas: CapsulaMeta[];
  conteudosCapsulas: Record<string, CapsulaConteudo>;
  onRecarregar: () => Promise<void>;
}

const SLOTS_POR_PAGINA = 12;

export const MomentosTab: React.FC<MomentosTabProps> = ({
  db,
  turmaId,
  meuUid,
  souDono,
  membros,
  temporadas,
  momentos,
  capsulas,
  conteudosCapsulas,
  onRecarregar,
}) => {
  const [temporadaId, setTemporadaId] = useState<string>(temporadas[0]?.id ?? "");
  const [pagina, setPagina] = useState(0);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [titulo, setTitulo] = useState("");
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));
  const [tags, setTags] = useState<TagMomento[]>(["rolê"]);
  const [descricao, setDescricao] = useState("");
  const [pessoas, setPessoas] = useState<string[]>([meuUid]);
  const [votosPorMomento, setVotosPorMomento] = useState<Record<string, VotoMomento[]>>({});
  const [novaTemporadaNome, setNovaTemporadaNome] = useState("");
  const [mostrarFormTemp, setMostrarFormTemp] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!temporadaId && temporadas[0]) {
      setTemporadaId(temporadas[0].id);
    }
  }, [temporadaId, temporadas]);

  useEffect(() => {
    let ativo = true;
    async function carregarVotos() {
      const mapa: Record<string, VotoMomento[]> = {};
      for (const m of momentos) {
        try {
          mapa[m.id] = await listarVotosMomento(db, turmaId, m.id);
        } catch {
          mapa[m.id] = [];
        }
      }
      if (ativo) setVotosPorMomento(mapa);
    }
    carregarVotos();
    return () => {
      ativo = false;
    };
  }, [db, turmaId, momentos]);

  const momentosDaTemporada = useMemo(
    () => momentos.filter((m) => m.temporadaId === temporadaId),
    [momentos, temporadaId]
  );

  const capsulasAbertasDaTemporada = useMemo(() => {
    const agora = Date.now();
    return capsulas.filter(
      (c) =>
        c.temporadaId === temporadaId &&
        c.abreEm?.toMillis &&
        c.abreEm.toMillis() <= agora &&
        Boolean(conteudosCapsulas[c.id])
    );
  }, [capsulas, conteudosCapsulas, temporadaId]);

  const itensPagina = useMemo(() => {
    type ItemAlbum =
      | { tipo: "momento"; momento: Momento }
      | { tipo: "capsula"; capsula: CapsulaMeta; conteudo: CapsulaConteudo };

    const todos: ItemAlbum[] = [
      ...momentosDaTemporada.map((momento) => ({ tipo: "momento" as const, momento })),
      ...capsulasAbertasDaTemporada.map((capsula) => ({
        tipo: "capsula" as const,
        capsula,
        conteudo: conteudosCapsulas[capsula.id],
      })),
    ];
    const inicio = pagina * SLOTS_POR_PAGINA;
    return {
      totalPaginas: Math.max(1, Math.ceil(todos.length / SLOTS_POR_PAGINA)),
      itens: todos.slice(inicio, inicio + SLOTS_POR_PAGINA),
    };
  }, [momentosDaTemporada, capsulasAbertasDaTemporada, conteudosCapsulas, pagina]);

  function abrirNovoMomento(pauta?: string) {
    setEditandoId(null);
    setTitulo(pauta ? pauta.slice(0, 60) : "");
    setData(new Date().toISOString().slice(0, 10));
    setTags(["rolê"]);
    setDescricao("");
    setPessoas([meuUid]);
    setMostrarForm(true);
    setErro(null);
  }

  function abrirEdicao(m: Momento) {
    setEditandoId(m.id);
    setTitulo(m.titulo);
    setData(m.data);
    setTags(m.tags);
    setDescricao(m.descricao);
    setPessoas(m.pessoas);
    setMostrarForm(true);
    setErro(null);
  }

  function alternarTag(t: TagMomento) {
    setTags((prev) =>
      prev.includes(t) ? (prev.length > 1 ? prev.filter((x) => x !== t) : prev) : [...prev, t]
    );
  }

  function alternarPessoa(uid: string) {
    setPessoas((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );
  }

  async function handleSalvarMomento(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!temporadaId) {
      setErro("Crie ou selecione uma temporada primeiro.");
      return;
    }
    if (contemLinkOuHtml(titulo) || contemLinkOuHtml(descricao)) {
      setErro("Links e HTML não são permitidos nos momentos.");
      return;
    }
    if (!titulo.trim() || titulo.trim().length > 60) {
      setErro("O título precisa ter entre 1 e 60 caracteres.");
      return;
    }

    setSalvando(true);
    try {
      if (editandoId) {
        await editarMomento(db, turmaId, editandoId, {
          titulo,
          data,
          tags,
          descricao,
          pessoas,
          temporadaId,
        });
      } else {
        await criarMomento(db, turmaId, meuUid, {
          titulo,
          data,
          tags,
          descricao,
          pessoas,
          temporadaId,
        });
      }
      setMostrarForm(false);
      await onRecarregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar momento.");
    } finally {
      setSalvando(false);
    }
  }

  async function handleVotar(momentoId: string, nivel: NivelVotoMomento) {
    await votarMomento(db, turmaId, momentoId, meuUid, nivel);
    const atualizados = await listarVotosMomento(db, turmaId, momentoId);
    setVotosPorMomento((prev) => ({ ...prev, [momentoId]: atualizados }));
  }

  async function handleDesmarcarMe(m: Momento) {
    const restantes = m.pessoas.filter((p) => p !== meuUid);
    await desmarcarMeMomento(db, turmaId, m.id, restantes);
    await onRecarregar();
  }

  async function handleExcluir(momentoId: string) {
    if (!window.confirm("Tem certeza que deseja apagar esta figurinha de momento?")) return;
    await excluirMomento(db, turmaId, momentoId);
    await onRecarregar();
  }

  async function handleDenunciar(momentoId: string) {
    const motivo = window.prompt("Qual o motivo da denúncia para o dono da turma?");
    if (!motivo || !motivo.trim()) return;
    if (contemLinkOuHtml(motivo)) {
      setErro("Não inclua links ou HTML na denúncia.");
      return;
    }
    await enviarDenuncia(
      db,
      turmaId,
      meuUid,
      `turmas/${turmaId}/momentos/${momentoId}`,
      motivo
    );
    setAviso("Denúncia enviada só para o dono da turma.");
  }

  async function handleCriarTemporada(e: React.FormEvent) {
    e.preventDefault();
    if (!novaTemporadaNome.trim() || contemLinkOuHtml(novaTemporadaNome)) return;
    const hoje = new Date();
    const id = await criarTemporada(db, turmaId, {
      nome: novaTemporadaNome,
      emoji: "📘",
      inicio: hoje.toISOString().slice(0, 10),
      fim: `${hoje.getFullYear()}-12-31`,
    });
    setNovaTemporadaNome("");
    setMostrarFormTemp(false);
    setTemporadaId(id);
    await onRecarregar();
  }

  const espacosVazios = Math.max(0, SLOTS_POR_PAGINA - itensPagina.itens.length);

  return (
    <section className="stack-md">
      <div className="row-wrap" style={{ justifyContent: "space-between" }}>
        <div className="row-wrap">
          <select
            className="select"
            style={{ width: "auto" }}
            aria-label="Selecionar temporada"
            value={temporadaId}
            onChange={(e) => {
              setTemporadaId(e.target.value);
              setPagina(0);
            }}
          >
            {temporadas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.emoji} {t.nome}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setMostrarFormTemp((v) => !v)}
          >
            + Nova temporada
          </button>
        </div>

        <button
          type="button"
          className="btn btn-uva"
          onClick={() => abrirNovoMomento()}
        >
          + Colar momento
        </button>
      </div>

      {mostrarFormTemp && (
        <form className="panel row-wrap" onSubmit={handleCriarTemporada}>
          <input
            className="input"
            style={{ flex: "1 1 220px" }}
            maxLength={40}
            value={novaTemporadaNome}
            onChange={(e) => setNovaTemporadaNome(e.target.value)}
            placeholder="Nome da temporada (ex.: Férias de Julho)"
            required
          />
          <button type="submit" className="btn btn-turquesa">
            Criar temporada
          </button>
        </form>
      )}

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

      <details className="panel">
        <summary style={{ cursor: "pointer", fontWeight: 800 }}>
          💡 30 sugestões de página para inspirar a turma (opcional)
        </summary>
        <div className="row-wrap" style={{ marginTop: 12 }}>
          {PAUTAS_MOMENTO.map((pauta) => (
            <button
              key={pauta}
              type="button"
              className="btn btn-sm"
              onClick={() => abrirNovoMomento(pauta)}
            >
              {pauta}
            </button>
          ))}
        </div>
      </details>

      {mostrarForm && (
        <form className="panel stack-sm" onSubmit={handleSalvarMomento}>
          <h3>{editandoId ? "Editar momento" : "Colar nova figurinha de momento"}</h3>
          <div className="row-wrap">
            <div className="field" style={{ flex: "2 1 260px" }}>
              <label htmlFor="mom-titulo">Título (até 60 caracteres)</label>
              <input
                id="mom-titulo"
                className="input"
                maxLength={60}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                required
              />
            </div>
            <div className="field" style={{ flex: "1 1 160px" }}>
              <label htmlFor="mom-data">Data</label>
              <input
                id="mom-data"
                type="date"
                className="input"
                value={data}
                onChange={(e) => setData(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label>Tags</label>
            <div className="row-wrap">
              {TAGS_MOMENTO.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`btn btn-sm ${tags.includes(t) ? "btn-limao" : ""}`}
                  onClick={() => alternarTag(t)}
                  aria-pressed={tags.includes(t)}
                >
                  #{t}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="mom-desc">História do momento (até 500 caracteres)</label>
            <textarea
              id="mom-desc"
              className="textarea"
              maxLength={500}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Quem estava lá</label>
            <div className="row-wrap">
              {membros.map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  className={`btn btn-sm ${pessoas.includes(m.uid) ? "btn-turquesa" : ""}`}
                  onClick={() => alternarPessoa(m.uid)}
                >
                  {m.emoji} {m.apelido}
                </button>
              ))}
            </div>
          </div>

          <div className="row-wrap">
            <button type="submit" className="btn btn-uva" disabled={salvando}>
              {salvando ? "Colando..." : "Salvar figurinha"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setMostrarForm(false)}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="album-grid">
        {itensPagina.itens.map((item) => {
          if (item.tipo === "capsula") {
            return (
              <article
                key={`cap-${item.capsula.id}`}
                className="sticker sticker-colar stack-sm"
                style={{ borderTop: "10px solid var(--turquesa)" }}
              >
                <span className="tag-pill tag-turquesa">⏳ Cápsula aberta</span>
                <h3 style={{ fontSize: "1.1rem" }}>{item.conteudo.titulo}</h3>
                <p style={{ margin: 0, fontSize: "0.9rem" }}>{item.conteudo.corpo}</p>
                <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                  De {item.capsula.autorApelido} • aberta em{" "}
                  {formatarDataPtBr(item.capsula.abreEm.toDate())}
                </span>
              </article>
            );
          }

          const m = item.momento;
          const votos = votosPorMomento[m.id] ?? [];
          const nivel = calcularNivelMomento(votos, membros.length);
          const meuVoto = votos.find((v) => v.uid === meuUid)?.nivel;
          const autorNome =
            membros.find((x) => x.uid === m.autorUid)?.apelido ?? "Ex-membro";
          const presentes = m.pessoas.map(
            (uid) => membros.find((x) => x.uid === uid)?.apelido ?? "Ex-membro"
          );

          return (
            <article
              key={m.id}
              className={`sticker sticker-colar stack-sm ${
                nivel === "lendario" ? "sticker-lendaria" : ""
              }`}
            >
              <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                <span className="tag-pill">
                  {formatarDataPtBr(m.data)}
                </span>
                {nivel === "lendario" && (
                  <span className="tag-pill tag-limao">✨ Lendário</span>
                )}
                {nivel === "epico" && (
                  <span className="tag-pill tag-chiclete">🔥 Épico</span>
                )}
              </div>

              <h3 style={{ fontSize: "1.12rem" }}>{m.titulo}</h3>
              {m.descricao && (
                <p style={{ margin: 0, fontSize: "0.9rem" }}>{m.descricao}</p>
              )}

              <div className="row-wrap" style={{ gap: 5 }}>
                {m.tags.map((t) => (
                  <span key={t} className="tag-pill">
                    #{t}
                  </span>
                ))}
              </div>

              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                <strong>Com:</strong> {presentes.length ? presentes.join(", ") : "Turma"} •{" "}
                <em>por {autorNome}</em>
              </div>

              <div className="row-wrap" style={{ gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${meuVoto === "epico" ? "btn-chiclete" : ""}`}
                  onClick={() => handleVotar(m.id, "epico")}
                >
                  🔥 Épico
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${meuVoto === "lendario" ? "btn-limao" : ""}`}
                  onClick={() => handleVotar(m.id, "lendario")}
                >
                  ✨ Lendário
                </button>
                {m.pessoas.includes(meuUid) && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => handleDesmarcarMe(m)}
                  >
                    Desmarcar-me
                  </button>
                )}
              </div>

              <div className="row-wrap" style={{ gap: 6 }}>
                {(m.autorUid === meuUid || souDono) && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => abrirEdicao(m)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleExcluir(m.id)}
                    >
                      Excluir
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleDenunciar(m.id)}
                >
                  Denunciar
                </button>
              </div>
            </article>
          );
        })}

        {Array.from({ length: espacosVazios }).map((_, idx) => (
          <div key={`vazio-${idx}`} className="album-slot-vazio">
            <span>Espaço #{pagina * SLOTS_POR_PAGINA + itensPagina.itens.length + idx + 1}<br />Cole um momento aqui</span>
          </div>
        ))}
      </div>

      {itensPagina.totalPaginas > 1 && (
        <div className="row-wrap" style={{ justifyContent: "center" }}>
          <button
            type="button"
            className="btn btn-sm"
            disabled={pagina === 0}
            onClick={() => setPagina((p) => p - 1)}
          >
            Página anterior
          </button>
          <span style={{ fontWeight: 800 }}>
            Página {pagina + 1} de {itensPagina.totalPaginas}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={pagina + 1 >= itensPagina.totalPaginas}
            onClick={() => setPagina((p) => p + 1)}
          >
            Próxima página
          </button>
        </div>
      )}
    </section>
  );
};
