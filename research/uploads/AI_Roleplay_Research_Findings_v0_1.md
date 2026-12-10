# AI Roleplay / AI Character / Agentic World — Research Findings v0.1

**Дата исследования:** 9 декабря 2026 г.  
**Основа:** `ai_roleplay_market_inventory_v0_3 (2).md` и `ai_roleplay_frontends_dossier_v0_5(1).md`.  
**Тип документа:** исследовательское дополнение к инвентаризации, не shortlist и не проектная архитектура.

---

## Как читать этот документ

Здесь собраны наиболее содержательные находки из проектов и направлений, уже перечисленных в исходной инвентаризации. Приоритет отдавался первичным источникам: официальной документации, README, спецификациям, релизам, статьям и исследовательским публикациям.

Используются следующие обозначения:

- **Документировано разработчиком** — функция описана в официальной документации или репозитории. Это не означает, что она прошла независимое тестирование.
- **Исследовательская публикация** — результат или метод описан в научной статье; его нельзя автоматически считать production-ready продуктом.
- **Коммерческий закрытый продукт** — важен как пользовательский или продуктовый референс; наличие открытого API или права на интеграцию не предполагается.
- **Нужно испытать** — по документации нельзя установить качество, надёжность, скорость или поведение в длительной кампании.

Документ не является полным аудитом всех строк исходного реестра. Это первый подробный проход по наиболее насыщенным техническим, исследовательским и рыночным находкам. Остальные записи сохраняются в исходном реестре и перечислены в отдельном backlog.

# 1. RP-фронтенды и клиенты

## 1.1 SillyTavern

