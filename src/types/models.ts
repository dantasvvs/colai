import type { Timestamp } from "firebase/firestore";
import type { TagMomento } from "../constants/tags";

export type PapelTurma = "dono" | "membro";
export type MolduraCarta = "uva" | "limao" | "chiclete" | "turquesa" | "ceu";
export type NivelVotoMomento = "epico" | "lendario";
export type NivelMomentoCalculado = "comum" | "epico" | "lendario";

export interface UserProfile {
  apelido: string;
  emoji: string;
  cor: string;
  idadeConfirmadaEm: Timestamp;
  criadoEm: Timestamp;
  turmaIds: string[];
}

export interface Turma {
  id: string;
  nome: string;
  emoji: string;
  donoUid: string;
  membrosCount: number;
  criadoEm: Timestamp;
}

export interface MembroTurma {
  uid: string;
  papel: PapelTurma;
  entrouEm: Timestamp;
  apelido: string;
  emoji: string;
  cor: string;
  vistoEm: Timestamp;
  conviteToken?: string;
}

export interface Convite {
  token: string;
  turmaId: string;
  criadoPor: string;
  expiraEm: Timestamp;
  usosMax: number;
  usos: number;
  revogado: boolean;
}

export interface CartaMembro {
  uid: string;
  apelidoDeGuerra: string;
  posicao: string;
  superpoderes: string[];
  fraquezaFofa: string;
  fraseDeEfeito: string;
  moldura: MolduraCarta;
  atualizadoEm: Timestamp;
}

export interface SeloCarta {
  id: string; // deUid_catalogoId
  catalogoId: string;
  deUid: string;
  deApelido: string;
  escondido: boolean;
  criadoEm: Timestamp;
}

export interface Temporada {
  id: string;
  nome: string;
  emoji: string;
  inicio: string; // YYYY-MM-DD
  fim: string; // YYYY-MM-DD
}

export interface Momento {
  id: string;
  titulo: string;
  data: string; // YYYY-MM-DD
  tags: TagMomento[];
  descricao: string;
  pessoas: string[];
  temporadaId: string;
  autorUid: string;
  criadoEm: Timestamp;
}

export interface VotoMomento {
  uid: string;
  nivel: NivelVotoMomento;
  criadoEm: Timestamp;
}

export interface Giria {
  id: string;
  termo: string;
  significado: string;
  origem: string;
  exemplo: string;
  origemMomentoId: string;
  autorUid: string;
  criadoEm: Timestamp;
}

export interface VotoGiria {
  uid: string;
  criadoEm: Timestamp;
}

export interface CapsulaMeta {
  id: string;
  autorUid: string;
  autorApelido: string;
  temporadaId: string;
  abreEm: Timestamp;
  criadoEm: Timestamp;
}

export interface CapsulaConteudo {
  titulo: string;
  corpo: string;
}

export interface Denuncia {
  id: string;
  alvoCaminho: string;
  motivo: string;
  deUid: string;
  criadoEm: Timestamp;
}
