# Graph Report - TobaSolutions  (2026-12-06)

## Corpus Check
- 61 files · ~623,476 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 5466 nodes · 12134 edges · 202 communities (178 shown, 24 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 842 edges (avg confidence: 0.85)
- Token cost: 595,308 input · 0 output

## Community Hubs (Navigation)
- Investimentos e IR
- Raio-X do Treino
- Treino em Casa e Elástico
- Toba Screen (tempo de tela)
- Toba Places
- Base toba-common e Regras
- Treino Ao Vivo
- Regras da Rotina
- Pesagem e Tendência
- Páginas e Portal (HTML)
- Telas do Android Auto
- Toba Garden (tela)
- RPG Batalha
- Garden Métricas e Fichas
- Ponte JS TobaBridge
- Toba RPG Regras
- Widgets do Portal
- Sorvetes Ninja Creami
- NavEngine do Auto
- AutoStore e TobaApi
- Toba dos Amigos
- Raio-X Análise
- Health Connect Leitores
- Conta e Nuvem
- Caminhada GPS
- Mapa do Carro (MapRenderer)
- Perfil do Jogador (tela)
- Drive Rota e Banco
- Livro de Receitas e Modo Cozinha
- HealthReader Leitura
- Sono do Relógio
- Drive Correções e Radares
- Tela do RPG no Perfil
- Alarmes e Notificações
- Lista de Compras
- Hub do Drive (Racing)
- Motor do Relógio
- Treinos (tela)
- Mapa 3D do Carro (site)
- Raio-X Visão do Dia
- Compras Lidas (Notificação)
- Raxador e Bank Core
- Enciclopédia do Garden
- Páginas do Routine
- PATCH-NOTES
- toba-social
- portal-views
- agenda
- drive-metrics
- drive-fixmap
- treino-mes
- routine
- CarMap
- health-metrics
- drive-models
- WebMap
- combustivel
- racing-hub
- relogio-horas
- drive
- task
- gastos
- toba-player
- forca
- sessao-alongamento
- PreviewScreen
- drive-game
- kitchen-recipes
- SamsungReader
- racing-stats
- places-map
- HomeScreen
- MainActivity
- screen-core
- chas
- drive-tools
- TobaCarSession
- hall
- semana
- TobaKitchen-Receitas
- turism-core
- Route
- portal
- racing-metrics
- TobaRacing-Combustivel
- LimitMatch
- hall-shared
- relogio-calorias
- perfil-hall
- CLAUDE
- relogio-recordes
- DriveSync
- turism-metrics
- cloud
- TobaBank-Gastos
- gastos
- relogio-nota
- relogio
- drive
- drive-radar
- PATCH-NOTES
- drive-map
- calendar
- routine-alerts
- molde-core
- MainActivity
- player
- health-core
- relogio-passos
- relogio
- relogio-samsung
- sessao-saitama
- auto-map
- portal-sync
- TobaBank-Investimento
- android
- relogio-balanca
- relogio
- TobaDrive
- auto-map
- drive-metrics
- routine-events
- routine-plan
- Maneuvers
- PATCH-NOTES
- Voice
- PATCH-NOTES
- ScreenReader
- drive
- routine-task-sheet
- NavService
- toba-maps
- health
- README
- gastos
- relogio
- PATCH-NOTES
- relogio-stress
- racing-core
- drive
- rpg-art
- toba-player
- toba-player
- TobaHealth-Relogio
- kitchen-recipes
- drive
- TobaRoutine-Garden
- portal
- health-metrics
- auto-map
- portal
- toba-player
- health
- PATCH-NOTES
- drive-metrics
- CLAUDE
- android
- PATCH-NOTES
- gastos
- TobaRoutine-Screen
- auto-map
- drive
- toba-common
- sw
- kitchen-recipes
- auto-map
- BootReceiver
- toba-player
- drive
- health-metrics
- relogio
- kitchen-recipes
- kitchen-recipes
- auto-map
- health-sync
- relogio
- screen-core
- kitchen
- RouteSnap
- relogio
- kitchen-recipes
- kitchen-recipes
- portal
- apple-touch-icon
- INSTALAR
- NavEngine
- kitchen-recipes
- android
- CLAUDE
- CLAUDE
- drive
- health
- player
- icon-192
- PATCH-NOTES
- ic_launcher
- ic_launcher
- README

## God Nodes (most connected - your core abstractions)
1. `NavEngine` - 87 edges
2. `TobaBridge` - 55 edges
3. `Treinos & Cargas (TobaFit-Treinos.html)` - 50 edges
4. `Route` - 49 edges
5. `MainActivity` - 42 edges
6. `MapRenderer` - 42 edges
7. `Toba Solutions Portal (index.html)` - 42 edges
8. `Toba Drive page` - 41 edges
9. `CarMap` - 40 edges
10. `HealthReader` - 33 edges

## Surprising Connections (you probably didn't know these)
- `Hall dos Heróis (pfHall)` --semantically_similar_to--> `Detalhe do Hall do mês (viewDetail)`  [INFERRED] [semantically similar]
  Toba-Perfil.html → TobaFit/TobaFit-Treinos.html
- `Roteiro no Maps sheet #routeSheet` --semantically_similar_to--> `Open in other app sheet (#outSheet)`  [INFERRED] [semantically similar]
  TobaTurism/TobaTurism-Places.html → TobaRacing/TobaDrive/TobaDrive.html
- `Treinos do relógio + Sincronizar (trainingWatch)` --semantically_similar_to--> `Dia escolhido do Raio-X (viewWatchMain)`  [INFERRED] [semantically similar]
  TobaFit/TobaFit-Treinos.html → TobaHealth/TobaHealth-Relogio.html
- `toggleRoutineFromCard() (portal writes routine log)` --semantically_similar_to--> `routineToggleOccurrence()`  [INFERRED] [semantically similar]
  CLAUDE.md → docs/routine.md
- `renderWatchScale()` --indirect_call--> `escapeHtml()`  [INFERRED]
  TobaHealth/js/relogio-balanca.js → assets/toba-common.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Páginas que usam o TOBA_HEALTH_DB via health-core.js** — tobahealth_tobahealth_index, tobahealth_tobahealth_pesagem, tobahealth_tobahealth_relogio, tobahealth_tobahealth_sync, tobafit_tobafit_index, tobafit_tobafit_treinos, tobahealth_js_health_core [EXTRACTED 1.00]
- **Páginas que carregam o toba-player com todos os *-metrics antes** — index, toba_amigos, toba_perfil, tobafit_tobafit_treinos, assets_toba_player, assets_toba_rpg [EXTRACTED 1.00]
- **Cross-app metrics loaded before toba-player for XP** — assets_toba_player, assets_toba_rpg, tobahealth_js_health_metrics, tobaroutine_js_routine_metrics, tobakitchen_js_kitchen_recipes, tobaracing_js_racing_metrics, tobaturism_js_turism_metrics, tobaracing_tobadrive_js_drive_metrics [EXTRACTED 1.00]
- **Toba Bank module pages share bank-core.js and TOBA_BANK_DB** — tobabank_tobabank_gastos, tobabank_tobabank_investimento, tobabank_tobabank_raxador, tobabank_js_bank_core [EXTRACTED 1.00]
- **Páginas antigas que só redirecionam (v2.17)** — tobahealth_tobahealth_screen, tobahealth_tobahealth_treinos, tobaroutine_tobaroutine_screen, tobafit_tobafit_treinos [EXTRACTED 1.00]
- **Per-app DB core pattern (load, normalize, lock, tobaStoreDb save)** — tobabank_js_bank_core_loaddatabase, tobahealth_js_health_core_normalizehealthdb, claude_isdbloaded, docs_health_ishealthdbloaded, claude_tobastoredb, docs_ideias_futuro_tobacreatestore [INFERRED 0.85]
- **Toba RPG reads Health, Routine, Bank and Drive** — patch_notes_toba_rpg, patch_notes_raio_x, patch_notes_rotina, patch_notes_gastos, patch_notes_toba_drive [EXTRACTED 1.00]
- **Galaxy Watch data pipeline into Raio-X** — patch_notes_health_connect, patch_notes_samsung_sdk, patch_notes_samsung_import, patch_notes_raio_x, patch_notes_apk [EXTRACTED 1.00]
- **Speed limit / radar correction flow** — patch_notes_marcar_no_carro, patch_notes_oficina, patch_notes_limite_fixes, patch_notes_radares, patch_notes_android_auto [EXTRACTED 1.00]
- **Core owns DB with lock, normalizer and AUTO_BACKUP via tobaStoreDb** — claude_tobastoredb, tobabank_js_bank_core, docs_health_health_core_js, docs_routine_routine_core_js, docs_kitchen_kitchen_core_js, docs_racing_racing_core_js, docs_drive_drive_core_js [INFERRED 0.85]
- **computePlayer aggregates per-app metrics into XP/achievements** — docs_player_computeplayer, docs_routine_calcroutineplayer, docs_kitchen_calckitchenplayer, docs_drive_calcdriveplayer, docs_player_calcsocialplayer, docs_player_calcrpgplayer [EXTRACTED 1.00]
- **Android Auto and Toba Drive share routes, trips and fixes** — docs_android_drivesync, docs_drive_tobamergeautotrips, docs_android_auto_map_js, docs_drive_limitfixes, docs_drive_radarfixes, docs_android_autostore [EXTRACTED 1.00]
- **Pages loading metrics scripts before toba-player for XP** — assets_toba_player, tobahealth_js_health_metrics, tobaroutine_js_routine_metrics, tobakitchen_js_kitchen_recipes, tobaracing_js_racing_metrics, tobaturism_js_turism_metrics, tobaracing_tobadrive_js_drive_metrics, assets_toba_rpg [EXTRACTED 1.00]
- **Toba Drive navigation script stack** — tobaracing_tobadrive_tobadrive, tobaracing_tobadrive_js_drive_route, tobaracing_tobadrive_js_drive_map, tobaracing_tobadrive_js_drive_models, tobaracing_tobadrive_js_drive, tobaracing_tobadrive_js_drive_game, assets_toba_maps [EXTRACTED 1.00]
- **Toba Racing hub and its modules** — tobaracing_tobaracing_index, tobaracing_tobadrive_tobadrive, tobaracing_tobaracing_combustivel, tobaracing_tobaracing_telemetria [EXTRACTED 1.00]
- **Pages loading the full player chain (metrics of every app + toba-rpg + toba-player)** — tobaroutine_tobaroutine_agenda, tobaroutine_tobaroutine_rotina, tobaroutine_tobaroutine_task, assets_toba_player, assets_toba_rpg [EXTRACTED 1.00]
- **Toba Garden page script stack** — tobaroutine_tobaroutine_garden, tobaroutine_js_garden_metrics, tobaroutine_js_garden_book, tobaroutine_js_garden_book_ui, tobaroutine_js_garden [EXTRACTED 1.00]
- **Event sheet shared by Agenda and Calendar** — tobaroutine_tobaroutine_agenda, tobaroutine_tobaroutine_calendar, tobaroutine_js_routine_events [EXTRACTED 1.00]

## Communities (202 total, 24 thin omitted)

### Community 0 - "Investimentos e IR"
Cohesion: 0.06
Nodes (99): Investimentos module, Previa do IR (tabela regressiva, irExempt), Investimento que paga renda (isIncome), addMonthsIso(), applyFinishedListState(), baseChartOptions(), calcFinishIrPreview(), calcMonthlyYields() (+91 more)

### Community 1 - "Raio-X do Treino"
Cohesion: 0.05
Nodes (95): decodeWalkTrackSafe(), renderWorkoutRaioX(), trx, TRX_CMP_WORDS, TRX_FAMILY, TRX_FAMILY_NAME, TRX_HELP, TRX_LOAD_GUESS (+87 more)

### Community 2 - "Treino em Casa e Elástico"
Cohesion: 0.05
Nodes (81): describeHomeLive(), ELASTIC_DEFAULT_ORDER, elasticAtLevel(), elasticBandLabel(), elasticChip(), elasticCycleIntro(), elasticDayHint(), elasticKg() (+73 more)

### Community 3 - "Toba Screen (tempo de tela)"
Cohesion: 0.08
Nodes (77): onHealthDataReplaced(), openScreenGoal(), renderScrApp(), renderScreen(), renderScreenConnect(), renderScreenDayNav(), renderScreenGoal(), renderScreenSyncLine() (+69 more)

### Community 4 - "Toba Places"
Cohesion: 0.06
Nodes (81): addReviewChip(), applyParsed(), backToLists(), chipHtml(), cycleListEmoji(), deleteList(), deletePlace(), drawPlace() (+73 more)

### Community 5 - "Base toba-common e Regras"
Cohesion: 0.04
Nodes (55): Copy and fill steps (rename, DB key, PRECACHE, portal card), _molde-app/README.md - New app template, PORTAL_APP_STATS entry, Template rules (script order, data-click, showPageMessage), closeDataModal(), closeTobaModal(), ensureTobaSettings(), ensureTobaShell() (+47 more)

### Community 6 - "Treino Ao Vivo"
Cohesion: 0.06
Nodes (74): buildLiveWorkoutExercises(), clampLiveKg(), clampLiveReps(), destroyLiveWheels(), discardLiveSession(), dropLiveSession(), endLiveRest(), finishLiveSession() (+66 more)

### Community 7 - "Regras da Rotina"
Cohesion: 0.06
Nodes (73): TOBA_NATIVE bridge, TobaAndroid APK, toba_kitchen_live (cooking mode), Agenda (calcRoutineDayAgenda), calcRoutineDayLoad(), Calendar events, garden-metrics.js, gardenSimulate water box (+65 more)

### Community 8 - "Pesagem e Tendência"
Cohesion: 0.06
Nodes (63): Grafico da balanca com periodo e tendencia, METRIC_GOOD_DIRECTION (lado bom de cada metrica), Pesagem & Bioimpedancia, buildRulerHTML(), buildTrendVerdict(), calcTrend(), chartTitleFor(), closeMetricCompare() (+55 more)

### Community 9 - "Páginas e Portal (HTML)"
Cohesion: 0.04
Nodes (63): Toba Solutions Portal (index.html), Toba Bank card config sheet (#bankCardModal), Card configurator sheet (#cardsModal), Health/Fit card config sheet (#healthCardModal), Portal app cards grid (#modulesGrid), App order sheet (#orderModal), Player card (#playerCard), Pending purchases strip (#portalPending) (+55 more)

### Community 10 - "Telas do Android Auto"
Cohesion: 0.06
Nodes (4): FavScreen, RecentScreen, ReportScreen, DefaultLifecycleObserver

### Community 11 - "Toba Garden (tela)"
Cohesion: 0.08
Nodes (59): archiveGardenPlant(), byeGardenPlant(), deleteGardenLog(), deleteGardenPlant(), editGardenPlant(), filterGardenPick(), GARDEN_ALIASES, GARDEN_GONE (+51 more)

### Community 13 - "RPG Batalha"
Cohesion: 0.08
Nodes (61): RPG_BOSS_MOVES, RPG_BOSS_ULT, RPG_BT, RPG_BT_BASS, RPG_BT_LEAD, RPG_BT_ZONE, RPG_CHEST_CLOSED, RPG_CHEST_OPEN (+53 more)

### Community 14 - "Garden Métricas e Fichas"
Cohesion: 0.05
Nodes (54): GARDEN_BOOK, GARDEN_FIT, GARDEN_GUIDE_CARE, GARDEN_GUIDE_HUMID, GARDEN_GUIDE_LIGHT, GARDEN_GUIDE_ROOMS, GARDEN_LIGHT_TO_FIT, GARDEN_SEASONS (+46 more)

### Community 16 - "Toba RPG Regras"
Cohesion: 0.07
Nodes (53): calcRpg(), calcRpgPlayer(), RPG_ACHIEVEMENTS, RPG_ATTRS, RPG_BOSSES, RPG_CLASSES, RPG_DROP_ODDS, RPG_GOLD_HOW (+45 more)

### Community 17 - "Widgets do Portal"
Cohesion: 0.06
Nodes (48): renderPortalWidgets(), WG_APP_ORDER, WG_APPS, WG_BAR_SIZE_NAMES, WG_BODY, WG_CLOBA_LINES, WG_DEFAULT, WG_KINDS (+40 more)

### Community 18 - "Sorvetes Ninja Creami"
Cohesion: 0.08
Nodes (53): Leite em po nos sorvetes (iceMilk), Sorvetes Ninja CREAMi, editIce(), ICE_PRESETS, ICE_PROBLEMS, iceBookTicker(), iceCard(), iceDefaultQty() (+45 more)

### Community 19 - "NavEngine do Auto"
Cohesion: 0.08
Nodes (4): NavEngine, RoutesCallback, Listener, NavigationManagerCallback

### Community 20 - "AutoStore e TobaApi"
Cohesion: 0.10
Nodes (5): AutoStore, Resume, TobaApi, HttpError, RoadInfo

### Community 21 - "Toba dos Amigos"
Cohesion: 0.09
Nodes (56): AM, AM_DUEL_MODULES, AM_HELP, AM_TIER_ICON, AM_TIER_ORDER, amAccept(), amAchList(), amAddSubmit() (+48 more)

### Community 22 - "Raio-X Análise"
Cohesion: 0.08
Nodes (50): openWatchMetric(), renderWatchMetric(), renderWatchMetricDay(), WATCH_METRICS, WATCH_MONTHS_LONG, WATCH_MONTHS_SHORT, WATCH_PERIODS, WATCH_WEEKDAYS (+42 more)

### Community 23 - "Health Connect Leitores"
Cohesion: 0.05
Nodes (5): OutcomeReceiver<List<AggregateRecordsGroupedByPeriodResponse<T>>, HealthConnectException>, OutcomeReceiver<List<AggregateRecordsGroupedByDurationResponse<T>>, HealthConnectException>, OutcomeReceiver<AggregateRecordsResponse<T>, HealthConnectException>, OutcomeReceiver<ReadRecordsResponse<T>, HealthConnectException>, OutcomeReceiver<AggregateRecordsResponse<Length>, HealthConnectException>

### Community 24 - "Conta e Nuvem"
Cohesion: 0.10
Nodes (55): ensureTobaCloudUi(), TOBA_CLOUD, TOBA_CLOUD_ASK, TOBA_CLOUD_KEY_SET, TOBA_CLOUD_KEYS, TOBA_FIREBASE_CONFIG, tobaCloudAddPassword(), tobaCloudAgo() (+47 more)

### Community 25 - "Caminhada GPS"
Cohesion: 0.08
Nodes (48): decodeWalkPolyline(), decodeWalkTrack(), encodeWalkPolyline(), encodeWalkTrack(), estimateWalkKcal(), fillWalkForm(), formatWalkPace(), getWalkChips() (+40 more)

### Community 26 - "Mapa do Carro (MapRenderer)"
Cohesion: 0.08
Nodes (3): Geo, MapRenderer, OnImage

### Community 27 - "Perfil do Jogador (tela)"
Cohesion: 0.07
Nodes (47): equipReward(), fillProfileSettings(), formatProfileDate(), hideProfileHow(), openAchievement(), openCustomize(), openSeason(), PLAYER_EVENT_KINDS (+39 more)

### Community 28 - "Drive Rota e Banco"
Cohesion: 0.08
Nodes (49): assets/toba-maps.js (TOBA_TOMTOM_KEY/TOBA_MAPBOX_TOKEN), TobaApi (TomTom routing, key fetch), TomTom Routing API, Valhalla / OSRM fallback routing, createEmptyDriveDb(), driveAddTrip(), driveCleanPath(), driveDb (+41 more)

### Community 29 - "Livro de Receitas e Modo Cozinha"
Cohesion: 0.10
Nodes (52): addToPlan(), clearPantry(), cookedNow(), cookGoto(), cookNext(), cookPrev(), cookTick(), cookTimerLeft() (+44 more)

### Community 30 - "HealthReader Leitura"
Cohesion: 0.13
Nodes (3): HealthReader, Done, WorkoutReader

### Community 31 - "Sono do Relógio"
Cohesion: 0.11
Nodes (50): Hora de acordar / despertador, Sono turbinado (hipnograma, Nota do Cloba), renderWatchSleepDay(), watchSleepAfterRender(), watchSleepBarTap(), watchSleepMini(), watchSleepPeriodExtras(), watchSleepScrub() (+42 more)

### Community 32 - "Drive Correções e Radares"
Cohesion: 0.07
Nodes (42): toba_drive_active (trip in progress), cancelFavMode(), clearAllFixes(), clearLimitFix(), clearRadarFix(), delFix(), DRIVE_ARRIVE_JOKES, DRIVE_COMPASS (+34 more)

### Community 33 - "Tela do RPG no Perfil"
Cohesion: 0.09
Nodes (48): closeRpg(), openRpg(), renderProfileRpgButton(), renderRpg(), renderRpgBoss(), renderRpgDiary(), renderRpgFicha(), renderRpgMochila() (+40 more)

### Community 34 - "Alarmes e Notificações"
Cohesion: 0.12
Nodes (3): Alarms, Notifier, TobaStore

### Community 35 - "Lista de Compras"
Cohesion: 0.08
Nodes (41): addExtra(), addOther(), clearBoughtExtras(), copyShopping(), extraForItem(), findExtra(), isItemChecked(), KITCHEN_AISLE_HINTS (+33 more)

### Community 36 - "Hub do Drive (Racing)"
Cohesion: 0.10
Nodes (46): addDriveFavHere(), deleteDriveFav(), deleteDriveTrip(), DRIVE_HUB_FAV_EMOJIS, DRIVE_HUB_MONTHS, DRIVE_HUB_WEEK, driveHub, driveHubAddMonths() (+38 more)

### Community 37 - "Motor do Relógio"
Cohesion: 0.06
Nodes (39): openWatchDiag(), WATCH_DECIMAL_FIELDS, WATCH_DEFAULT_GOALS, WATCH_EX_FAMILY, WATCH_EX_FIELDS, WATCH_EXERCISE_NAMES, WATCH_FAMILY, WATCH_GROUP_LABELS (+31 more)

### Community 38 - "Treinos (tela)"
Cohesion: 0.09
Nodes (44): closeWorkoutModal(), closeWorkoutView(), deleteWorkout(), editWorkout(), formatWorkoutDate(), formatWorkoutMonth(), getMonday(), getWorkoutLifetimeStats() (+36 more)

### Community 39 - "Mapa 3D do Carro (site)"
Cohesion: 0.06
Nodes (44): am, AM_CAR_DRAW, AM_CAR_KIND, AM_CAR_ROUTE_COLORS, AM_CARDINAL, AM_HUNDREDS, AM_JAM_COLORS, AM_JOKES (+36 more)

### Community 40 - "Raio-X Visão do Dia"
Cohesion: 0.10
Nodes (43): openWatchHelp(), renderWatchBody(), renderWatchCloba(), renderWatchDayNav(), renderWatchSleep(), renderWatchToday(), renderWatchTrend(), renderWatchWeek() (+35 more)

### Community 41 - "Compras Lidas (Notificação)"
Cohesion: 0.06
Nodes (4): TobaStore.java (SharedPreferences), PurchaseListener, PurchaseParser, Result

### Community 42 - "Raxador e Bank Core"
Cohesion: 0.06
Nodes (34): BANK_CATEGORY_GROUPS (category ids), loadDatabase() (Bank normalizer/migration), migrateBankCategories() / BANK_CATEGORY_MIGRATION, BANK_CATEGORIES, BANK_CATEGORY_GROUPS, BANK_CATEGORY_MIGRATION, db, loadDatabase() (+26 more)

### Community 43 - "Enciclopédia do Garden"
Cohesion: 0.09
Nodes (41): closeGardenBook(), GARDEN_PETS, gardenBookBack(), gardenBookHomeHtml(), gardenBookKinds(), gardenBookOpen(), gardenBookStack, gardenBookTile() (+33 more)

### Community 44 - "Páginas do Routine"
Cohesion: 0.08
Nodes (42): createEmptyRoutineDb(), createEmptyRoutineGarden(), importRoutineBackup(), loadRoutineDb(), normalizeRoutineDayPlan(), normalizeRoutineDb(), normalizeRoutineEvents(), normalizeRoutineGarden() (+34 more)

### Community 45 - "PATCH-NOTES"
Cohesion: 0.06
Nodes (43): Snap anti-viaduto, Carangos 3D e velocimetros, Chas, CLAUDE.md dividido em docs/, Cloba fantasma, Combustivel (km/l), Configurador de cards, Espaco usado (+35 more)

### Community 46 - "toba-social"
Cohesion: 0.13
Nodes (37): SOCIAL_CAT_SECTION, SOCIAL_SECTIONS, SOCIAL_STATS, socialAccept(), socialAddByUsername(), socialAt(), socialBuildVitrine(), socialCleanUsername() (+29 more)

### Community 47 - "portal-views"
Cohesion: 0.12
Nodes (38): getPortalViewConfig(), openPainelPick(), PORTAL_APP_STATS, PORTAL_EXTRAS, PORTAL_FIT_KEYS, PORTAL_LAYOUTS, PORTAL_SIZE_NAMES, PORTAL_VIEW_DEFAULTS (+30 more)

### Community 48 - "agenda"
Cohesion: 0.10
Nodes (36): AGENDA_HOUR_PX, AGENDA_MIN_EVENT, AGENDA_TASK_STATUS, agendaClock(), agendaDayName(), agendaFreeGaps(), agendaLayoutEvents(), agendaMonday() (+28 more)

### Community 49 - "drive-metrics"
Cohesion: 0.07
Nodes (25): DRIVE_VEHICLES / DRIVE_SPEEDOS, calcDrivePlayer(), calcDriveSummary(), DRIVE_ARROWS, DRIVE_COPILOT_LINES, DRIVE_OSRM_SIDE, DRIVE_ROUTE_COLORS, DRIVE_SPEEDOS (+17 more)

### Community 50 - "drive-fixmap"
Cohesion: 0.13
Nodes (37): drawFixesMap(), drawFixMap(), drawReportMap(), DRIVE_FM_SP, driveFmAlongPoint(), driveFmArrow(), driveFmDefaultEnd(), driveFmEnsureMap() (+29 more)

### Community 51 - "treino-mes"
Cohesion: 0.15
Nodes (37): renderLoadMonthPage(), renderRepsMonthPage(), TMES_CATS, TMES_DAY_LONG, TMES_STATUS, tmesAddDays(), tmesCatOf(), tmesChartHtml() (+29 more)

### Community 52 - "routine"
Cohesion: 0.11
Nodes (36): activeRoutineTasks(), addSuggestions(), describeRoutineDay(), describeRoutineWhen(), doSituational(), enableRoutineNotify(), endRoutineSwipe(), fillRoutineSettings() (+28 more)

### Community 54 - "health-metrics"
Cohesion: 0.08
Nodes (29): BODYWEIGHT_FIELDS, buildHomeSteps(), buildStretchSteps(), calcHomeMuscleItems(), calcStretchMuscleItems(), ELASTIC_BANDS, ELASTIC_LEVEL_EFFORT, ELASTIC_LEVEL_KG (+21 more)

### Community 55 - "drive-models"
Cohesion: 0.14
Nodes (36): DM_BLACK, DM_GLASS, DM_HEAD, DM_TAIL, DM_TIRE, DM_WHITE, dmBoth(), dmBox() (+28 more)

### Community 56 - "WebMap"
Cohesion: 0.10
Nodes (4): WebViewClient, WebMap, WebViewClient, Host

### Community 57 - "combustivel"
Cohesion: 0.11
Nodes (35): deleteFueling(), editFuelingFromMonth(), FUEL_CHARTS, FUEL_MONTHS_SHORT, FUEL_WEEK, fuelChartEmpty(), fuelDeltaChip(), fuelKmlChart() (+27 more)

### Community 58 - "racing-hub"
Cohesion: 0.11
Nodes (33): TOBA_DRIVE_DB, drive-core.js (owner TOBA_DRIVE_DB), docs/drive.md - Toba Drive, TobaRacing/js/racing-drive.js (Na estrada sheets), tobaMergeAutoTrips(), relogio-horas.js (hourly, stress estimate), calcRacingXray / calcRacingTraffic, racing-stats.js (hub analyses) (+25 more)

### Community 59 - "relogio-horas"
Cohesion: 0.10
Nodes (26): WX_WEEKDAYS, WX_WEEKDAYS_LONG, wxAnyHours(), wxArr(), wxAvg(), wxBlocked(), wxBreath, wxBreathClose() (+18 more)

### Community 60 - "drive"
Cohesion: 0.09
Nodes (35): arrive(), arriveHere(), checkTraffic(), chooseOnMap(), clearActiveTrip(), closeActiveTrip(), drawRoute(), driveArriveJoke() (+27 more)

### Community 61 - "task"
Cohesion: 0.12
Nodes (33): activeOneoffs(), addManualSession(), deleteOneoff(), fillOneoffTime(), finishOneoff(), guessOneoff(), ONEOFF_CHUNKS, ONEOFF_EMOJI_PICKS (+25 more)

### Community 62 - "gastos"
Cohesion: 0.07
Nodes (19): AUTO_CATEGORY_HINTS, getEffectiveDaysInMonth(), historyCategoryFilter, nativePending, openExpenseModal(), openGastosSettings(), openSobraHelp(), PENDING_PARCEL_CHOICES (+11 more)

### Community 63 - "toba-player"
Cohesion: 0.07
Nodes (25): buildPlayerAchievements(), buildPlayerCrowdAchievements(), createEmptyPlayerDb(), loadPlayerDb(), normalizePlayerDb(), PLAYER_ACHIEVEMENT_CATS, PLAYER_ACHIEVEMENTS, PLAYER_AVATARS (+17 more)

### Community 64 - "forca"
Cohesion: 0.14
Nodes (29): deleteStrengthRoutine(), describeBestSet(), describeExerciseLoad(), describeStrengthSets(), getBestStrengthSet(), getExerciseLoad(), getLastStrengthSets(), getStrengthChips() (+21 more)

### Community 65 - "sessao-alongamento"
Cohesion: 0.13
Nodes (27): describeStretchLive(), estimateStretchKcal(), normalizeStretchLive(), readStretchPrefs(), renderStretchDone(), renderStretchLive(), renderStretchWorkoutDetail(), saveStretchLive() (+19 more)

### Community 66 - "PreviewScreen"
Cohesion: 0.11
Nodes (6): Place, PreviewScreen, NavEngine.RoutesCallback, DefaultLifecycleObserver, SearchScreen, DefaultLifecycleObserver

### Community 67 - "drive-game"
Cohesion: 0.12
Nodes (23): drawTripCard(), game, gameApplyLimits(), gameApplyView(), gameBubble(), gameEffectiveStyle(), gameFirmLimit(), gameFollowHeading() (+15 more)

### Community 68 - "kitchen-recipes"
Cohesion: 0.07
Nodes (21): KITCHEN_AISLES, KITCHEN_AUTHORS, KITCHEN_ICE_EMOJIS, KITCHEN_ICE_INGS, KITCHEN_ICE_KINDS, KITCHEN_ICE_MILK, KITCHEN_ICE_MIXINS, KITCHEN_ICE_PROGRAMS (+13 more)

### Community 70 - "racing-stats"
Cohesion: 0.17
Nodes (28): calcRacingCostPerKm(), calcRacingLostMap(), calcRacingRadars(), calcRacingRoutes(), calcRacingStreak(), calcRacingTraffic(), calcRacingXray(), RCX_HOURS (+20 more)

### Community 71 - "places-map"
Cohesion: 0.15
Nodes (25): drawPlacesMap(), loadTurismLeaflet(), mapFindAll(), mapPinPlace(), mapToggleStyle(), onPlacesMapClick(), placesMap, renderPlacesMap() (+17 more)

### Community 72 - "HomeScreen"
Cohesion: 0.12
Nodes (3): HomeScreen, DefaultLifecycleObserver, RoutesCallback

### Community 74 - "screen-core"
Cohesion: 0.14
Nodes (24): SCREEN_ANDROID_CATS, SCREEN_CATS, SCREEN_GOALS, SCREEN_KINDS, SCREEN_LIMITS, SCREEN_PKG_HINTS, screenAddDays(), screenAppInfo() (+16 more)

### Community 75 - "chas"
Cohesion: 0.16
Nodes (24): addTeaOther(), editTea(), newTea(), openTea(), openTeaSheet(), renderTea(), renderTeaBook(), renderTeaSheet() (+16 more)

### Community 76 - "drive-tools"
Cohesion: 0.14
Nodes (20): drawRadarMap(), DRIVE_RM_COMPASS, onRadarMapClick(), openRadarMap(), openToolsSheet(), radarDirText(), radarMap, radarMapAdd() (+12 more)

### Community 77 - "TobaCarSession"
Cohesion: 0.12
Nodes (4): RouteCallback, TobaCarAppService, TobaCarSession, NavEngine.RouteCallback

### Community 78 - "hall"
Cohesion: 0.16
Nodes (22): compareBadge(), compareRatio(), eqCard(), eqChallenge(), eqCompareRow(), eqSamePointNote(), eqSummary(), formatMonthName() (+14 more)

### Community 79 - "semana"
Cohesion: 0.19
Nodes (22): addEntry(), copyLastWeek(), entryDone(), findEntry(), KITCHEN_WEEK_NAMES, mealOrder(), onKitchenDataReplaced(), openEntry() (+14 more)

### Community 80 - "TobaKitchen-Receitas"
Cohesion: 0.09
Nodes (25): Toba Kitchen Hub (TobaKitchen-Index.html), Livro de Receitas hub card #hubBookDesc, Sorvetes Ninja CREAMi hub card #hubIceDesc, Lista de compras hub card #hubShopDesc, Seu placar (stats) #hubStats, Programacao da Semana hub card #hubWeekDesc, renderKitchenHub() #renderKitchenHub, Toba Kitchen Receitas (TobaKitchen-Receitas.html) (+17 more)

### Community 81 - "turism-core"
Cohesion: 0.11
Nodes (21): createEmptyTurismDb(), importTurismBackup(), loadTurismDb(), normalizeTurismDb(), onTurismDataReplaced(), resetTurismData(), saveTurismDb(), turismDb (+13 more)

### Community 83 - "portal"
Cohesion: 0.13
Nodes (20): BANK_CARD_DEFAULTS, buildRoutineTile(), fillRoutineCardForm(), getHealthCardConfig(), getRoutineCardConfig(), HEALTH_CARD_DEFAULTS, HEALTH_CARD_METRICS, importAllData() (+12 more)

### Community 84 - "racing-metrics"
Cohesion: 0.17
Nodes (17): calcRacingSegments() km/l full-to-full, RACING_FUELS (fuel key), calcRacingAverage(), calcRacingInterval(), calcRacingMonth(), calcRacingMonths(), calcRacingPlayer(), calcRacingSegments() (+9 more)

### Community 85 - "TobaRacing-Combustivel"
Cohesion: 0.10
Nodes (23): TOBA_DRIVE_DB (localStorage), TobaRacing/css/racing-base.css, Toba Racing Combustivel page, km/l method help sheet (#fuelHelpSheet), Last tank km/l hero (#fuelHero), Fuelings list (#fuelList), Month stops sheet (#fuelMonthSheet), Fueling form sheet (#fuelSheet) (+15 more)

### Community 86 - "LimitMatch"
Cohesion: 0.19
Nodes (4): LimitMatch, Fix, Osm, Way

### Community 87 - "hall-shared"
Cohesion: 0.13
Nodes (18): calcMuscleHeat(), calcWorkoutMuscleWork(), CARDIO_MUSCLES, describeMuscleHeat(), describeMuscleTap(), formatHallKg(), formatWorkoutNumber(), getCardioKm() (+10 more)

### Community 88 - "relogio-calorias"
Cohesion: 0.25
Nodes (22): renderWatchKcalDay(), WCA_FOODS, WCA_M, wcaClobaLines(), wcaDayTiles(), wcaFoodCard(), wcaFoodLine(), wcaGoal() (+14 more)

### Community 89 - "perfil-hall"
Cohesion: 0.21
Nodes (19): animateHall(), HALL_PAGES, hallBar(), hallCount(), hallFoodPick(), hallFormat(), hallHero(), hallReducedMotion() (+11 more)

### Community 90 - "CLAUDE"
Cohesion: 0.10
Nodes (17): _AUTO_BACKUP keys, Data-change checklist (3.8), CLAUDE.md - Toba Solutions guide, _molde-app template, PATCH-NOTES.md, PRECACHE + VERSION, sw.js service worker, TOBA_PATCH_VERSION (+9 more)

### Community 91 - "relogio-recordes"
Cohesion: 0.16
Nodes (18): Hall dos Recordes (Raio-X), openWatchRecords(), renderWatchRecords(), WATCH_MEDALS, WATCH_REC_SCOPES, WATCH_RECORDS, watchRec, watchRecAgo() (+10 more)

### Community 92 - "DriveSync"
Cohesion: 0.13
Nodes (4): DriveSync, Car, Phone, DefaultLifecycleObserver

### Community 93 - "turism-metrics"
Cohesion: 0.12
Nodes (15): calcTurismPlayer(), calcTurismSummary(), TURISM_AGAIN, TURISM_KIND_GROUPS, TURISM_KINDS, TURISM_RATINGS, TURISM_TAGS, TURISM_VALUES (+7 more)

### Community 94 - "cloud"
Cohesion: 0.11
Nodes (16): firebase/firestore.rules, General portal backup (exportAllData/importAllData), restoreAllEntries() all-or-nothing restore, TOBA_CLOUD_KEYS / toba-cloud.js, docs/cloud.md - Cloud account + friends, Duelo por modulo (AM_DUEL_MODULES), Firestore layout users/{uid} + chunks + versions, Friendship (friends/requests) (+8 more)

### Community 95 - "TobaBank-Gastos"
Cohesion: 0.12
Nodes (20): buildCategoryPicker(), openCategoryPicker(), openCategoryPickerFor(), pickCategory(), setCategoryField(), showCategoryPicker(), saveExpense(), TobaBank Gastos page (+12 more)

### Community 96 - "gastos"
Cohesion: 0.15
Nodes (21): filterExpenseCategory(), filterHistoryCategory(), getActiveInstallmentsForMonth(), getFixedExpensesForMonth(), getFixedTotalForMonth(), installmentItemHtml(), onBankDataSaved(), refreshHistoryMonth() (+13 more)

### Community 97 - "relogio-nota"
Cohesion: 0.21
Nodes (19): renderWatchNotaDay(), WND_PARTS, WND_ZONES, wndCache, wndCompare(), wndCompareHtml(), wndFmtVal(), wndGrade() (+11 more)

### Community 98 - "relogio"
Cohesion: 0.16
Nodes (21): openWatchDay(), renderWatchList(), watchAddDays(), watchAvgBefore(), watchDay(), watchDayLabel(), watchDayRow(), watchDec() (+13 more)

### Community 99 - "drive"
Cohesion: 0.15
Nodes (21): driveHead360(), openReport(), renderReportRadarBox(), renderReports(), renderReportSheet(), reportDirChips(), reportDismiss(), reportDone() (+13 more)

### Community 100 - "drive-radar"
Cohesion: 0.13
Nodes (16): Mapbox GL 3.7.0 (jsdelivr), Pardal (base oficial de radares), Radares (OSM + Pardal + radarFixes), TobaRacing/TobaDrive/css/auto-map.css, TOBA_RADAR_SP_BOX, tobaRadarAngle(), tobaRadarDirOk(), tobaRadarDist() (+8 more)

### Community 101 - "PATCH-NOTES"
Cohesion: 0.10
Nodes (20): Agenda 24h, Deixar atrasada pra la (skipped), Batalha do Loot, Boss da semana, Boss dourado (ficha lendaria), Boss RGB, Calendar (eventos), Tarefa que expira (carryOver) (+12 more)

### Community 102 - "drive-map"
Cohesion: 0.13
Nodes (15): DRIVE_BEAM_LOOKS, DRIVE_LIGHTS, DRIVE_RT_LEVEL, DRIVE_RT_NAME, DRIVE_TRAFFIC_CITY_WIDTH, DRIVE_TRAFFIC_COLORS, DRIVE_TRAFFIC_WIDTH, driveCreateMap() (+7 more)

### Community 103 - "calendar"
Cohesion: 0.23
Nodes (18): bindCalendarSwipe(), calendarAddMonths(), calendarEventMeta(), calendarMonthLabel(), calendarMonthStep(), calendarShortDate(), calendarState, calendarToday() (+10 more)

### Community 104 - "routine-alerts"
Cohesion: 0.15
Nodes (18): buildRoutineAlerts(), readRoutineDbRaw(), ROUTINE_AGENDA_URL, ROUTINE_DONE_LINES, ROUTINE_EVENT_LINES, ROUTINE_NAG_LINES, ROUTINE_NAG_STEPS, ROUTINE_NAG_TITLES (+10 more)

### Community 105 - "molde-core"
Cohesion: 0.19
Nodes (14): TobaMolde-Index.html (molde hub), TobaMolde-Modulo.html (molde module), deleteItem(), onMoldeDataReplaced(), renderItems(), saveItem(), createEmptyMoldeDb(), importMoldeBackup() (+6 more)

### Community 107 - "player"
Cohesion: 0.12
Nodes (16): TOBA_ROUTINE_DB, toggleRoutineFromCard() (portal writes routine log), calcDrivePlayer() dv-* achievements, calcKitchenPlayer() kt-* achievements, compras.js (shopping page), KITCHEN_RECIPES / KITCHEN_INGREDIENTS (ids in code), kitchen-recipes.js (catalog + pure rules), kitchenShoppingList() (+8 more)

### Community 108 - "health-core"
Cohesion: 0.18
Nodes (16): clearHealthData(), createEmptyHealthDb(), DEFAULT_METRIC_DIGITS, DEFAULT_METRICS_ORDER, DEFAULT_WEIGHT_FORMAT, HEALTH_METRIC_TYPES, healthDb, healthDigitsOk() (+8 more)

### Community 109 - "relogio-passos"
Cohesion: 0.27
Nodes (17): renderWatchStepsDay(), WPS_DAYS, WPS_DAYS_LONG, wpsAvg(), wpsClobaLines(), wpsHero(), wpsMonday(), wpsMonth() (+9 more)

### Community 110 - "relogio"
Cohesion: 0.24
Nodes (18): renderWatchInbox(), watchAutoCreateRobots(), watchAutoMerge(), watchAutoMergePending(), watchCandidates(), watchCreateWorkout(), watchDays(), watchExIsAuto() (+10 more)

### Community 111 - "relogio-samsung"
Cohesion: 0.24
Nodes (17): openSamsungImport(), renderSamsungPicked(), SAMSUNG_EX_TYPES, SAMSUNG_FILES, samsungApply(), samsungCol(), samsungCsvRows(), samsungDayOf() (+9 more)

### Community 112 - "sessao-saitama"
Cohesion: 0.16
Nodes (13): clampSaitamaCount(), describeSaitamaLive(), finishSaitamaLiveSession(), formatSaitamaLiveTime(), getSaitamaLiveTotal(), normalizeSaitamaLive(), renderSaitamaLive(), SAITAMA_LIVE_FIELDS (+5 more)

### Community 113 - "auto-map"
Cohesion: 0.16
Nodes (18): amCorridorRings(), amDist(), amEmpty(), amHeadDiff(), amLine(), amLiveSegments(), amLocalXY(), amMatchLiveTraffic() (+10 more)

### Community 114 - "portal-sync"
Cohesion: 0.25
Nodes (16): psync, psyncAfter(), psyncAuto(), psyncCanPull(), psyncEl(), psyncHide(), psyncManual(), psyncNative() (+8 more)

### Community 115 - "TobaBank-Investimento"
Cohesion: 0.12
Nodes (17): Chart.js 4.4.7 (jsdelivr), TobaBank/css/bank-base.css, TobaBank/css/investimento.css, TobaBank Hub page, Toba Bank hub module list, Toba Bank Investimentos page, Cofrinho help sheet (#cofrinhoHelpModal), Edit fund name sheet (#editFundNameModal) (+9 more)

### Community 116 - "android"
Cohesion: 0.14
Nodes (15): docs/android.md - APK + Android Auto, Health Connect, HealthReader.java (Health Connect), SamsungReader.java (Samsung Health Data SDK), TobaBridge.java (bridge version()), WorkoutReader.java (workout X-ray series), Raio-X (TobaHealth-Relogio.html), relogio.js (watch engine) (+7 more)

### Community 117 - "relogio-balanca"
Cohesion: 0.24
Nodes (16): METRIC_GOOD_DIRECTION (pesagem.js), renderWatchScale(), scaleTotal(), WATCH_SCALE_TILES, watchBasalSource(), watchHealthBmrOf(), watchPickBasalSource(), watchScaleBasalPicker() (+8 more)

### Community 118 - "relogio"
Cohesion: 0.23
Nodes (17): renderWatchConnect(), renderWatchSync(), watchAgo(), watchAsk(), watchAutoPull(), watchCanNative(), watchExplainBrowser(), watchGranted() (+9 more)

### Community 119 - "TobaDrive"
Cohesion: 0.12
Nodes (17): TobaRacing/TobaDrive/css/drive.css, TobaRacing/TobaDrive/css/drive-base.css, Toba Drive page, Favorite sheet (#favSheet), Minhas correcoes sheet (#fixesSheet), Limit fix map sheet (#fixMapSheet), Limit and radar here sheet (#limitSheet), Navigation bottom panel (#navPanel) (+9 more)

### Community 120 - "auto-map"
Cohesion: 0.15
Nodes (17): amAngle(), amBearing(), amRadarBox(), amRadarCache(), amRadarCheck(), amRadarDirs(), amRadarDraw(), amRadarFits() (+9 more)

### Community 121 - "drive-metrics"
Cohesion: 0.23
Nodes (17): driveAngleDiff(), driveBearing(), driveBuildLimits(), driveDist(), driveFixNear(), driveFixPath(), driveLocateOnRoute(), driveMatchOsm() (+9 more)

### Community 122 - "routine-events"
Cohesion: 0.20
Nodes (12): deleteRoutineEvent(), ensureEventSheet(), eventStartChanged(), findRoutineEvent(), newRoutineEventId(), openEventSheet(), readEventForm(), ROUTINE_EVENT_EMOJI_PICKS (+4 more)

### Community 123 - "routine-plan"
Cohesion: 0.21
Nodes (15): dayPlanAddBlock(), dayPlanPreview(), dayPlanRemoveBlock(), describeOneoffDay(), ensureDayPlanSheet(), findRoutineOneoff(), floatOneoffXp(), openDayPlan() (+7 more)

### Community 125 - "PATCH-NOTES"
Cohesion: 0.15
Nodes (16): garden-book.js (encyclopedia, X-ray), garden.feeds fertilizer log, GARDEN_TROPHIES, Album de trofeus em sanfona, Conquistas / trofeus, Tracking de adubo (garden.feeds), Caixinha d'agua + previsao Open-Meteo, Cemiterio verde (goneWhy) (+8 more)

### Community 127 - "PATCH-NOTES"
Cohesion: 0.14
Nodes (16): Alongamento (type stretch), Km da bike ergometrica (manualKm), Caminhada / Corrida com GPS, Carga do mes, Divisao Health / Fit / Screen (v2.17), Mapa de calor dos musculos, Peso levantado (comparacoes divertidas), Treino do Saitama (+8 more)

### Community 128 - "ScreenReader"
Cohesion: 0.29
Nodes (4): ScreenReader, Day, Done, Session

### Community 129 - "drive"
Cohesion: 0.18
Nodes (16): clearRecent(), drivePlacePin(), drivePlaceRow(), goPlace(), kmFromHere(), onDriveDataReplaced(), onFix(), onGpsError() (+8 more)

### Community 130 - "routine-task-sheet"
Cohesion: 0.21
Nodes (14): addTaskToCalendar(), deleteTask(), ensureTaskSheet(), findRoutineTask(), newRoutineLogId(), openTaskSheet(), readTaskForm(), ROUTINE_EMOJI_PICKS (+6 more)

### Community 133 - "toba-maps"
Cohesion: 0.29
Nodes (14): TOBA_CARTO_STYLES, TOBA_TOMTOM_STYLES, tobaBaseTiles(), tobaCartoTilesUrl(), tobaTomTomCanRoute(), tobaTomTomCountRoute(), tobaTomTomOff(), tobaTomTomOn() (+6 more)

### Community 134 - "health"
Cohesion: 0.14
Nodes (14): assets/portal-sync.js, Toba Fit (no own DB), TOBA_HEALTH_ACTIVE_SESSION, TOBA_HEALTH_DB, Toba Screen (in Routine, data in Health DB), ScreenReader.java (UsageStats), health-core.js (owner TOBA_HEALTH_DB), docs/health.md - Health/Fit/Raio-X/Screen (+6 more)

### Community 135 - "README"
Cohesion: 0.13
Nodes (12): auto-map.js (window.tobaAuto), CarMap / WebMap (3D site map on car), drive-radar.js / tobaRadarMerge, MapRenderer (Mapbox Static Images fallback), Pardal SP radar dataset (ODbL), Install via adb (Play Protect blocks), Gastos automaticos (read purchase notifications), Generate signed APK (Android Studio) (+4 more)

### Community 136 - "gastos"
Cohesion: 0.19
Nodes (15): discardPending(), finishPendingLaunch(), guessPendingParcels(), launchAllPending(), launchPending(), openPendingPurchases(), pendingAlreadySaved(), pendingParcelHtml() (+7 more)

### Community 137 - "relogio"
Cohesion: 0.24
Nodes (15): onHealthDataReplaced(), openWatchIgnored(), renderWatch(), watchClock(), watchCreateEx(), watchDoMerge(), watchExName(), watchFindEx() (+7 more)

### Community 138 - "PATCH-NOTES"
Cohesion: 0.14
Nodes (14): Barra de apps (x_apps), Cloba (persona/copiloto), HRV e Andares fora do Raio-X, Modo jogo do Drive, Nota do Dia do Cloba (calcWatchDayScore), Passos turbinados, Meus widgets, Prontidao do Cloba (readiness) (+6 more)

### Community 139 - "relogio-stress"
Cohesion: 0.34
Nodes (13): renderWatchStressDay(), wstAvg(), wstBreathCard(), wstClobaLines(), wstHero(), wstHoursCard(), wstIsHr(), wstLinks() (+5 more)

### Community 140 - "racing-core"
Cohesion: 0.25
Nodes (9): createEmptyRacingDb(), importRacingBackup(), loadRacingDb(), normalizeRacingDb(), onRacingDataReplaced(), racingDb, resetRacingData(), saveCar() (+1 more)

### Community 141 - "drive"
Cohesion: 0.19
Nodes (14): deleteFav(), doneTimeLine(), ensureMap(), isFavorite(), onMapClick(), pickLight(), renderRoute(), renderStyleBtn() (+6 more)

### Community 142 - "rpg-art"
Cohesion: 0.24
Nodes (12): RPG_BOSS_ART, RPG_GOLD_RAMP, RPG_HERO_BASE, RPG_HERO_COLORS, RPG_HERO_FIXED, RPG_HERO_GEAR, rpgBossSvg(), rpgGoldPalette() (+4 more)

### Community 143 - "toba-player"
Cohesion: 0.23
Nodes (13): calcPlayerStreak(), calcPlayerWorkoutXp(), calcSocialPlayer(), computePlayer(), isPlayerSeasonShown(), playerAddDays(), playerBestSet(), playerDaysBetween() (+5 more)

### Community 144 - "toba-player"
Cohesion: 0.27
Nodes (13): formatPlayerNumber(), getPlayerPrefs(), playerConfetti(), playerOverlayRoot(), playerRandom(), playerVibrate(), playPlayerSound(), rewardsBetween() (+5 more)

### Community 145 - "TobaHealth-Relogio"
Cohesion: 0.15
Nodes (13): Treinos do relógio + Sincronizar (trainingWatch), Raio-X do relógio (TobaHealth-Relogio.html), Histórico do Samsung Health (samsungModal), ⚙️ Relógio: metas, diagnóstico, permissões, Samsung, Dia escolhido do Raio-X (viewWatchMain), Análise da métrica (viewWatchMetric), Hall dos Recordes (viewWatchRecords), Dia do relógio (watchDayModal) (+5 more)

### Community 146 - "kitchen-recipes"
Cohesion: 0.21
Nodes (13): calcKitchenPlayer(), calcKitchenSummary(), kitchenAddDays(), kitchenCookedCount(), kitchenCookedOf(), kitchenDayKcal(), kitchenIceIsFruit(), kitchenIceRecipe() (+5 more)

### Community 147 - "drive"
Cohesion: 0.29
Nodes (13): currentRouteColor(), currentSpeedo(), currentVehicle(), drawCar(), driveAchievementInfo(), driveStatsNow(), nextVehicle(), openStyleSheet() (+5 more)

### Community 148 - "TobaRoutine-Garden"
Cohesion: 0.22
Nodes (13): TobaRoutine-Garden.html (Toba Garden page), Garden Tirar do jardim sheet, Garden Conferi a terra sheet, Garden plant detail sheet (Conferi / Reguei), Garden Adubei (fertilizer) sheet, Garden Cemiterio verde sheet, Garden help sheet (Como o Garden pensa), Garden forecast place sheet (+5 more)

### Community 149 - "portal"
Cohesion: 0.17
Nodes (12): fillBankCardForm(), getBankCardConfig(), obterMetricasReaisTobaBank(), portalPendingInfo(), renderBankCard(), renderKitchenCard(), renderPortalPanels(), renderPortalPending() (+4 more)

### Community 150 - "health-metrics"
Cohesion: 0.27
Nodes (12): calcScreenGoal(), calcScreenNight(), calcScreenTimeline(), calcWatchDayScore(), calcWatchDayScores(), calcWatchKcalGoal(), calcWatchNotaTimeline(), screenDayMinutes() (+4 more)

### Community 151 - "auto-map"
Cohesion: 0.18
Nodes (12): amAngleDiff(), amCamPad(), amCarNow(), amFail(), amFrame(), amJokeShow(), amNative(), amNote() (+4 more)

### Community 152 - "portal"
Cohesion: 0.27
Nodes (11): buildHealthTile(), fillHealthCardForm(), formatDaysAgo(), formatKg(), formatPortalNumber(), isFitMetric(), obterResumoTobaHealth(), renderFitCard() (+3 more)

### Community 153 - "toba-player"
Cohesion: 0.22
Nodes (11): describePlayerWeek(), getPlayerLook(), getPlayerTitles(), isPlayerAchievementHidden(), isPlayerRewardUnlocked(), playerColorStyle(), playerLevelTitle(), renderPlayerAvatar() (+3 more)

### Community 154 - "health"
Cohesion: 0.18
Nodes (11): calcWatchDayScore (Nota do Dia), calcStrengthLift / calcWorkoutLift (kg lifted), Elastico (ELASTIC_BANDS), hall-shared.js (Hall + heatmap), health-metrics.js (pure rules), Treinos em casa (HOME_EXERCISES, HOME_PLANS), Mapa de calor (MUSCLE_SPLITS, MUSCLE_REF_KG), STRENGTH_GROUPS / STRENGTH_EXERCISES catalog (+3 more)

### Community 155 - "PATCH-NOTES"
Cohesion: 0.20
Nodes (11): Android Auto (Toba Auto), App Android (TobaAndroid), Toba Auto frio, Tela de chegada do Auto, Compra parcelada na aprovacao, Compras do cartao pendentes pra aprovar (notifId), Rota junta carro <-> celular, Health Connect (Galaxy Watch) (+3 more)

### Community 156 - "drive-metrics"
Cohesion: 0.24
Nodes (11): driveArrow(), driveCumulative(), driveDecodePolyline(), driveOsrmStepText(), driveRouteFromOsrm(), driveRouteFromTomTom(), driveRouteFromValhalla(), driveStripDot() (+3 more)

### Community 157 - "CLAUDE"
Cohesion: 0.22
Nodes (9): TobaBank/js/bank-metrics.js, calcBankMonthSummary(), getFixedExpensesForMonth() snapshot side effect, Pending purchases from APK (refreshPendingPurchases), Readers outside the owner (3.6), TOBA_BANK_DB, rpg-art.js pixel art, RPG_BOSSES weekly boss (+1 more)

### Community 158 - "android"
Cohesion: 0.20
Nodes (9): Android Auto (Car App Library), AutoStore, DriveSync (shared car/phone route), LimitMatch (speed limit combine), Marcar pra conferir (reports), NavEngine, toba_auto SharedPreferences, driveSmoothLimits() (+1 more)

### Community 159 - "PATCH-NOTES"
Cohesion: 0.31
Nodes (9): Categorias por id (BANK_CATEGORY_GROUPS + migracao), Gastos module, Livre hoje carrega o estouro (carryDebt), Faixa 'pisou na jaca' (recoveryDays), Risquinho do ritmo do orcamento (ritmoHoje/ritmoDiff), calcBankActiveInstallments(), calcBankEffectiveDays(), calcBankMonthSummary() (+1 more)

### Community 160 - "gastos"
Cohesion: 0.27
Nodes (10): editPendingName(), findPendingTwin(), guessExpenseCategory(), morePendingCategories(), pickPendingParcels(), plainText(), renderPendingList(), savePendingName() (+2 more)

### Community 161 - "TobaRoutine-Screen"
Cohesion: 0.20
Nodes (9): Redirecionamento do Toba Screen (TobaHealth-Screen.html), Toba Routine Screen (TobaRoutine-Screen.html), App detail modal #screenAppModal, Screen time body #screenBody, Day navigation #screenDayNav, Meta de tela modal #screenGoalModal, Entenda help modal #screenHelpModal, Toba Screen page container #screenPage (+1 more)

### Community 162 - "auto-map"
Cohesion: 0.31
Nodes (10): amBodyPaint(), amDrawSedan(), amDropShadow(), amGlass(), amGrad(), amRim(), amRound(), amSedanPath() (+2 more)

### Community 163 - "drive"
Cohesion: 0.22
Nodes (10): chip(), driveCompass(), favEmojiPick(), favOpen(), fixRowHtml(), limitHereInfo(), openLimitSheet(), radarHereInfo() (+2 more)

### Community 164 - "toba-common"
Cohesion: 0.44
Nodes (9): escapeHtml(), tobaWheelPicker(), buzz(), goTo(), layout(), makeItem(), onScroll(), paint() (+1 more)

### Community 165 - "sw"
Cohesion: 0.25
Nodes (4): Service worker network-first, PRECACHE, tileFirst(), trimTiles()

### Community 166 - "kitchen-recipes"
Cohesion: 0.25
Nodes (9): kitchenIceIng(), kitchenIceIngMacros(), kitchenIceItemsOf(), kitchenIceMacros(), kitchenIceMilk(), kitchenIceMilkItems(), kitchenIcePintMacros(), kitchenIceSize() (+1 more)

### Community 167 - "auto-map"
Cohesion: 0.33
Nodes (9): amApplyLook(), amApplySkin(), amLight(), amLightByClock(), amPaintRouteTraffic(), amRouteGradient(), amRouteLevels(), amSkin() (+1 more)

### Community 169 - "toba-player"
Cohesion: 0.29
Nodes (8): markPlayerSeasonVisit(), playerLevelInfo(), playerSeasonsOn(), playerXpToNext(), queuePlayerCelebration(), runPlayerCheck(), savePlayerDb(), tobaPlayerCheck()

### Community 170 - "drive"
Cohesion: 0.25
Nodes (8): drive-fixmap.js (Leaflet, never Mapbox), drive-game.js (game mode), drive-map.js (nav.map Mapbox engine), drive-models.js (3D glTF cars), limitFixes corrections, Live traffic (mapbox-traffic-v1), Mapbox GL JS 3.7.0, Overpass OSM radars/fuel

### Community 171 - "health-metrics"
Cohesion: 0.36
Nodes (8): calcBodyWeightOn(), calcElasticLift(), calcExerciseEffort(), calcExerciseLoad(), calcMuscleIntensity(), calcStrengthLift(), calcWorkoutLift(), isElasticPlan()

### Community 172 - "relogio"
Cohesion: 0.39
Nodes (8): renderWatchGone(), watchEnsureDb(), watchGoneApply(), watchGoneDone(), watchGoneKeep(), watchGoneLinked(), watchGoneList(), watchNoteVanished()

### Community 173 - "kitchen-recipes"
Cohesion: 0.29
Nodes (8): kitchenAisle(), kitchenExtrasOf(), kitchenFindIngredientByName(), kitchenNormalizeText(), kitchenShopCatalog(), kitchenShopItem(), kitchenShoppingList(), kitchenShoppingPending()

### Community 174 - "kitchen-recipes"
Cohesion: 0.25
Nodes (8): kitchenFormatAmount(), kitchenFormatNumber(), kitchenIceQtyText(), kitchenTeaAmounts(), kitchenTeaAmountText(), kitchenTeaPartsNumber(), kitchenTeaPartsText(), kitchenTeaShares()

### Community 175 - "auto-map"
Cohesion: 0.29
Nodes (8): amAddLayers(), amAddTraffic(), amApplyCar(), amArrowImage(), amCarImage(), amCarPick(), amEmojiImage(), amLiveDue()

### Community 176 - "health-sync"
Cohesion: 0.33
Nodes (5): Home sincroniza sozinha, hsyncPost(), hsyncRun(), Página invisível de sincronizar (TobaHealth-Sync.html), Marcador screenPage (desliga puxada do screen-core)

### Community 177 - "relogio"
Cohesion: 0.38
Nodes (7): openWatchGoals(), renderWatchGoals(), setWatchGoal(), setWatchWake(), watchDb(), watchGoals(), watchWakeFor()

### Community 178 - "screen-core"
Cohesion: 0.48
Nodes (7): screenAutoPull(), screenCanNative(), screenGranted(), screenPull(), screenReadStatus(), screenSetState(), screenState()

### Community 179 - "kitchen"
Cohesion: 0.33
Nodes (5): TOBA_KITCHEN_DB, chas.js (teas), kitchen-core.js (owner TOBA_KITCHEN_DB), docs/kitchen.md - Toba Kitchen, sorvetes.js (Ninja CREAMi)

### Community 180 - "RouteSnap"
Cohesion: 0.53
Nodes (3): RouteSnap, Hit, Result

### Community 181 - "relogio"
Cohesion: 0.47
Nodes (6): watchKmField(), watchManualKm(), watchManualKmMap(), watchParseKm(), watchSaveManualKm(), watchSetExKm()

### Community 182 - "kitchen-recipes"
Cohesion: 0.33
Nodes (6): kitchenIngredient(), kitchenMatchRecipe(), kitchenMissingText(), kitchenOneMissing(), kitchenRoundQty(), kitchenScaledIngredients()

### Community 183 - "kitchen-recipes"
Cohesion: 0.33
Nodes (6): kitchenTea(), kitchenTeaCustomNames(), kitchenTeaHerb(), kitchenTeaPartInfo(), kitchenTeasByName(), kitchenTeasOf()

### Community 184 - "portal"
Cohesion: 0.60
Nodes (5): applyPortalCards(), moveModule(), renderOrderList(), savePortalCards(), toggleModule()

### Community 185 - "apple-touch-icon"
Cohesion: 0.40
Nodes (5): apple-touch-icon.png (Toba app icon: bold black 'T' on rounded-square blue-to-green gradient over dark background), iOS home screen PWA icon, icon-512.png (Toba PWA app icon, 512px): dark letter T on a rounded square with blue-to-green diagonal gradient, over a near-black background, Toba visual identity (T monogram, blue-green gradient, dark theme), Maskable PWA icon 512px (teal-green gradient rounded square with dark 'T' on near-black background)

### Community 186 - "INSTALAR"
Cohesion: 0.40
Nodes (3): INSTALAR.md (install APK via adb), Battery: unrestricted, Allow restricted settings for notification access

### Community 187 - "NavEngine"
Cohesion: 0.50
Nodes (4): State, ARRIVED, IDLE, NAVIGATING

### Community 188 - "kitchen-recipes"
Cohesion: 0.50
Nodes (4): kitchenIceEatenEvents(), kitchenIceEatenOf(), kitchenIceFreezerOf(), kitchenIcePintsOf()

### Community 189 - "android"
Cohesion: 0.67
Nodes (3): MainActivity, navKeepAlive / NavService, Caminhada/Corrida GPS (sessao-caminhada.js)

## Knowledge Gaps
- **324 isolated node(s):** `Marcador screenPage (desliga puxada do screen-core)`, `Mandar / Colar lista (turismListText / turismParseListText)`, `review (visit comment)`, `Roteiro (turismRouteUrl maps/dir path)`, `Teu mês (fitHubStats)` (+319 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1260 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Treinos & Cargas (TobaFit-Treinos.html)` connect `Páginas e Portal (HTML)` to `Raio-X do Treino`, `Treino em Casa e Elástico`, `Base toba-common e Regras`, `toba-maps`, `Treino Ao Vivo`, `Regras da Rotina`, `Toba RPG Regras`, `TobaHealth-Relogio`, `Conta e Nuvem`, `Caminhada GPS`, `Motor do Relógio`, `Treinos (tela)`, `drive-metrics`, `treino-mes`, `health-metrics`, `toba-player`, `forca`, `sessao-alongamento`, `kitchen-recipes`, `hall`, `racing-metrics`, `hall-shared`, `turism-metrics`, `health-core`, `sessao-saitama`, `android`?**
  _High betweenness centrality (0.211) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `TobaBridge` (e.g. with `.askHealthPermissions()` and `.onCreate()`) actually correct?**
  _`TobaBridge` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Marcador screenPage (desliga puxada do screen-core)`, `Mandar / Colar lista (turismListText / turismParseListText)`, `review (visit comment)` to the rest of the system?**
  _324 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Investimentos e IR` be split into smaller, more focused modules?**
  _Cohesion score 0.05824111822947001 - nodes in this community are weakly interconnected._
- **Why does `Raio-X do relógio (TobaHealth-Relogio.html)` connect `TobaHealth-Relogio` to `relogio-nota`, `Base toba-common e Regras`, `Motor do Relógio`, `Raio-X Visão do Dia`, `Páginas e Portal (HTML)`, `relogio-horas`, `relogio-recordes`, `health-core`, `relogio-passos`, `relogio-stress`, `relogio-samsung`, `screen-core`, `relogio-balanca`, `health-metrics`, `Raio-X Análise`, `Conta e Nuvem`, `relogio-calorias`, `Sono do Relógio`?**
  _High betweenness centrality (0.144) - this node is a cross-community bridge._
- **Should `Raio-X do Treino` be split into smaller, more focused modules?**
  _Cohesion score 0.051756785188302123 - nodes in this community are weakly interconnected._
- **Why does `Toba Drive page` connect `TobaDrive` to `Base toba-common e Regras`, `toba-maps`, `Regras da Rotina`, `Páginas e Portal (HTML)`, `Toba RPG Regras`, `Conta e Nuvem`, `Drive Rota e Banco`, `Drive Correções e Radares`, `drive-metrics`, `drive-fixmap`, `health-metrics`, `drive-models`, `toba-player`, `drive-game`, `kitchen-recipes`, `drive-tools`, `TobaKitchen-Receitas`, `racing-metrics`, `TobaRacing-Combustivel`, `turism-metrics`, `drive-radar`, `drive-map`?**
  _High betweenness centrality (0.112) - this node is a cross-community bridge._