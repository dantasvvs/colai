import {
  Timestamp,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import {
  gerarTokenConvite128Bits,
  limparTextoSeguro,
} from "../lib/sanitize";
import type {
  CapsulaConteudo,
  CapsulaMeta,
  CartaMembro,
  Convite,
  Denuncia,
  Giria,
  MembroTurma,
  MolduraCarta,
  Momento,
  NivelVotoMomento,
  SeloCarta,
  Temporada,
  Turma,
  UserProfile,
  VotoGiria,
  VotoMomento,
} from "../types/models";
import type { TagMomento } from "../constants/tags";

export const ERRO_CONVITE_GENERICO =
  "Esse convite não funciona mais — pede outro pra sua turma.";

export async function fetchUserProfile(
  db: Firestore,
  uid: string
): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

export async function createUserProfile(
  db: Firestore,
  uid: string,
  dados: { apelido: string; emoji: string; cor: string }
): Promise<void> {
  const apelido = limparTextoSeguro(dados.apelido).slice(0, 30);
  if (!apelido) throw new Error("Escolha um apelido válido (sem links).");

  await setDoc(doc(db, "users", uid), {
    apelido,
    emoji: dados.emoji.slice(0, 16),
    cor: dados.cor.slice(0, 16),
    idadeConfirmadaEm: serverTimestamp(),
    criadoEm: serverTimestamp(),
    turmaIds: [],
  });
}

export async function updateUserProfile(
  db: Firestore,
  uid: string,
  turmaIds: string[],
  dados: { apelido: string; emoji: string; cor: string }
): Promise<void> {
  const apelido = limparTextoSeguro(dados.apelido).slice(0, 30);
  if (!apelido) throw new Error("Apelido inválido.");

  const batch = writeBatch(db);
  batch.update(doc(db, "users", uid), {
    apelido,
    emoji: dados.emoji.slice(0, 16),
    cor: dados.cor.slice(0, 16),
  });

  for (const turmaId of turmaIds) {
    batch.update(doc(db, "turmas", turmaId, "membros", uid), {
      apelido,
      emoji: dados.emoji.slice(0, 16),
      cor: dados.cor.slice(0, 16),
    });
  }

  await batch.commit();
}

export async function fetchMinhasTurmas(
  db: Firestore,
  uid: string,
  turmaIds: string[]
): Promise<{ turmas: Turma[]; removidas: string[] }> {
  const turmas: Turma[] = [];
  const removidas: string[] = [];

  for (const turmaId of turmaIds.slice(0, 5)) {
    try {
      const snap = await getDoc(doc(db, "turmas", turmaId));
      if (snap.exists()) {
        turmas.push({ id: snap.id, ...(snap.data() as Omit<Turma, "id">) });
      } else {
        removidas.push(turmaId);
      }
    } catch {
      removidas.push(turmaId);
    }
  }

  if (removidas.length > 0) {
    await updateDoc(doc(db, "users", uid), {
      turmaIds: arrayRemove(...removidas),
    });
  }

  return { turmas, removidas };
}

export async function criarTurma(
  db: Firestore,
  uid: string,
  perfil: UserProfile,
  dados: { nome: string; emoji: string }
): Promise<string> {
  if ((perfil.turmaIds?.length ?? 0) >= 5) {
    throw new Error("Você já participa do máximo de 5 turmas.");
  }
  const nome = limparTextoSeguro(dados.nome).slice(0, 50);
  if (nome.length < 2) {
    throw new Error("Dê um nome com pelo menos 2 letras para a turma.");
  }

  const turmaRef = doc(collection(db, "turmas"));
  const temporadaRef = doc(db, "turmas", turmaRef.id, "temporadas", "temporada-1");
  const hoje = new Date();
  const ano = hoje.getFullYear();

  const batch = writeBatch(db);
  batch.set(turmaRef, {
    nome,
    emoji: dados.emoji.slice(0, 16),
    donoUid: uid,
    membrosCount: 1,
    criadoEm: serverTimestamp(),
  });
  batch.set(doc(db, "turmas", turmaRef.id, "membros", uid), {
    papel: "dono",
    entrouEm: serverTimestamp(),
    apelido: perfil.apelido,
    emoji: perfil.emoji,
    cor: perfil.cor,
    vistoEm: serverTimestamp(),
  });
  batch.set(temporadaRef, {
    nome: `Temporada ${ano}`,
    emoji: "🗓️",
    inicio: `${ano}-01-01`,
    fim: `${ano}-12-31`,
  });
  batch.update(doc(db, "users", uid), {
    turmaIds: arrayUnion(turmaRef.id),
  });

  await batch.commit();
  return turmaRef.id;
}

export async function criarConvite(
  db: Firestore,
  uid: string,
  turmaId: string,
  usosMax = 15
): Promise<Convite> {
  const token = gerarTokenConvite128Bits();
  const expiraDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const expiraEm = Timestamp.fromDate(expiraDate);
  const limite = Math.min(15, Math.max(1, usosMax));

  await setDoc(doc(db, "convites", token), {
    turmaId,
    criadoPor: uid,
    expiraEm,
    usosMax: limite,
    usos: 0,
    revogado: false,
  });

  return {
    token,
    turmaId,
    criadoPor: uid,
    expiraEm,
    usosMax: limite,
    usos: 0,
    revogado: false,
  };
}

export async function revogarConvite(db: Firestore, token: string): Promise<void> {
  await updateDoc(doc(db, "convites", token), { revogado: true });
}

export async function aceitarConvite(
  db: Firestore,
  uid: string,
  perfil: UserProfile,
  tokenBruto: string
): Promise<string> {
  const token = tokenBruto.trim();
  if (token.length < 32) {
    throw new Error(ERRO_CONVITE_GENERICO);
  }
  if ((perfil.turmaIds?.length ?? 0) >= 5) {
    throw new Error("Você já participa do máximo de 5 turmas.");
  }

  let conviteData: Omit<Convite, "token"> | null = null;
  try {
    const conviteSnap = await getDoc(doc(db, "convites", token));
    if (!conviteSnap.exists()) {
      throw new Error(ERRO_CONVITE_GENERICO);
    }
    conviteData = conviteSnap.data() as Omit<Convite, "token">;
  } catch {
    throw new Error(ERRO_CONVITE_GENERICO);
  }

  if (
    conviteData.revogado ||
    conviteData.usos >= conviteData.usosMax ||
    conviteData.expiraEm.toMillis() <= Date.now()
  ) {
    throw new Error(ERRO_CONVITE_GENERICO);
  }

  if (perfil.turmaIds?.includes(conviteData.turmaId)) {
    return conviteData.turmaId;
  }

  const turmaId = conviteData.turmaId;
  const batch = writeBatch(db);
  batch.set(doc(db, "turmas", turmaId, "membros", uid), {
    papel: "membro",
    entrouEm: serverTimestamp(),
    apelido: perfil.apelido,
    emoji: perfil.emoji,
    cor: perfil.cor,
    vistoEm: serverTimestamp(),
    conviteToken: token,
  });
  batch.update(doc(db, "convites", token), {
    usos: increment(1),
  });
  batch.update(doc(db, "turmas", turmaId), {
    membrosCount: increment(1),
  });
  batch.update(doc(db, "users", uid), {
    turmaIds: arrayUnion(turmaId),
  });

  try {
    await batch.commit();
  } catch {
    throw new Error(ERRO_CONVITE_GENERICO);
  }

  return turmaId;
}

export async function listarMembros(
  db: Firestore,
  turmaId: string
): Promise<MembroTurma[]> {
  const snap = await getDocs(collection(db, "turmas", turmaId, "membros"));
  return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<MembroTurma, "uid">) }));
}

