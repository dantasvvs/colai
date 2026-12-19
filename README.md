# Cola Aí

Álbum de figurinhas privado da sua turma (16+), feito com **React + Vite + TypeScript + Firebase (Auth Google e Firestore)**, mobile first e sem Cloud Functions, Cloud Storage ou chamadas à API Gemini no cliente.

## Como configurar no Firebase

1. Crie um projeto no [Firebase Console](https://console.firebase.google.com/).
2. Ative **Authentication > Sign-in method > Google** (adicione `localhost` em *Authorized domains* para desenvolvimento local).
3. Crie um banco **Cloud Firestore** em modo produção e publique o arquivo `firestore.rules` (e `firestore.indexes.json`).
4. Copie `.env.example` para `.env` e preencha `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` e `VITE_FIREBASE_APP_ID`.

## Rodar localmente e testar

```powershell
npm.cmd install
npm.cmd run test
npm.cmd run build
npm.cmd run dev
```

## Publicar no Firebase Hosting

```powershell
npx.cmd firebase-tools login
npx.cmd firebase-tools use --add
npx.cmd firebase-tools deploy --only firestore:rules,firestore:indexes,hosting
```
