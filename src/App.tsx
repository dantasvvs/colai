import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { CapsulasTab } from "./components/CapsulasTab";
import { CartasTab } from "./components/CartasTab";
import { ContaModal } from "./components/ContaModal";
import { GiriasTab } from "./components/GiriasTab";
import { MomentosTab } from "./components/MomentosTab";
import { OnboardingModal } from "./components/OnboardingModal";
import { PublicPages } from "./components/PublicPages";
import { TurmaConfigTab } from "./components/TurmaConfigTab";
import { EMOJIS_SUGERIDOS } from "./constants/tags";
import { firebaseConfigurado, getFirebaseServices } from "./lib/firebase";
import { contemLinkOuHtml } from "./lib/sanitize";
import {
  aceitarConvite,
  createUserProfile,
  criarTurma,
  fetchMinhasTurmas,
  fetchUserProfile,
  lerConteudoCapsula,
  listarCapsulas,
  listarCartas,
  listarDenuncias,
  listarGirias,
  listarMembros,
  listarMomentos,
  listarTemporadas,
  listarVotosGiria,
  listarVotosMomento,
  marcarVistoAgora,
} from "./services/firestoreApi";
import type {
  CapsulaConteudo,
  CapsulaMeta,
  CartaMembro,
  Denuncia,
  Giria,
  MembroTurma,
  Momento,
  Temporada,
  Turma,
  UserProfile,
  VotoGiria,
  VotoMomento,
} from "./types/models";

type AbaTurma = "album" | "cartas" | "girias" | "capsulas" | "turma";

function lerTokenConviteUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("convite");
}

function limparTokenConviteUrl(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete("convite");
  window.history.replaceState({}, "", url.toString());
}

