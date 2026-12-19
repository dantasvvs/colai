# Regras do Projeto — Cola Aí

<projeto>
Cola Aí é um app web em português do Brasil, mobile first, onde uma turma pequena de amigos (16 anos ou mais) monta o próprio álbum de figurinhas privado: cartas de cada pessoa, momentos, dicionário de gírias internas e cápsulas do tempo.
Uso: só por convite e só entre membros da mesma turma. Não existe perfil público, busca de pessoas, feed aberto nem contato entre desconhecidos.
</projeto>

<stack>
Firebase: Firestore e Authentication com login Google. Front-end web responsivo. Sem Cloud Functions, sem Cloud Storage, sem serviço pago e sem chamadas à API Gemini dentro do app. Toda a proteção dos dados fica em firestore.rules, e nunca no cliente.
</stack>
