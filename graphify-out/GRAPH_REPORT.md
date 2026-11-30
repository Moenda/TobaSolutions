# Graph Report - TobaSolutions  (2026-11-29)

## Corpus Check
- 110 files · ~553,078 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 5019 nodes · 11217 edges · 188 communities (160 shown, 28 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 718 edges (avg confidence: 0.85)
- Token cost: 899,629 input · 0 output

## Community Hubs (Navigation)
- investimento
- treino-raiox
- sessao-casa
- screen
- places
- toba-common
- Android SDK imports
- sessao
- NavEngine
- racing-drive
- portal-views + portal-sync
- pesagem
- portal-widgets
- rpg-batalha
- drive-metrics
- TobaBridge
- amigos
- relogio-analise
- toba-cloud
- sorvetes
- routine-metrics
- health-metrics
- sessao-caminhada
- Android SDK imports (3)
- perfil
- receitas
- portal
- relogio-sono
- relogio-horas
- drive-route
- HealthReader
- kitchen-recipes
- perfil-rpg
- relogio
- treinos
- Android SDK imports (4)
- NavEngine + HomeScreen
- relogio-dia
- TobaStore + Alarms
- toba-social
- agenda
- Patch notes
- treino-mes
- routine
- MapRenderer
- drive-models
- WebMap + MainActivity
- drive
- task
- gastos
- forca
- screen-core
- sessao-alongamento
- auto-map
- toba-player
- Patch notes (2)
- compras
- toba-rpg
- Patch notes (3)
- drive-game
- AutoStore
- Docs android + README
- places-map
- TobaApi
- raxador
- TobaKitchen-Receitas + TobaRoutine-Task
- chas
- TobaRoutine-Index + TobaRoutine-Agenda
- DriveSync
- hall
- semana
- TobaDrive
- MainActivity
- Docs health
- CarMap
- hall-shared
- relogio-calorias
- kitchen-core
- drive (2)
- Guia CLAUDE.md
- perfil-hall
- bank-core
- TobaFit-Treinos
- routine-plan
- turism-metrics
- gastos (2)
- relogio-nota
- relogio (2)
- relogio-recordes
- Maneuvers
- Docs cloud
- health-core
- Patch notes (4)
- calendar
- routine-alerts
- Android SDK imports (6)
- TobaCarSession + Place
- Geo
- LimitMatch
- drive-map
- Docs drive + turism
- routine-task-sheet
- relogio-passos
- relogio (3)
- relogio-samsung
- sessao-saitama
- relogio (4)
- combustivel
- routine-events
- ScreenReader
- relogio-balanca
- drive (3)
- Android SDK imports (7)
- toba-maps
- toba-rpg (2)
- Docs player
- gastos (3)
- TobaHealth-Pesagem
- relogio (5)
- racing-metrics
- auto-map (2)
- drive (4)
- routine-core
- MainActivity (2)
- toba-player (2)
- Docs routine
- drive (5)
- TobaTurism-Places
- rpg-art
- toba-player (3)
- TobaBank-Gastos
- Toba-Perfil
- kitchen-recipes (2)
- auto-map (3)
- Patch notes + bank-metrics
- auto-map (4)
- drive (6)
- turism-core
- toba-player (4)
- Notifier
- TobaHealth-Relogio
- drive-radar
- Android SDK imports (8)
- molde-core
- PurchaseParser
- gastos (4)
- TobaRoutine-Screen
- drive (7)
- drive (8)
- MainActivity (3)
- toba-common (2)
- categorias
- kitchen-recipes (3)
- auto-map (5)
- toba-player (5)
- Docs health (2)
- relogio (6)
- kitchen-recipes (4)
- auto-map (6)
- TobaRacing-Combustivel
- toba-rpg (3)
- Docs kitchen
- Docs player (2)
- sw
- Toba-Amigos
- Voice
- relogio (7)
- auto-map (7)
- auto-map (8)
- modulo
- RouteSnap
- relogio (8)
- kitchen-recipes (5)
- Docs INSTALAR
- treinos-relogio
- apple-touch-icon
- Docs android
- icon-192
- icon-512
- icon-maskable-512
- ic_launcher
- ic_launcher (2)
- Docs README

## God Nodes (most connected - your core abstractions)
1. `NavEngine` - 84 edges
2. `TobaBridge` - 55 edges
3. `Treinos & Cargas (TobaFit-Treinos.html)` - 50 edges
4. `Route` - 48 edges
5. `Portal Toba Solutions (index.html)` - 43 edges
6. `MainActivity` - 42 edges
7. `MapRenderer` - 42 edges
8. `CarMap` - 40 edges
9. `Toba Drive (TobaDrive.html)` - 37 edges
10. `HealthReader` - 33 edges

## Surprising Connections (you probably didn't know these)
- `RPG attributes in stars (rpgRuler)` --conceptually_related_to--> `calcBankMonthSummary()`  [INFERRED]
  docs/player.md → TobaBank/js/bank-metrics.js
- `Portal Toba Solutions (home)` --conceptually_related_to--> `routineToggleOccurrence()`  [INFERRED]
  PATCH-NOTES.md → TobaRoutine/js/routine-task-sheet.js
- `Transito pintando a propria rota` --references--> `amUpdateTrafficArea()`  [INFERRED]
  PATCH-NOTES.md → TobaRacing/TobaDrive/js/auto-map.js
- `computePlayer()` --shares_data_with--> `TOBA_DRIVE_DB`  [INFERRED]
  assets/toba-player.js → PATCH-NOTES.md
- `XP recalculado dos bancos (nunca somado)` --rationale_for--> `computePlayer()`  [EXTRACTED]
  PATCH-NOTES.md → assets/toba-player.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Toba Bank module pages share bank-core.js and TOBA_BANK_DB** — tobabank_tobabank_gastos, tobabank_tobabank_investimento, tobabank_tobabank_raxador, tobabank_js_bank_core [EXTRACTED 1.00]
- **Perfil do jogador recalcula XP/conquistas lendo os bancos dos apps** — assets_toba_player_computeplayer, patch_notes_toba_health_db, patch_notes_toba_routine_db, patch_notes_toba_kitchen_db, patch_notes_toba_drive_db, patch_notes_conquistas [EXTRACTED 1.00]
- **Pipeline do relogio: Health Connect + Samsung SDK -> Raio-X -> TOBA_HEALTH_DB** — patch_notes_health_connect, patch_notes_samsung_health_sdk, patch_notes_raio_x, patch_notes_toba_health_db, patch_notes_toba_android_apk [EXTRACTED 1.00]
- **Stack de mapas/rotas do Toba Drive e Android Auto** — patch_notes_toba_drive, patch_notes_android_auto, patch_notes_tomtom, patch_notes_mapbox, patch_notes_pardal_radares, patch_notes_drive_sync [EXTRACTED 1.00]
- **Per-app DB core pattern (load, normalize, lock, tobaStoreDb save)** — tobabank_js_bank_core_loaddatabase, tobahealth_js_health_core_normalizehealthdb, claude_isdbloaded, docs_health_ishealthdbloaded, claude_tobastoredb, docs_ideias_futuro_tobacreatestore [INFERRED 0.85]
- **Player XP computed from all app databases** — docs_player_computeplayer, patch_notes_toba_health_db, patch_notes_toba_routine_db, docs_kitchen_player, docs_racing_calcracingsegments, patch_notes_toba_drive_db [INFERRED 0.80]
- **Car <-> phone shared navigation** — docs_android_drivesync, docs_android_carmap, docs_android_auto_map, docs_drive_auto_trips, docs_android_tobabridge [EXTRACTED 1.00]
- **Páginas que carregam o toba-player com todos os *-metrics antes** — index, toba_amigos, toba_perfil, tobafit_tobafit_treinos, assets_toba_player, assets_toba_rpg [EXTRACTED 1.00]
- **Páginas que usam o TOBA_HEALTH_DB via health-core.js** — tobahealth_tobahealth_index, tobahealth_tobahealth_pesagem, tobahealth_tobahealth_relogio, tobahealth_tobahealth_sync, tobafit_tobafit_index, tobafit_tobafit_treinos, tobahealth_js_health_core [EXTRACTED 1.00]
- **Páginas antigas que só redirecionam (v2.17)** — tobahealth_tobahealth_screen, tobahealth_tobahealth_treinos, tobaroutine_tobaroutine_screen, tobafit_tobafit_treinos [EXTRACTED 1.00]
- **Cross-app metrics loaded before toba-player for XP** — assets_toba_player, assets_toba_rpg, tobahealth_js_health_metrics, tobaroutine_js_routine_metrics, tobakitchen_js_kitchen_recipes, tobaracing_js_racing_metrics, tobaturism_js_turism_metrics, tobaracing_tobadrive_js_drive_metrics [EXTRACTED 1.00]
- **Toba Drive map engine stack** — assets_toba_maps, tobaracing_tobadrive_js_drive_radar, tobaracing_tobadrive_js_drive_models, tobaracing_tobadrive_js_drive_map, tobaracing_tobadrive_js_auto_map [INFERRED 0.85]
- **Toba Routine hub modules** — tobaroutine_tobaroutine_index, tobaroutine_tobaroutine_rotina, tobaroutine_tobaroutine_task, tobaroutine_tobaroutine_agenda, tobaroutine_tobaroutine_screen [EXTRACTED 1.00]

## Communities (188 total, 28 thin omitted)

### Community 0 - "investimento"
Cohesion: 0.05
Nodes (105): Chart.js 4.4.7 (jsdelivr), addMonthsIso(), applyFinishedListState(), baseChartOptions(), calcFinishIrPreview(), calcMonthlyYields(), changeChartMode(), changeChartPeriod() (+97 more)

### Community 1 - "treino-raiox"
Cohesion: 0.05
Nodes (95): decodeWalkTrackSafe(), renderWorkoutRaioX(), trx, TRX_CMP_WORDS, TRX_FAMILY, TRX_FAMILY_NAME, TRX_HELP, TRX_LOAD_GUESS (+87 more)

### Community 2 - "sessao-casa"
Cohesion: 0.05
Nodes (81): describeHomeLive(), ELASTIC_DEFAULT_ORDER, elasticAtLevel(), elasticBandLabel(), elasticChip(), elasticCycleIntro(), elasticDayHint(), elasticKg() (+73 more)

### Community 3 - "screen"
Cohesion: 0.08
Nodes (77): onHealthDataReplaced(), openScreenGoal(), renderScrApp(), renderScreen(), renderScreenConnect(), renderScreenDayNav(), renderScreenGoal(), renderScreenSyncLine() (+69 more)

### Community 4 - "places"
Cohesion: 0.06
Nodes (81): addReviewChip(), applyParsed(), backToLists(), chipHtml(), cycleListEmoji(), deleteList(), deletePlace(), drawPlace() (+73 more)

### Community 5 - "toba-common"
Cohesion: 0.04
Nodes (54): Template rules (script order, data-click, showPageMessage), closeDataModal(), closeTobaModal(), ensureTobaSettings(), ensureTobaShell(), getCurrentMonthKey(), initTobaDecimalMasks(), openDataModal() (+46 more)

### Community 6 - "Android SDK imports"
Cohesion: 0.05
Nodes (9): FavScreen, PreviewScreen, NavEngine.RoutesCallback, DefaultLifecycleObserver, RecentScreen, ReportScreen, DefaultLifecycleObserver, SearchScreen (+1 more)

### Community 7 - "sessao"
Cohesion: 0.06
Nodes (74): buildLiveWorkoutExercises(), clampLiveKg(), clampLiveReps(), destroyLiveWheels(), discardLiveSession(), dropLiveSession(), endLiveRest(), finishLiveSession() (+66 more)

### Community 8 - "NavEngine"
Cohesion: 0.06
Nodes (9): NavEngine, RoutesCallback, NavigationManagerCallback, State, ARRIVED, IDLE, NAVIGATING, Route (+1 more)

### Community 9 - "racing-drive"
Cohesion: 0.06
Nodes (66): createEmptyRacingDb(), importRacingBackup(), loadRacingDb(), normalizeRacingDb(), onRacingDataReplaced(), racingDb, resetRacingData(), saveCar() (+58 more)

### Community 10 - "portal-views + portal-sync"
Cohesion: 0.06
Nodes (66): psync, psyncAfter(), psyncAuto(), psyncCanPull(), psyncEl(), psyncHide(), psyncManual(), psyncNative() (+58 more)

### Community 11 - "pesagem"
Cohesion: 0.06
Nodes (60): buildRulerHTML(), buildTrendVerdict(), calcTrend(), chartTitleFor(), closeMetricCompare(), collectMetricPoints(), COMPARE_PERIODS, compareState (+52 more)

### Community 13 - "portal-widgets"
Cohesion: 0.06
Nodes (48): renderPortalWidgets(), WG_APP_ORDER, WG_APPS, WG_BAR_SIZE_NAMES, WG_BODY, WG_CLOBA_LINES, WG_DEFAULT, WG_KINDS (+40 more)

### Community 14 - "rpg-batalha"
Cohesion: 0.08
Nodes (57): RPG_BOSS_MOVES, RPG_BOSS_ULT, RPG_BT, RPG_BT_BASS, RPG_BT_LEAD, RPG_CHEST_CLOSED, RPG_CHEST_OPEN, RPG_CHEST_PAL (+49 more)

### Community 15 - "drive-metrics"
Cohesion: 0.06
Nodes (44): calcDrivePlayer(), calcDriveSummary(), DRIVE_ARROWS, DRIVE_COPILOT_LINES, DRIVE_OSRM_SIDE, DRIVE_ROUTE_COLORS, DRIVE_SPEEDOS, DRIVE_TOMTOM_TYPES (+36 more)

### Community 17 - "amigos"
Cohesion: 0.09
Nodes (56): AM, AM_DUEL_MODULES, AM_HELP, AM_TIER_ICON, AM_TIER_ORDER, amAccept(), amAchList(), amAddSubmit() (+48 more)

### Community 18 - "relogio-analise"
Cohesion: 0.08
Nodes (50): openWatchMetric(), renderWatchMetric(), renderWatchMetricDay(), WATCH_METRICS, WATCH_MONTHS_LONG, WATCH_MONTHS_SHORT, WATCH_PERIODS, WATCH_WEEKDAYS (+42 more)

### Community 19 - "toba-cloud"
Cohesion: 0.10
Nodes (55): ensureTobaCloudUi(), TOBA_CLOUD, TOBA_CLOUD_ASK, TOBA_CLOUD_KEY_SET, TOBA_CLOUD_KEYS, TOBA_FIREBASE_CONFIG, tobaCloudAddPassword(), tobaCloudAgo() (+47 more)

### Community 20 - "sorvetes"
Cohesion: 0.08
Nodes (51): editIce(), ICE_PRESETS, ICE_PROBLEMS, iceBookTicker(), iceCard(), iceDefaultQty(), iceDensity(), iceDensityQuip() (+43 more)

### Community 21 - "routine-metrics"
Cohesion: 0.10
Nodes (52): Cobrancas zoeiras da rotina (notificacoes), calcRoutineDayAgenda(), calcRoutineDayLoad(), calcRoutinePlayer(), calcRoutineSummary(), calcRoutineTaskStreak(), calcRoutineToday(), calcRoutineTodayList() (+44 more)

### Community 22 - "health-metrics"
Cohesion: 0.07
Nodes (49): BODYWEIGHT_FIELDS, buildHomeSteps(), buildStretchSteps(), calcBodyWeightOn(), calcElasticLift(), calcExerciseEffort(), calcExerciseLoad(), calcHomeMuscleItems() (+41 more)

### Community 23 - "sessao-caminhada"
Cohesion: 0.08
Nodes (48): decodeWalkPolyline(), decodeWalkTrack(), encodeWalkPolyline(), encodeWalkTrack(), estimateWalkKcal(), fillWalkForm(), formatWalkPace(), getWalkChips() (+40 more)

### Community 24 - "Android SDK imports (3)"
Cohesion: 0.05
Nodes (5): OutcomeReceiver<List<AggregateRecordsGroupedByPeriodResponse<T>>, HealthConnectException>, OutcomeReceiver<List<AggregateRecordsGroupedByDurationResponse<T>>, HealthConnectException>, OutcomeReceiver<AggregateRecordsResponse<T>, HealthConnectException>, OutcomeReceiver<ReadRecordsResponse<T>, HealthConnectException>, OutcomeReceiver<AggregateRecordsResponse<Length>, HealthConnectException>

### Community 25 - "perfil"
Cohesion: 0.07
Nodes (47): equipReward(), fillProfileSettings(), formatProfileDate(), hideProfileHow(), openAchievement(), openCustomize(), openSeason(), PLAYER_EVENT_KINDS (+39 more)

### Community 26 - "receitas"
Cohesion: 0.10
Nodes (52): addToPlan(), clearPantry(), cookedNow(), cookGoto(), cookNext(), cookPrev(), cookTick(), cookTimerLeft() (+44 more)

### Community 27 - "portal"
Cohesion: 0.08
Nodes (48): applyPortalCards(), BANK_CARD_DEFAULTS, buildHealthTile(), buildRoutineTile(), fillBankCardForm(), fillHealthCardForm(), fillRoutineCardForm(), formatDaysAgo() (+40 more)

### Community 28 - "relogio-sono"
Cohesion: 0.11
Nodes (48): renderWatchSleepDay(), watchSleepAfterRender(), watchSleepBarTap(), watchSleepMini(), watchSleepPeriodExtras(), watchSleepScrub(), watchSleepStackChart(), WSL_HELP (+40 more)

### Community 29 - "relogio-horas"
Cohesion: 0.08
Nodes (39): WX_WEEKDAYS, WX_WEEKDAYS_LONG, wxAnyHours(), wxArr(), wxAvg(), wxBlocked(), wxBreath, wxBreathClose() (+31 more)

### Community 30 - "drive-route"
Cohesion: 0.09
Nodes (44): createEmptyDriveDb(), driveAddTrip(), driveDb, driveImportAutoReports(), driveImportAutoTrips(), driveNewId(), driveNum(), driveRememberRecent() (+36 more)

### Community 31 - "HealthReader"
Cohesion: 0.14
Nodes (3): HealthReader, Done, WorkoutReader

### Community 32 - "kitchen-recipes"
Cohesion: 0.06
Nodes (39): KITCHEN_AISLES, KITCHEN_AUTHORS, KITCHEN_ICE_EMOJIS, KITCHEN_ICE_INGS, KITCHEN_ICE_KINDS, KITCHEN_ICE_MILK, KITCHEN_ICE_MIXINS, KITCHEN_ICE_PROGRAMS (+31 more)

### Community 33 - "perfil-rpg"
Cohesion: 0.10
Nodes (46): closeRpg(), openRpg(), renderProfileRpgButton(), renderRpg(), renderRpgBoss(), renderRpgDiary(), renderRpgFicha(), renderRpgMochila() (+38 more)

### Community 34 - "relogio"
Cohesion: 0.06
Nodes (39): openWatchDiag(), WATCH_DECIMAL_FIELDS, WATCH_DEFAULT_GOALS, WATCH_EX_FAMILY, WATCH_EX_FIELDS, WATCH_EXERCISE_NAMES, WATCH_FAMILY, WATCH_GROUP_LABELS (+31 more)

### Community 35 - "treinos"
Cohesion: 0.09
Nodes (44): closeWorkoutModal(), closeWorkoutView(), deleteWorkout(), editWorkout(), formatWorkoutDate(), formatWorkoutMonth(), getMonday(), getWorkoutLifetimeStats() (+36 more)

### Community 37 - "NavEngine + HomeScreen"
Cohesion: 0.07
Nodes (6): HomeScreen, DefaultLifecycleObserver, Listener, RouteCallback, RoutesCallback, NavEngine.RouteCallback

### Community 38 - "relogio-dia"
Cohesion: 0.10
Nodes (42): openWatchHelp(), renderWatchBody(), renderWatchCloba(), renderWatchDayNav(), renderWatchSleep(), renderWatchToday(), renderWatchTrend(), renderWatchWeek() (+34 more)

### Community 39 - "TobaStore + Alarms"
Cohesion: 0.12
Nodes (3): Alarms, PurchaseListener, TobaStore

### Community 40 - "toba-social"
Cohesion: 0.13
Nodes (37): SOCIAL_CAT_SECTION, SOCIAL_SECTIONS, SOCIAL_STATS, socialAccept(), socialAddByUsername(), socialAt(), socialBuildVitrine(), socialCleanUsername() (+29 more)

### Community 41 - "agenda"
Cohesion: 0.10
Nodes (36): AGENDA_HOUR_PX, AGENDA_MIN_EVENT, AGENDA_TASK_STATUS, agendaClock(), agendaDayName(), agendaFreeGaps(), agendaLayoutEvents(), agendaMonday() (+28 more)

### Community 42 - "Patch notes"
Cohesion: 0.07
Nodes (32): Toba Drive, Racing hub Na estrada (racing-drive.js), Toba no Android Auto, Carangos 3D (drive-models), CARTO basemaps (chave), Cloba (persona zoeira do app), Cloba copiloto (piadas na voz), Cloba fantasma (amigo de exemplo) (+24 more)

### Community 43 - "treino-mes"
Cohesion: 0.15
Nodes (37): renderLoadMonthPage(), renderRepsMonthPage(), TMES_CATS, TMES_DAY_LONG, TMES_STATUS, tmesAddDays(), tmesCatOf(), tmesChartHtml() (+29 more)

### Community 44 - "routine"
Cohesion: 0.11
Nodes (36): activeRoutineTasks(), addSuggestions(), describeRoutineDay(), describeRoutineWhen(), doSituational(), enableRoutineNotify(), endRoutineSwipe(), fillRoutineSettings() (+28 more)

### Community 46 - "drive-models"
Cohesion: 0.14
Nodes (36): DM_BLACK, DM_GLASS, DM_HEAD, DM_TAIL, DM_TIRE, DM_WHITE, dmBoth(), dmBox() (+28 more)

### Community 47 - "WebMap + MainActivity"
Cohesion: 0.09
Nodes (4): WebViewClient, WebMap, WebViewClient, Host

### Community 48 - "drive"
Cohesion: 0.09
Nodes (27): cancelFavMode(), clearAllFixes(), clearLimitFix(), clearRadarFix(), delFix(), DRIVE_ARRIVE_JOKES, DRIVE_COMPASS, DRIVE_FAV_EMOJIS (+19 more)

### Community 49 - "task"
Cohesion: 0.12
Nodes (33): activeOneoffs(), addManualSession(), deleteOneoff(), fillOneoffTime(), finishOneoff(), guessOneoff(), ONEOFF_CHUNKS, ONEOFF_EMOJI_PICKS (+25 more)

### Community 50 - "gastos"
Cohesion: 0.07
Nodes (19): AUTO_CATEGORY_HINTS, getEffectiveDaysInMonth(), historyCategoryFilter, nativePending, openExpenseModal(), openGastosSettings(), openSobraHelp(), PENDING_PARCEL_CHOICES (+11 more)

### Community 51 - "forca"
Cohesion: 0.14
Nodes (29): deleteStrengthRoutine(), describeBestSet(), describeExerciseLoad(), describeStrengthSets(), getBestStrengthSet(), getExerciseLoad(), getLastStrengthSets(), getStrengthChips() (+21 more)

### Community 52 - "screen-core"
Cohesion: 0.12
Nodes (31): SCREEN_ANDROID_CATS, SCREEN_CATS, SCREEN_GOALS, SCREEN_KINDS, SCREEN_LIMITS, SCREEN_PKG_HINTS, screenAddDays(), screenAppInfo() (+23 more)

### Community 53 - "sessao-alongamento"
Cohesion: 0.13
Nodes (27): describeStretchLive(), estimateStretchKcal(), normalizeStretchLive(), readStretchPrefs(), renderStretchDone(), renderStretchLive(), renderStretchWorkoutDetail(), saveStretchLive() (+19 more)

### Community 54 - "auto-map"
Cohesion: 0.08
Nodes (30): am, AM_CAR_KIND, AM_CAR_ROUTE_COLORS, AM_CARDINAL, AM_HUNDREDS, AM_JAM_COLORS, AM_JOKES, AM_LANE_ANG (+22 more)

### Community 55 - "toba-player"
Cohesion: 0.07
Nodes (25): buildPlayerAchievements(), buildPlayerCrowdAchievements(), createEmptyPlayerDb(), loadPlayerDb(), normalizePlayerDb(), PLAYER_ACHIEVEMENT_CATS, PLAYER_ACHIEVEMENTS, PLAYER_AVATARS (+17 more)

### Community 56 - "Patch notes (2)"
Cohesion: 0.09
Nodes (31): CARTO basemaps (TURISM_CARTO_KEY), Portal index.html, portal-widgets.js (Meus widgets), Barra de apps (widget x_apps), Tarefa que expira (carryOver), Chas (blends por partes), Configurador de cards, Deixar pra la uma atrasada (skipped) (+23 more)

### Community 57 - "compras"
Cohesion: 0.14
Nodes (30): addExtra(), addOther(), clearBoughtExtras(), copyShopping(), extraForItem(), findExtra(), isItemChecked(), KITCHEN_AISLE_HINTS (+22 more)

### Community 58 - "toba-rpg"
Cohesion: 0.08
Nodes (25): RPG_ACHIEVEMENTS, RPG_ATTRS, RPG_BOSSES, RPG_CLASSES, RPG_DROP_ODDS, RPG_GOLD_HOW, RPG_ITEM, RPG_ITEMS (+17 more)

### Community 59 - "Patch notes (3)"
Cohesion: 0.09
Nodes (30): Alongamento 10/20 min, Caminhada/Corrida ao vivo com GPS, Carga do mes semana a semana, Comparador de trofeus estilo PS5 + Duelo, Conta Toba (Firebase, local primeiro), CLAUDE.md dividido em docs/, Regras do Firestore (firebase/firestore.rules), Hall dos Herois (+22 more)

### Community 60 - "drive-game"
Cohesion: 0.12
Nodes (23): drawTripCard(), game, gameApplyLimits(), gameApplyView(), gameBubble(), gameEffectiveStyle(), gameFirmLimit(), gameFollowHeading() (+15 more)

### Community 62 - "Docs android + README"
Cohesion: 0.09
Nodes (26): Pending purchases from Android notifications, TOBA_NATIVE bridge, Android Auto (br.com.toba.auto, Car App Library), auto-map.js (TobaDrive-Auto.html), CarMap / WebMap (3D map in car), docs/android.md - APK + Android Auto, drive-radar.js (Pardal radars), DriveSync (shared route car <-> phone) (+18 more)

### Community 63 - "places-map"
Cohesion: 0.15
Nodes (25): drawPlacesMap(), loadTurismLeaflet(), mapFindAll(), mapPinPlace(), mapToggleStyle(), onPlacesMapClick(), placesMap, renderPlacesMap() (+17 more)

### Community 64 - "TobaApi"
Cohesion: 0.18
Nodes (3): TobaApi, HttpError, RoadInfo

### Community 65 - "raxador"
Cohesion: 0.12
Nodes (23): createSplitterGroup(), currentShareMembers, currentShares, deleteSplitterExpenseFromModal(), deleteSplitterGroup(), onBankDataSaved(), openSplitterExpenseModal(), openSplitterGroupView() (+15 more)

### Community 66 - "TobaKitchen-Receitas + TobaRoutine-Task"
Cohesion: 0.08
Nodes (27): Toba Kitchen Receitas (TobaKitchen-Receitas.html), Cook ingredients sheet #cookIngredientsSheet, Ice ingredient labels sheet #iceLabelsSheet, Montar meu pote sheet #iceSheet, Por na semana sheet #planSheet, Player page script prerequisites (cross-app metrics + toba-rpg before toba-player), Tea blend editor sheet #teaSheet, Livro de receitas view #viewBook (+19 more)

### Community 67 - "chas"
Cohesion: 0.16
Nodes (24): addTeaOther(), editTea(), newTea(), openTea(), openTeaSheet(), renderTea(), renderTeaBook(), renderTeaSheet() (+16 more)

### Community 68 - "TobaRoutine-Index + TobaRoutine-Agenda"
Cohesion: 0.10
Nodes (24): TobaMolde-Index.html (molde hub), TobaMolde-Modulo.html (molde module), Toba Routine Agenda (TobaRoutine-Agenda.html), All-day events #agendaAllDay, 24h agenda grid #agendaGrid, Day/Week tabs #agendaTabs, Untimed items #agendaUntimed, Meu dia fixo settings entry #tobaSettingsExtra (+16 more)

### Community 69 - "DriveSync"
Cohesion: 0.13
Nodes (3): DriveSync, Car, Phone

### Community 70 - "hall"
Cohesion: 0.16
Nodes (22): compareBadge(), compareRatio(), eqCard(), eqChallenge(), eqCompareRow(), eqSamePointNote(), eqSummary(), formatMonthName() (+14 more)

### Community 71 - "semana"
Cohesion: 0.19
Nodes (22): addEntry(), copyLastWeek(), entryDone(), findEntry(), KITCHEN_WEEK_NAMES, mealOrder(), onKitchenDataReplaced(), openEntry() (+14 more)

### Community 72 - "TobaDrive"
Cohesion: 0.08
Nodes (25): Toba Drive (TobaDrive.html), Toba Drive Android Auto map (TobaDrive-Auto.html), ETA panel #amEta, Android Auto HUD #amHud, Lanes indicator #amLanes, Car screen map #amMap, Radar alert #amRadar, Current road label #amRoad (+17 more)

### Community 75 - "Docs health"
Cohesion: 0.11
Nodes (20): portal-sync.js (home pulls watch/screen), ScreenReader.java (usage stats), toba_drive_active (resume trip), navKeepAlive / NavService (screen off), calcStrengthLift / calcWorkoutLift, docs/health.md - Health, Fit, Raio-X, Screen, Elastico plans, Treinos em casa (type home) (+12 more)

### Community 77 - "hall-shared"
Cohesion: 0.13
Nodes (18): calcMuscleHeat(), calcWorkoutMuscleWork(), CARDIO_MUSCLES, describeMuscleHeat(), describeMuscleTap(), formatHallKg(), formatWorkoutNumber(), getCardioKm() (+10 more)

### Community 78 - "relogio-calorias"
Cohesion: 0.25
Nodes (22): renderWatchKcalDay(), WCA_FOODS, WCA_M, wcaClobaLines(), wcaDayTiles(), wcaFoodCard(), wcaFoodLine(), wcaGoal() (+14 more)

### Community 79 - "kitchen-core"
Cohesion: 0.14
Nodes (18): createEmptyKitchenDb(), importKitchenBackup(), kitchenDb, kitchenMarkCooked(), kitchenNewId(), kitchenUndoCooked(), loadKitchenDb(), normalizeKitchenDb() (+10 more)

### Community 80 - "drive (2)"
Cohesion: 0.13
Nodes (23): arrive(), arriveHere(), chooseOnMap(), clearActiveTrip(), closeActiveTrip(), driveArriveJoke(), driveAutoShare(), driveFollowAuto() (+15 more)

### Community 81 - "Guia CLAUDE.md"
Cohesion: 0.11
Nodes (14): Copy and fill steps (rename, DB key, PRECACHE, portal card), _molde-app/README.md - New app template, PORTAL_APP_STATS entry, Chart.js 4.4.7, Data change checklist (3.8), CLAUDE.md - Toba Solutions guide, _molde-app template, Out-of-owner readers (portal cards) (+6 more)

### Community 82 - "perfil-hall"
Cohesion: 0.21
Nodes (19): animateHall(), HALL_PAGES, hallBar(), hallCount(), hallFoodPick(), hallFormat(), hallHero(), hallReducedMotion() (+11 more)

### Community 83 - "bank-core"
Cohesion: 0.11
Nodes (14): Bank category ids (BANK_CATEGORY_GROUPS), localStorage keys registry (3.2), Categorias novas do Gastos (ids curtos), TOBA_BANK_DB, BANK_CATEGORIES, BANK_CATEGORY_GROUPS, BANK_CATEGORY_MIGRATION, db (+6 more)

### Community 84 - "TobaFit-Treinos"
Cohesion: 0.09
Nodes (22): Treinos & Cargas (TobaFit-Treinos.html), Tipo de carga (exerciseLoadModal), Ajuda treino em casa (homeHelpModal), Adicionar exercício (liveExerciseModal), Finalizar treino (liveFinishModal), Iniciar treino (liveStartModal), Manual do boneco (muscleHelpModal), ⚙️ Lembretes e relógio do Treinos (+14 more)

### Community 85 - "routine-plan"
Cohesion: 0.15
Nodes (20): dayPlanAddBlock(), dayPlanPreview(), dayPlanRemoveBlock(), describeOneoffDay(), ensureDayPlanSheet(), findRoutineOneoff(), floatOneoffXp(), openDayPlan() (+12 more)

### Community 86 - "turism-metrics"
Cohesion: 0.12
Nodes (15): calcTurismPlayer(), calcTurismSummary(), TURISM_AGAIN, TURISM_KIND_GROUPS, TURISM_KINDS, TURISM_RATINGS, TURISM_TAGS, TURISM_VALUES (+7 more)

### Community 87 - "gastos (2)"
Cohesion: 0.15
Nodes (21): filterExpenseCategory(), filterHistoryCategory(), getActiveInstallmentsForMonth(), getFixedExpensesForMonth(), getFixedTotalForMonth(), installmentItemHtml(), onBankDataSaved(), refreshHistoryMonth() (+13 more)

### Community 88 - "relogio-nota"
Cohesion: 0.21
Nodes (19): renderWatchNotaDay(), WND_PARTS, WND_ZONES, wndCache, wndCompare(), wndCompareHtml(), wndFmtVal(), wndGrade() (+11 more)

### Community 89 - "relogio (2)"
Cohesion: 0.16
Nodes (21): openWatchDay(), renderWatchList(), watchAddDays(), watchAvgBefore(), watchDay(), watchDayLabel(), watchDayRow(), watchDec() (+13 more)

### Community 90 - "relogio-recordes"
Cohesion: 0.17
Nodes (17): openWatchRecords(), renderWatchRecords(), WATCH_MEDALS, WATCH_REC_SCOPES, WATCH_RECORDS, watchRec, watchRecAgo(), watchRecBlocks() (+9 more)

### Community 92 - "Docs cloud"
Cohesion: 0.12
Nodes (16): General portal backup (exportAllData/importAllData), restoreAllEntries (all-or-nothing restore), TOBA_CLOUD_KEYS, docs/cloud.md - Cloud account + friends, Duelo por modulo (AM_DUEL_MODULES), Firestore layout users/{uid} + chunks + versions, Friendship (friends/requests), Cloba fantasma (fake friend) (+8 more)

### Community 93 - "health-core"
Cohesion: 0.16
Nodes (18): metricsOrder (stored per user), TOBA_HEALTH_DB, clearHealthData(), createEmptyHealthDb(), DEFAULT_METRIC_DIGITS, DEFAULT_METRICS_ORDER, DEFAULT_WEIGHT_FORMAT, HEALTH_METRIC_TYPES (+10 more)

### Community 94 - "Patch notes (4)"
Cohesion: 0.12
Nodes (18): tobaPlayerCheck celebrations, Album de trofeus em sanfona por app, Batalha do Loot semanal, Boss da semana, Boss dourado e Boss RGB (fichas), Conquistas / trofeus, Gambiarra gourmet (receita faltando 1 ingrediente), Mochila RPG (30 itens) (+10 more)

### Community 95 - "calendar"
Cohesion: 0.23
Nodes (18): bindCalendarSwipe(), calendarAddMonths(), calendarEventMeta(), calendarMonthLabel(), calendarMonthStep(), calendarShortDate(), calendarState, calendarToday() (+10 more)

### Community 96 - "routine-alerts"
Cohesion: 0.15
Nodes (17): buildRoutineAlerts(), ROUTINE_AGENDA_URL, ROUTINE_DONE_LINES, ROUTINE_EVENT_LINES, ROUTINE_NAG_LINES, ROUTINE_NAG_STEPS, ROUTINE_NAG_TITLES, ROUTINE_PAGE_URL (+9 more)

### Community 98 - "TobaCarSession + Place"
Cohesion: 0.16
Nodes (4): Place, TobaCarAppService, TobaCarSession, DefaultLifecycleObserver

### Community 100 - "LimitMatch"
Cohesion: 0.19
Nodes (4): LimitMatch, Fix, Osm, Way

### Community 101 - "drive-map"
Cohesion: 0.14
Nodes (14): DRIVE_BEAM_LOOKS, DRIVE_LIGHTS, DRIVE_RT_LEVEL, DRIVE_RT_NAME, DRIVE_TRAFFIC_CITY_WIDTH, DRIVE_TRAFFIC_COLORS, DRIVE_TRAFFIC_WIDTH, driveCreateMap() (+6 more)

### Community 102 - "Docs drive + turism"
Cohesion: 0.14
Nodes (17): TobaApi (keys read from toba-maps.js), docs/drive.md - Toba Drive, drive-map.js nav.map (Mapbox GL 3.7.0), Modo jogo (drive-game.js), Personalizar (DRIVE_VEHICLES, DRIVE_SPEEDOS), Destinations from Toba Places (read only), TomTom routing (toba-maps.js), Live traffic (mapbox-traffic-v1 + TomTom) (+9 more)

### Community 103 - "routine-task-sheet"
Cohesion: 0.18
Nodes (16): Agenda 24h (Routine), addTaskToCalendar(), deleteTask(), ensureTaskSheet(), findRoutineTask(), newRoutineLogId(), openTaskSheet(), readTaskForm() (+8 more)

### Community 104 - "relogio-passos"
Cohesion: 0.27
Nodes (17): renderWatchStepsDay(), WPS_DAYS, WPS_DAYS_LONG, wpsAvg(), wpsClobaLines(), wpsHero(), wpsMonday(), wpsMonth() (+9 more)

### Community 105 - "relogio (3)"
Cohesion: 0.24
Nodes (18): renderWatchInbox(), watchAutoCreateRobots(), watchAutoMerge(), watchAutoMergePending(), watchCandidates(), watchCreateWorkout(), watchDays(), watchExIsAuto() (+10 more)

### Community 106 - "relogio-samsung"
Cohesion: 0.24
Nodes (17): openSamsungImport(), renderSamsungPicked(), SAMSUNG_EX_TYPES, SAMSUNG_FILES, samsungApply(), samsungCol(), samsungCsvRows(), samsungDayOf() (+9 more)

### Community 107 - "sessao-saitama"
Cohesion: 0.16
Nodes (13): clampSaitamaCount(), describeSaitamaLive(), finishSaitamaLiveSession(), formatSaitamaLiveTime(), getSaitamaLiveTotal(), normalizeSaitamaLive(), renderSaitamaLive(), SAITAMA_LIVE_FIELDS (+5 more)

### Community 108 - "relogio (4)"
Cohesion: 0.23
Nodes (17): renderWatchConnect(), renderWatchSync(), watchAgo(), watchAsk(), watchAutoPull(), watchCanNative(), watchExplainBrowser(), watchGranted() (+9 more)

### Community 109 - "combustivel"
Cohesion: 0.23
Nodes (16): deleteFueling(), fuelNeighbors(), fuelShortDate(), onFuelCalcInput(), onRacingDataReplaced(), openFuelSheet(), readFuelNumber(), renderFuelChart() (+8 more)

### Community 110 - "routine-events"
Cohesion: 0.20
Nodes (12): deleteRoutineEvent(), ensureEventSheet(), eventStartChanged(), findRoutineEvent(), newRoutineEventId(), openEventSheet(), readEventForm(), ROUTINE_EVENT_EMOJI_PICKS (+4 more)

### Community 111 - "ScreenReader"
Cohesion: 0.29
Nodes (4): ScreenReader, Day, Done, Session

### Community 112 - "relogio-balanca"
Cohesion: 0.27
Nodes (15): renderWatchScale(), scaleTotal(), WATCH_SCALE_TILES, watchBasalSource(), watchHealthBmrOf(), watchPickBasalSource(), watchScaleBasalPicker(), watchScaleBmrAt() (+7 more)

### Community 113 - "drive (3)"
Cohesion: 0.18
Nodes (16): clearRecent(), drivePlacePin(), drivePlaceRow(), goPlace(), kmFromHere(), onDriveDataReplaced(), onFix(), onGpsError() (+8 more)

### Community 115 - "toba-maps"
Cohesion: 0.29
Nodes (14): TOBA_CARTO_STYLES, TOBA_TOMTOM_STYLES, tobaBaseTiles(), tobaCartoTilesUrl(), tobaTomTomCanRoute(), tobaTomTomCountRoute(), tobaTomTomOff(), tobaTomTomOn() (+6 more)

### Community 116 - "toba-rpg (2)"
Cohesion: 0.22
Nodes (15): calcRpg(), calcRpgPlayer(), rpgAttrLevel(), rpgAttrNeed(), rpgCanUseItem(), rpgClassOf(), rpgGoldenWeeks(), rpgInventory() (+7 more)

### Community 117 - "Docs player"
Cohesion: 0.18
Nodes (13): driveFuelEstimate (reads TOBA_RACING_DB), PLAYER_ACHIEVEMENTS (ids never change), Album de conquistas (perfil.js), computePlayer(), docs/player.md - Player profile, Rewards (avatars, frames, colors, bgs), PLAYER_SEASONS (world festivals), calcPlayerStreak (days + weekly goal) (+5 more)

### Community 118 - "gastos (3)"
Cohesion: 0.19
Nodes (15): discardPending(), finishPendingLaunch(), guessPendingParcels(), launchAllPending(), launchPending(), openPendingPurchases(), pendingAlreadySaved(), pendingParcelHtml() (+7 more)

### Community 119 - "TobaHealth-Pesagem"
Cohesion: 0.13
Nodes (12): Hub do Toba Fit (TobaFit-Index.html), Teu mês (fitHubStats), Hub do Toba Health (TobaHealth-Index.html), Pesagem & Bioimpedância (TobaHealth-Pesagem.html), Visor da balança (formatPickerModal), Plano de ação da métrica (metricAdviceModal), Seu perfil (profileModal), Métricas da balança (scaleConfigModal) (+4 more)

### Community 120 - "relogio (5)"
Cohesion: 0.24
Nodes (15): onHealthDataReplaced(), openWatchIgnored(), renderWatch(), watchClock(), watchCreateEx(), watchDoMerge(), watchExName(), watchFindEx() (+7 more)

### Community 121 - "racing-metrics"
Cohesion: 0.27
Nodes (10): calcRacingAverage(), calcRacingPlayer(), calcRacingSegments(), calcRacingSummary(), formatRacingLiters(), formatRacingPrice(), RACING_FUELS, racingIsIso() (+2 more)

### Community 122 - "auto-map (2)"
Cohesion: 0.16
Nodes (15): amAngle(), amBearing(), amRadarBox(), amRadarCache(), amRadarCheck(), amRadarDirs(), amRadarDraw(), amRadarFits() (+7 more)

### Community 123 - "drive (4)"
Cohesion: 0.25
Nodes (15): currentRouteColor(), currentSpeedo(), currentVehicle(), drawCar(), drawRoute(), driveAchievementInfo(), driveStatsNow(), nextVehicle() (+7 more)

### Community 124 - "routine-core"
Cohesion: 0.24
Nodes (13): createEmptyRoutineDb(), importRoutineBackup(), loadRoutineDb(), normalizeRoutineDayPlan(), normalizeRoutineDb(), normalizeRoutineEvents(), normalizeRoutineOneoffs(), onRoutineDataReplaced() (+5 more)

### Community 126 - "toba-player (2)"
Cohesion: 0.21
Nodes (14): calcPlayerStreak(), calcPlayerWorkoutXp(), calcSocialPlayer(), computePlayer(), isPlayerSeasonShown(), playerAddDays(), playerBestSet(), playerDaysBetween() (+6 more)

### Community 127 - "Docs routine"
Cohesion: 0.23
Nodes (14): Agenda (calcRoutineDayAgenda), buildRoutineAlerts (routine-alerts.js), carryOver (overdue vs expire), calcRoutineDayLoad / suggestRoutineOneoff, docs/routine.md - Toba Routine, isRoutineTaskDue, Calendar events, routineAbsorbNativeDone (APK Feito queue) (+6 more)

### Community 128 - "drive (5)"
Cohesion: 0.19
Nodes (14): deleteFav(), doneTimeLine(), ensureMap(), isFavorite(), onMapClick(), pickLight(), renderRoute(), renderStyleBtn() (+6 more)

### Community 129 - "TobaTurism-Places"
Cohesion: 0.14
Nodes (14): Toba Places list sheet #placesSheet, Toba Tourism Hub, Modulos do Tourism (Toba Places, Toba Travel SOON), Seu passaporte, renderTurismHub (script inline), Toba Places (TobaTurism-Places.html), Paste shared list sheet #importSheet, Places list pane #listPane (+6 more)

### Community 130 - "rpg-art"
Cohesion: 0.24
Nodes (12): RPG_BOSS_ART, RPG_GOLD_RAMP, RPG_HERO_BASE, RPG_HERO_COLORS, RPG_HERO_FIXED, RPG_HERO_GEAR, rpgBossSvg(), rpgGoldPalette() (+4 more)

### Community 131 - "toba-player (3)"
Cohesion: 0.27
Nodes (13): formatPlayerNumber(), getPlayerPrefs(), playerConfetti(), playerOverlayRoot(), playerRandom(), playerVibrate(), playPlayerSound(), rewardsBetween() (+5 more)

### Community 132 - "TobaBank-Gastos"
Cohesion: 0.15
Nodes (13): Faixa de compras pendentes (portalPending), TobaBank Gastos page, editFixedModal (Gasto fixo), editInstallmentModal, Hero card: sobra prevista + ritmo do orcamento, modalSobra (Como calculamos a sobra), Pending purchases card (compras lidas pelo app Android), purchaseLogModal (O que o Toba leu) (+5 more)

### Community 133 - "Toba-Perfil"
Cohesion: 0.15
Nodes (13): Perfil do jogador (Toba-Perfil.html), Conquista (achModal), Conquistas (pfAchievements), Personalizar (pfCustomView), Hall dos Heróis (pfHall), Item do Hall (pfHallView), Perfil principal (pfMainView), Toba RPG (pfRpgView) (+5 more)

### Community 134 - "kitchen-recipes (2)"
Cohesion: 0.21
Nodes (13): calcKitchenPlayer(), calcKitchenSummary(), kitchenAddDays(), kitchenCookedCount(), kitchenCookedOf(), kitchenDayKcal(), kitchenIceIsFruit(), kitchenIceRecipe() (+5 more)

### Community 135 - "auto-map (3)"
Cohesion: 0.24
Nodes (13): amAddLayers(), amApplyLook(), amApplySkin(), amArrowImage(), amCarGlow(), amEmojiImage(), amLight(), amLightByClock() (+5 more)

### Community 136 - "Patch notes + bank-metrics"
Cohesion: 0.26
Nodes (9): Compras do cartao pendentes pra aprovar, Gastos (Bank), Gastos automaticos pelas notificacoes, Faixa pisou na jaca, Risquinho do ritmo do orcamento, calcBankActiveInstallments(), calcBankEffectiveDays(), calcBankMonthSummary() (+1 more)

### Community 137 - "auto-map (4)"
Cohesion: 0.21
Nodes (12): amAddCarModel(), amAngleDiff(), amApplyCar(), amCamPad(), amCarNow(), amCarPick(), amCarScale(), amFrame() (+4 more)

### Community 138 - "drive (6)"
Cohesion: 0.24
Nodes (12): openReport(), renderReports(), renderReportSheet(), reportDismiss(), reportDone(), reportFind(), reportKindLabel(), reportLimit() (+4 more)

### Community 139 - "turism-core"
Cohesion: 0.29
Nodes (8): createEmptyTurismDb(), importTurismBackup(), loadTurismDb(), normalizeTurismDb(), onTurismDataReplaced(), resetTurismData(), saveTurismDb(), turismDb

### Community 140 - "toba-player (4)"
Cohesion: 0.22
Nodes (11): describePlayerWeek(), getPlayerLook(), getPlayerTitles(), isPlayerAchievementHidden(), isPlayerRewardUnlocked(), playerColorStyle(), playerLevelTitle(), renderPlayerAvatar() (+3 more)

### Community 142 - "TobaHealth-Relogio"
Cohesion: 0.18
Nodes (11): Raio-X do relógio (TobaHealth-Relogio.html), Histórico do Samsung Health (samsungModal), ⚙️ Relógio: metas, diagnóstico, permissões, Samsung, Análise da métrica (viewWatchMetric), Hall dos Recordes (viewWatchRecords), Dia do relógio (watchDayModal), Diagnóstico do relógio (watchDiagModal), Metas do relógio (watchGoalsModal) (+3 more)

### Community 143 - "drive-radar"
Cohesion: 0.27
Nodes (8): TOBA_RADAR_SP_BOX, tobaRadarAngle(), tobaRadarDirOk(), tobaRadarDist(), tobaRadarMerge(), tobaRadarPardal(), tobaRadarPardalStored(), tobaRadarParseCsv()

### Community 146 - "molde-core"
Cohesion: 0.38
Nodes (8): createEmptyMoldeDb(), importMoldeBackup(), loadMoldeDb(), moldeDb, normalizeMoldeDb(), onMoldeDataReplaced(), resetMoldeData(), saveMoldeDb()

### Community 148 - "gastos (4)"
Cohesion: 0.27
Nodes (10): editPendingName(), findPendingTwin(), guessExpenseCategory(), morePendingCategories(), pickPendingParcels(), plainText(), renderPendingList(), savePendingName() (+2 more)

### Community 149 - "TobaRoutine-Screen"
Cohesion: 0.20
Nodes (9): Redirecionamento do Toba Screen (TobaHealth-Screen.html), Toba Routine Screen (TobaRoutine-Screen.html), App detail modal #screenAppModal, Screen time body #screenBody, Day navigation #screenDayNav, Meta de tela modal #screenGoalModal, Entenda help modal #screenHelpModal, Toba Screen page container #screenPage (+1 more)

### Community 150 - "drive (7)"
Cohesion: 0.22
Nodes (10): checkTraffic(), driveEtaFactorNow(), navSnap(), navTick(), navTimeLeft(), renderArriveBtn(), renderNav(), reroute() (+2 more)

### Community 151 - "drive (8)"
Cohesion: 0.22
Nodes (10): chip(), driveCompass(), favEmojiPick(), favOpen(), fixRowHtml(), limitHereInfo(), openLimitSheet(), radarHereInfo() (+2 more)

### Community 153 - "toba-common (2)"
Cohesion: 0.44
Nodes (9): escapeHtml(), tobaWheelPicker(), buzz(), goTo(), layout(), makeItem(), onScroll(), paint() (+1 more)

### Community 154 - "categorias"
Cohesion: 0.33
Nodes (8): buildCategoryPicker(), openCategoryPicker(), openCategoryPickerFor(), pickCategory(), setCategoryField(), showCategoryPicker(), saveExpense(), expenseModal (Novo gasto / parcelado)

### Community 155 - "kitchen-recipes (3)"
Cohesion: 0.25
Nodes (9): kitchenIceIng(), kitchenIceIngMacros(), kitchenIceItemsOf(), kitchenIceMacros(), kitchenIceMilk(), kitchenIceMilkItems(), kitchenIcePintMacros(), kitchenIceSize() (+1 more)

### Community 156 - "auto-map (5)"
Cohesion: 0.36
Nodes (9): amCorridorRings(), amEmpty(), amLine(), amSetAlts(), amSetRouteData(), amShowOverview(), amTrafficLines(), amUpdateTrafficArea() (+1 more)

### Community 157 - "toba-player (5)"
Cohesion: 0.29
Nodes (8): markPlayerSeasonVisit(), playerLevelInfo(), playerSeasonsOn(), playerXpToNext(), queuePlayerCelebration(), runPlayerCheck(), savePlayerDb(), tobaPlayerCheck()

### Community 158 - "Docs health (2)"
Cohesion: 0.25
Nodes (8): Nota do Dia (calcWatchDayScore), Visao do dia (relogio-dia.js), Raio-X page (TobaHealth-Relogio.html), Hall dos Recordes (relogio-recordes.js), Balanca no Raio-X (relogio-balanca.js), Sono turbinado (relogio-sono.js), Passos turbinados (relogio-passos.js), weighIns (date with time)

### Community 159 - "relogio (6)"
Cohesion: 0.39
Nodes (8): renderWatchGone(), watchEnsureDb(), watchGoneApply(), watchGoneDone(), watchGoneKeep(), watchGoneLinked(), watchGoneList(), watchNoteVanished()

### Community 160 - "kitchen-recipes (4)"
Cohesion: 0.29
Nodes (8): kitchenAisle(), kitchenExtrasOf(), kitchenFindIngredientByName(), kitchenNormalizeText(), kitchenShopCatalog(), kitchenShopItem(), kitchenShoppingList(), kitchenShoppingPending()

### Community 161 - "auto-map (6)"
Cohesion: 0.25
Nodes (8): amIcon(), amLaneHtml(), amPlaceRoad(), amRenderBar(), amRenderHud(), amUpdateTrim(), hud(), progress()

### Community 162 - "TobaRacing-Combustivel"
Cohesion: 0.25
Nodes (8): Toba Racing Combustivel (TobaRacing-Combustivel.html), Fuel chart #fuelChartBox, Ethanol vs gasoline #fuelEthanol, How km/l is measured sheet #fuelHelpSheet, Last tank km/l hero #fuelHero, Fuelings list #fuelList, Fueling form sheet #fuelSheet, Fuel stats #fuelStats

### Community 163 - "toba-rpg (3)"
Cohesion: 0.38
Nodes (7): rpgBossSetup(), rpgBossValue(), rpgBossWeek(), rpgDaysBetween(), rpgGoldSetup(), rpgRgbSetup(), rpgRound()

### Community 164 - "Docs kitchen"
Cohesion: 0.48
Nodes (7): docs/kitchen.md - Toba Kitchen, Sorvetes Ninja CREAMi (sorvetes.js), Leite em po mode (iceMilk), calcKitchenPlayer (kt-* achievements), Shopping list (kitchenShoppingList, compras.js), Chas (chas.js, teas blends), TOBA_KITCHEN_DB

### Community 165 - "Docs player (2)"
Cohesion: 0.29
Nodes (6): Pixel art in code (rpg-art.js), RPG attributes in stars (rpgRuler), Boss da semana (RPG_BOSSES), Mochila e Batalha do Loot (rpg-batalha.js), Golden / RGB boss tickets, Toba RPG (calcRpg, read only)

### Community 166 - "sw"
Cohesion: 0.33
Nodes (3): PRECACHE, tileFirst(), trimTiles()

### Community 167 - "Toba-Amigos"
Cohesion: 0.29
Nodes (7): Toba dos amigos (Toba-Amigos.html), Troféu do amigo (amAchModal), Adicionar amigo (amAddModal), Toba de um amigo + comparador (amFriendView), Ajuda dos amigos (amHelpModal), Lista de amigos e pedidos (amMainView), Compartilhar meu Toba (amShareModal)

### Community 169 - "relogio (7)"
Cohesion: 0.38
Nodes (7): openWatchGoals(), renderWatchGoals(), setWatchGoal(), setWatchWake(), watchDb(), watchGoals(), watchWakeFor()

### Community 170 - "auto-map (7)"
Cohesion: 0.29
Nodes (7): amAddTraffic(), amHeadDiff(), amLiveDue(), amLiveSegments(), amLocalXY(), amMatchLiveTraffic(), amSegDist()

### Community 171 - "auto-map (8)"
Cohesion: 0.33
Nodes (7): amApplySpeedo(), amDist(), amPrepRoute(), amRenderSpeed(), amSameDest(), amSpeedCount(), route()

### Community 172 - "modulo"
Cohesion: 0.53
Nodes (4): deleteItem(), onMoldeDataReplaced(), renderItems(), saveItem()

### Community 173 - "RouteSnap"
Cohesion: 0.53
Nodes (3): RouteSnap, Hit, Result

### Community 174 - "relogio (8)"
Cohesion: 0.47
Nodes (6): watchKmField(), watchManualKm(), watchManualKmMap(), watchParseKm(), watchSaveManualKm(), watchSetExKm()

### Community 175 - "kitchen-recipes (5)"
Cohesion: 0.33
Nodes (6): kitchenIngredient(), kitchenMatchRecipe(), kitchenMissingText(), kitchenOneMissing(), kitchenRoundQty(), kitchenScaledIngredients()

### Community 176 - "Docs INSTALAR"
Cohesion: 0.40
Nodes (3): INSTALAR.md (install APK via adb), Battery: unrestricted, Allow restricted settings for notification access

### Community 177 - "treinos-relogio"
Cohesion: 0.70
Nodes (4): renderTrainingWatch(), trainingWatchPendingCount(), trainingWatchSync(), watchPageRefresh()

### Community 178 - "apple-touch-icon"
Cohesion: 0.67
Nodes (3): apple-touch-icon.png (Toba app icon: bold black 'T' on rounded-square blue-to-green gradient over dark background), iOS home screen PWA icon, Toba visual identity (T monogram, blue-green gradient, dark theme)

## Knowledge Gaps
- **260 isolated node(s):** `cofrinhoHelpModal`, `editFundNameModal`, `finishedActionPopup (ativo finalizado)`, `investActionPopup (Saldo, Aporte, Retirar, Extrato)`, `irHelpModal (tabela regressiva do IR)` (+255 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1114 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Treinos & Cargas (TobaFit-Treinos.html)` connect `TobaFit-Treinos` to `treino-raiox`, `sessao-casa`, `toba-common`, `Toba-Perfil`, `sessao`, `drive-metrics`, `toba-cloud`, `routine-metrics`, `health-metrics`, `sessao-caminhada`, `kitchen-recipes`, `relogio`, `treinos`, `treino-mes`, `treinos-relogio`, `forca`, `sessao-alongamento`, `toba-player`, `toba-rpg`, `TobaRoutine-Index + TobaRoutine-Agenda`, `hall`, `hall-shared`, `turism-metrics`, `health-core`, `sessao-saitama`, `toba-maps`, `TobaHealth-Pesagem`, `racing-metrics`?**
  _High betweenness centrality (0.180) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `TobaBridge` (e.g. with `.askHealthPermissions()` and `.onCreate()`) actually correct?**
  _`TobaBridge` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `cofrinhoHelpModal`, `editFundNameModal`, `finishedActionPopup (ativo finalizado)` to the rest of the system?**
  _260 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `investimento` be split into smaller, more focused modules?**
  _Cohesion score 0.05157493942540672 - nodes in this community are weakly interconnected._
- **Why does `Raio-X do relógio (TobaHealth-Relogio.html)` connect `TobaHealth-Relogio` to `toba-common`, `relogio-analise`, `toba-cloud`, `health-metrics`, `relogio-sono`, `relogio-horas`, `relogio`, `relogio-dia`, `screen-core`, `TobaRoutine-Index + TobaRoutine-Agenda`, `relogio-calorias`, `TobaFit-Treinos`, `relogio-nota`, `relogio-recordes`, `health-core`, `relogio-passos`, `relogio-samsung`, `relogio-balanca`, `TobaHealth-Pesagem`?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._
- **Should `treino-raiox` be split into smaller, more focused modules?**
  _Cohesion score 0.051756785188302123 - nodes in this community are weakly interconnected._
- **Why does `Portal Toba Solutions (index.html)` connect `portal-views + portal-sync` to `TobaTurism-Places`, `TobaBank-Gastos`, `toba-common`, `Toba-Perfil`, `Patch notes + bank-metrics`, `racing-drive`, `portal-widgets`, `drive-metrics`, `toba-cloud`, `routine-metrics`, `health-metrics`, `portal`, `kitchen-recipes`, `Toba-Amigos`, `toba-social`, `toba-player`, `toba-rpg`, `TobaRoutine-Index + TobaRoutine-Agenda`, `hall-shared`, `kitchen-core`, `bank-core`, `turism-metrics`, `routine-alerts`, `TobaHealth-Pesagem`, `racing-metrics`?**
  _High betweenness centrality (0.087) - this node is a cross-community bridge._