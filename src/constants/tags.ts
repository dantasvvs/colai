export const TAGS_MOMENTO = [
  "rolê",
  "viagem",
  "jogo",
  "estudo",
  "festa",
  "conquista",
  "perrengue",
  "comida",
  "outra",
] as const;

export type TagMomento = (typeof TAGS_MOMENTO)[number];

export const MOLDURAS_CARTA = [
  { id: "uva", nome: "Uva Clássica", cor: "#6C3BFF" },
  { id: "limao", nome: "Limão Neon", cor: "#C8F31D" },
  { id: "chiclete", nome: "Chiclete Pop", cor: "#FF4FA3" },
  { id: "turquesa", nome: "Turquesa Mar", cor: "#19C2B0" },
  { id: "ceu", nome: "Céu Aberto", cor: "#3AA0FF" },
] as const;

export const CORES_PERFIL = [
  "#6C3BFF",
  "#FF4FA3",
  "#19C2B0",
  "#3AA0FF",
  "#C8F31D",
] as const;

export const EMOJIS_SUGERIDOS = [
  "😎", "🦊", "🐸", "🐼", "🦄", "🐙", "🐝", "🦖",
  "🎸", "🎮", "🍕", "⚡", "🌈", "🚀", "🌟", "🎧",
] as const;
