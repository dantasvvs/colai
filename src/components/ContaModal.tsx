import React, { useState } from "react";
import type { Firestore } from "firebase/firestore";
import { CORES_PERFIL, EMOJIS_SUGERIDOS } from "../constants/tags";
import { contemLinkOuHtml } from "../lib/sanitize";
import {
  excluirMinhaContaCompleta,
  exportarMeusDadosJson,
  updateUserProfile,
} from "../services/firestoreApi";
import type { UserProfile } from "../types/models";

interface ContaModalProps {
  db: Firestore;
  uid: string;
  perfil: UserProfile;
  onFechar: () => void;
  onAtualizado: () => Promise<void>;
  onContaExcluida: () => Promise<void>;
}

export const ContaModal: React.FC<ContaModalProps> = ({
  db,
  uid,
  perfil,
  onFechar,
  onAtualizado,
  onContaExcluida,
}) => {
  const [apelido, setApelido] = useState(perfil.apelido);
  const [emoji, setEmoji] = useState(perfil.emoji);
  const [cor, setCor] = useState(perfil.cor);
  const [apagarAutoria, setApagarAutoria] = useState(true);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSalvarPerfil(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!apelido.trim() || contemLinkOuHtml(apelido)) {
      setErro("Informe um apelido válido sem links ou HTML.");
      return;
    }
    setSalvando(true);
    try {
      await updateUserProfile(db, uid, perfil.turmaIds ?? [], {
        apelido,
        emoji,
        cor,
      });
      await onAtualizado();
      onFechar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao atualizar perfil.");
    } finally {
      setSalvando(false);
    }
  }

  async function handleExportarJson() {
    const json = await exportarMeusDadosJson(db, uid, perfil);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cola-ai-meus-dados-${uid.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleExcluirConta() {
    setSalvando(true);
    setErro(null);
    try {
      await excluirMinhaContaCompleta(
        db,
        uid,
        perfil.turmaIds ?? [],
        apagarAutoria
      );
      await onContaExcluida();
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Erro ao excluir conta. Verifique se você ainda é dono de alguma turma com outros membros."
      );
      setSalvando(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Configurações da conta">
      <div className="panel modal-card stack-md">
        <div className="row-wrap" style={{ justifyContent: "space-between" }}>
          <h2>Minha conta</h2>
          <button type="button" className="btn btn-sm" onClick={onFechar}>
            Fechar
          </button>
        </div>

        {erro && (
          <div className="alert-erro" role="alert">
            {erro}
          </div>
        )}

        <form className="stack-sm" onSubmit={handleSalvarPerfil}>
          <div className="field">
            <label htmlFor="cfg-apelido">Apelido</label>
            <input
              id="cfg-apelido"
              className="input"
              maxLength={30}
              value={apelido}
              onChange={(e) => setApelido(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Emoji</label>
            <div className="row-wrap">
              {EMOJIS_SUGERIDOS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`btn btn-sm ${emoji === item ? "btn-limao" : ""}`}
                  onClick={() => setEmoji(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Cor</label>
            <div className="row-wrap">
              {CORES_PERFIL.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="btn btn-sm"
                  style={{
                    background: c,
                    color: c === "#6C3BFF" ? "#FFFBF2" : "#14142B",
                    outline: cor === c ? "3px solid var(--border)" : "none",
                  }}
                  onClick={() => setCor(c)}
                >
                  {cor === c ? "✓" : " "}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className="btn btn-uva" disabled={salvando}>
            Salvar perfil nas turmas
          </button>
        </form>

        <hr style={{ width: "100%", borderColor: "var(--border-soft)" }} />

        <div className="stack-sm">
          <h3>Seus dados e privacidade</h3>
          <button type="button" className="btn btn-turquesa" onClick={handleExportarJson}>
            Exportar meus dados em JSON
          </button>

          {!confirmarExclusao ? (
            <button
              type="button"
              className="btn btn-chiclete"
              onClick={() => setConfirmarExclusao(true)}
            >
              Excluir minha conta
            </button>
          ) : (
            <div className="panel stack-sm">
              <strong>Confirmar exclusão da conta</strong>
              <p style={{ margin: 0, fontSize: "0.88rem" }}>
                Isso apaga sua carta, selos dados, votos, participações e seu perfil. O que deseja fazer com os momentos e gírias que você criou?
              </p>
              <label className="row-wrap">
                <input
                  type="radio"
                  name="autoria"
                  checked={apagarAutoria}
                  onChange={() => setApagarAutoria(true)}
                />
                <span>Apagar meus momentos e gírias</span>
              </label>
              <label className="row-wrap">
                <input
                  type="radio"
                  name="autoria"
                  checked={!apagarAutoria}
                  onChange={() => setApagarAutoria(false)}
                />
                <span>Manter na turma como “Ex-membro”</span>
              </label>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-chiclete"
                  disabled={salvando}
                  onClick={handleExcluirConta}
                >
                  {salvando ? "Excluindo..." : "Confirmar exclusão definitiva"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setConfirmarExclusao(false)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
