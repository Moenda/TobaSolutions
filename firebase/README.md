# Regras do Firestore (☁️ Conta Toba + 🤝 Toba dos amigos)

`firestore.rules` é a cópia **oficial** das regras que estão publicadas no
Firebase console (projeto `toba-solutions` › Firestore Database › Regras).

- O site **não lê** este arquivo: as regras valem pelo que está publicado no console.
- Mudou a estrutura da nuvem (`assets/toba-cloud.js`, `assets/toba-social.js`)?
  Mude este arquivo **e** cole ele no console › Publicar. Sem isso a nuvem recusa.
- Sempre os dois juntos: este arquivo tem que ser igual ao do console.
- Histórico: v1.59 (`users/{uid}/**` só o dono), v1.61 (`usernames`, `profiles`,
  `friends`, `requests`). v2.21: entrou no repo. v2.83: `requests` só aceita `at` numérico.
  v3.18: `shared` (👥 lista junto do Toba Places).