export async function marcarVistoAgora(
  db: Firestore,
  turmaId: string,
  uid: string
): Promise<void> {
  await updateDoc(doc(db, "turmas", turmaId, "membros", uid), {
    vistoEm: serverTimestamp(),
  });
}

export async function removerMembro(
  db: Firestore,
  turmaId: string,
  alvoUid: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, "turmas", turmaId, "membros", alvoUid));
  batch.update(doc(db, "turmas", turmaId), {
    membrosCount: increment(-1),
  });
  await batch.commit();
}

export async function transferirPosse(
  db: Firestore,
  turmaId: string,
  atualDonoUid: string,
  novoDonoUid: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, "turmas", turmaId), { donoUid: novoDonoUid });
  batch.update(doc(db, "turmas", turmaId, "membros", atualDonoUid), {
    papel: "membro",
  });
  batch.update(doc(db, "turmas", turmaId, "membros", novoDonoUid), {
    papel: "dono",
  });
  await batch.commit();
}

export async function sairDaTurma(
  db: Firestore,
  turmaId: string,
  uid: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, "turmas", turmaId, "membros", uid));
  batch.update(doc(db, "turmas", turmaId), {
    membrosCount: increment(-1),
  });
  batch.update(doc(db, "users", uid), {
    turmaIds: arrayRemove(turmaId),
  });
  await batch.commit();
}

