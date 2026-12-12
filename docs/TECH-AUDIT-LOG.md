# Журнал технического аудита BestRP

> Статус: **все 11 критичных и средних пунктов до первого живого прогона ЗАКРЫТЫ и покрыты автотестами (71/71 pass, 585 проверок).**

## 1. Сборщик промпта (`plugin:context` + `plugin:server` + `plugin:models`)
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-server/src/server-service.ts`: `systemMain` теперь читается из `story.meta.systemMain`, а `characterCards` собираются динамически из `worldState.actors` (миры Мастера и импортированные персонажи работают корректно).
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-context/src/compiler.ts`: динамические системные блоки (`semi + state + facts`) объединены в один чистый `system`-блок перед историей (совместимо с Claude и локальными моделями).
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-models/src/model-service.ts`: автоматическая метка `cache_control: { type: 'ephemeral' }` на границе вечного префикса для моделей Claude / Anthropic (в т.ч. через OpenRouter).

## 2. Память и эпистемика (`plugin:memory` + `plugin:db` + `plugin:turn`)
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-turn/src/turn-service.ts`: подключена `plugin:memory` (`recallForTurn`, `buildScenePerspective` для NPC на сцене, периодические Pyre-сводки каждые 6 ходов) + поддержка живого перебива стрима (`[перебито игроком]`).
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-memory/src/memory-service.ts` + `packages/plugin-db/src/db-service.ts`: детерминированный `rowid DESC` в SQLite и единый `buildLatestKnowledgeMap` гарантируют совпадение `holds()` и `buildPerspectiveMemory()` даже при обновлении знания в ту же миллисекунду.
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-memory` + `plugin-turn`: блок `buildScenePerspective` подписывает эпистемические знания присутствующих на сцене NPC (`[СКРЫВАЕТ] / [ПОДОЗРЕВАЕТ] / [ОШИБОЧНО ВЕРИТ]`).
- ⏳ **[На 2-й сезон]** Гибридный векторный поиск (эмбеддинги) поверх FTS5 для кампаний на 500+ ходов.

## 3. Лорбук и Карточки персонажей (`plugin:lorebook` + `plugin:cards` + `plugin:world` + `plugin:server`)
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-world` + `plugin-cards` + `plugin-server`: добавлено событие `add_actor` (только для Режиссёра/импорта); импорт карточки реально заселяет персонажа в мир (`worldState.actors`), создаёт профиль в `plugin:simulation` и сохраняет PNG-портрет в `data/assets/`.
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-lorebook/src/lorebook-service.ts`: `upsertEntry` и `deleteEntry` теперь сначала пишут событие в `events` (двигают `headSeq`), полностью закрывая утечку между ветками.
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-server/src/server-service.ts`: `lorebook.evaluate` теперь сканирует окно из 4 последних сообщений (`scan_depth = 4`) + передаёт `turnNumber`.
- ✅ **[ИСПРАВЛЕНО]** `packages/plugin-cards`: добавлена подстановка макросов `{{char}}` / `{{user}}` и сохранение PNG-портрета (`GET /api/assets/:filename`). *(Формат `.charx` — на 2-й сезон.)*

## 4. Микрополировка из корпуса конкурентов (`25_СПРАВОЧНИК_ФИШЕК.md` [О/Р])
- ✅ **[ИСПРАВЛЕНО]** Сдвиг окна истории блоками по 4 сообщения (§110, Chasm) в `compiler.ts`.
- ✅ **[ИСПРАВЛЕНО]** Жёсткое правило языка на русском в `WORKER_SYSTEM_PROMPT` (§124, Lunar) + чистый русский словарь тем (`контроль над контрабандой в порту` вместо `port_smuggling`) в `plugin:simulation`.
- ✅ **[ИСПРАВЛЕНО]** Лорбук: `scan_depth = 4`, логика `and_all`/`not_all` (§134) и связка `sticky → cooldown` (§131, SillyTavern).
- ✅ **[ИСПРАВЛЕНО]** Компактный повтор при обрезанном JSON (`finish_reason = 'length'`, §17, LAE) в `model-service.ts`.
- ✅ **[ИСПРАВЛЕНО]** Веткобезопасные правки, удаление, перегенерация/свайпы (`‹ 1/N ›`), ответвление с любого хода, перебив стрима, переключатель «Лайт / Живой мир» и авто-открытие браузера при клике на `BestRP.exe`.
- ⏳ **[На 2-й сезон]** Пирамида памяти 4→4→4 (§32), журнал расхождений `DivergenceEntry` (§28), Itemized Prompt diff (§128), шифрование ключей в Keychain ОС (§139).
