import React, { useMemo, useState } from "react";
import type { Firestore } from "firebase/firestore";
import {
  baixarImagemRetrospectiva,
  calcularRetrospectiva,
} from "../lib/retrospectiva";
import { gerarLinkWhatsApp } from "../lib/sanitize";
import {
  criarConvite,
  encerrarTurma,
  excluirDenuncia,
  removerMembro,
  revogarConvite,
  sairDaTurma,
  transferirPosse,
} from "../services/firestoreApi";
import type {
  CapsulaMeta,
  CartaMembro,
  Convite,
  Denuncia,
  Giria,
  MembroTurma,
  Momento,
  Temporada,
  Turma,
  VotoGiria,
  VotoMomento,
} from "../types/models";

interface TurmaConfigTabProps {
  db: Firestore;
  turma: Turma;
  meuUid: string;
  membros: MembroTurma[];
  temporadas: Temporada[];
  momentos: Momento[];
  votosPorMomento: Record<string, VotoMomento[]>;
  girias: Giria[];
  votosPorGiria: Record<string, VotoGiria[]>;
  capsulas: CapsulaMeta[];
  cartas: CartaMembro[];
  denuncias: Denuncia[];
  onRecarregar: () => Promise<void>;
  onSaiuOuEncerrou: () => Promise<void>;
}