export async function encerrarTurma(
  db: Firestore,
  turmaId: string,
  donoUid: string
): Promise<void> {
  const subcolecoes = [
    "temporadas",
    "denuncias",
    "girias",
    "momentos",
    "cartas",
    "membros",
  ];
  for (const sub of subcolecoes) {
    const snap = await getDocs(collection(db, "turmas", turmaId, sub));
    for (const d of snap.docs) {
      await deleteDoc(d.ref);
    }
  }
  await deleteDoc(doc(db, "turmas", turmaId));
  await updateDoc(doc(db, "users", donoUid), {
    turmaIds: arrayRemove(turmaId),
  });
}

// ---------- Etapa 2: Cartas & Selos ----------

export async function listarCartas(
  db: Firestore,
  turmaId: string
): Promise<CartaMembro[]> {
  const snap = await getDocs(collection(db, "turmas", turmaId, "cartas"));
  return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<CartaMembro, "uid">) }));
}

export async function salvarCarta(
  db: Firestore,
  turmaId: string,
  uid: string,
  dados: {
    apelidoDeGuerra: string;
    posicao: string;
    superpoderes: string[];
    fraquezaFofa: string;
    fraseDeEfeito: string;
    moldura: MolduraCarta;
  }
): Promise<void> {
  await setDoc(doc(db, "turmas", turmaId, "cartas", uid), {
    apelidoDeGuerra: limparTextoSeguro(dados.apelidoDeGuerra).slice(0, 40),
    posicao: limparTextoSeguro(dados.posicao).slice(0, 40),
    superpoderes: dados.superpoderes
      .map((s) => limparTextoSeguro(s).slice(0, 40))
      .filter(Boolean)
      .slice(0, 3),
    fraquezaFofa: limparTextoSeguro(dados.fraquezaFofa).slice(0, 100),
    fraseDeEfeito: limparTextoSeguro(dados.fraseDeEfeito).slice(0, 140),
    moldura: dados.moldura,
    atualizadoEm: serverTimestamp(),
  });
}

export async function listarSelosVisiveis(
  db: Firestore,
  turmaId: string,
  cartaUid: string,
  meuUid: string
): Promise<SeloCarta[]> {
  const colRef = collection(db, "turmas", turmaId, "cartas", cartaUid, "selos");
  const q =
    cartaUid === meuUid
      ? colRef
      : query(colRef, where("escondido", "==", false));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SeloCarta, "id">) }));
}

export async function darSelo(
  db: Firestore,
  turmaId: string,
  paraUid: string,
  deUid: string,
  deApelido: string,
  catalogoId: string
): Promise<void> {
  if (paraUid === deUid) {
    throw new Error("Você não pode dar um selo para si mesmo.");
  }
  const seloId = `${deUid}_${catalogoId}`;
  await setDoc(doc(db, "turmas", turmaId, "cartas", paraUid, "selos", seloId), {
    catalogoId,
    deUid,
    deApelido: limparTextoSeguro(deApelido).slice(0, 30),
    escondido: false,
    criadoEm: serverTimestamp(),
  });
}

export async function alternarSeloEscondido(
  db: Firestore,
  turmaId: string,
  cartaUid: string,
  seloId: string,
  escondido: boolean
): Promise<void> {
  await updateDoc(
    doc(db, "turmas", turmaId, "cartas", cartaUid, "selos", seloId),
    { escondido }
  );
}

export async function retirarSelo(
  db: Firestore,
  turmaId: string,
  cartaUid: string,
  seloId: string
): Promise<void> {
  await deleteDoc(doc(db, "turmas", turmaId, "cartas", cartaUid, "selos", seloId));
}

// ---------- Etapa 3: Temporadas & Momentos ----------

export async function listarTemporadas(
  db: Firestore,
  turmaId: string
): Promise<Temporada[]> {
  const snap = await getDocs(collection(db, "turmas", turmaId, "temporadas"));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Temporada, "id">) }));
}

export async function criarTemporada(
  db: Firestore,
  turmaId: string,
  dados: Omit<Temporada, "id">
): Promise<string> {
  const ref = doc(collection(db, "turmas", turmaId, "temporadas"));
  await setDoc(ref, {
    nome: limparTextoSeguro(dados.nome).slice(0, 40),
    emoji: dados.emoji.slice(0, 16),
    inicio: dados.inicio,
    fim: dados.fim,
  });
  return ref.id;
}

