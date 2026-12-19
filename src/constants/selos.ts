export interface SeloCatalogoItem {
  id: string;
  nome: string;
  emoji: string;
  descricao: string;
}

/**
 * Catálogo fixo de 40 selos positivos e engraçados (espelhado em firestore.rules).
 */
export const SELOS_CATALOGO: readonly SeloCatalogoItem[] = [
  { id: "rei_da_resenha", nome: "Rei da Resenha", emoji: "🗣️", descricao: "Transforma qualquer fila em papo bom." },
  { id: "chega_na_hora", nome: "Chega na Hora", emoji: "⏰", descricao: "Pontualidade que a turma nem acredita." },
  { id: "atraso_charmoso", nome: "Atraso Charmoso", emoji: "🐢", descricao: "Demora, mas quando chega melhora o rolê." },
  { id: "dj_do_carro", nome: "DJ do Rolê", emoji: "🎧", descricao: "Sempre salva a playlist na hora certa." },
  { id: "mestre_cuca", nome: "Mestre Cuca", emoji: "🍳", descricao: "Faz o lanche que todo mundo repete." },
  { id: "fotografo_oficial", nome: "Olho Clínico", emoji: "📸", descricao: "Enxerga o ângulo épico de cada momento." },
  { id: "riso_contagiante", nome: "Riso Contagiante", emoji: "😂", descricao: "Faz a sala inteira rir só pela risada." },
  { id: "ombro_amigo", nome: "Ombro Amigo", emoji: "🫂", descricao: "Sempre presente quando alguém precisa." },
  { id: "rei_do_trocadilho", nome: "Mestre do Trocadilho", emoji: "🃏", descricao: "Piada pronta antes mesmo da conversa acabar." },
  { id: "guru_dos_mapas", nome: "GPS Humano", emoji: "🧭", descricao: "Nunca deixa a turma se perder no caminho." },
  { id: "salvador_da_prova", nome: "Salvador do Resumo", emoji: "📚", descricao: "Manda aquele resumo abençoado na véspera." },
  { id: "energia_infinita", nome: "Bateria 100%", emoji: "⚡", descricao: "Ainda quer andar depois que todos cansaram." },
  { id: "calmaria_pura", nome: "Modo Zen", emoji: "🪷", descricao: "Mantém a paz no meio do perrengue." },
  { id: "organizador_mor", nome: "Planilha Viva", emoji: "📋", descricao: "Organiza data, lugar e horário sem surtar." },
  { id: "topa_tudo", nome: "Bora Que Bora", emoji: "🚀", descricao: "Nunca recusa um convite de última hora." },
  { id: "especialista_lanche", nome: "Sommelier de Lanche", emoji: "🍔", descricao: "Conhece o melhor lugar da cidade." },
  { id: "memoria_elefante", nome: "Memória de Elefante", emoji: "🐘", descricao: "Lembra detalhes que ninguém mais recorda." },
  { id: "zero_drama", nome: "Zero Estresse", emoji: "😎", descricao: "Resolve tudo com leveza e bom humor." },
  { id: "coracao_gigante", nome: "Coração Gigante", emoji: "💛", descricao: "Cuida da turma como família." },
  { id: "criador_de_giria", nome: "Inventor de Gíria", emoji: "💬", descricao: "Lança expressões que todo mundo adota." },
  { id: "rainha_do_meme", nome: "Enciclopédia de Meme", emoji: "🎭", descricao: "Tem a reação exata para cada situação." },
  { id: "conselheiro_sabio", nome: "Conselho de Ouro", emoji: "🦉", descricao: "Sempre dá a visão mais sensata." },
  { id: "animador_de_fila", nome: "Anti-Tédio", emoji: "🎲", descricao: "Inventa jogo até esperando ônibus." },
  { id: "gambiarra_genial", nome: "Engenharia Criativa", emoji: "🛠️", descricao: "Improvisa solução com fita e coragem." },
  { id: "dorminhoco_vip", nome: "Soneca Tática", emoji: "😴", descricao: "Dorme em qualquer canto e acorda bem." },
  { id: "cafeinado", nome: "Movido a Café", emoji: "☕", descricao: "Funciona com combustível espresso." },
  { id: "festeiro_oficial", nome: "Alma da Festa", emoji: "🎉", descricao: "Puxa os parabéns mais animados do ano." },
  { id: "guardiao_dos_segredos", nome: "Cofre Forte", emoji: "🔐", descricao: "Confiança total da turma." },
  { id: "detetive_da_turma", nome: "Xerife de Pistas", emoji: "🔎", descricao: "Acha qualquer detalhe perdido em segundos." },
  { id: "jogador_caro", nome: "Craque do Tabuleiro", emoji: "♟️", descricao: "Joga sério até no Uno." },
  { id: "artista_nato", nome: "Traço Fino", emoji: "🎨", descricao: "Deixa tudo mais bonito e criativo." },
  { id: "colecionador_de_perrengue", nome: "Sobrevivente Épico", emoji: "🏕️", descricao: "Vira história boa depois de todo perrengue." },
  { id: "bom_de_papo", nome: "Papo de Elevador Pro", emoji: "🎙️", descricao: "Faz amizade em cinco minutos." },
  { id: "protetor_dos_pets", nome: "Amigo dos Bichos", emoji: "🐾", descricao: "Para o rolê só para fazer carinho num cão." },
  { id: "nostalgico", nome: "Guardião da Memória", emoji: "📼", descricao: "Ama relembrar os clássicos da turma." },
  { id: "estilo_proprio", nome: "Visual Autêntico", emoji: "🧥", descricao: "Marca registrada onde quer que vá." },
  { id: "madrugador", nome: "Turno da Madrugada", emoji: "🌙", descricao: "Melhores ideias depois da meia-noite." },
  { id: "bom_humor_matinal", nome: "Sol da Manhã", emoji: "☀️", descricao: "Consegue sorrir antes das oito horas." },
  { id: "parceiro_de_treino", nome: "Dupla Imbatível", emoji: "🤝", descricao: "Acompanha nos planos mais aleatórios." },
  { id: "lenda_viva", nome: "Lenda da Turma", emoji: "🌟", descricao: "Protagonista natural de histórias inesquecíveis." },
] as const;

export const SELOS_IDS: readonly string[] = SELOS_CATALOGO.map((s) => s.id);
