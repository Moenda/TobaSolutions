# 💡 Ideias guardadas pro futuro (NÃO implementadas)

> Coisas que o Rafa aprovou como ideia mas mandou **guardar**. Nada daqui existe no código.
> Antes de fazer qualquer uma, pergunte pro Rafa de novo (o motivo de ter esperado continua valendo).

## 🏗️ `tobaCreateStore`: uma fábrica de banco só pra todos os apps

- **Origem:** item 14 da ULTRA ANÁLISE CLOBA EDITION (2026-11-27). Rafa: "guaaaaarda pro futuro" (v2.21).
- **O que é:** Bank, Health, Routine, Kitchen, Racing, Turism, Drive (e o Perfil / `_molde-app`) repetem o mesmo esqueleto no `*-core.js`: carregar → normalizar → trava (`is*DbLoaded`) → gravar com cópia (`tobaStoreDb`) → "Salvo ✓" → exportar → importar → apagar. Daria pra virar uma função só no toba-common, algo como:

  ```js
  const store = tobaCreateStore({
    key: "TOBA_X_DB", backupKey: "TOBA_X_DB_AUTO_BACKUP",
    empty: () => ({ version: 1, ... }), normalize: normalizeXDb,
    looksLike: (obj) => Array.isArray(obj.algo),     // recusa backup de outro app
    backupName: "toba_x_backup", onSaved: () => onXDataSaved(),
  });
  // store.db, store.loaded, store.save({ silent }), store.export(), store.import(text), store.reset()
  ```

- **Ganho:** médio, no longo prazo: regra nova de gravação (tipo a da v2.20) entra num lugar só e app novo nasce certo.
- **Risco:** **ALTO**. É o coração dos dados de todo app. Cada core tem diferenças pequenas que importam (o Health carrega na carga do script e guarda `_CORRUPT_<ts>`; o Bank tem `_PRE_REFACTOR_BACKUP` e `_PRE_CATEGORIES_BACKUP`; o portal e o routine-metrics gravam o Routine por fora; nomes `saveHealthDb`/`saveDatabase`/... são chamados de muitos arquivos e não podem sumir).
- **Por que não agora:** a v2.20 (`tobaStoreDb` em todos os cores) já tirou o perigo de verdade (cópia que impedia salvar) com 1% do risco.
- **Se um dia fizer:** um app por patch, começando pelo menor (Racing), mantendo os nomes antigos como apelidos, com teste de banco antigo / vazio / ilegível / backup antigo / backup geral (checklist 3.8 do CLAUDE.md) em cada um.