export async function listarMomentos(
  db: Firestore,
  turmaId: string
): Promise<Momento[]> {
  const snap = await getDocs(
    query(collection(db, "turmas", turmaId, "momentos"), orderBy("criadoEm", "desc"))
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Momento, "id">) }));
}

export async function criarMomento(
  db: Firestore,
  turmaId: string,
  autorUid: string,
  dados: {
    titulo: string;
    data: string;
    tags: TagMomento[];
    descricao: string;
    pessoas: string[];
    temporadaId: string;
  }
): Promise<string> {
  const ref = doc(collection(db, "turmas", turmaId, "momentos"));
  await setDoc(ref, {
    titulo: limparTextoSeguro(dados.titulo).slice(0, 60),
    data: dados.data,
    tags: dados.tags.slice(0, 9),
    descricao: limparTextoSeguro(dados.descricao).slice(0, 500),
    pessoas: dados.pessoas.slice(0, 15),
    temporadaId: dados.temporadaId,
    autorUid,
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

export async function editarMomento(
  db: Firestore,
  turmaId: string,
  momentoId: string,
  dados: {
    titulo: string;
    data: string;
    tags: TagMomento[];
    descricao: string;
    pessoas: string[];
    temporadaId: string;
  }
): Promise<void> {
  await updateDoc(doc(db, "turmas", turmaId, "momentos", momentoId), {
    titulo: limparTextoSeguro(dados.titulo).slice(0, 60),
    data: dados.data,
    tags: dados.tags.slice(0, 9),
    descricao: limparTextoSeguro(dados.descricao).slice(0, 500),
    pessoas: dados.pessoas.slice(0, 15),
    temporadaId: dados.temporadaId,
  });
}

export async function excluirMomento(
  db: Firestore,
  turmaId: string,
  momentoId: string
): Promise<void> {
  await deleteDoc(doc(db, "turmas", turmaId, "momentos", momentoId));
}

export async function desmarcarMeMomento(
  db: Firestore,
  turmaId: string,
  momentoId: string,
  pessoasRestantes: string[]
): Promise<void> {
  await updateDoc(doc(db, "turmas", turmaId, "momentos", momentoId), {
    pessoas: pessoasRestantes,
  });
}

export async function listarVotosMomento(
  db: Firestore,
  turmaId: string,
  momentoId: string
): Promise<VotoMomento[]> {
  const snap = await getDocs(
    collection(db, "turmas", turmaId, "momentos", momentoId, "votos")
  );
  return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<VotoMomento, "uid">) }));
}

export async function votarMomento(
  db: Firestore,
  turmaId: string,
  momentoId: string,
  uid: string,
  nivel: NivelVotoMomento
): Promise<void> {
  await setDoc(doc(db, "turmas", turmaId, "momentos", momentoId, "votos", uid), {
    nivel,
    criadoEm: serverTimestamp(),
  });
}

// ---------- Etapa 4: Dicionário da Turma ----------

export async function listarGirias(
  db: Firestore,
  turmaId: string
): Promise<Giria[]> {
  const snap = await getDocs(
    query(collection(db, "turmas", turmaId, "girias"), orderBy("criadoEm", "desc"))
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Giria, "id">) }));
}

export async function criarGiria(
  db: Firestore,
  turmaId: string,
  autorUid: string,
  dados: {
    termo: string;
    significado: string;
    origem: string;
    exemplo: string;
    origemMomentoId: string;
  }
): Promise<string> {
  const ref = doc(collection(db, "turmas", turmaId, "girias"));
  await setDoc(ref, {
    termo: limparTextoSeguro(dados.termo).slice(0, 50),
    significado: limparTextoSeguro(dados.significado).slice(0, 300),
    origem: limparTextoSeguro(dados.origem).slice(0, 200),
    exemplo: limparTextoSeguro(dados.exemplo).slice(0, 200),
    origemMomentoId: dados.origemMomentoId.slice(0, 128),
    autorUid,
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

export async function editarGiria(
  db: Firestore,
  turmaId: string,
  giriaId: string,
  dados: {
    termo: string;
    significado: string;
    origem: string;
    exemplo: string;
    origemMomentoId: string;
  }
): Promise<void> {
  await updateDoc(doc(db, "turmas", turmaId, "girias", giriaId), {
    termo: limparTextoSeguro(dados.termo).slice(0, 50),
    significado: limparTextoSeguro(dados.significado).slice(0, 300),
    origem: limparTextoSeguro(dados.origem).slice(0, 200),
    exemplo: limparTextoSeguro(dados.exemplo).slice(0, 200),
    origemMomentoId: dados.origemMomentoId.slice(0, 128),
  });
}

export async function excluirGiria(
  db: Firestore,
  turmaId: string,
  giriaId: string
): Promise<void> {
  await deleteDoc(doc(db, "turmas", turmaId, "girias", giriaId));
}

export async function listarVotosGiria(
  db: Firestore,
  turmaId: string,
  giriaId: string
): Promise<VotoGiria[]> {
  const snap = await getDocs(
    collection(db, "turmas", turmaId, "girias", giriaId, "votos")
  );
  return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<VotoGiria, "uid">) }));
}