export const TurmaConfigTab: React.FC<TurmaConfigTabProps> = ({
  db,
  turma,
  meuUid,
  membros,
  temporadas,
  momentos,
  votosPorMomento,
  girias,
  votosPorGiria,
  capsulas,
  cartas,
  denuncias,
  onRecarregar,
  onSaiuOuEncerrou,
}) => {
  const souDono = turma.donoUid === meuUid;
  const [conviteAtual, setConviteAtual] = useState<Convite | null>(null);
  const [usosMax, setUsosMax] = useState(15);
  const [copiado, setCopiado] = useState(false);
  const [periodoFiltro, setPeriodoFiltro] = useState<string>("todas");
  const [erro, setErro] = useState<string | null>(null);
  const [processando, setProcessando] = useState(false);

  const momentosFiltrados = useMemo(() => {
    if (periodoFiltro === "todas") return momentos;
    return momentos.filter((m) => m.temporadaId === periodoFiltro);
  }, [momentos, periodoFiltro]);

  const resumoRetro = useMemo(
    () =>
      calcularRetrospectiva({
        turma,
        momentos: momentosFiltrados,
        votosPorMomento,
        girias,
        votosPorGiria,
        capsulas,
        cartas,
      }),
    [turma, momentosFiltrados, votosPorMomento, girias, votosPorGiria, capsulas, cartas]
  );

  async function handleGerarConvite() {
    setErro(null);
    setProcessando(true);
    try {
      const convite = await criarConvite(db, meuUid, turma.id, usosMax);
      setConviteAtual(convite);
      setCopiado(false);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao gerar convite.");
    } finally {
      setProcessando(false);
    }
  }

  async function handleRevogarConvite() {
    if (!conviteAtual) return;
    await revogarConvite(db, conviteAtual.token);
    setConviteAtual(null);
  }

  async function handleRemoverMembro(alvo: MembroTurma) {
    if (!window.confirm(`Remover ${alvo.apelido} da turma?`)) return;
    await removerMembro(db, turma.id, alvo.uid);
    await onRecarregar();
  }

  async function handleTransferirPosse(alvo: MembroTurma) {
    if (
      !window.confirm(
        `Transferir a posse da turma para ${alvo.apelido}? Você passará a ser membro comum.`
      )
    ) {
      return;
    }
    await transferirPosse(db, turma.id, meuUid, alvo.uid);
    await onRecarregar();
  }

  async function handleSair() {
    if (souDono && membros.length > 1) {
      setErro("Transfira a posse da turma antes de sair, ou encerre a turma.");
      return;
    }
    if (!window.confirm(`Sair da turma ${turma.nome}?`)) return;
    await sairDaTurma(db, turma.id, meuUid);
    await onSaiuOuEncerrou();
  }

  async function handleEncerrar() {
    if (
      !window.confirm(
        `Encerrar definitivamente "${turma.nome}"? Todos os momentos, gírias e cartas desta turma serão apagados.`
      )
    ) {
      return;
    }
    setProcessando(true);
    try {
      await encerrarTurma(db, turma.id, meuUid);
      await onSaiuOuEncerrou();
    } finally {
      setProcessando(false);
    }
  }

  const linkConvite = conviteAtual
    ? `${window.location.origin}/?convite=${conviteAtual.token}`
    : "";

  return (
    <section className="stack-md">
      {erro && (
        <div className="alert-erro" role="alert">
          {erro}
        </div>
      )}

      {/* Retrospectiva da Turma */}
      <div className="panel stack-md">
        <div className="row-wrap" style={{ justifyContent: "space-between" }}>
          <div>
            <h2>Retrospectiva da Turma</h2>
            <p style={{ margin: 0, color: "var(--text-muted)" }}>
              Calculada no seu navegador, sem ranking de pessoas.
            </p>
          </div>
          <div className="row-wrap">
            <select
              className="select"
              style={{ width: "auto" }}
              aria-label="Filtrar período da retrospectiva"
              value={periodoFiltro}
              onChange={(e) => setPeriodoFiltro(e.target.value)}
            >
              <option value="todas">Todas as temporadas</option>
              {temporadas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.emoji} {t.nome}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-limao"
              onClick={() => {
                const titulo =
                  temporadas.find((t) => t.id === periodoFiltro)?.nome ??
                  "Todas as temporadas";
                baixarImagemRetrospectiva(turma, titulo, resumoRetro);
              }}
            >
              Baixar imagem PNG
            </button>
          </div>
        </div>

        <div className="album-grid">
          <div className="sticker">
            <span className="tag-pill tag-uva">Momentos</span>
            <h3 style={{ fontSize: "1.8rem", marginTop: 8 }}>{resumoRetro.totalMomentos}</h3>
          </div>
          <div className="sticker">
            <span className="tag-pill tag-chiclete">Tag mais usada</span>
            <h3 style={{ fontSize: "1.2rem", marginTop: 8 }}>
              {resumoRetro.tagMaisUsada
                ? `#${resumoRetro.tagMaisUsada.tag} (${resumoRetro.tagMaisUsada.total}x)`
                : "Nenhuma ainda"}
            </h3>
          </div>
          <div className="sticker">
            <span className="tag-pill tag-turquesa">Gíria mais votada</span>
            <h3 style={{ fontSize: "1.2rem", marginTop: 8 }}>
              {resumoRetro.giriaMaisVotada
                ? `“${resumoRetro.giriaMaisVotada.termo}”`
                : "Nenhuma ainda"}
            </h3>
          </div>
          <div className="sticker sticker-lendaria">
            <span className="tag-pill tag-limao">Momento lendário</span>
            <h3 style={{ fontSize: "1.1rem", marginTop: 8 }}>
              {resumoRetro.momentoLendario?.titulo ?? "Em votação pela turma"}
            </h3>
          </div>
          <div className="sticker">
            <span className="tag-pill tag-turquesa">Cápsulas abertas</span>
            <h3 style={{ fontSize: "1.8rem", marginTop: 8 }}>{resumoRetro.capsulasAbertas}</h3>
          </div>
          <div className="sticker">
            <span className="tag-pill">Cartas na turma</span>
            <h3 style={{ fontSize: "1.8rem", marginTop: 8 }}>{resumoRetro.cartasNovas}</h3>
          </div>
        </div>
      </div>

      {/* Convites (apenas dono cria e revoga) */}
      {souDono && (
        <div className="panel stack-sm">
          <h2>Convites da turma (expiram em 7 dias)</h2>
          <div className="row-wrap">
            <label htmlFor="conv-usos" style={{ fontWeight: 700 }}>
              Limite de usos:
            </label>
            <input
              id="conv-usos"
              type="number"
              min={1}
              max={15}
              className="input"
              style={{ width: 90 }}
              value={usosMax}
              onChange={(e) => setUsosMax(Number(e.target.value))}
            />
            <button
              type="button"
              className="btn btn-uva"
              disabled={processando}
              onClick={handleGerarConvite}
            >
              Gerar convite
            </button>
          </div>

          {conviteAtual && (
            <div className="stack-sm" style={{ marginTop: 8 }}>
              <div className="field">
                <label>Link do convite</label>
                <input className="input" readOnly value={linkConvite} />
              </div>
              <div className="field">
                <label>Código do convite</label>
                <input className="input" readOnly value={conviteAtual.token} />
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-sm btn-limao"
                  onClick={() => {
                    navigator.clipboard?.writeText(linkConvite);
                    setCopiado(true);
                  }}
                >
                  {copiado ? "Link copiado!" : "Copiar link"}
                </button>
                <a
                  className="btn btn-sm btn-turquesa"
                  href={gerarLinkWhatsApp(linkConvite, turma.nome)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Chamar no WhatsApp
                </a>
                <button
                  type="button"
                  className="btn btn-sm btn-chiclete"
                  onClick={handleRevogarConvite}
                >
                  Revogar convite
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Membros */}
      <div className="panel stack-sm">
        <h2>Membros ({membros.length}/15)</h2>
        {membros.map((m) => (
          <div
            key={m.uid}
            className="row-wrap"
            style={{
              justifyContent: "space-between",
              padding: "8px 0",
              borderBottom: "1px solid var(--border-soft)",
            }}
          >
            <div className="row-wrap">
              <span className="tag-pill" style={{ background: m.cor, color: m.cor === "#6C3BFF" ? "#FFFBF2" : "#14142B" }}>
                {m.emoji} {m.apelido}
              </span>
              {m.papel === "dono" && <span className="tag-pill tag-limao">Dono</span>}
            </div>

            {souDono && m.uid !== meuUid && (
              <div className="row-wrap" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleTransferirPosse(m)}
                >
                  Transferir posse
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-chiclete"
                  onClick={() => handleRemoverMembro(m)}
                >
                  Remover
                </button>
              </div>
            )}
          </div>
        ))}

        <div className="row-wrap" style={{ marginTop: 10 }}>
          <button type="button" className="btn btn-sm" onClick={handleSair}>
            Sair desta turma
          </button>
          {souDono && (
            <button
              type="button"
              className="btn btn-sm btn-chiclete"
              disabled={processando}
              onClick={handleEncerrar}
            >
              Encerrar turma
            </button>
          )}
        </div>
      </div>

      {/* Denúncias (somente dono) */}
      {souDono && (
        <div className="panel stack-sm">
          <h2>Denúncias da turma (visível só ao dono)</h2>
          {denuncias.length === 0 ? (
            <p style={{ margin: 0, color: "var(--text-muted)" }}>
              Nenhuma denúncia pendente.
            </p>
          ) : (
            denuncias.map((d) => (
              <div key={d.id} className="row-wrap" style={{ justifyContent: "space-between" }}>
                <div>
                  <strong>{d.motivo}</strong>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    Item: <code>{d.alvoCaminho}</code>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={async () => {
                    await excluirDenuncia(db, turma.id, d.id);
                    await onRecarregar();
                  }}
                >
                  Marcar resolvida
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
};