**Тип:** self-hosted RP frontend, расширяемая оболочка над локальными и hosted LLM.  
**Источники:** [официальная документация](https://docs.sillytavern.app/), [релизы](https://github.com/SillyTavern/SillyTavern/releases), [World Info](https://docs.sillytavern.app/usage/core-concepts/worldinfo/).

Документированные возможности:

- Character Cards, personas, prompt overrides, macros и различные пути сборки prompt для completion/chat-completion API.
- World Info / Lorebooks с keyword/regex-активацией, рекурсией, AND/OR/NOT matching, приоритетами, inclusion groups, вероятностной активацией, cooldown/sticky behaviour и настраиваемой позицией вставки.
- Group chat с ручным выбором или стратегиями автоматического выбора участника.
- Chat Vectorization для поиска по старым сообщениям; Data Bank / RAG для прикреплённых документов и файлов.
- STscript, клиентские расширения и серверные Node.js-плагины.

**Важные ограничения, прямо отражённые в документации:**

- World Info добавляет текст в prompt, но не обеспечивает фактического соблюдения правила моделью.
- Group chat использует общую историю сообщений и переключение активной карточки; это не равнозначно независимым процессам NPC с отдельными приватными воспоминаниями и знаниями.
- RAG и Chat Vectorization являются механизмами извлечения контекста, а не гарантией непротиворечивой долговременной памяти.
- Серверные плагины не изолированы как недоверенный код и могут получать широкий доступ к файловой системе.

**Событие безопасности:** релиз 1.19.1 от 19 ноября 2026 исправлял обработку `<style>`-блоков в сообщениях/creator notes, которая могла позволить скриптам из карточки, импортированного чата или ответа модели исполняться в приложении; также исправлялись импорты CharX/BYAF и backup/delete endpoints. Это следует учитывать при оценке импорта карточек, чатов и сторонних расширений.

**Источники:** [SillyTavern releases](https://github.com/SillyTavern/SillyTavern/releases), [World Info documentation](https://docs.sillytavern.app/usage/core-concepts/worldinfo/).

## 1.2 RisuAI

**Тип:** cross-platform character/RP client и plugin platform.  
**Источники:** [GitHub](https://github.com/kwaroran/Risuai), [plugin API](https://github.com/kwaroran/Risuai/blob/main/plugins.md), [Character Card V3 proposal](https://github.com/kwaroran/character-card-spec-v3).

Документация и исходный код указывают на:

- разные AI providers, group chats, emotion images, translation, TTS, chat assets, Lorebook, prompt configuration, scripts/regex;
- HypaMemory V2/V3 и SupaMemory;
- plugin metadata и API versioning;
- регистрацию custom AI providers;
- регистрацию MCP modules/tools;
- interceptors для outgoing request body;
- доступ к database и character/chat APIs;
- permission requests для операций вроде database writes, request logs и DOM/replacer/inlay capabilities.

**HypaMemory V3:** исходный код описывает выделенный token budget, пропорции для свежих summaries и похожих/извлечённых summaries, разбиение summary text на chunks, embedding и retrieval выбранных фрагментов в prompt. Это более развитый механизм, чем одно общее summary, но он не равнозначен реляционной модели мира с авторитетным состоянием предметов, NPC и локаций.

**Character Card V3:** спецификация разработчика по-прежнему обозначена как proposal; в чек-листе остаются approval/finalization/living-standard этапы. Поэтому CCv3 следует считать развивающимся форматом, а не завершённым универсальным стандартом.

**Источники:** [RisuAI](https://github.com/kwaroran/Risuai), [plugins.md](https://github.com/kwaroran/Risuai/blob/main/plugins.md), [CCv3](https://github.com/kwaroran/character-card-spec-v3).

## 1.3 Agnai / Agnaistic

**Тип:** multi-user / multi-bot character chat, self-hosted и hosted варианты.  
**Источник:** [официальный репозиторий](https://github.com/agnaistic/agnai).

В README перечислены:

- несколько пользователей и несколько ботов в group conversation;
- multi-tenancy, authentication, пользовательские настройки AI provider и generation presets;
- несколько форматов персонажей/persona;
- memory/lore books, character generation и image generation через сторонние сервисы;
- optional pipeline с long-term memory и embedding Wikipedia/PDF;
- MongoDB/Redis как необязательная инфраструктура для некоторых режимов; без MongoDB доступен guest-only mode с browser local storage.

**Исследовательская ценность:** многопользовательская модель, распределение настроек провайдера по пользователям и совместные multi-bot сценарии. В отличие от одиночного RP-клиента, здесь важно проверять ownership истории, privacy boundaries между игроками, общие и личные воспоминания, backup/export и scheduling нескольких персонажей.

**Источник:** [Agnai README](https://github.com/agnaistic/agnai).

## 1.4 Otaku

**Тип:** local-first story-first RP / creative-writing frontend с фоновыми агентами.  
**Источники:** [GitHub](https://github.com/enclavum/otaku), [сайт и демо](https://otaku.sh/).

Документированные механизмы:

- первые 20 и последние 150 сообщений по умолчанию остаются в prompt verbatim; промежуточная история разбивается на сцены и заменяется scene summaries;
- character recognition извлекает персонажей, появившихся в истории без карточек;
- каждому персонажу формируется собственный journal о том, что он видел и пережил;
- Supervisor запускается после каждого хода и обновляет short-term story state: место, время, персонажи, которые пришли/ушли, и другие заданные параметры;
- Extractor запускается после 5 минут idle, создаёт long-term scene summaries и извлекает новых персонажей;
- можно выбрать отдельную модель для вспомогательных агентов;
- `/context` показывает фактический состав prompt и расход токенов;
- доступны fork истории, chapters и редактирование summaries.

Данные хранятся в SQLite. README описывает ежедневные snapshots с хранением последних семи, optional encryption at rest и sealed provider API keys. Проект не имеет нативного аналога Lorebooks/World Info; lorebook можно импортировать в system message.

**Ограничение для дальнейшего исследования:** README описывает поведение агента, но не доказывает корректность и полноту его извлечений. Требуют испытания веточное поведение журналов, редактирование ранних сообщений, конфликт фактов и качество памяти в многосессионной истории.

**Источники:** [Otaku README](https://github.com/enclavum/otaku/blob/main/README.md), [repository](https://github.com/enclavum/otaku).

## 1.5 Pyre

**Тип:** local-first RP-клиент, mobile-first, BYOK, без центрального chat database.  
**Источники:** [GitHub](https://github.com/devemberteam-ops/Pyre), [Changelog](https://github.com/devemberteam-ops/Pyre/blob/main/CHANGELOG.md).

Документированные функции версии 1.2:

- групповые чаты, Party Mode и roster пользовательских personas;
- Character/Scenario/Persona/Lorebook Creator с review-before-save;
- ветвление и Checkpoints, описанные как главы, содержащие только свой интервал истории;
- Live Sheet для текущего состояния сцены и Script для будущего направления сюжета;
- import SillyTavern backup ZIP, включая cards, World Info, presets, regex scripts и chat logs, с исключением secrets.json;
- импорт Swipes как message variants;
- локальное хранение и синхронизация между устройствами.

Changelog 1.2.0 от 7 июля 2026 описывает конкретные исправления целостности данных: checkpoint теперь привязывается к правильной ветке, Live Sheet не должен стирать locked facts/manual edits, manual и automatic updates не должны сталкиваться и дублировать записи, а sync conflict resolution становится устойчивым. В 1.1 описано обнаружение конфликтующих правок одного чата на двух устройствах вместо silent last-writer-wins.

**Источники:** [Pyre README](https://github.com/devemberteam-ops/Pyre), [Changelog 1.2.0](https://github.com/devemberteam-ops/Pyre/blob/main/CHANGELOG.md).

## 1.6 TavernAI 2, CatCup-Tavern и ChungusHub

### TavernAI 2

В исходном dossier описан режим MultiChat: отдельные истории для персонажей, групп и локаций; virtual chat объединяет выбранные исходные чаты в encounter view; после encounter независимые timelines могут продолжиться. Это интересный интерфейс для частичного знания и отдельных жизней NPC. При этом проектная документация не делает это автоматически полноценным world scheduler. Исходный публичный код/лицензия приложения в прошлой проверке не были однозначно установлены.

Источники из dossier: [tavernai.net](https://tavernai.net/), [GitHub](https://github.com/TavernAI/TavernAI), [docs](https://docs.tavernai.net/).

### CatCup-Tavern

В документации early access 0.4.0 режимы разделены на Chat, Story и Game. Game Mode использует declarative `.catcup` package (manifest, state, tools, views, content, media), а модель возвращает action blocks, которые проходят валидацию и транзакционно применяются к сохранению. При ошибке в action block описано отклонение всего блока. Ограничения ранней версии: неполный pack authoring/rollback, отсутствие общего vector-memory, ограниченная поддержка group chat, нет загрузки STscript/расширений как таковых.

Источник: [CatCup-Tavern](https://github.com/BerryUIKI/CatCup-Tavern).

### ChungusHub

Делает branch tree и Story Map заметными элементами интерфейса; ветку можно пометить как canonical. Описаны branch-aware summaries и local-first editing. Это важный UX-референс для story graph, но merge semantics и откат памяти/состояния требуют отдельной технической проверки.

Источник: [ChungusHub](https://github.com/patcireamo/ChungusHub).

## 1.7 DeepSeek Harness, DSH Tavern и dsh-NextTavern

### DeepSeek Harness

**Тип:** plugin-composition agent runtime.  
**Источники:** [GitHub](https://github.com/deepseek-ai/deepseek-harness), [architecture](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md), [sessions](https://deepseek-harness.github.io/deepseek-harness/en/reference/subsystems/session).

Документированные primitives:

- agent lifecycle: create, resume, steer/follow-up, inject context, cancel, await idle;
- durable sessions, turns/steps и event hooks;
- инструментальный lifecycle с pre-execution policy/permissions, dispatch и post-execution result handling;
- расширяемые model adapters, tool registries, sessions, prompt assembly, sandbox/permissions, subagents и UI;
- fork at turn boundary;
- append-only event-sourced session log: LLM message history выводится из журнала событий, а не является независимым источником истины.

Это runtime для работы агентов и их сессий, не готовая база фактического состояния RPG-мира. Inventory, location, schedules и знания NPC требуют отдельных доменных данных и валидации.

### DSH Tavern

README описывает совместимость с экосистемой SillyTavern: cards, World Info, presets, regex, MVU и Tavern Helper scripts. Отдельно описаны staged operations: foreground model пишет сцену, другие задачи вычисляют state/variables и candidate actions; ошибки можно повторять на уровне подзадачи. В README также присутствуют developer claims о latency/cache, которые нельзя считать независимо подтверждённым benchmark.

Источник: [DSH Tavern](https://github.com/flizzywine/dsh-tavern).

### dsh-NextTavern

Документированы:

- MVU-style structured updates для атрибутов, предметов и отношений;
- восстановление состояния на branch checkpoints;
- background analysis jobs, добавляющие результаты как searchable story material;
- keyword/semantic/hybrid retrieval по исходной прозе;
- необязательные character-agent clusters с независимым контекстом;
- отдельная маршрутизация моделей под narrative writing, memory, card processing, state и maintenance;
- evidence gate для извлечения карточек из длинного текста.

Его memory model разделена на четыре компонента: неизменяемые character/world/author constraints; hard-cut recent text window; director notes с source hashes и branch anchors; on-demand retrieval исходных фрагментов. Для embedding index используется recipe fingerprint; при смене модели/параметров индекс помечается stale. В архитектуре предусмотрена защита от delayed background jobs старой ветки, которые могли бы записать результат в новую ветку.

Система находится в release-candidate стадии по материалам v0.3.0-rc.2 от 25 ноября 2026; ARM64 real-device validation Android была помечена как незавершённая. Описанные возможности — проектная документация, не независимый тест.

Источник: [dsh-NextTavern README](https://github.com/a86582751/dsh-nexttavern/blob/main/README.en.md), [architecture](https://github.com/a86582751/dsh-nexttavern/blob/main/ARCHITECTURE.md), [releases](https://github.com/a86582751/dsh-nexttavern/releases).

# 2. Memory systems и память персонажей

## 2.1 Smart Memory (SillyTavern extension)

**Источник:** [официальный репозиторий](https://github.com/senjinthedragon/Smart-Memory).

Документация описывает несколько раздельных уровней:

- State Ledger — текущие состояния персонажей, объектов, мест;
- Perspectives & Secrets — per-character knowledge blocks;
- Arcs — открытые сюжетные линии;
- Session — события текущей сессии;
- Scenes — контекст прошлых сцен;
- Long-term facts;
- Short-term rolling narrative summary;
- Canon — стабильная история персонажа;
- Profiles — snapshots состояния.

Особенно содержательная часть — модель perspective/secret. Она различает то, что персонаж знает, подозревает, ошибочно считает правдой, не знает или скрывает. Присутствуют entity registry, pairwise relationship memory, события, связи сущностей, backfill, редактирование/слияние memory entries, graph view и continuity checks.

При превышении token budget записи приоритизируются по постоянству, важности, давности recall, частоте использования и confidence, что запись всё ещё правдива.

**Ограничения, описанные разработчиком:** правка старого сообщения не регенерирует автоматически извлечённую память; часть long-term memory разделяется между разными чатами одного персонажа; переключение ветки не выполняет автоматический rollback всей long-term memory. Поэтому этот проект особенно важен как источник функций и одновременно как набор конкретных edge cases для тестирования.

Источник: [Smart Memory README](https://github.com/senjinthedragon/Smart-Memory).

## 2.2 Kindroid: коммерческая memory architecture и разделение знания NPC

**Тип:** закрытая companion/character platform; описанные механизмы — vendor documentation.  
**Источники:** [Memory](https://kindroid.ai/v2/docs/memory/), [Groupchats](https://kindroid.ai/v2/docs/groupchats/).

Kindroid документирует пять interacting memory systems, сгруппированных в три вида:

- **Persistent:** backstory, key memories, example messages, directives, Learned Context, group context и chat history.
- **Cascaded / medium-term:** иерархическая память, позволяющая вспоминать сотни и тысячи сообщений с уменьшающейся точностью для более давних событий.
- **Retrievable:** long-term memory и journal entries.

Learned Context разделяет growth/relationship, important facts и ongoing threads; каждый блок имеет собственный размер. Журналы могут быть индивидуальными, глобальными или групповыми; до восьми keyphrases на запись, с лимитами количества и объёма записей.

**Особенно важна документация group chat:** каждый Kindroid видит собственный backstory и собственные memories, но не backstory других Kindroids. Групповая история по умолчанию консолидируется в long-term memory каждого участника; отдельные toggles управляют memory formation, recall, updating individual learned context и sharing short-term memory. Есть опция shared short-term memory, но она не объединяет все личные backstories автоматически.

Это один из наиболее конкретных публичных consumer-примеров раздельной памяти нескольких персонажей внутри одной групповой сцены. Реальное качество recall и privacy isolation не проверялось независимо.

Источники: [Kindroid Memory](https://kindroid.ai/v2/docs/memory/), [Kindroid Groupchats](https://kindroid.ai/v2/docs/groupchats/).

## 2.3 Hindsight

**Тип:** agent memory infrastructure.  
**Источники:** [документация](https://docs.hindsight.ai/), [how it works](https://docs.hindsight.ai/enterprise/how-hindsight-works/), [retain pipeline](https://github.com/vectorize-io/hindsight/blob/main/skills/hindsight-docs/references/developer/retain.md).

Hindsight выделяет разные виды памяти:

- world facts — утверждения о внешнем мире;
- experience facts — действия/опыт самого агента;
- observations — выводы/убеждения, собранные из нескольких фактов, с evidence/history;
- mental models — заранее консолидированные ответы/представления для часто повторяющихся вопросов;
- pages — живые документы о накопленном знании.

При `retain` исходный материал сохраняется как документ; далее он разбивается на chunks, модель выделяет факты с what/when/where/who/why, выполняется entity resolution, а факты связываются с сущностями и временем. Разработчик отдельно подчёркивает source lineage до исходного текста. В агентском цикле используются retain / recall / reflect.

**Сильная особенность для длительной истории:** не только итоговые summary, но и возможность вернуться к исходному evidence, понять кто, когда и в каком контексте сообщил факт. Однако benchmark-цифры Hindsight являются результатом конкретного тестового setup; их нельзя смешивать с результатами других vendor-run leaderboard без одинаковой конфигурации.

Источники: [Hindsight docs](https://docs.hindsight.ai/), [retain implementation notes](https://github.com/vectorize-io/hindsight/blob/main/skills/hindsight-docs/references/developer/retain.md).

## 2.4 Graphiti

**Тип:** temporal knowledge graph framework.  
**Источник:** [GitHub](https://github.com/getzep/graphiti).

Graphiti строит динамический context graph из сущностей, фактов и эпизодов. Ключевые детали README:

- каждый факт имеет temporal validity window — когда он стал истинным и когда был superseded;
- старые факты не просто удаляются: их validity закрывается, исторические сведения сохраняются;
- у сущностей и связей сохраняется provenance к исходным episodes;
- graph поддерживает prescribed и learned ontology;
- новые данные интегрируются инкрементально, без полного batch recomputation;
- retrieval сочетает semantic search, BM25 и graph traversal;
- заявлена bi-temporal tracking.

Для RP особенно интересны temporal validity и provenance: например, персонаж переехал, сменил сторону, перестал владеть предметом, узнал новый факт; можно отдельно спрашивать, что было правдой в прошлом и что верно сейчас.

Источник: [Graphiti README](https://github.com/getzep/graphiti).

## 2.5 Mem0

**Тип:** memory layer / API и OSS ecosystem.  
**Источники:** [architecture](https://github.com/mem0ai/mem0/blob/main/skills/mem0/references/architecture.md), [Graph Memory](https://github.com/mem0ai/mem0/blob/main/docs/platform/features/graph-memory.mdx), [memory evaluation](https://github.com/mem0ai/mem0/blob/main/docs/core-concepts/memory-evaluation.mdx).

В описанной Platform architecture память проходит extraction и retrieval; задействуются SQL facts/metadata, vector store, entity linking и multi-signal retrieval. Документация Graph Memory описывает сущности-узлы и связи между ними через упоминание общих сущностей. Сам разработчик оговаривает, что текущий graph memory строит связи по совместной встречаемости сущностей, а не полноценные типизированные отношения вида «управляет», «является родственником» и т. п.

В миграции Platform V2 → V3 разработчик описывает переход к single-pass ADD-only extraction: новый факт добавляется, а не перезаписывает или удаляет старый. В официальных benchmark notes отдельно указано, что knowledge update сложен для ADD-only подхода: старая и новая версия факта могут одновременно находиться в памяти и всплывать при retrieval.

**Важно:** следует различать OSS библиотеку и managed Platform. У них не обязательно одинаковый набор возможностей.

Источники: [Mem0 architecture](https://github.com/mem0ai/mem0/blob/main/skills/mem0/references/architecture.md), [Graph Memory](https://github.com/mem0ai/mem0/blob/main/docs/platform/features/graph-memory.mdx), [V2-to-V3](https://github.com/mem0ai/mem0/blob/main/docs/migration/platform-v2-to-v3.mdx).

## 2.6 Letta / MemGPT / MemFS

**Тип:** stateful agent framework.  
**Источники:** [stateful agents](https://docs.letta.com/concepts/stateful-agents), [MemFS](https://docs.letta.com/concepts/memfs), [archival memory](https://docs.letta.com/v1-sdk/memory/archival-memory).

В актуальной документации Letta agent — это устойчивый identity с собственными personality/system prompt, memory, model/tool configuration и историей. Отдельные conversations могут принадлежать одному агенту и разделять его memory. Для независимых персонажей предлагается создавать отдельных agents, а не разные conversations одного identity.

**MemFS:** долговременная память хранится как Git-backed memory filesystem. Агент читает и редактирует Markdown-файлы с YAML frontmatter; root files попадают в context, вложенные директории индексируются через `MEMORY.md` и остаются вне prompt до нужды. Каждое изменение памяти коммитится в Git, что даёт version history, конфликт-менеджмент и возможность синхронизации. По умолчанию MemFS не включает semantic/vector index; для этого ставится отдельный модуль.

**Archival memory:** отдельная семантически индексируемая база, в которую агент обращается инструментами по запросу; записи не pinned в context window.

Для RP это интересный образец разделения постоянно загруженной идентичности и внешней архивной памяти. Следует отдельно учитывать, что доступность и поведение local/cloud режимов различаются.

Источники: [Letta stateful agents](https://docs.letta.com/concepts/stateful-agents), [MemFS](https://docs.letta.com/concepts/memfs), [Archival memory](https://docs.letta.com/v1-sdk/memory/archival-memory).

## 2.7 Cognee и MemPalace

### Cognee

Документирует функции `remember`, `recall`, `improve`, `forget`, graph/vector/code context retrieval, session memory и перенос подтверждённых lessons в постоянный граф. В отличие от узкого vector RAG, здесь заявлена структуризация сущностей и отношений. [Источник](https://github.com/topoteretes/cognee).

### MemPalace

Локальная память с verbatim storage: исходные разговоры сохраняются и извлекаются, но сам продукт позиционирует себя как систему без summarization, extraction и paraphrase. Структура индексирования использует people/projects как wings и темы как rooms, чтобы retrieval мог быть scoped, а не выполнялся по плоскому архиву. Показатель R@5 96.6% — заявление проекта, выполненное в его собственной конфигурации, не прямое сравнение с любым vendor benchmark. [Источник](https://github.com/MemPalace/mempalace).

# 3. Persistent RPG / AI Game Master / world engines

## 3.1 Narrative Engine (NarrativeEngine-P)

**Тип:** self-hosted TTRPG AI Game Master.  
**Источник:** [GitHub README](https://github.com/Sagesheep/NarrativeEngine-P).

README версии 2.0 описывает:

- multi-session campaigns с persistent memory и living NPCs;
- OpenAI-compatible endpoints и Ollama;
- frozen mod API и Extensions tab;
- pixel-art World Map, image gallery с vision recall и Location Ledger;
- Scene Notebook для текущих spells, timers, NPC positions, environment и combat state;
- dice checks с tier-mapped results;
- proposals на inventory changes с подтверждением игроком;
- сигнал начала combat и перечисление противников.

**Почему заслуживает отдельной проверки:** проект охватывает несколько практических частей кампании одновременно — место/перемещение, scene state, inventory proposal, combat и расширения. README и наличие API — основание для дальнейшего изучения, но не доказательство корректности длительной автономной симуляции.

Источник: [Narrative Engine 2.0](https://github.com/Sagesheep/NarrativeEngine-P).

## 3.2 TaleShift

**Тип:** desktop/server AI Game Master для persistent tabletop RPG worlds.  
**Источник:** [GitHub](https://github.com/IGRINI/TaleShift).

README версии 0.1.0 описывает:

- отдельные NPC agents со своими личностями и памятью;
- SQLite для scenes, facts, rumors, characters и history;
- отслеживание состояния и перемещений персонажей;
- dice rolls, custom worlds/stories/characters;
- local RAG, STT/TTS и image stack через локальный sidecar;
- Rust backend с orchestrator GM/NPC agents, React/Vite UI и Python sidecar.

В README отмечена активная разработка и основной поддерживаемый installer для Windows. В исходной инвентаризации также отмечено, что исходная лицензия проекта и лицензии отдельных model/runtime profiles не совпадают автоматически; некоторые профили/модели могут иметь non-commercial или иные ограничения.

Источник: [TaleShift](https://github.com/IGRINI/TaleShift).

## 3.3 Quilltale

**Тип:** persistent AI RPG, agent simulation, per-NPC episodic memory, validated world state.  
**Источник:** [GitHub](https://github.com/Aeesh/quilltale).

README указывает, что мир описывается в world schema; adding a location требует изменения данных локации и связанных exits, после чего GM, memory system, image engine и evaluation framework используют обновлённый мир.

Особенно важен раздел developer-known limitations: автор прямо отмечает, что narration может описывать результат, который world model позднее отклонит, потому что GM предлагает state change и генерирует narration в одном вызове. В README описана идея разделить validation и narration на два вызова, но это увеличит latency. Также отмечено, что NPC equipment ещё не полностью отслеживается, а multi-session persistence через SQLite/lightweight store рассматривается как дальнейшая работа.

**Почему это ценно:** проект не только рекламирует validated world state, но и фиксирует собственные известные ошибки и незавершённость. Это помогает отличить реализованное от желаемого.

Источник: [Quilltale README](https://github.com/Aeesh/quilltale).

## 3.4 Project Sentinel

**Тип:** экспериментальный autonomous RPG engine с schema-gated world updates.  
**Источник:** [GitHub](https://github.com/russalo/project-sentinel).

Описан цикл из трёх specialist agents: Dungeon Master, Fact-Extractor и Lorekeeper. DM создаёт narrative; Fact-Extractor превращает изменения в `<world_update>` JSON; MCP Bridge передаёт структуру Infrastructure Node, где JSON Schema валидирует её до записи. Inference Node по описанию не имеет прямого доступа к файлам.

Данные разделены на human-readable narrative lore (Markdown) и machine-readable current state (JSON). В README заявлены Git-backed state commits и MCP servers, контролирующие файловые операции.

Это описание developer architecture. В исходной инвентаризации проект помечен как требующий проверки готовности долгих кампаний.

Источник: [Project Sentinel](https://github.com/russalo/project-sentinel).

## 3.5 Project Lunar

**Тип:** local-first narrative RPG engine / scenario framework.  
**Источник из инвентаризации:** [GitHub](https://github.com/horizonfps/project-lunar).

В исходной карте указаны authorable scenarios с lore/NPC/locations/factions, multi-tier memory, reactive world и режимы рассказчика Narrative/Combat/Meta. Проект отмечен как MIT в просмотренном инвентаризационном проходе. Фактическое качество «памяти, которая не забывает» и независимого поведения NPC ещё не проверялось. В этом проходе не выполнялся запуск проекта.

# 4. NPC middleware и игровые SDK

## 4.1 chasmAI

**Тип:** local-first game-agnostic backend для agentic NPC.  
**Источник:** [GitHub](https://github.com/US3R190/chasmAI).

README описывает headless HTTP API и game bridge: игра/мод передаёт состояние и события в chasm, а затем исполняет возвращённые действия.

Документированные функции:

- NPC получает card, lore, quests, live gamestate, personal memories и список разрешённых actions;
- STT → NPC selection → LLM → streaming TTS;
- NPC может выполнять действия (следовать, перемещаться, взаимодействовать с предметами, начинать/останавливать бой, жесты), либо планировать их на внутриигровое время;
- цепочки задач, например несколько последовательных шагов;
- travel engine, timed schedules/cronjobs и movement между локациями;
- event log для событий игры;
- witness memory: событие записывается только персонажам, которые могли его наблюдать;
- memories, events, schedules, relationships, journals и skills привязываются к save и откатываются при загрузке прежнего сохранения;
- web control panel для characters, lore, quests, actions, events, journals, schedules, travel и gamestate.

README заявляет, что reference bridge для Fallout: New Vegas — реальный игровой мод, демонстрирующий работу этих функций. Статус проекта указан как experimental; API/data formats могут меняться. Это одно из самых насыщенных описаний game-agnostic NPC backend в исходном списке.

**Примечание:** эти возможности подтверждены README проекта, а не независимым тестом. Проверять отдельно latency, action safety, voice pipeline, bridge API, reliability при load/save и стоимость фоновых процессов.

Источник: [chasmAI README](https://github.com/US3R190/chasmAI).

## 4.2 Awaken Game SDK / protocol

**Тип:** SDK/protocol для связи game runtime с AI character runtime.  
**Источник:** [Awaken SDK](https://www.unrest.ai/docs/awaken/sdk).

Документация описывает модель, где игра сообщает runtime, что персонаж знает и какие действия доступны; runtime выбирает действие, после чего игра исполняет его. В инвентаризации зафиксирован protocol `awaken/1`, draft status, Rust crate, SDK для Rust/C/C++/JavaScript и mock runtime.

Важный факт для учёта: протокол помечен как draft. SDK/mock runtime не следует приравнивать к зрелым официальным плагинам для Unity/Godot/Unreal.

Источник: [Awaken SDK documentation](https://www.unrest.ai/docs/awaken/sdk).

## 4.3 Castloop, NPCForge, LocalAIForNPCs

### Castloop

В исходном реестре описан open-source middleware для живых игровых персонажей и AI Directors; заявлены Unreal/Unity integrations, общий Rust core через C ABI, persistent memory, привязка к world canon и on-device dialogue. Лицензия, релизы и работоспособность плагинов не были независимо проверены. [Организация/репозитории](https://github.com/castloop/).

### NPCForge UE5 Plugin

Плагин Unreal Engine 5 для контекстного диалога и persistent memory; репозиторий плагина ссылается на отдельный Go backend и demo environment. Лицензию backend, требования к серверу и совместимость Unreal необходимо изучить отдельно. [GitHub](https://github.com/NPCForge/Plugin).

### LocalAIForNPCs

Unreal plugin с компонентами ASR, LLM/RAG, TTS и lip-sync; README перечисляет whisper.cpp, llama.cpp, Kokoro-FastAPI, NeuroSync или Audio2Face, а также возврат игровых actions. Состояние сборки и лицензии зависимостей требуют проверки. [GitHub](https://github.com/keb77/LocalAIForNPCs).

## 4.4 Коммерческие character engines: NVIDIA ACE, Inworld AI, Convai, Neocortex

### NVIDIA ACE

Экосистема технологий для игровых AI-персонажей и digital humans; в материалах ACE описываются speech, perception, LLM, voice, animation и runtime components. Важно рассматривать это как набор технологий/партнёрских компонентов, а не одну готовую RP-платформу. [NVIDIA ACE](https://developer.nvidia.com/ace).

### Neocortex

В исходной инвентаризации описан visual node editor, agents/actions, Unity/Unreal/Godot/Web SDK. Требуется отдельная проверка API, maturity и условий коммерческого использования. [Официальная документация](https://neocortex.link/).

### Inworld AI и Convai

Оба проекта сохранены как коммерческие character/NPC platforms. Их нужно изучать по SDK, действиям, memory persistence, latency, pricing и интеграциям с игровыми движками, а не приравнивать к локальным self-hosted RP-клиентам. [Inworld AI](https://www.inworld.ai/), [Convai](https://www.convai.com/).

# 5. Симуляция общества и автономные агенты

## 5.1 Stanford Generative Agents / Smallville

**Тип:** исследовательская работа по generative social simulation.  
**Источник:** [arXiv paper](https://arxiv.org/abs/2304.03442).

В работе исследователи представили sandbox с 25 генеративными агентами. Архитектурные компоненты включают memory stream, retrieval, reflection и planning. Персонажи накапливают опыт, извлекают релевантные воспоминания и используют их для планирования действий. Работа исследует социальные взаимодействия и распространение информации в симулированном городке.

Это исследовательский прототип и статья, не готовая библиотека для производственной игры. Но именно эта работа является основным научным первоисточником ряда последующих виртуальных town/social simulation проектов.

## 5.2 AI Town

**Тип:** deployable starter kit для виртуального города с AI characters.  
**Источники:** [GitHub](https://github.com/a16z-infra/ai-town), [architecture](https://github.com/a16z-infra/ai-town/blob/main/ARCHITECTURE.md).

Архитектурно проект отделяет:

- server-side game logic: состояние мира, развитие мира и реакция на пользовательский input;
- frontend rendering;
- game engine, отделённый от специфических правил AI Town.

В описании указаны shared global state, transactions и simulation engine. Для состояния используется обычная база данных, а исторические значения проигрываются вперёд через time hooks. Agent logic подаёт действия в game engine, а состояние изменяет серверная игровая логика.

Источник: [AI Town](https://github.com/a16z-infra/ai-town), [architecture](https://github.com/a16z-infra/ai-town/blob/main/ARCHITECTURE.md).

## 5.3 Google DeepMind Concordia

**Тип:** component-based generative social simulation library.  
**Источник:** [GitHub](https://github.com/google-deepmind/concordia).

Симуляция собирается из entities; у каждой entity компоненты задают инструкции, память, состояние и выбор действия. Есть prefabs для сборки типовых персонажей и систем. В цикле `run_loop` игрокам назначаются роли player entity или game master entity; GM получает observation и разрешает предложенные действия. Роли относятся к конкретному вызову engine, а не обязательно к постоянным типам сущностей.

Это полезный первоисточник для разделения actor и game-master responsibilities и для модульного построения симуляции. Это библиотека для исследований и моделирования, а не RP frontend.

Источник: [Concordia](https://github.com/google-deepmind/concordia).

## 5.4 Project Sid

**Тип:** исследовательская many-agent simulation в Minecraft.  
**Источник:** [GitHub / technical report](https://github.com/altera-al/project-sid), [arXiv](https://arxiv.org/abs/2411.00114).

В репозитории описываются симуляции от 10 до 1000+ агентов и PIANO (Parallel Information Aggregation via Neural Orchestration). В демонстрациях агенты формировали роли, следовали и изменяли коллективные правила, передавали культурную и религиозную информацию. Это предварительная исследовательская работа; результаты не доказывают, что аналогичная устойчивость достигается в произвольной RPG-среде.

Источник: [Project Sid](https://github.com/altera-al/project-sid).

# 6. Voice, multimodal companions и avatars

## 6.1 N.E.K.O.

**Тип:** open-source companion agent с realtime voice/vision, persistent memory, avatars, plugins и игровыми интеграциями.  
**Источники:** [GitHub](https://github.com/Project-N-E-K-O/N.E.K.O), [developer guide](https://github.com/Project-N-E-K-O/N.E.K.O/tree/main/docs/guide).

README описывает:

- realtime voice, screen/window understanding через отдельную vision model;
- cloud и local voice pipelines, включая CosyVoice, GPT-SoVITS и faster-whisper;
- Live2D, VRM, MMD, PNGTuber и desktop widget;
- memory system с несколькими когнитивными слоями;
- evidence scores для facts/reflections: пользовательское подтверждение повышает confidence, спор снижает; значения могут decay;
- contradiction correction — противоречащие persona entries ставятся на исправление;
- append-only event log, task outbox и idempotent writes для crash safety;
- plugin SDK, plugin market, knowledge-pack market, MCP и tools;
- фоновые действия и task execution без остановки разговора;
- sync между устройствами и игру-компаньона.

Проект явно описывает локальный runtime под Apache-2.0, но некоторые облачные маршруты, модели, голоса и assets имеют отдельные условия. README также показывает roadmap/planned features, которые не следует считать уже реализованными.

**Почему выделен:** в одном репозитории объединены companion UX, embodied avatar, voice/vision, memory, agent action layer и plugin marketplace. Это не то же самое, что простой VTuber front-end.

Источники: [N.E.K.O. README](https://github.com/Project-N-E-K-O/N.E.K.O), [Developer Guide](https://github.com/Project-N-E-K-O/N.E.K.O/blob/main/docs/guide/index.md).

## 6.2 AIRI

**Тип:** self-hosted digital-life companion / AI VTuber.  
**Источник:** [GitHub](https://github.com/moeru-ai/airi) / [repository mirror](https://github.com/unizential/Airi).

В исходных источниках перечислены Live2D и VRM, computer vision, speech recognition/synthesis, browser-side/WebGPU inference и игровые PoC/интеграции, включая Minecraft; Factorio помечен как WIP/PoC. Это проект на стыке companion, VTuber и игровых взаимодействий. Нужно отличать отмеченные как capable функции от WIP/roadmap.

Источник: [AIRI](https://github.com/moeru-ai/airi).

## 6.3 Open-LLM-VTuber

**Тип:** local/hosted voice-driven Live2D companion.  
**Источник:** [GitHub](https://github.com/trung492001/Open-LLM-VTuber).

README описывает realtime voice conversation, visual perception через camera/screen/screenshots, interruptions, desktop pet mode, Live2D expression mapping, proactive speaking, chat log persistence, translation/TTS и расширяемые LLM/ASR/TTS backends. Это полезный пример модульной voice/avatar реализации. README помечает проект как активно развивающийся и предупреждает о breaking changes конфигурации между версиями.

## 6.4 LiveKit Agents и Pipecat

Это не готовые персонажные продукты, а voice/multimodal agent infrastructure.

LiveKit документирует три варианта voice pipeline:

1. cascaded STT → LLM → TTS;
2. turn-based speech-to-speech realtime model;
3. full-duplex realtime model, который может слушать и говорить одновременно.

В документации сравниваются latency, interruption/turn handling, tool calling, transcription и auditability. Cascaded pipeline описан как наиболее управляемый и простой для аудита; full-duplex — как более выразительный и low-latency, но с меньшей зрелостью некоторых инструментальных сценариев.

Pipecat предоставляет модульный Python framework с frame-based pipeline для transport, STT, context aggregation, LLM, TTS и transport output; есть SDK для разных клиентских платформ и Pipecat Flows для структурированных разговоров.

Источники: [LiveKit Agents](https://docs.livekit.io/agents/), [pipeline types](https://docs.livekit.io/agents/models/pipelines/), [Pipecat](https://docs.pipecat.ai/).

# 7. Consumer character platforms и creator economy

## 7.1 Character.AI Lorebooks

**Тип:** коммерческая UGC character-chat platform, закрытый продукт.  
**Источники:** [объявление](https://blog.character.ai/lorebook/), [Help Center](https://support.character.ai/hc/en-us/articles/52739596326811-Lorebooks).

В 2026 году Character.AI представила Lorebook в beta. Это reusable collection of world entries: side characters, locations, items, events, factions и rules. Записи активируются по keywords; один Lorebook может быть привязан к нескольким персонажам, чтобы разделять общий canon. Есть public/private visibility, возможность разрешить другим creators подключать Lorebook к своим персонажам, attribution автора и управление публикацией/обновлениями.

В Help Center на 17 сентября 2026 указано, что feature находится в beta и доступна подписчикам c.ai+. Это важно: не записывать beta feature как полностью универсально доступную всем пользователям.

Источник: [Character.AI Lorebooks](https://support.character.ai/hc/en-us/articles/52739596326811-Lorebooks).

## 7.2 Zeta

**Тип:** крупная корейская character-chat платформа.  
**Источник:** [App Store listing](https://apps.apple.com/kr/app/id1619030760).

В карточке App Store указаны 4 млн+ characters и 5 млн downloads; эти показатели являются утверждениями в карточке продукта и не заменяют независимую оценку MAU/revenue. Продукт позиционируется как интерактивная character-chat среда, где пользователь развивает историю самостоятельно и создаёт собственных персонажей.

## 7.3 BabeChat

**Тип:** character-chat / interactive story platform.  
**Источники:** [service introduction](https://docs.channel.io/babechat/en/articles/What-is-BabeChat-9f27f13c), [character creation](https://docs.channel.io/babechat/en/articles/Creating-My-Own-AI-Character-b8943f55), [chat features](https://docs.channel.io/babechat/en/articles/Chatting-with-Characters-d600366a).

Документированные функции:

- Chat Mode и Novel Mode; Novel Mode подаёт narration, dialogue и images вместе и может включать branching choices;
- character voice, эмоции и фоновые изображения, генерируемые под разговор;
- personas, user notes и chat auto-summary;
- несколько chat rooms для одного персонажа с отдельными user notes;
- создание персонажа через profile, character details, assets, start settings и lorebooks;
- до 100 emotion images для персонажа;
- в документации Lorebooks указаны лимиты: до пяти одновременно применяемых lorebooks на персонажа, до 500 символов информации и до пяти trigger keywords на один lorebook;
- test chat beta до регистрации персонажа.

Это интересный продуктовый пример объединения character authoring, conversation, branching-novel UX и multimodal assets. Описания принадлежат самой платформе и не доказывают качество continuity.

## 7.4 Caveduck: Creator Center и выплаты создателям

**Тип:** коммерческая UGC character platform.  
**Источники:** [Creator Center](https://docs.caveduck.io/en/articles/-Creator-Center-7e0dcd62), [Creator Program notice от 27 октября 2026](https://caveduck.io/en/notice/490), [Official Creator](https://docs.caveduck.io/en/articles/-Official-Creator-3f7a0e20), [Incentive rules](https://docs.caveduck.io/en/articles/Caveduck-Incentive-2d2af46b).

Документация описывает:

- пятиуровневую creator систему Rookie → Rising → Pro → Ace → Star;
- доступ к программе после публикации минимум одного public character и появления хотя бы одного follower;
- уровень зависит от платных Wings, потраченных пользователями на чаты с персонажами;
- tier определяет incentive earning rate, месячный withdrawal limit и продвижение работ;
- Official Creators получают дополнительные стимулы, продвижение в соцсетях/рекомендациях, push-уведомления подписчикам и возможности коллабораций.

Официальная документация Official Creator приводит ставки 13% eligible purchased Wings для Original и 11% для Non-Original при выполнении условий программы, но это конкретные программные условия, а не универсальная доля дохода каждого создателя. На обычных creator tiers ставки различаются. Для расчётов экономики нужно использовать актуальные правила и различать purchased Wings от бесплатных.

Это один из наиболее подробно документированных примеров прямой creator monetization в рассматриваемом рынке.

## 7.5 Crack

**Тип:** корейская AI chat / web-novel entertainment platform.  
**Источник:** [Google Play](https://play.google.com/store/apps/details?hl=ko&id=com.wrtn.character).

Play Store description описывает пользовательское создание мира, персонажей и сюжета, Crack Originals, жанровые каталоги, character chat, memory/summary function, а также creator rewards за отобранные Original contents и использование персонажей пользователями. На карточке приложения на момент поиска были указаны 1 млн+ downloads и обновление 1 сентября 2026. Числа и рейтинги магазина — snapshot магазина, не метрики активной аудитории.

## 7.6 Kindroid и Nomi: companion UX как отдельная продуктовая категория

Kindroid подробно описывает memory layers и group-chat knowledge boundaries (см. раздел 2.2). Nomi documentation/wiki описывает shared memory between solo and group chats, но это vendor/community knowledge base; подробные сроки консолидации и качество recall требуют отдельной проверки. [Nomipedia](https://wiki.nomi.ai/).

## 7.7 Cotomo и Xingye

### Cotomo

В App Store/Google Play listing продукт описывает Japanese voice chat, создаваемых пользователем персонажей с индивидуальностью/backstory/voice, Relationship memories и режимы Romance/Roleplay. Это voice-first consumer reference. [Google Play](https://play.google.com/store/apps/details?gl=JP&id=jp.co.starley.cotomounity).

### Xingye / 星野

Официальный сайт позиционирует Xingye как immersive AI content community MiniMax, запущенную в сентябре 2023 года, с оригинальными персонажами и companion-like experiences. [Официальный сайт](https://www.xingyeai.com/).

## 7.8 Региональный сигнал: Южная Корея

ListeningMind опубликовал анализ Brand Finder за октябрь 2025 — сентябрь 2026. По его подсчётам, среднемесячный branded search volume среди выбранных 13 AI character-chat брендов в Корее распределялся так: Zeta 604,421 (47.9%), BabeChat 230,272 (18.3%), Rofan AI 161,789 (12.8%), Caveduck 99,838 (7.9%), Crack 48,332 (3.8%), Polyverse 32,381 (2.6%). Топ-3 дали 79% search volume выборки.

**Ограничение методологии:** это поиск брендов в Naver и Google, а не actual users, sales, MAU, retention или revenue. Сама публикация прямо это оговаривает. Использовать её можно как discovery/awareness signal, но не как рейтинг размера бизнеса.

Источник: [ListeningMind Korean AI Character Chat Brand Search Rankings](https://daas.listeningmind.ai/en/wiki/kr-aichar-brand-search-ranking).

## 7.9 Ширина рынка

Ainewground сообщает, что его market map насчитывает 140 записей по регионам US, China, Korea, Japan, Europe и Rest of World, включая UGC character platforms, companion apps, IP bots, gamified story apps, voice/video avatars, hardware companions, B2B character engines и adjacent regulations/benchmarks. Это полезный discovery source для расширения исходной карты, но не первичный источник по возможностям каждой платформы. [Market map announcement](https://ainewground.com/en/news/character-chat-market-map/).

# 8. Character Cards, Lorebooks и переносимость

## 8.1 Character Card V2

V2 расширяет V1 и добавляет creator notes, system_prompt, post_history_instructions, alternate_greetings, tags, creator metadata и optional character_book; поля V1 помещаются в `data`. Само разделение в `data` позволяет V1-only editors не загружать V2 беззвучно и не терять новые поля. [V2 specification](https://github.com/malfoyslastname/character-card-spec-v2).

## 8.2 Character Card V3

CCv3 proposal расширяет формат, включая assets и decorators. Но спецификация разработчика всё ещё отмечена как proposal с незавершёнными approval/finalization этапами. [V3 repository](https://github.com/kwaroran/character-card-spec-v3), [spec](https://github.com/kwaroran/character-card-spec-v3/blob/main/SPEC_V3.md).

## 8.3 CHARX

CHARX описывается как ZIP-контейнер Character Card V3 с `card.json` и assets folder; туда могут входить images, audio, video и другие файлы. В V3 specification и Character Card Studio documentation есть структурные правила, включая path URI для встроенных ресурсов. Это важный шаг от переносимости текстовой карточки к переносимости медиа-пакета, но совместимость URI, assets, неизвестных extension fields и безопасное открытие содержимого нужно тестировать между реализациями.

Источники: [CHARX docs](https://github.com/bigsombar/character-card-studio/blob/main/docs/CHARX.md), [Unified Character Card Specification](https://github.com/BasedInn/Unified-CharacterCard-Specification).

## 8.4 Lorebook как общий мир

NovelAI документирует Lorebook с JSON/.lorebook/PNG import/export, скрытыми entries, generator и placement/cascading activation. Character.AI теперь документирует public/private shared Lorebooks, а BabeChat описывает per-character lorebooks. Разные платформы используют одно слово Lorebook для не полностью идентичных реализаций — при сравнении важно смотреть конкретные activation, placement, token budgets, scope и export semantics.

Источники: [NovelAI Lorebook](https://docs.novelai.net/en/text/lorebook/), [Character.AI Lorebooks](https://support.character.ai/hc/en-us/articles/52739596326811-Lorebooks), [BabeChat character creation](https://docs.channel.io/babechat/en/articles/Creating-My-Own-AI-Character-b8943f55).

# 9. Бенчмарки и оценка моделей / памяти / длительного RP

## 9.1 LongMemEval

Проверяет пять аспектов долгосрочной памяти: extraction, multi-session reasoning, temporal reasoning, knowledge updates и abstention. Включает 500 вопросов. В статье показано, что даже коммерческие chat assistants и long-context LLM испытывали значимое снижение точности при длительных взаимодействиях. [Paper](https://arxiv.org/abs/2410.10813).

## 9.2 LoCoMo

Датасет очень длинных диалогов: около 600 ходов и до 32 сессий на историю; проверяются question answering, event summarization и multimodal dialogue generation. Это ближе к длительной RP-кампании, чем короткие одноходовые тесты. [ACL Anthology paper](https://aclanthology.org/2024.acl-long.747/).

## 9.3 BEAM и OmniMemEval

BEAM исследует память на масштабах 1M и 10M tokens и включает задачи preference/instruction following, information extraction, knowledge update, multi-session reasoning, summarization, temporal reasoning, event ordering, abstention и contradiction resolution.

OmniMemEval публикует reproduced results в общей harness-конфигурации: одинаковые данные, prompts, answer model, judge model и metric logic. При этом авторы прямо оговаривают, что каждая система настроена по публичной документации и это не значит, что адаптер достиг оптимальной конфигурации продукта.

В результате snapshot на 2026-12-09 разные системы сильны на разных наборах тестов; это ещё один повод не сводить memory backend к одной цифре. Источник: [OmniMemEval results](https://github.com/MemTensor/OmniMemEval/blob/main/docs/user_memory/results.md).

## 9.4 RoleLLM и CharacterEval

- **RoleLLM**: профиль 100 ролей, RoleBench с 168,093 samples, Context-Instruct и RoleGPT; работа посвящена eliciting/enhancing role-playing capabilities. [ACL paper](https://aclanthology.org/2024.findings-acl.878/).
- **CharacterEval**: китайский benchmark с 1,785 multi-turn role-playing dialogues, 11,376 examples и 77 персонажами из novels/scripts. [ACL paper](https://aclanthology.org/2024.acl-long.638/).

Эти benchmarks полезны для персонажного поведения, но сами по себе не покрывают все задачи долгосрочной world simulation и отката состояния.

## 9.5 TwinBench / TwinVoice (ACL 2026)

TwinBench оценивает fidelity ролевого поведения и persona simulation: beliefs, memory, reasoning, tone, lexical habits и syntactic style. Представлены social-media voice, private dialogue style и narrative character role-play; есть discriminative и generative evaluation. Это более точная область оценки, чем общий chat quality. [TwinBench repository](https://github.com/TwinVoice/TwinBench).

## 9.6 REMP (EMNLP Findings 2026)

REMP — Relationship-Emotion-Memory-Persona benchmark для long-horizon role-playing dialogue. Он строит multi-chapter trajectories и вводит диагностические probe events для persona consistency, emotional consistency, memory integrity и relational continuity; REMP-EVAL оценивает поведение после anchor events. Это особенно релевантно длительной истории с персонажами и изменяющимися отношениями. [EMNLP paper](https://aclanthology.org/2026.findings-emnlp.602/).

## 9.7 Mana RP Bench

На 9 декабря 2026 страница Mana показывает 2,332 blind votes по 40 models. В двух анонимных моделях на одинаковом story turn пользователь выбирает ответ, который лучше продолжает историю; оценки Elo-style/Bradley–Terry обновляются по парным голосам. Указываются 95% intervals и Provisional при менее чем 100 голосах. Отдельно считается refusal rate, но отказы не участвуют в Elo score. [How it works](https://mana.land/docs/rp-bench-how-it-works), [leaderboard snapshot](https://mana.land/docs/rp-bench).

Это интересный human preference benchmark для RP writing, но он измеряет качество ответов на наборе реальных пользовательских turns платформы, а не память/world-state correctness в изоляции. Рейтинг и pool моделей принадлежат Mana; это не универсальный академический benchmark.

## 9.8 Новая оценка memory use в разговоре

Статья LOCOMO-CONV 2026 обращает внимание на то, что QA-style benchmarks не полностью отражают повседневное использование памяти в естественном разговоре. Введены dialog, implicit, counterfactual и composed query types; авторы сообщают о проблемах implicit/composed retrieval и о том, что сильный recall не гарантирует качество ответа. [Paper](https://arxiv.org/abs/2609.03467).

# 10. Механизмы voice pipeline и локального inference

## 10.1 LiveKit / Pipecat

Для voice interaction есть две основные технические линии:

- **Cascaded:** STT → LLM → TTS. Каждый компонент можно менять независимо, проще измерять и аудировать промежуточный текст.
- **Realtime speech-to-speech:** одна модель принимает и выдаёт аудио; turn-based или full-duplex. Ниже end-to-end latency и больше prosodic/context cues, но меньше прозрачности промежуточных стадий и некоторые tool flows могут быть менее зрелыми.

Документация LiveKit подробно сравнивает tradeoffs. Pipecat показывает pipeline на frames: audio transport → STT → context aggregator → LLM → TTS → output. Для companion/RP важно учитывать turn detection, interruption, VAD, voice streaming и отдельный контроль действий.

Источники: [LiveKit pipeline types](https://docs.livekit.io/agents/models/pipelines/), [Pipecat quickstart](https://docs.pipecat.ai/pipecat/get-started/quickstart/).

## 10.2 KoboldCpp как совместимый локальный inference endpoint

Официальная документация KoboldCpp описывает одновременную поддержку KoboldAI native API, OpenAI-compatible `/v1`, Anthropic-compatible `/v1/messages`, Ollama-compatible endpoints, image-generation paths и OpenAI audio endpoints. При этом прямо указано, что совместимость не означает поддержку всех функций каждого внешнего API. [API overview](https://koboldcpp.net/docs/api/overview/).

Это полезный reference для локального runtime, который может выступать backend для нескольких разных RP frontends. [KoboldCpp docs](https://koboldcpp.net/docs/).

# 11. Факты, которые особенно важно сохранить в исследовательском реестре

| Находка | Источник в инвентаризации | Суть, подтверждаемая материалами |
|---|---|---|
| Per-NPC witness memory + save-aware rollback | chasmAI | Запись события только NPC-свидетелям; память и отношения откатываются вместе с save |
| Independent NPC journals | Otaku | У каждого NPC свой журнал пережитого; Supervisor и Extractor разделяют short/long-term maintenance |
| Separate memory boundaries in group chat | Kindroid | Каждый персонаж имеет собственные backstory/memories; shared memory имеет отдельный toggle |
| Private knowledge / secrets | Smart Memory | Разделение knows / suspects / false belief / unknown / hidden |
| Temporal fact graph + provenance | Graphiti | История фактов с validity windows и связью с исходными episodes |
| Git-versioned agent memory | Letta MemFS | Markdown memory filesystem с Git commits, history и sync |
| Event-sourced agent sessions | DeepSeek Harness | Append-only session log; visible message history derived from events |
| Branch anchored research notes + retrieval over source prose | dsh-NextTavern | Source hash, branch anchor, recipe fingerprint, protection from stale background jobs |
| Validated state/actions | CatCup-Tavern / Quilltale / Project Sentinel | Model action/state proposals проходят schema/rule validation, вместо прямого mutation |
| Campaign map/location/scene notebook | Narrative Engine | Map, location ledger, active scene state, inventory proposal, combat signals |
| Creator tier based on paid usage | Caveduck | Creator ranks and Incentives tied to eligible paid Wings spend |
| Shared world lorebook across character cast | Character.AI | One reusable Lorebook can be linked to multiple Characters |
| Blind player-preference evaluation of RP outputs | Mana RP Bench | Pairwise anonymous model outputs on live story turns |
| Long-horizon persona/relationship testing | REMP, TwinBench | Structured probes for persona, emotion, memory, relationship continuity |

# 12. Ссылки на первичные источники, использованные в этом проходе

## RP clients / frontends

- https://docs.sillytavern.app/
- https://github.com/SillyTavern/SillyTavern/releases
- https://docs.sillytavern.app/usage/core-concepts/worldinfo/
- https://github.com/kwaroran/Risuai
- https://github.com/kwaroran/Risuai/blob/main/plugins.md
- https://github.com/kwaroran/character-card-spec-v3
- https://github.com/agnaistic/agnai
- https://github.com/enclavum/otaku
- https://github.com/devemberteam-ops/Pyre
- https://github.com/devemberteam-ops/Pyre/blob/main/CHANGELOG.md
- https://tavernai.net/
- https://github.com/BerryUIKI/CatCup-Tavern
- https://github.com/patcireamo/ChungusHub
- https://github.com/deepseek-ai/deepseek-harness
- https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md
- https://github.com/flizzywine/dsh-tavern
- https://github.com/a86582751/dsh-nexttavern

## Memory / retrieval

- https://github.com/senjinthedragon/Smart-Memory
- https://docs.hindsight.ai/
- https://github.com/getzep/graphiti
- https://github.com/mem0ai/mem0
- https://docs.letta.com/concepts/stateful-agents
- https://docs.letta.com/concepts/memfs
- https://github.com/topoteretes/cognee
- https://github.com/MemPalace/mempalace

## RPG engines / NPC middleware / simulation

- https://github.com/Sagesheep/NarrativeEngine-P
- https://github.com/IGRINI/TaleShift
- https://github.com/Aeesh/quilltale
- https://github.com/russalo/project-sentinel
- https://github.com/US3R190/chasmAI
- https://www.unrest.ai/docs/awaken/sdk
- https://github.com/castloop/
- https://github.com/NPCForge/Plugin
- https://github.com/keb77/LocalAIForNPCs
- https://arxiv.org/abs/2304.03442
- https://github.com/a16z-infra/ai-town
- https://github.com/google-deepmind/concordia
- https://github.com/altera-al/project-sid

## Companion / voice / avatars

- https://github.com/Project-N-E-K-O/N.E.K.O
- https://github.com/moeru-ai/airi
- https://github.com/trung492001/Open-LLM-VTuber
- https://docs.livekit.io/agents/
- https://docs.pipecat.ai/

## Consumer platforms / creator economy / formats

- https://support.character.ai/hc/en-us/articles/52739596326811-Lorebooks
- https://apps.apple.com/kr/app/id1619030760
- https://docs.channel.io/babechat/en/articles/What-is-BabeChat-9f27f13c
- https://docs.caveduck.io/en/articles/-Creator-Center-7e0dcd62
- https://play.google.com/store/apps/details?hl=ko&id=com.wrtn.character
- https://play.google.com/store/apps/details?gl=JP&id=jp.co.starley.cotomounity
- https://www.xingyeai.com/
- https://github.com/malfoyslastname/character-card-spec-v2
- https://github.com/kwaroran/character-card-spec-v3
- https://github.com/bigsombar/character-card-studio/blob/main/docs/CHARX.md
- https://docs.novelai.net/en/text/lorebook/

## Evaluation / benchmarks

- https://arxiv.org/abs/2410.10813
- https://aclanthology.org/2024.acl-long.747/
- https://github.com/MemTensor/OmniMemEval
- https://aclanthology.org/2024.findings-acl.878/
- https://aclanthology.org/2024.acl-long.638/
- https://github.com/TwinVoice/TwinBench
- https://aclanthology.org/2026.findings-emnlp.602/
- https://mana.land/docs/rp-bench
- https://arxiv.org/abs/2609.03467

---

## Статус этого прохода

Это source-backed research pass, а не завершённая инвентаризация всех упомянутых в исходных MD проектов. Описанные возможности взяты из документации/README/магазинов приложений/публикаций разработчиков. Ни один продукт из этого документа не был установлен и не проходил runtime stress-test в текущем проходе. Закрытые сервисы не рассматриваются как доступные для прямого использования; ранний доступ, draft specs и WIP features отмечены отдельно.