export async function alternarVotoGiria(
  db: Firestore,
  turmaId: string,
  giriaId: string,
  uid: string,
  jaVotou: boolean
): Promise<void> {
  const ref = doc(db, "turmas", turmaId, "girias", giriaId, "votos", uid);
  if (jaVotou) {
    await deleteDoc(ref);
  } else {
    await setDoc(ref, { criadoEm: serverTimestamp() });
  }
}

// ---------- Etapa 5: Cápsulas do Tempo ----------

export async function listarCapsulas(
  db: Firestore,
  turmaId: string
): Promise<CapsulaMeta[]> {
  const snap = await getDocs(collection(db, "turmas", turmaId, "capsulas"));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CapsulaMeta, "id">) }));
}

export async function criarCapsula(
  db: Firestore,
  turmaId: string,
  autorUid: string,
  autorApelido: string,
  dados: {
    temporadaId: string;
    abreEm: Date;
    titulo: string;
    corpo: string;
  }
): Promise<string> {
  const capRef = doc(collection(db, "turmas", turmaId, "capsulas"));
  const conteudoRef = doc(db, "turmas", turmaId, "capsulas", capRef.id, "conteudo", "unico");

  const batch = writeBatch(db);
  batch.set(capRef, {
    autorUid,
    autorApelido: limparTextoSeguro(autorApelido).slice(0, 30),
    temporadaId: dados.temporadaId,
    abreEm: Timestamp.fromDate(dados.abreEm),
    criadoEm: serverTimestamp(),
  });
  batch.set(conteudoRef, {
    titulo: limparTextoSeguro(dados.titulo).slice(0, 60),
    corpo: limparTextoSeguro(dados.corpo).slice(0, 1000),
  });
  await batch.commit();
  return capRef.id;
}

export async function editarCapsula(
  db: Firestore,
  turmaId: string,
  capsulaId: string,
  dados: { titulo: string; corpo: string; abreEm: Date }
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, "turmas", turmaId, "capsulas", capsulaId), {
    abreEm: Timestamp.fromDate(dados.abreEm),
  });
  batch.update(
    doc(db, "turmas", turmaId, "capsulas", capsulaId, "conteudo", "unico"),
    {
      titulo: limparTextoSeguro(dados.titulo).slice(0, 60),
      corpo: limparTextoSeguro(dados.corpo).slice(0, 1000),
    }
  );
  await batch.commit();
}

export async function excluirCapsula(
  db: Firestore,
  turmaId: string,
  capsulaId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(
    doc(db, "turmas", turmaId, "capsulas", capsulaId, "conteudo", "unico")
  );
  batch.delete(doc(db, "turmas", turmaId, "capsulas", capsulaId));
  await batch.commit();
}

export async function lerConteudoCapsula(
  db: Firestore,
  turmaId: string,
  capsulaId: string
): Promise<CapsulaConteudo | null> {
  const snap = await getDoc(
    doc(db, "turmas", turmaId, "capsulas", capsulaId, "conteudo", "unico")
  );
  if (!snap.exists()) return null;
  return snap.data() as CapsulaConteudo;
}

// ---------- Etapa 6: Denúncias, Exportação & Exclusão de Conta ----------

export async function enviarDenuncia(
  db: Firestore,
  turmaId: string,
  deUid: string,
  alvoCaminho: string,
  motivo: string
): Promise<void> {
  await setDoc(doc(collection(db, "turmas", turmaId, "denuncias")), {
    alvoCaminho: alvoCaminho.slice(0, 200),
    motivo: limparTextoSeguro(motivo).slice(0, 300),
    deUid,
    criadoEm: serverTimestamp(),
  });
}

