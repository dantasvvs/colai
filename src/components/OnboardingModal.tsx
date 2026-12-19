import React, { useState } from "react";
import { CORES_PERFIL, EMOJIS_SUGERIDOS } from "../constants/tags";
import { contemLinkOuHtml } from "../lib/sanitize";

interface OnboardingModalProps {
  onConcluir: (dados: { apelido: string; emoji: string; cor: string }) => Promise<void>;
  onSair: () => Promise<void>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  onConcluir,
  onSair,
}) => {
  const [apelido, setApelido] = useState("");
  const [emoji, setEmoji] = useState<string>(EMOJIS_SUGERIDOS[0]);
  const [cor, setCor] = useState<string>(CORES_PERFIL[0]);
  const [idadeConfirmada, setIdadeConfirmada] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!idadeConfirmada) {
      setErro("Você precisa confirmar que tem 16 anos ou mais para criar sua conta.");
      return;
    }
    const limpo = apelido.trim();
    if (limpo.length < 1 || limpo.length > 30) {
      setErro("Escolha um apelido entre 1 e 30 caracteres.");
      return;
    }
    if (contemLinkOuHtml(limpo)) {
      setErro("Não coloque links ou HTML no apelido.");
      return;
    }

    setSalvando(true);
    try {
      await onConcluir({ apelido: limpo, emoji, cor });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar seu perfil.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <main className="container" style={{ maxWidth: 560 }}>
      <form className="panel stack-md" onSubmit={handleSubmit}>
        <span className="tag-pill tag-limao" style={{ alignSelf: "flex-start" }}>
          Primeiro acesso
        </span>
        <h1>Monte seu crachá da turma</h1>
        <p style={{ margin: 0 }}>
          Seu e-mail nunca fica visível para os amigos. Só apelido, emoji e cor aparecem no álbum.
        </p>

        {erro && (
          <div className="alert-erro" role="alert">
            {erro}
          </div>
        )}

        <div className="field">
          <label htmlFor="onb-apelido">Seu apelido</label>
          <input
            id="onb-apelido"
            className="input"
            maxLength={30}
            value={apelido}
            onChange={(e) => setApelido(e.target.value)}
            placeholder="Ex.: Gabi, Jão, Léo..."
            required
          />
        </div>

        <div className="field">
          <label>Escolha seu emoji</label>
          <div className="row-wrap">
            {EMOJIS_SUGERIDOS.map((item) => (
              <button
                key={item}
                type="button"
                className={`btn btn-sm ${emoji === item ? "btn-limao" : ""}`}
                onClick={() => setEmoji(item)}
                aria-pressed={emoji === item}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Escolha sua cor</label>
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
                aria-pressed={cor === c}
              >
                {cor === c ? "✓ Selecionada" : "Cor"}
              </button>
            ))}
          </div>
        </div>

        <label className="row-wrap" style={{ cursor: "pointer", fontWeight: 700 }}>
          <input
            type="checkbox"
            checked={idadeConfirmada}
            onChange={(e) => setIdadeConfirmada(e.target.checked)}
            style={{ width: 20, height: 20 }}
          />
          <span>Tenho 16 anos ou mais (obrigatório)</span>
        </label>

        <div className="row-wrap" style={{ justifyContent: "space-between" }}>
          <button type="button" className="btn btn-sm" onClick={onSair}>
            Sair
          </button>
          <button
            type="submit"
            className="btn btn-uva"
            disabled={salvando || !idadeConfirmada}
          >
            {salvando ? "Salvando..." : "Entrar no Cola Aí"}
          </button>
        </div>
      </form>
    </main>
  );
};
