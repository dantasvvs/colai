import React, { useState } from "react";

type PublicTab = "inicio" | "como-funciona" | "faq" | "privacidade" | "termos";

interface PublicPagesProps {
  onLoginGoogle: () => Promise<void>;
  carregandoLogin: boolean;
  conviteTokenPendente: string | null;
  erroAuth: string | null;
  firebasePronto: boolean;
  tema: "light" | "dark";
  onAlternarTema: () => void;
}

export const PublicPages: React.FC<PublicPagesProps> = ({
  onLoginGoogle,
  carregandoLogin,
  conviteTokenPendente,
  erroAuth,
  firebasePronto,
  tema,
  onAlternarTema,
}) => {
  const [aba, setAba] = useState<PublicTab>("inicio");

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => setAba("inicio")}
          >
            <span className="brand-badge" aria-hidden="true">
              🏷️
            </span>
            <span>Cola Aí</span>
          </button>

          <nav className="row-wrap" aria-label="Navegação pública">
            <button
              type="button"
              className={`btn btn-sm ${aba === "inicio" ? "btn-limao" : ""}`}
              onClick={() => setAba("inicio")}
            >
              Início
            </button>
            <button
              type="button"
              className={`btn btn-sm ${aba === "como-funciona" ? "btn-limao" : ""}`}
              onClick={() => setAba("como-funciona")}
            >
              Como funciona
            </button>
            <button
              type="button"
              className={`btn btn-sm ${aba === "faq" ? "btn-limao" : ""}`}
              onClick={() => setAba("faq")}
            >
              FAQ
            </button>
            <button
              type="button"
              className={`btn btn-sm ${aba === "privacidade" ? "btn-limao" : ""}`}
              onClick={() => setAba("privacidade")}
            >
              Privacidade
            </button>
            <button
              type="button"
              className={`btn btn-sm ${aba === "termos" ? "btn-limao" : ""}`}
              onClick={() => setAba("termos")}
            >
              Termos
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onAlternarTema}
              aria-label="Alternar tema claro ou escuro"
            >
              {tema === "light" ? "🌙 Escuro" : "☀️ Claro"}
            </button>
          </nav>
        </div>
      </header>

      <main className="container stack-md">
        {conviteTokenPendente && (
          <div className="alert-ok" role="status">
            Você abriu um convite de turma! Entre com sua conta Google abaixo para aceitar.
          </div>
        )}

        {!firebasePronto && (
          <div className="alert-erro" role="alert">
            Configuração pendente: preencha o arquivo <code>.env</code> com as chaves do Firebase Web App para habilitar o login Google e o Firestore.
          </div>
        )}

        {erroAuth && (
          <div className="alert-erro" role="alert">
            {erroAuth}
          </div>
        )}

        {aba === "inicio" && (
          <section className="stack-md">
            <div className="panel stack-md">
              <div className="row-wrap">
                <span className="tag-pill tag-limao">Só por convite • 16+</span>
                <span className="tag-pill tag-turquesa">Sem ranking • Sem dinheiro</span>
              </div>
              <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)" }}>
                O álbum de figurinhas privado da sua turma.
              </h1>
              <p style={{ margin: 0, maxWidth: "65ch" }}>
                Cada amigo vira uma carta personalizada, cada rolê vira uma figurinha colada na temporada, cada piada interna ganha verbete no dicionário e vocês ainda podem selar cápsulas do tempo que só abrem na data marcada.
              </p>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-uva"
                  disabled={carregandoLogin || !firebasePronto}
                  onClick={onLoginGoogle}
                >
                  {carregandoLogin ? "Entrando..." : "Entrar com Google"}
                </button>
                <button
                  type="button"
                  className="btn btn-ceu"
                  onClick={() => setAba("como-funciona")}
                >
                  Ver como funciona
                </button>
              </div>
            </div>

            <div className="album-grid">
              <article className="sticker">
                <span className="tag-pill tag-chiclete">Cartas &amp; Selos</span>
                <h2 style={{ marginTop: 10, fontSize: "1.15rem" }}>Figurinha de cada amigo</h2>
                <p style={{ marginBottom: 0 }}>
                  Apelido de guerra, superpoderes, fraqueza fofa e 40 selos positivos para colar na carta dos amigos.
                </p>
              </article>
              <article className="sticker">
                <span className="tag-pill tag-limao">Álbum por temporada</span>
                <h2 style={{ marginTop: 10, fontSize: "1.15rem" }}>Momentos épicos</h2>
                <p style={{ marginBottom: 0 }}>
                  Páginas de 12 espaços com figurinhas coladas, pautas divertidas e votação coletiva para lendárias.
                </p>
              </article>
              <article className="sticker">
                <span className="tag-pill tag-turquesa">Dicionário &amp; Cápsulas</span>
                <h2 style={{ marginTop: 10, fontSize: "1.15rem" }}>Memória da turma</h2>
                <p style={{ marginBottom: 0 }}>
                  Guarde gírias internas e sele cápsulas do tempo protegidas pelo relógio do servidor.
                </p>
              </article>
            </div>
          </section>
        )}

        {aba === "como-funciona" && (
          <section className="panel stack-md">
            <h1>Como funciona o Cola Aí</h1>
            <ol className="stack-sm" style={{ paddingLeft: 20 }}>
              <li>
                <strong>Entre com sua conta Google:</strong> no primeiro acesso você confirma que tem 16 anos ou mais e escolhe apelido, emoji e cor.
              </li>
              <li>
                <strong>Crie ou entre numa turma (até 15 pessoas):</strong> não existe busca aberta de pessoas. A entrada acontece somente por link ou código de convite com validade de 7 dias.
              </li>
              <li>
                <strong>Monte sua carta e cole selos positivos:</strong> todo mundo da turma edita a própria carta e envia elogios engraçados de um catálogo fixo.
              </li>
              <li>
                <strong>Preencha o álbum da temporada e o dicionário:</strong> registre momentos, vote nos lendários, salve gírias internas e sele cápsulas do tempo.
              </li>
            </ol>
          </section>
        )}

        {aba === "faq" && (
          <section className="panel stack-md">
            <h1>Perguntas frequentes (FAQ)</h1>
            <div className="stack-sm">
              <h2>Recebi um convite, e agora?</h2>
              <p style={{ margin: 0 }}>
                Abra o link recebido (ou guarde o código), clique em <strong>Entrar com Google</strong>, finalize seu perfil de primeiro acesso confirmando ter 16 anos ou mais e você entra direto na turma. Se o link estiver expirado, revogado ou esgotado, o app mostra a mesma mensagem pedindo um novo convite ao dono da turma.
              </p>
            </div>
            <div className="stack-sm">
              <h2>Pessoas de fora conseguem ver nossa turma?</h2>
              <p style={{ margin: 0 }}>
                Não. Toda leitura e escrita é bloqueada nas regras de segurança do banco para quem não faz parte da turma.
              </p>
            </div>
            <div className="stack-sm">
              <h2>Posso sair ou apagar minha conta?</h2>
              <p style={{ margin: 0 }}>
                Sim. Você pode se desmarcar de qualquer momento, sair da turma quando quiser, baixar seus dados em JSON ou excluir sua conta nas configurações.
              </p>
            </div>
          </section>
        )}

        {aba === "privacidade" && (
          <section className="panel stack-md">
            <div className="row-wrap">
              <h1>Política de Privacidade</h1>
              <span className="tag-pill tag-chiclete">Rascunho em revisão</span>
            </div>
            <p>
              O Cola Aí coleta apenas o necessário para funcionar em grupos privados de amigos com 16 anos ou mais: identificador da conta Google, apelido, emoji, cor escolhida e os conteúdos que você cria dentro das suas turmas.
            </p>
            <p>
              Não exibimos seu e-mail para outros participantes, não pedimos foto nem localização, e não usamos seus dados para anúncios ou rankings. O controle de acesso é aplicado diretamente no servidor pelas regras do Firestore.
            </p>
            <p>
              Você pode exportar seus dados em JSON ou excluir sua conta a qualquer momento nas configurações do app.
            </p>
          </section>
        )}

        {aba === "termos" && (
          <section className="panel stack-md">
            <div className="row-wrap">
              <h1>Termos de Uso</h1>
              <span className="tag-pill tag-chiclete">Rascunho em revisão</span>
            </div>
            <p>
              O uso do Cola Aí é destinado a pessoas com 16 anos ou mais, mediante confirmação no cadastro. Cada turma é um espaço privado limitado a 15 membros por convite.
            </p>
            <p>
              Não é permitido publicar links externos, HTML, ofensas, conteúdos ilegais ou dados pessoais de terceiros sem consentimento. Qualquer membro pode denunciar um item ao dono da turma, que pode remover conteúdos e membros.
            </p>
          </section>
        )}
      </main>
    </div>
  );
};