export async function listarDenuncias(
  db: Firestore,
  turmaId: string
): Promise<Denuncia[]> {
  const snap = await getDocs(collection(db, "turmas", turmaId, "denuncias"));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Denuncia, "id">) }));
}

export async function excluirDenuncia(
  db: Firestore,
  turmaId: string,
  denunciaId: string
): Promise<void> {
  await deleteDoc(doc(db, "turmas", turmaId, "denuncias", denunciaId));
}

export async function exportarMeusDadosJson(
  db: Firestore,
  uid: string,
  perfil: UserProfile
): Promise<string> {
  const dados: Record<string, unknown> = {
    exportadoEm: new Date().toISOString(),
    perfil,
    turmas: [],
  };

  const turmasArr: Record<string, unknown>[] = [];
  for (const turmaId of perfil.turmaIds ?? []) {
    try {
      const cartaSnap = await getDoc(doc(db, "turmas", turmaId, "cartas", uid));
      const momentos = await listarMomentos(db, turmaId);
      const girias = await listarGirias(db, turmaId);
      const capsulas = await listarCapsulas(db, turmaId);
      turmasArr.push({
        turmaId,
        minhaCarta: cartaSnap.exists() ? cartaSnap.data() : null,
        meusMomentos: momentos.filter((m) => m.autorUid === uid),
        minhasGirias: girias.filter((g) => g.autorUid === uid),
        minhasCapsulas: capsulas.filter((c) => c.autorUid === uid),
      });
    } catch {
      // Ignora turma inacessível durante exportação
    }
  }
  dados.turmas = turmasArr;
  return JSON.stringify(dados, null, 2);
}

export async function excluirMinhaContaCompleta(
  db: Firestore,
  uid: string,
  turmaIds: string[],
  apagarMeusMomentosEGirias: boolean
): Promise<void> {
  for (const turmaId of turmaIds) {
    // 1. Apagar selos dados pelo usuário em qualquer carta
    const cartasSnap = await getDocs(collection(db, "turmas", turmaId, "cartas"));
    for (const cartaDoc of cartasSnap.docs) {
      const selosDadosSnap = await getDocs(
        query(
          collection(db, "turmas", turmaId, "cartas", cartaDoc.id, "selos"),
          where("deUid", "==", uid)
        )
      );
      for (const s of selosDadosSnap.docs) {
        await deleteDoc(s.ref);
      }
    }

    // 2. Apagar própria carta e selos recebidos
    const meusSelosSnap = await getDocs(
      collection(db, "turmas", turmaId, "cartas", uid, "selos")
    );
    for (const s of meusSelosSnap.docs) {
      await deleteDoc(s.ref);
    }
    await deleteDoc(doc(db, "turmas", turmaId, "cartas", uid));

    // 3. Momentos: apagar votos, desmarcar participações e tratar autoria
    const momentos = await listarMomentos(db, turmaId);
    for (const m of momentos) {
      await deleteDoc(doc(db, "turmas", turmaId, "momentos", m.id, "votos", uid));
      if (m.autorUid === uid && apagarMeusMomentosEGirias) {
        await deleteDoc(doc(db, "turmas", turmaId, "momentos", m.id));
      } else if (m.pessoas.includes(uid)) {
        await updateDoc(doc(db, "turmas", turmaId, "momentos", m.id), {
          pessoas: m.pessoas.filter((p) => p !== uid),
        });
      }
    }

    // 4. Gírias: apagar votos e tratar autoria
    const girias = await listarGirias(db, turmaId);
    for (const g of girias) {
      await deleteDoc(doc(db, "turmas", turmaId, "girias", g.id, "votos", uid));
      if (g.autorUid === uid && apagarMeusMomentosEGirias) {
        await deleteDoc(doc(db, "turmas", turmaId, "girias", g.id));
      }
    }

    // 5. Cápsulas ainda fechadas do autor
    const capsulas = await listarCapsulas(db, turmaId);
    for (const c of capsulas) {
      if (c.autorUid === uid && c.abreEm.toMillis() > Date.now()) {
        await excluirCapsula(db, turmaId, c.id);
      }
    }

    // 6. Remover registro de membro e atualizar contador
    await sairDaTurma(db, turmaId, uid);
  }

  // 7. Apagar documento users/{uid}
  await deleteDoc(doc(db, "users", uid));
}