export const App: React.FC = () => {
  const [tema, setTema] = useState<"light" | "dark">(() => {
    const salvo = localStorage.getItem("cola-ai-tema");
    return salvo === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", tema);
    localStorage.setItem("cola-ai-tema", tema);
  }, [tema]);

  const [user, setUser] = useState<User | null>(null);
  const [authCarregando, setAuthCarregando] = useState(firebaseConfigurado);
  const [carregandoLogin, setCarregandoLogin] = useState(false);
  const [erroGlobal, setErroGlobal] = useState<string | null>(null);
  const [avisoGlobal, setAvisoGlobal] = useState<string | null>(null);

  const [perfil, setPerfil] = useState<UserProfile | null>(null);
  const [perfilCarregando, setPerfilCarregando] = useState(false);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [turmaAtivaId, setTurmaAtivaId] = useState<string | null>(null);
  const [abaTurma, setAbaTurma] = useState<AbaTurma>("album");

  const [conviteTokenPendente, setConviteTokenPendente] = useState<string | null>(
    lerTokenConviteUrl
  );
  const [codigoConviteManual, setCodigoConviteManual] = useState("");
  const [novaTurmaNome, setNovaTurmaNome] = useState("");
  const [novaTurmaEmoji, setNovaTurmaEmoji] = useState<string>(EMOJIS_SUGERIDOS[0]);
  const [mostrarCriarTurma, setMostrarCriarTurma] = useState(false);
  const [mostrarContaModal, setMostrarContaModal] = useState(false);

  // Dados da turma ativa
  const [carregandoTurma, setCarregandoTurma] = useState(false);
  const [membros, setMembros] = useState<MembroTurma[]>([]);
  const [cartas, setCartas] = useState<CartaMembro[]>([]);
  const [temporadas, setTemporadas] = useState<Temporada[]>([]);
  const [momentos, setMomentos] = useState<Momento[]>([]);
  const [votosPorMomento, setVotosPorMomento] = useState<Record<string, VotoMomento[]>>({});
  const [girias, setGirias] = useState<Giria[]>([]);
  const [votosPorGiria, setVotosPorGiria] = useState<Record<string, VotoGiria[]>>({});
  const [capsulas, setCapsulas] = useState<CapsulaMeta[]>([]);
  const [conteudosCapsulas, setConteudosCapsulas] = useState<
    Record<string, CapsulaConteudo>
  >({});
  const [denuncias, setDenuncias] = useState<Denuncia[]>([]);

  const services = useMemo(
    () => (firebaseConfigurado ? getFirebaseServices() : null),
    []
  );

  useEffect(() => {
    if (!services) return;
    const unsub = onAuthStateChanged(services.auth, (u) => {
      setUser(u);
      setAuthCarregando(false);
    });
    return unsub;
  }, [services]);

  const carregarPerfilETurmas = useCallback(async () => {
    if (!services || !user) {
      setPerfil(null);
      setTurmas([]);
      return;
    }
    setPerfilCarregando(true);
    try {
      const p = await fetchUserProfile(services.db, user.uid);
      setPerfil(p);
      if (p) {
        const { turmas: lista } = await fetchMinhasTurmas(
          services.db,
          user.uid,
          p.turmaIds ?? []
        );
        setTurmas(lista);
        setTurmaAtivaId((atual) =>
          atual && lista.some((t) => t.id === atual) ? atual : lista[0]?.id ?? null
        );
      }
    } catch (err) {
      setErroGlobal(
        err instanceof Error ? err.message : "Erro ao carregar seu perfil."
      );
    } finally {
      setPerfilCarregando(false);
    }
  }, [services, user]);

  useEffect(() => {
    carregarPerfilETurmas();
  }, [carregarPerfilETurmas]);

  // Aceita convite pendente automaticamente quando usuário tem perfil completo
  useEffect(() => {
    if (!services || !user || !perfil || !conviteTokenPendente) return;
    let cancelado = false;

    async function processarConvite() {
      try {
        const turmaId = await aceitarConvite(
          services!.db,
          user!.uid,
          perfil!,
          conviteTokenPendente!
        );
        if (cancelado) return;
        setConviteTokenPendente(null);
        limparTokenConviteUrl();
        setAvisoGlobal("Você entrou na turma!");
        await carregarPerfilETurmas();
        setTurmaAtivaId(turmaId);
      } catch (err) {
        if (cancelado) return;
        setConviteTokenPendente(null);
        limparTokenConviteUrl();
        setErroGlobal(err instanceof Error ? err.message : "Erro ao usar convite.");
      }
    }

    processarConvite();
    return () => {
      cancelado = true;
    };
  }, [services, user, perfil, conviteTokenPendente, carregarPerfilETurmas]);

  const carregarDadosTurma = useCallback(async () => {
    if (!services || !user || !turmaAtivaId) return;
    setCarregandoTurma(true);
    try {
      const db = services.db;
      const [mList, cList, tList, momList, girList, capList] = await Promise.all([
        listarMembros(db, turmaAtivaId),
        listarCartas(db, turmaAtivaId),
        listarTemporadas(db, turmaAtivaId),
        listarMomentos(db, turmaAtivaId),
        listarGirias(db, turmaAtivaId),
        listarCapsulas(db, turmaAtivaId),
      ]);

      setMembros(mList);
      setCartas(cList);
      setTemporadas(tList);
      setMomentos(momList);
      setGirias(girList);
      setCapsulas(capList);

      // Carrega votos de momentos e gírias para retrospectiva
      const vmMap: Record<string, VotoMomento[]> = {};
      for (const m of momList) {
        vmMap[m.id] = await listarVotosMomento(db, turmaAtivaId, m.id);
      }
      setVotosPorMomento(vmMap);

      const vgMap: Record<string, VotoGiria[]> = {};
      for (const g of girList) {
        vgMap[g.id] = await listarVotosGiria(db, turmaAtivaId, g.id);
      }
      setVotosPorGiria(vgMap);

      // Só consulta conteudo/unico quando for autor ou quando abreEm já passou
      const agora = Date.now();
      const capContMap: Record<string, CapsulaConteudo> = {};
      for (const cap of capList) {
        const podeLer =
          cap.autorUid === user.uid ||
          (cap.abreEm?.toMillis && cap.abreEm.toMillis() <= agora);
        if (!podeLer) continue;
        try {
          const conteudo = await lerConteudoCapsula(db, turmaAtivaId, cap.id);
          if (conteudo) capContMap[cap.id] = conteudo;
        } catch {
          // Protegido pela regra de tempo do servidor se ainda não abriu
        }
      }
      setConteudosCapsulas(capContMap);

      const turmaObj = turmas.find((t) => t.id === turmaAtivaId);
      if (turmaObj?.donoUid === user.uid) {
        setDenuncias(await listarDenuncias(db, turmaAtivaId));
      } else {
        setDenuncias([]);
      }
    } catch (err) {
      setErroGlobal(
        err instanceof Error ? err.message : "Erro ao carregar dados da turma."
      );
    } finally {
      setCarregandoTurma(false);
    }
  }, [services, user, turmaAtivaId, turmas]);

  useEffect(() => {
    carregarDadosTurma();
  }, [carregarDadosTurma]);

  const turmaAtiva = useMemo(
    () => turmas.find((t) => t.id === turmaAtivaId) ?? null,
    [turmas, turmaAtivaId]
  );

  const meuMembro = useMemo(
    () => membros.find((m) => m.uid === user?.uid) ?? null,
    [membros, user]
  );

  const temNovidades = useMemo(() => {
    if (!meuMembro?.vistoEm?.toMillis) return false;
    const vistoMs = meuMembro.vistoEm.toMillis();
    const temMomNovo = momentos.some(
      (m) => m.criadoEm?.toMillis && m.criadoEm.toMillis() > vistoMs && m.autorUid !== user?.uid
    );
    const temGiriaNova = girias.some(
      (g) => g.criadoEm?.toMillis && g.criadoEm.toMillis() > vistoMs && g.autorUid !== user?.uid
    );
    const temCapAberta = capsulas.some(
      (c) =>
        c.abreEm?.toMillis &&
        c.abreEm.toMillis() > vistoMs &&
        c.abreEm.toMillis() <= Date.now()
    );
    return temMomNovo || temGiriaNova || temCapAberta;
  }, [meuMembro, momentos, girias, capsulas, user]);

  async function handleLoginGoogle() {
    if (!services) return;
    setErroGlobal(null);
    setCarregandoLogin(true);
    try {
      await signInWithPopup(services.auth, services.googleProvider);
    } catch (err) {
      setErroGlobal(
        err instanceof Error ? err.message : "Não foi possível entrar com o Google."
      );
    } finally {
      setCarregandoLogin(false);
    }
  }

  async function handleSair() {
    if (!services) return;
    await signOut(services.auth);
    setPerfil(null);
    setTurmas([]);
    setTurmaAtivaId(null);
  }

  async function handleConcluirOnboarding(dados: {
    apelido: string;
    emoji: string;
    cor: string;
  }) {
    if (!services || !user) return;
    await createUserProfile(services.db, user.uid, dados);
    await carregarPerfilETurmas();
  }

  async function handleCriarTurma(e: React.FormEvent) {
    e.preventDefault();
    if (!services || !user || !perfil) return;
    setErroGlobal(null);
    if (contemLinkOuHtml(novaTurmaNome)) {
      setErroGlobal("Não coloque links ou HTML no nome da turma.");
      return;
    }
    try {
      const id = await criarTurma(services.db, user.uid, perfil, {
        nome: novaTurmaNome,
        emoji: novaTurmaEmoji,
      });
      setNovaTurmaNome("");
      setMostrarCriarTurma(false);
      await carregarPerfilETurmas();
      setTurmaAtivaId(id);
    } catch (err) {
      setErroGlobal(err instanceof Error ? err.message : "Erro ao criar turma.");
    }
  }

  async function handleEntrarPorCodigo(e: React.FormEvent) {
    e.preventDefault();
    if (!services || !user || !perfil) return;
    setErroGlobal(null);
    const bruto = codigoConviteManual.trim();
    const token = bruto.includes("convite=")
      ? new URL(bruto).searchParams.get("convite") ?? bruto
      : bruto;
    try {
      const id = await aceitarConvite(services.db, user.uid, perfil, token);
      setCodigoConviteManual("");
      setAvisoGlobal("Você entrou na turma!");
      await carregarPerfilETurmas();
      setTurmaAtivaId(id);
    } catch (err) {
      setErroGlobal(err instanceof Error ? err.message : "Erro ao entrar na turma.");
    }
  }

  if (authCarregando) {
    return (
      <main className="container stack-md">
        <div className="skeleton" />
        <div className="skeleton" />
      </main>
    );
  }

  if (!user || !services) {
    return (
      <PublicPages
        onLoginGoogle={handleLoginGoogle}
        carregandoLogin={carregandoLogin}
        conviteTokenPendente={conviteTokenPendente}
        erroAuth={erroGlobal}
        firebasePronto={firebaseConfigurado}
        tema={tema}
        onAlternarTema={() => setTema((t) => (t === "light" ? "dark" : "light"))}
      />
    );
  }

  if (perfilCarregando) {
    return (
      <main className="container stack-md">
        <div className="skeleton" />
        <div className="skeleton" />
      </main>
    );
  }

  if (!perfil) {
    return (
      <OnboardingModal
        onConcluir={handleConcluirOnboarding}
        onSair={handleSair}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="row-wrap">
            <span className="brand-btn" style={{ cursor: "default" }}>
              <span className="brand-badge" aria-hidden="true">
                🏷️
              </span>
              <span>Cola Aí</span>
            </span>

            {turmas.length > 0 && (
              <select
                className="select"
                style={{ width: "auto" }}
                aria-label="Selecionar turma"
                value={turmaAtivaId ?? ""}
                onChange={(e) => setTurmaAtivaId(e.target.value)}
              >
                {turmas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.emoji} {t.nome}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="row-wrap">
            {temNovidades && turmaAtiva && (
              <button
                type="button"
                className="btn btn-sm btn-limao"
                onClick={async () => {
                  await marcarVistoAgora(services.db, turmaAtiva.id, user.uid);
                  await carregarDadosTurma();
                }}
              >
                Novidades da turma <span className="novidade-ponto" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setMostrarCriarTurma((v) => !v)}
            >
              + Turma / Convite
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setMostrarContaModal(true)}
            >
              {perfil.emoji} {perfil.apelido}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTema((t) => (t === "light" ? "dark" : "light"))}
              aria-label="Alternar tema claro ou escuro"
            >
              {tema === "light" ? "🌙" : "☀️"}
            </button>
            <button type="button" className="btn btn-sm" onClick={handleSair}>
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="container stack-md">
        {erroGlobal && (
          <div className="alert-erro" role="alert">
            {erroGlobal}
          </div>
        )}
        {avisoGlobal && (
          <div className="alert-ok" role="status">
            {avisoGlobal}
          </div>
        )}

        {(mostrarCriarTurma || turmas.length === 0) && (
          <section className="album-grid">
            <form className="panel stack-sm" onSubmit={handleCriarTurma}>
              <h2>Criar nova turma</h2>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-muted)" }}>
                Até 15 membros por turma e no máximo 5 turmas por pessoa.
              </p>
              <div className="field">
                <label htmlFor="turma-nome">Nome da turma</label>
                <input
                  id="turma-nome"
                  className="input"
                  maxLength={50}
                  value={novaTurmaNome}
                  onChange={(e) => setNovaTurmaNome(e.target.value)}
                  placeholder="Ex.: Terceirão 2026, Bonde da Praça..."
                  required
                />
              </div>
              <div className="row-wrap">
                {EMOJIS_SUGERIDOS.slice(0, 8).map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`btn btn-sm ${novaTurmaEmoji === em ? "btn-limao" : ""}`}
                    onClick={() => setNovaTurmaEmoji(em)}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <button type="submit" className="btn btn-uva">
                Criar turma
              </button>
            </form>

            <form className="panel stack-sm" onSubmit={handleEntrarPorCodigo}>
              <h2>Entrar com convite</h2>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-muted)" }}>
                Cole o link ou código de convite que você recebeu.
              </p>
              <div className="field">
                <label htmlFor="convite-cod">Código ou link do convite</label>
                <input
                  id="convite-cod"
                  className="input"
                  value={codigoConviteManual}
                  onChange={(e) => setCodigoConviteManual(e.target.value)}
                  placeholder="Cole aqui..."
                  required
                />
              </div>
              <button type="submit" className="btn btn-turquesa">
                Entrar na turma
              </button>
            </form>
          </section>
        )}

        {turmaAtiva && (
          <>
            <nav className="nav-tabs" aria-label="Seções da turma">
              <button
                type="button"
                className={`btn tab-btn ${abaTurma === "album" ? "btn-uva" : ""}`}
                onClick={() => setAbaTurma("album")}
              >
                📖 Álbum ({momentos.length})
              </button>
              <button
                type="button"
                className={`btn tab-btn ${abaTurma === "cartas" ? "btn-uva" : ""}`}
                onClick={() => setAbaTurma("cartas")}
              >
                🃏 Cartas ({cartas.length}/{membros.length})
              </button>
              <button
                type="button"
                className={`btn tab-btn ${abaTurma === "girias" ? "btn-uva" : ""}`}
                onClick={() => setAbaTurma("girias")}
              >
                💬 Dicionário ({girias.length})
              </button>
              <button
                type="button"
                className={`btn tab-btn ${abaTurma === "capsulas" ? "btn-uva" : ""}`}
                onClick={() => setAbaTurma("capsulas")}
              >
                ⏳ Cápsulas ({capsulas.length})
              </button>
              <button
                type="button"
                className={`btn tab-btn ${abaTurma === "turma" ? "btn-uva" : ""}`}
                onClick={() => setAbaTurma("turma")}
              >
                🎉 Turma &amp; Retrospectiva
              </button>
            </nav>

            {carregandoTurma ? (
              <div className="stack-md">
                <div className="skeleton" />
                <div className="skeleton" />
              </div>
            ) : (
              <>
                {abaTurma === "album" && (
                  <MomentosTab
                    db={services.db}
                    turmaId={turmaAtiva.id}
                    meuUid={user.uid}
                    souDono={turmaAtiva.donoUid === user.uid}
                    membros={membros}
                    temporadas={temporadas}
                    momentos={momentos}
                    capsulas={capsulas}
                    conteudosCapsulas={conteudosCapsulas}
                    onRecarregar={carregarDadosTurma}
                  />
                )}

                {abaTurma === "cartas" && (
                  <CartasTab
                    db={services.db}
                    turmaId={turmaAtiva.id}
                    meuUid={user.uid}
                    meuApelido={perfil.apelido}
                    membros={membros}
                    cartas={cartas}
                    onRecarregar={carregarDadosTurma}
                  />
                )}

                {abaTurma === "girias" && (
                  <GiriasTab
                    db={services.db}
                    turmaId={turmaAtiva.id}
                    meuUid={user.uid}
                    souDono={turmaAtiva.donoUid === user.uid}
                    membros={membros}
                    momentos={momentos}
                    girias={girias}
                    onRecarregar={carregarDadosTurma}
                  />
                )}

                {abaTurma === "capsulas" && (
                  <CapsulasTab
                    db={services.db}
                    turmaId={turmaAtiva.id}
                    meuUid={user.uid}
                    meuApelido={perfil.apelido}
                    temporadas={temporadas}
                    capsulas={capsulas}
                    conteudosCapsulas={conteudosCapsulas}
                    onRecarregar={carregarDadosTurma}
                  />
                )}

                {abaTurma === "turma" && (
                  <TurmaConfigTab
                    db={services.db}
                    turma={turmaAtiva}
                    meuUid={user.uid}
                    membros={membros}
                    temporadas={temporadas}
                    momentos={momentos}
                    votosPorMomento={votosPorMomento}
                    girias={girias}
                    votosPorGiria={votosPorGiria}
                    capsulas={capsulas}
                    cartas={cartas}
                    denuncias={denuncias}
                    onRecarregar={carregarDadosTurma}
                    onSaiuOuEncerrou={carregarPerfilETurmas}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>

      {mostrarContaModal && (
        <ContaModal
          db={services.db}
          uid={user.uid}
          perfil={perfil}
          onFechar={() => setMostrarContaModal(false)}
          onAtualizado={async () => {
            await carregarPerfilETurmas();
            await carregarDadosTurma();
          }}
          onContaExcluida={async () => {
            try {
              await deleteUser(user);
            } catch {
              await signOut(services.auth);
            }
            setMostrarContaModal(false);
            setPerfil(null);
            setTurmas([]);
            setTurmaAtivaId(null);
          }}
        />
      )}
    </div>
  );
};
