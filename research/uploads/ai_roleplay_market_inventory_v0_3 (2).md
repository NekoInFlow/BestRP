# AI Roleplay / AI Character / Agentic World — Market Inventory v0.3

**Дата рабочего среза:** 9 декабря 2026 г. (v0.3)  
**Назначение:** первичная инвентаризация рынка и существующих концепций. Это НЕ рейтинг и НЕ shortlist для интеграции.

## Важные правила ведения реестра

1. Ничего не удаляем из-за слабой популярности, заброшенности, закрытия, отсутствия открытого кода или коммерческой модели.
2. Различаем продукт, библиотеку/SDK, инфраструктуру, формат данных, исследовательский прототип, коммерческий сервис и концепцию.
3. Не приравниваем рекламно заявленную функцию к проверенной реализации.
4. Пока статус и пригодность для интеграции не проверены индивидуально, используем пометку **«проверить»**. Отсутствие сведений не означает, что проект не существует.
5. Коммерческие закрытые продукты сохраняются как UX- и функциональные референсы. Их нельзя считать доступными для прямой интеграции без API/SDK и соответствующих прав.
6. Дубликаты можно связать между категориями, но нельзя терять исходное название, форк или историческую роль проекта.

## Легенда статусов

- **Есть первичная опора** — найден официальный сайт, документация или репозиторий; это не означает полноценный технический аудит.
- **Ранний доступ / эксперимент** — проект сам обозначает раннюю или исследовательскую стадию.
- **Исторический / legacy** — сохраняется как источник идей и истории рынка; текущую доступность надо проверить.
- **Статус проверить** — запись восстановлена из прежней карты или найдена в каталоге, но первичные источники ещё нужно проверить.
- **Концепция / исследование** — статья, прототип, демонстрация или идея; не обязательно готовый продукт.

---

# A. RP-фронтенды, клиенты и оболочки

| Проект | Первичная категория / заметка | Статус инвентаризации |
|---|---|---|
| SillyTavern | Self-hosted RP frontend, персонажи, group chat, lorebooks, extensions | Есть первичная опора; ключевой референс |
| RisuAI | Cross-platform character/RP frontend; V2/V3/CharX-экосистема | Есть первичная опора |
| Agnai / Agnaistic | Multi-user RP frontend, self-host/hosted | Есть первичная опора |
| TavernAI | Исторический источник Tavern-style интерфейсов | Исторический / проверить текущую ветку |
| TavernAI 2 | Перезапуск/переработка TavernAI; branching и prompt manager упоминались в каталогах 2026 | Проверить первичный источник |
| KoboldAI Client | Старый локальный story/RP frontend | Исторический / проверить активность |
| KoboldAI Lite | Лёгкий web UI для story, adventure и chat | Есть первичная опора через каталог |
| KoboldCpp | Локальный inference runtime с UI и API; соседняя категория, включён для связей | Есть первичная опора |
| Otaku | Локальный RP/creative-writing frontend; web и terminal; background agents, scene summaries и long-term memory | Есть первичная опора; подробно исследовать |
| Foreverse | Android client/reader, импорт card V3, lorebooks, regex и quick replies | Есть первичная опора через каталог |
| Backyard AI | Hosted и desktop character-chat продукт; локальная/desktop история требует отдельной проверки | Статус проверить |
| HammerAI | Hosted/local-oriented character chat product | Статус проверить |
| Local Waifu | Локальный character/RP клиент/проект | Статус проверить |
| UnoRouter | Упоминался как RP/model-routing инструмент | Статус проверить; не исключать |
| Mikupad | Single-file LLM frontend для прозы/completion | Есть первичная опора через каталог |
| ZoltanAI | Character-card editor/tooling | Статус проверить |
| Tavernary | RP tool / frontend ecosystem entry | Статус проверить |
| Character Tavern / Characloud | Исторические и альтернативные ветви карточной экосистемы | Статус проверить |
| SillyInnkeeper | Связанный с CCv3 проект/spec implementation | Есть первичная опора по спецификации; отдельно проверить продукт |

# B. Hosted character-chat и UGC-платформы

Эта категория нужна не только как набор конкурентов: она содержит идеи каталогов персонажей, creator tooling, social discovery, групповых чатов, монетизации и онбординга.

| Проект | Регион / тип, если известен | Статус инвентаризации |
|---|---|---|
| Character.AI | Глобальная UGC character-chat платформа | Есть первичная рыночная опора; закрытая система |
| JanitorAI | Hosted character platform, API/proxy ecosystem | Есть первичная опора через каталог; проверить условия и текущие API |
| Chub AI / Venus | Карточный каталог + hosted chat | Есть первичная опора через каталог |
| SpicyChat AI | Hosted character chat | Статус проверить |
| CrushOn.AI | Hosted character chat | Статус проверить |
| PolyBuzz | UGC character-chat продукт | Есть первичная рыночная опора |
| Talkie | Глобальный продукт MiniMax; collectible/creator-oriented characters | Есть первичная рыночная опора |
| Xingye / 星野 | Китайский companion/character ecosystem MiniMax | Есть первичная рыночная опора |
| CHAI | Mobile-first UGC character chat | Есть первичная опора через каталог |
| Joyland AI | Hosted character/RP platform | Статус проверить |
| Emochi | Character chat / interactive companion | Статус проверить |
| Zeta | Южнокорейская character-chat платформа | Есть первичная рыночная опора |
| Dopple.AI | Character chat platform | Статус проверить |
| Hi Waifu | Character/companion chat | Статус проверить |
| Kajiwoto | Персонажи и companion/chat, исторически персонализируемые AI pets | Статус проверить / исторический след |
| Caveduck | Южнокорейская character-chat платформа | Есть первичная рыночная опора |
| Crack | Корейская character platform / creator ecosystem | Есть первичная рыночная опора |
| Rofan AI | Корейская story/character platform | Есть первичная рыночная опора |
| BabeChat | Корейская character chat | Есть первичная рыночная опора |
| Polyverse | Корейский AI character ecosystem | Есть первичная рыночная опора; детали проверить |
| Iruda | Корейский companion/chat product | Есть первичная рыночная опора; детали проверить |
| Bloom AI | Корейская character/companion платформа | Есть первичная рыночная опора; детали проверить |
| Maoxiang / 猫箱 | Китайская companion/roleplay app ByteDance | Есть первичная рыночная опора |
| Doubao / 豆包 | Общий AI-ассистент с persona/character-adjacent функциями | Есть первичная рыночная опора; не чистый RP продукт |
| Adot | Персона/компаньон-функции в AI-продукте | Есть первичная рыночная опора; детали проверить |
| Kanana | Персона/компаньон-функции в AI-продукте | Есть первичная рыночная опора; детали проверить |
| LoveyDovey | Gamified/romance character chat | Есть первичная рыночная опора |
| Melting | Gamified/interactive character app | Есть первичная рыночная опора; детали проверить |
| byUs | Gamified/interactive story & character app | Есть первичная рыночная опора; детали проверить |
| Talkie Lab | Обозначение/вариант мобильного приложения Talkie в некоторых магазинах | Проверить регион и актуальный статус |
| Linky AI | Character chat platform | Статус проверить |
| Yodayo | AI character / art / chat ecosystem | Статус проверить |
| Botify AI | Character chatbot platform | Статус проверить |
| Nastia AI | Companion/character platform | Статус проверить |
| Soulmate AI | Character/companion app, важен также исторический контекст | Исторический / статус проверить |
| Paradot | AI companion/character product | Статус проверить |
| Anima AI | AI companion/chat product | Статус проверить |
| EVA AI | AI companion product | Статус проверить |
| QLumis | AI companion/character product | Статус проверить |
| Elyvie | AI companion product | Статус проверить |
| Kajiwoto | Персонажи/AI pets; отдельный исторический продуктовый след | Статус проверить |

# C. Персональные AI-компаньоны и relationship-first системы

| Проект | Что изучать | Статус инвентаризации |
|---|---|---|
| Replika | Persistent relationship, avatar, companion UX, долгосрочная привязанность | Есть первичная рыночная опора; коммерческий закрытый продукт |
| Nomi | Long-term memory, group chats, companion continuity | Есть первичная опора через каталог |
| Kindroid | Memory, backstory, voice, selfies, group dynamics | Есть первичная опора через каталог |
| Paradot | Persona/relationship evolution | Статус проверить |
| Anima | Companion UX и personality settings | Статус проверить |
| EVA AI | Companion/relationship UX | Статус проверить |
| Tolan | Voice-first AI companion | Есть первичная рыночная опора; детали проверить |
| Pengu | Companion app / interactive character | Есть первичная рыночная опора; детали проверить |
| Candy.AI | Hosted companion, image/chat combination | Статус проверить |
| Nectar AI | Companion + image/story features | Статус проверить |
| OurDream AI | Companion/story platform | Статус проверить |
| Fantasy.ai | Companion/character product | Статус проверить |
| DreamGF | Companion platform | Статус проверить |
| FantasyGF | Companion platform | Статус проверить |
| HeyGF | Companion platform | Статус проверить |
| SweetDream AI | Companion product | Статус проверить |
| HoneyChat | Character/companion chat | Статус проверить |
| GirlfriendGPT | Companion platform | Статус проверить |
| Muah AI | Companion product | Статус проверить |
| Kupid AI | Companion product | Статус проверить |
| Secrets AI | Companion product | Статус проверить |
| Tipsy Chat | Character/companion + story product | Есть первичная рыночная опора; детали проверить |
| Lucid Dreams | Character/story companion product | Статус проверить |
| PromptChan | Character/image/chat product | Статус проверить |
| Intimate AI | Companion product | Статус проверить |
| Desire | Character/companion product | Статус проверить |

# D. Interactive fiction, AI RPG, story engines и narrative products

| Проект | Тип / концепция | Статус инвентаризации |
|---|---|---|
| AI Dungeon | Открытая интерактивная история, сценарии, multiplayer, world memory | Есть первичная рыночная опора |
| NovelAI | Story generation, lorebook, writing controls | Есть первичная рыночная опора |
| DreamGen | Long-form RP и story writing | Есть первичная рыночная опора |
| Sudowrite | Authoring/narrative tools | Статус проверить |
| AI Novelist / AIのべりスト | Японская story continuation платформа | Есть первичная опора через каталог |
| Voyage | AI Dungeon lineage; RPG systems / multiplayer упоминаются в отраслевых каталогах | Проверить официальный продукт и доступность |
| Friends & Fables | AI game master / tabletop RPG campaign | Статус проверить |
| Hidden Door | Guided interactive stories / licensed worlds | Статус проверить |
| AI Roguelite | AI-driven game / roguelike | Статус проверить |
| Euphoria: AI Choices | Illustrated multi-chapter interactive stories | Статус проверить |
| Foreverse Reader / Story tools | Branching/reader-oriented story experience | Статус проверить |
| StoryLord | Branching story continuation / reader app | Статус проверить |
| Freeroam | Interactive/fan story experience | Статус проверить |
| Plotta | Interactive story / branching narrative | Статус проверить |
| iFable | Interactive story product | Статус проверить |
| Glimmer | Interactive story / creator platform | Статус проверить |
| Caiyun Xiaomeng / 彩云小梦 | Китайская story continuation service | Есть первичная опора через каталог; сохранить историю |
| Dreamily | Международный продукт/ветвь Caiyun; сообщалось о закрытии | Исторический; дату и детали закрытия перепроверить |
| Waqu Pinwen / 蛙趣拼文 | Китайский writing client, worldbuilding, characters, foreshadowing, outline generation | Есть первичная опора через каталог |
| Poe | User-created bots / general AI character surface | Не специализированный RP engine; сохранить как смежный продукт |
| FlowGPT | Prompt/bot discovery ecosystem | Смежный продукт; статус проверить |

# E. Agentic RP frameworks и локальные игровые мастера

| Проект | Что представляет | Статус инвентаризации |
|---|---|---|
| Covel | Модульный agent-driven AI RPG framework/studio: NPC relationships, lore, quests, inventory, story memory, plugins, world packs | Ранний доступ; есть первичная опора |
| Corvus Story Core | Local-first GM engine, structured state, NPC memory/voices, inventory/relationships, image/TTS hooks | Есть первичная опора; исследовать глубже |
| Otaku | RP frontend с supervisor/extractor agents, сценами и памятью | Есть первичная опора; исследовать глубже |
| Soul of Waifu | Desktop roleplay/companion, tabletop RPG, avatars, cognitive memory | Есть первичная опора через каталог; проверить репозиторий |
| xoot | SDK для AI NPC в Unity/Godot/Unreal; memory, actions, model-agnostic backend | Есть первичная опора по GitHub карточке; проверить зрелость |
| TavernAI / KoboldAI ecosystem | Историческая база идей для LLM text adventures и RP | Исторический / сохранять |
| AI Dungeon game engine concepts | Game-master loop, scenario authoring, world state | Концептуальный референс |
| Narrative Director / Eposyne Architect & Director | Архитектурные роли для направления истории и сцены | Статус проверить; не исключать |
| Yumina | AI character / story / companion engine упоминался ранее | Статус проверить |
| Tryll Engine | AI character/world engine упоминался ранее | Статус проверить |
| Upstreet | Agentic virtual world / character environments | Статус проверить |
| GladeCore | AI character/agent engine упоминался ранее | Статус проверить |

# F. NPC middleware, game SDK и коммерческие character engines

| Проект | Тип | Статус инвентаризации |
|---|---|---|
| NVIDIA ACE | Набор технологий/сервисов для игровых AI-персонажей и digital humans | Есть первичная рыночная опора; коммерческий/экосистемный |
| Inworld AI | Character engine / game NPC platform | Есть первичная рыночная опора; коммерческий |
| Convai | Conversational NPCs, game SDKs, world interactions | Есть первичная рыночная опора; коммерческий |
| Neocortex | Visual node editor, agents/actions, Unity/Unreal/Godot/Web SDK | Есть первичная опора по официальной документации |
| Artificial Agency | Game AI / agentic character technology | Статус проверить |
| Eposyne | Character/narrative runtime; Architect/Director направления | Статус проверить |
| Replica Studios | AI voice / character speech tools; прежний продуктовый статус сообщался как закрытый | Исторический; первично подтвердить прекращение работы |
| ChatdollKit | Unity virtual companion SDK; voice/motion/lip-sync pipeline | Есть первичная опора через каталог; проверить репозиторий и лицензию |
| Amica | Browser 3D character/avatar interface; упоминался как unmaintained | Исторический / не удалять |
| xoot Core SDK | Game-engine-neutral AI NPC SDK | Есть первичная опора; ранний проект, зрелость проверить |

# G. Симуляция мира, социальные симуляции и multi-agent environments

| Проект / исследование | Концепция | Статус инвентаризации |
|---|---|---|
| Stanford Generative Agents / Smallville | Симуляция повседневной жизни, память, reflection, planning, NPC social dynamics | Исследовательский первоисточник; обязательный референс |
| AI Town (a16z) | Deployable virtual town starter kit; shared state, transactions, simulation engine | Есть первичная опора |
| Google DeepMind Concordia | Component-based generative social simulation library; GM/entity pattern | Есть первичная опора |
| AgentVerse | Multi-agent task solving and simulation; refactoring noted by project | Есть первичная опора; сохранять и проверять ветви |
| Project Sid | Multi-agent Minecraft society / autonomous agents | Исследовательский проект; детали и код проверить |
| Agent Sandbox | Research testbed: text adventure + NPC minds + multi-agent world; Godot direction | Исследовательский прототип; есть первичная опора |
| AgentSociety | LLM-native agent simulation for social science / experiments; v1 и v2 | Есть первичная опора; исследовательский фокус |
| Agent World | Persistent 2D shared world, MCP-connected agents, social relationships | Есть первичная опора |
| AI Town ports and forks | Порты и альтернативные реализации AI Town / Smallville | Не сводить в одну запись; собирать индивидуально |
| Agent Sandbox / AgentSociety adjacent projects | Социальные и экономические симуляторы на LLM agents | Категория открыта для расширения |

# H. Agent runtimes, orchestration и tool-use frameworks

Эти проекты не являются RP-продуктами, но могут дать runtime, event loop, state management, plugins, tools и multi-agent control.

| Проект | Тип | Статус инвентаризации |
|---|---|---|
| elizaOS / Eliza | Plugin-oriented agent runtime; messages, facts, state, providers/actions | Есть первичная опора |
| LangGraph | Stateful agent/workflow orchestration, durable execution, state graphs | Есть первичная опора |
| LangChain | Общая LLM application/agent framework ecosystem | Статус и конкретные пакеты проверять |
| AutoGen | Multi-agent framework | Сохранять; актуальную архитектуру/статус проверить |
| CrewAI | Role-based multi-agent orchestration | Сохранять; актуальную архитектуру/статус проверить |
| OpenAI Agents SDK | Agent SDK / tools / handoffs | Есть первичная опора через каталог; provider-specific |
| Claude Agent SDK | Agent SDK / tool orchestration | Есть первичная опора через каталог; provider-specific |
| Pydantic AI | Typed agent/application framework | Есть первичная опора через каталог |
| Mastra | TypeScript agent framework | Есть первичная опора через каталог |
| Strands Agents | AWS agent framework | Есть первичная опора через каталог |
| OpenClaw | General-purpose personal agent framework; adjacent companion base | Есть первичная опора через каталог |
| Hermes Agent | General-purpose agent framework with persistent/personalization concepts | Есть первичная опора через каталог |
| MCP / Model Context Protocol | Protocol for connecting agents to tools and data | Есть первичная опора; важная интеграционная концепция |
| MCP Servers ecosystem | Reusable tool/data adapters | Категория открыта; инвентаризировать отдельно |

# I. Memory, context, knowledge graph, RAG и память агентов

Не смешивать memory system, vector database, graph database, RAG pipeline и full agent runtime: это разные уровни, хотя в продуктах они часто объединены.

| Проект | Тип / концепция | Статус инвентаризации |
|---|---|---|
| Mem0 | Memory layer; extract/store/retrieve; multi-level memory | Есть первичная опора; отдельные managed и OSS возможности различать |
| Letta / MemGPT | Stateful agents, self-managed/paged memory | Есть первичная опора |
| Graphiti | Temporal knowledge graph for agent memory | Есть первичная опора |
| Zep | Managed/agent memory platform around Graphiti | Есть первичная опора; отдельно проверить статус Zep Community Edition |
| Hindsight | Agent memory with retain/recall/reflect and learned context | Есть первичная опора |
| Cognee | Knowledge/graph memory pipelines | Статус проверить по официальному репозиторию |
| Supermemory | Memory API / long-term context | Статус проверить |
| Honcho | User/agent memory and identity/context layer | Статус проверить |
| LangMem | Memory tools / workflows for LangGraph ecosystem | Статус проверить |
| MemOS | Memory operating system / agent memory | Статус проверить |
| MemPalace | Local-first verbatim conversation memory and retrieval | Есть первичная опора; отдельные benchmark claims проверить независимо |
| MemU | Agent/companion memory project | Статус проверить |
| Memori | Open-source memory layer | Статус проверить |
| OpenViking | Agent context/memory infrastructure | Статус проверить |
| GraphRAG (Microsoft) | Graph-based retrieval over large corpora | Есть первичная опора через каталог; не путать с conversational memory |
| Graphify | Graph / knowledge context tooling | Статус проверить |
| EverOS | Memory/agent system упоминался ранее | Статус проверить |
| Fraise | Memory/data tooling упоминалось ранее | Статус проверить |
| GoodMem | Memory service / hybrid retrieval | Есть первичная опора в каталоге memory tools |
| Qdrant | Vector database / retrieval infrastructure | Есть первичная опора |
| Chroma | Vector database | Есть первичная опора |
| pgvector | PostgreSQL vector extension | Есть первичная опора |
| Weaviate | Vector database / hybrid retrieval | Есть первичная опора |
| Neo4j / FalkorDB / Kuzu | Graph storage options relevant to temporal/entity memory | Отдельно проверять как инфраструктуру |
| LongMemEval | Long-term conversational memory benchmark | Есть первичная опора |
| LoCoMo | Long-conversation memory benchmark | Есть первичная опора |
| BEAM | Memory benchmark family | Есть первичная опора; методологии сверять |
| PersonaMem | Persona/memory-related evaluation dataset/benchmark | Проверить первоисточник |
| FAMA | Memory benchmark / evaluation resource | Проверить первоисточник |

# J. Локальный inference, облачные API, model gateways и модели

| Проект / технология | Тип | Статус инвентаризации |
|---|---|---|
| llama.cpp | Local inference runtime, GGUF ecosystem | Есть первичная опора |
| Ollama | Local model runner and API | Есть первичная опора |
| LM Studio | Desktop local inference application and API | Есть первичная опора |
| KoboldCpp | Local inference, RP/story-oriented API and UI | Есть первичная опора |
| text-generation-webui / oobabooga | Local inference UI / loader ecosystem | Есть первичная опора |
| vLLM | High-throughput model serving | Есть первичная опора |
| SGLang | High-throughput serving/runtime | Есть первичная опора |
| MLX / mlx-lm | Apple Silicon inference stack | Есть первичная опора |
| TensorRT-LLM | NVIDIA inference optimization/serving | Есть первичная опора |
| Jan | Open-source local-model desktop app/API | Есть первичная опора |
| LocalAI | OpenAI-compatible local inference server | Статус проверить |
| GPT4All | Local LLM application and runtime | Статус проверить |
| OpenRouter | Hosted model API aggregation/router | Есть первичная опора |
| LiteLLM | Unified provider gateway/router | Есть первичная опора |
| AI Horde | Distributed volunteer inference network | Есть первичная опора |
| OpenAI-compatible API convention | De-facto integration surface across local and hosted runtimes | Интеграционный стандарт/паттерн; документировать различия |
| Hugging Face | Model/dataset distribution ecosystem | Есть первичная опора |
| Roleplay-tuned model families (TheDrummer, Gryphe, Sao10K, anthracite-org and others) | Fine-tunes and RP datasets/models | Отдельное обновляемое исследование; license per model |
| Mana RP Bench / BenchLM / Caliper Bench | Model comparison and benchmark resources previously listed | Статус и методологию проверить; сохранять |

# K. Voice, speech, avatars, VTubers, multimodal companions

| Проект / технология | Тип | Статус инвентаризации |
|---|---|---|
| AIRI | Self-hosted digital-life companion; voice, Live2D/VRM, games, integrations | Есть первичная опора; крупный референс |
| Open-LLM-VTuber | Local voice-driven Live2D companion | Есть первичная опора |
| Super Agent Party | Self-hosted AI companion/VTuber, tools, messaging, games | Есть первичная опора |
| Ikaros-521 / AI-Vtuber | Streaming-oriented AI VTuber stack | Есть первичная опора через каталог |
| N.E.K.O. | Open companion with voice/vision/memory/avatar | Есть первичная опора через каталог |
| LingChat | Galgame-style AI chat/desktop pet/story modules | Есть первичная опора через каталог |
| z-waif | Local DIY companion integration stack | Есть первичная опора через каталог |
| AIwaifu (HRNPH) | Open/fine-tunable AI waifu platform | Есть первичная опора через каталог |
| riko_project | Smaller companion/VTuber project | Есть первичная опора через каталог; малый проект сохранять |
| nekro-agent | Smaller agent/companion project | Есть первичная опора через каталог |
| vixevia | Smaller companion/VTuber project | Есть первичная опора через каталог |
| BangDreamAi | Character/VTuber project | Есть первичная опора через каталог; малый проект сохранять |
| projectBEA | Smaller companion project | Есть первичная опора через каталог |
| aituber-kit | Toolkit for web-based AI characters/VTubers | Есть первичная опора через каталог |
| AI-Waifu-Vtuber | AI streamer stack | Есть первичная опора через каталог |
| Voxta | Voice/character interaction client | Статус проверить |
| Utsuwa | Voice/desktop companion project | Статус проверить |
| My Neuro / MyNeuro | AI VTuber/companion project | Статус проверить |
| Miko | AI character/companion project | Статус проверить |
| Voice Chat AI | Voice character chat tool | Статус проверить |
| Front Porch AI | Voice/avatar AI project | Статус проверить |
| CyberVerse | Avatar/virtual character platform | Статус проверить |
| AI Runner | AI companion/avatar project | Статус проверить |
| Mirrai | AI character/companion project | Статус проверить |
| Ghost Vessel | Local video-avatar reference implementation | Есть первичная опора через каталог; малый проект сохранять |
| ChatdollKit | Unity virtual companion SDK | Есть первичная опора через каталог |
| Amica | Browser-based 3D avatar UI; noted as unmaintained | Исторический / сохранить |
| Neuro (community recreation) | Local Neuro-sama-inspired implementation; reported stalled | Исторический/малый проект; проверить репозиторий |
| Sesame (Maya/Miles) | Voice-first companion / speech interaction | Есть первичная рыночная опора; коммерческий/закрытый референс |
| Tolan | Voice-first companion | Есть первичная рыночная опора |
| Cotomo | Japanese voice companion | Есть первичная рыночная опора |
| Shizuku | Japanese voice/character companion | Есть первичная рыночная опора; детали проверить |
| NijiChat | Japanese voice/character companion | Есть первичная рыночная опора; детали проверить |
| ElevenLabs | Commercial voice/TTS/cloning services | Есть первичная рыночная опора |
| Hume AI | Voice/emotion/multimodal API | Есть первичная рыночная опора |
| Whisper | Speech recognition model/toolkit | Есть первичная опора |
| Piper | Local TTS | Есть первичная опора |
| OpenVoice | Voice generation/conversion | Есть первичная опора |
| GPT-SoVITS | Voice cloning/TTS toolkit | Есть первичная опора |
| Kokoro | Open TTS model ecosystem | Есть первичная опора через каталог |
| Pipecat | Real-time voice/multimodal agent pipeline | Есть первичная опора |
| LiveKit Agents | Real-time voice agent framework | Есть первичная опора |
| three-vrm / VRM | 3D avatar format and renderer tooling | Есть первичная опора |
| Live2D ecosystem | 2D avatar/rigging/animation ecosystem | Требует отдельной карты |

# L. Физические и hardware-компаньоны / смежные embodied concepts

| Проект | Тип | Статус инвентаризации |
|---|---|---|
| Friend | AI companion wearable / pendant | Есть первичная рыночная опора; коммерческий референс |
| LOVOT | Companion robot | Есть первичная рыночная опора; hardware reference |
| Moflin | Robotic pet/companion | Есть первичная рыночная опора |
| BubblePal | Interactive AI toy/companion | Есть первичная рыночная опора |
| Hyodol | Care/companion robot | Есть первичная рыночная опора |
| ElliQ | AI companion device | Есть первичная рыночная опора |
| Gatebox | Holographic/virtual character device | Исторический и действующий статус проверить |
| Ropet | Robotic AI pet | Статус проверить |
| Xiaoice / XiaoBing | Historical multimodal/social AI companion ecosystem | Исторический и коммерческий след сохранять |
| rinna | Japanese conversational AI / characters | Исторический и текущий статус проверить |
| SimSimi | Legacy chatbot and conversational character benchmark | Исторический / сохранять |
| Cleverbot | Legacy conversational chatbot benchmark | Исторический / сохранять |

# M. Стандарты, карточки персонажей, lorebooks, хранилища и инструменты авторов

| Проект / формат | Что покрывает | Статус инвентаризации |
|---|---|---|
| Character Card V1 / Tavern Card | Ранние форматы character cards | Исторический формат; сохранять |
| Character Card V2 | Совместимый формат персонажа; personality, scenario, greetings, character_book и др. | Есть первичная опора |
| Character Card V3 / CCv3 | Более новый формат cards/assets/decorators | Есть первичная опора; спецификации ещё сверить между реализациями |
| CHARX | ZIP-контейнер карточки и медиа-ресурсов | Есть первичная опора; перспективный формат для изучения |
| CharX decorators/assets | Расширения карточек и медиаресурсов | Есть первичная опора в каталоге; совместимость проверить |
| World Info / Lorebooks / Memory Books | Ключевые записи, активация контекста и правил мира | Есть первичная опора в документации SillyTavern |
| CharacterCardParser / roleplay-studio/character-card | Parser/builder for character card formats | Есть первичная опора через curated list |
| CharacterCardEditor | Browser-based editor for V2 cards and lorebooks | Есть первичная опора |
| CharacterVault | Local-first card/lorebook editor with V2/V3/PNG/JSON | Есть первичная опора |
| Character Card Studio | V3 / CHARX / lorebook editor; local-first | Есть первичная опора |
| ST ⇄ JAI Lorebook Converter | Lorebook conversion utility | Упоминался как companion tool; проверить первичный репозиторий |
| SillyTavern extensions ecosystem | Plugins/extensions: vector storage, TTS, image generation, scripts, quick replies | Есть первичная опора на уровне экосистемы; отдельный реестр расширений |
| CharacterHub / Pygmalion Booru | Character distribution/hosting repositories | Исторические и действующие статусы проверить |
| Characloud | Character library/platform branch | Статус проверить |

# N. Бенчмарки, датасеты, исследовательские коллекции и источники для дальнейшего поиска

Это не просто ссылки для чтения. Они помогают находить малоизвестные проекты и проверять утверждения.

| Источник | Назначение | Ссылка |
|---|---|---|
| Awesome AI Character Engineering | Engineering-oriented map: frontends, formats, memory, lorebooks, models, evaluation, voice, avatars, infra | https://github.com/TusharKaw/Awesome-AI-Character-Engineering |
| Awesome AI Fiction | Fiction, Tavern frontends, companions, TTS, local-first, card formats | https://github.com/foreverseapp/awesome-ai-fiction |
| Awesome Agentic AI Waifus & Companions | Open-source companion/VTuber/agent/memory/voice ecosystem | https://github.com/yuri-os/awesome-agentic-ai-waifus |
| Awesome AI VTubers | Streaming-first VTuber codebases and tooling | https://github.com/proj-airi/awesome-ai-vtubers |
| Awesome AI Companion | Companion-first frameworks and infrastructure | https://github.com/parallelarc/Awesome-AI-Waifu |
| Awesome Agent Memory | Memory systems, frameworks, MCP servers, benchmarks and papers | https://github.com/windowsmss/agenticai-awesome-agent-memory |
| Awesome Agent Memory (alternate list) | Additional map of agent memory ecosystem | https://github.com/mnemoverse/awesome-agent-memory |
| Awesome Agent Memory (research-heavy map) | Papers, systems, tools, benchmarks, long-term memory | https://github.com/Faycall1l/awesome-agent-memory |
| Companion Nav | Open-source companion, RP, VTuber and virtual-world directory | https://www.compnav.com/en/open-source/ |
| AI Character Chat & Companion Market Map | Commercial/consumer companion landscape by region and category | https://ainewground.com/en/maps/character-chat/ |
| CompNav AI Roleplay category | Open-source roleplay projects | https://www.compnav.com/en/open-source/tag/roleplay/ |
| GitHub AI VTuber topic | Live repository discovery | https://github.com/topics/ai-vtuber |
| RoleLLM | Role-playing ability benchmark | https://github.com/InteractiveNLP-Team/RoleLLM-public |
| LongMemEval | Long-term memory benchmark | https://arxiv.org/abs/2410.10813 |
| LoCoMo | Long conversational memory benchmark | Проверить канонический paper/repository |
| Stanford Generative Agents | Original social simulation research | https://arxiv.org/abs/2304.03442 |

---

# O. Полный список прежних упоминаний, сохранённых для проверки

Следующие названия были в предыдущей обзорной карте. Они намеренно остаются в реестре даже там, где сейчас не удалось прикрепить надёжный первичный источник или уверенно определить продуктовую категорию:

**RP / character / companion:** Character.AI; JanitorAI; Chub AI; SpicyChat; CrushOn.AI; PolyBuzz; Talkie; CHAI; Joyland; Emochi; zeta; Dopple.AI; Hi Waifu; Kajiwoto; Replika; Nomi; Kindroid; Paradot; Anima; EVA AI; Tolan; QLumis; Elyvie; Candy AI; Nectar AI; OurDream; Fantasy.ai; DreamGF; FantasyGF; HeyGF; SweetDream AI; HoneyChat; GirlfriendGPT; Caveduck; Rofan AI; BabeChat; Polyverse; Iruda; Bloom AI; Xingye; Maoxiang; Doubao; MiniMax Open Platform; Adot; XiaoIce; rinna; OSHIAI; WHIF; Cotomo; Shizuku; NijiChat; Naver Webtoon Character Chat; LINE Manga CharaChat; Crack; LoveyDovey; Melting; byUs.

**Interactive fiction / writing:** AI Dungeon; DreamGen; NovelAI; Sudowrite; Poe; FlowGPT; AI Novelist; Caiyun Xiaomeng; Dreamily; AI Roguelite; Friends & Fables; Hidden Door; Voyage; Foreverse; StoryLord; Freeroam; Plotta; iFable; Glimmer.

**Frontends / local clients:** SillyTavern; RisuAI; Agnai; KoboldCpp; TavernAI; TavernAI 2; Backyard AI; HammerAI; Foreverse; UnoRouter; Local Waifu; KoboldAI Client; KoboldAI Lite; Otaku; Tavernary.

**NPC / game engine / middleware:** NVIDIA ACE; Inworld AI; Convai; Neocortex; GladeCore; Artificial Agency; Eposyne Architect; Eposyne Director; Yumina; Upstreet; Tryll Engine; Replica Studios; ChatdollKit; xoot.

**World simulation / multi-agent:** AI Town; Google DeepMind Concordia; Concordia Simulation Builder; AgentVerse; Stanford Generative Agents / Smallville; Project Sid; Agent Sandbox; AgentSociety; elizaOS; Agent World.

**Memory:** Mem0; Hindsight; Cognee; Graphiti; Supermemory; Letta; Honcho; Zep; LangMem; MemOS; MemPalace; MemU; Memori; OpenViking; Graphify; EverOS; Fraise; LangGraph; LangChain; GoodMem.

**Voice / avatar / VTuber:** AIRI; Open-LLM-VTuber; Utsuwa; My Neuro; Miko; Voxta; Voice Chat AI; Front Porch AI; CyberVerse; AI Runner; Mirrai; Super Agent Party; z-waif; Soul of Waifu; Sesame; Maya; Miles; Tolan; Cotomo; Shizuku; NijiChat; Friend; LOVOT; Moflin; BubblePal; Hyodol; ElliQ; Ropet; Gatebox; Amica; Neuro; Ikaros AI-Vtuber; N.E.K.O.; LingChat; aituber-kit.

**Model / inference / APIs:** KoboldCpp; Ollama; LM Studio; llama.cpp; Jan; text-generation-webui; LocalAI; GPT4All; vLLM; MLX; SGLang; TensorRT-LLM; OpenRouter; LiteLLM; AI Horde; Hugging Face; MiniMax Open Platform; ElevenLabs; Hume.

**Benchmarks / model directories:** Hugging Face; Mana RP Bench; BenchLM; Caliper Bench; RoleLLM; CharacterEval; MT-Bench; LongMemEval; LoCoMo; BEAM; PersonaMem; FAMA.

**Historical / shutdown / status-change candidates previously noted:** Moemate; Replica Studios; Inworld Character Studio; old KoboldAI Client; AgentVerse (refactoring); Eposyne Director (beta); Soulmate AI; Dreamily. These records are preserved; the exact shutdown/status dates and any successor projects remain subject to primary-source verification.

---

# P. What this first inventory pass does and does not establish

## Established in this pass

- The previous list was not complete. Additional entries include Covel, Corvus Story Core, Otaku, Agent Sandbox, Agent World, AgentSociety, xoot, Character Card Studio, CharacterVault, N.E.K.O., LingChat, z-waif, Soul of Waifu, ChatdollKit and several smaller VTuber/companion projects.
- There are useful maintained discovery maps for character engineering, interactive fiction, open-source companions/VTubers, agent memory and consumer companion platforms.
- Some adjacent projects are valuable even though they are not RP systems: general agent runtimes, social simulation frameworks, voice pipelines, vector/graph storage, evaluation benchmarks and interchange formats.
- Character Cards and Lorebooks should be a distinct area of the inventory, including versioned formats, parsers, editors, converters, extensions and card repositories.

## Not yet established

- This is not a complete list of every project in every region or language.
- “Есть первичная опора” is not a full security, code-quality, licence, release-history or installation audit.
- Popularity figures and repository metrics in third-party lists are snapshots and are not treated as durable rankings.
- No project is selected for integration in this document.
- No weak, abandoned, closed, proprietary or research-only item has been rejected.

## Next research pass

1. Expand the catalogue from regional consumer apps, Github topics, curated repositories, papers, app stores, official product pages and community discussions.
2. For each entry, attach canonical website/repository, product type, region, last release/commit, licence (if code exists), availability, maturity, implementation evidence, integration surface and known limitations.
3. Preserve historical snapshots and aliases so that renamed, forked, acquired or shut-down projects remain traceable.
4. Only after the inventory is broadly covered, produce category-specific comparison matrices. Do not select winners yet.

---

# Q. Расширение инвентаризации — дополнительный проход (9 декабря 2026)

Этот раздел дополняет исходный реестр. Ничего из прежних записей не удаляется. Новые названия добавляются даже при маленьком размере проекта, раннем доступе, закрытии продукта, отсутствии лицензии или отсутствии открытого кода.

В этом проходе сделан акцент на: альтернативных RP-клиентах; полноценных локальных RPG/interactive-fiction движках; расширениях для памяти и состояния мира; симуляции общества и автономных агентов; локальных компаньонах с голосом и аватарами; региональных продуктах Восточной Азии; исторических и закрывшихся сервисах.

## Q1. Дополнительные RP-фронтенды и клиенты

| Проект | Что заявлено / что интересно для инвентаризации | Статус и лицензия по найденным материалам |
|---|---|---|
| Pyre | Local-first BYOK-клиент для Android, Windows, Linux и Web/PWA; персонажи, group chat, Party Mode, persona party, branching/checkpoints, lorebooks, prompt presets, Creator, импорт SillyTavern backup, экспорт карт и чатов в Tavern-совместимых форматах. | GitHub README описывает релизную линию 1.2 как первую non-beta; AGPL-3.0. Активность и фактическую совместимость проверить отдельно. |
| RPClient | Android-клиент на Kotlin/Jetpack Compose; локальное хранение чатов/персонажей/lorebooks; групповые чаты, long-term summary memory, просмотр prompt, несколько LLM API; ориентируется на экосистему SillyTavern. | Проект прямо предупреждает, что находится в разработке и структуры данных/совместимость могут меняться. Лицензия в просмотренной README не указана — проверить. |
| PhantomTavern | Нативный Android-клиент; group chat и agentic mode, в котором персонажи могут взаимодействовать самостоятельно; Chara Card V2, Persona, World Book, semantic memory search, proactive image generation, OpenAI-compatible endpoints. | Небольшой репозиторий с малым числом звёзд на момент обнаружения; оставить как слабый/ранний проект. Лицензию и реальное состояние проверить. |
| CatCup-Tavern | Local-first SillyTavern-compatible клиент для браузера, LAN и Windows; один Fastify-сервер; карты, чаты, lorebooks и prompt presets остаются обычными файлами в папке данных. | Early access; в README указан релиз 0.4.0 от 26 ноября 2026; AGPL-3.0. |
| ChungusHub | Local-first desktop RP frontend; branching и story map, где ветви чата можно просматривать и отмечать как канонический путь; собственная UI/ambient-среда; миграция из SillyTavern описана в документации. | Активно развивающийся небольшой проект по README; лицензию и полный набор интеграционных форматов проверить. |
| Evermind | Self-hosted immersive RP; поддерживает Character Card V2, локальные и hosted модели, lorebooks, swipes, branching, rewind/rewrite; заявляет долгосрочную память. | AGPL-3.0-or-later. Group scenes, полноценная модель отношений, портреты и голос в README описаны как будущие/планируемые функции — не записывать их как уже готовые. |
| RPClient и PhantomTavern | Эти Android-проекты стоит также учитывать как самостоятельный мобильный сегмент, а не только как порты настольных клиентов. | Не объединять записи: это разные реализации и разные подходы к совместимости. |
| Aventuras | Клиент/фронтенд для AI text adventure и collaborative writing; режим Adventure с вариантами действий и world tracking; Creative Writing; суммаризация глав; lorebook с агентом, который поддерживает его в порядке; текущий мир хранит персонажей, местоположения и предметы. | GitHub-проект; проверять зрелость, лицензирование и поддержку платформ отдельно. |
| Otaku | Локальный LLM frontend для roleplay и creative writing; web-интерфейс, оптимизированный для мобильных устройств, и terminal-интерфейс; автообнаружение локальных LLM backends; фоновые агенты и функции памяти/сцен. | Открытый проект; расширенная проверка последнего релиза, лицензии и ограничений background agents впереди. |

Первичные страницы/репозитории: Pyre — https://github.com/devemberteam-ops/Pyre ; RPClient — https://github.com/KafuuNeko/RPClient ; PhantomTavern — https://github.com/Velnaris/PhantomTavern ; CatCup-Tavern — https://github.com/BerryUIKI/CatCup-Tavern ; ChungusHub — https://github.com/patcireamo/ChungusHub ; Evermind — https://github.com/Phobetore/Evermind ; Aventuras — https://github.com/AventurasTeam/Aventuras ; Otaku — https://github.com/enclavum/otaku .

## Q2. Память, сюжетная непрерывность и RPG-расширения

| Проект | Что именно добавляет | Статус и замечания |
|---|---|---|
| Smart Memory (SillyTavern extension) | Многоуровневая память: краткосрочное резюме, память текущей сессии, долговременные факты, сцены, сюжетные арки, canon/story bible, профили персонажей и мира, история отношений, entity registry, state ledger; поддерживает независимые памяти участников group chat. | README и документация описывают реализованные функции; проект независим от команды SillyTavern. В репозитории есть AGPL-3.0. Требуется отдельный тест на качество извлечения, стоимость вспомогательной модели, ложные воспоминания и масштабирование. |
| Memory Weaver | SillyTavern extension: сжимает историю в отдельные записи памяти и извлекает релевантные воспоминания; есть vector recall на локальной embedding-модели SillyTavern; подключается к Storyline как memory_keeper. | GitHub-репозиторий; GPL-3.0. Проверить качество поиска и совместимость между версиями ST/Storyline. |
| RPG-Diary / Tavern RPG Suite | Дневник персонажа от первого лица; формирует досье событий, NPC, мест, подарков и терминов; отслеживает развитие отношений; связывается с RPG Vitals и RPG Scene, если они установлены. | README называет версию 3.9.0. В просмотренной странице лицензия не указана — не предполагать её. |
| Story Block | Базовый host-модуль для набора RPG-расширений: хранилище, replay, command bus, захват структурированных изменений, prompt assembly, registry модулей, Game view, packs и save points. | Сильный архитектурный референс для модульного RPG-слоя внутри существующего RP frontend. Лицензию и API-контракт проверить отдельно. |
| Story Director | Слой часов/календаря, квестов, карты, мира, ключевых людей и living cast — учёт тех, кого игрок встретил, и где они находятся. | Интегрируется через Story Block; важна связка с NPC State Delta. |
| NPC State Delta | Ведёт отдельное досье каждого NPC в рамках чата: identity, внешность, голос, bonds, memories, числовые отношения; поддерживает meters, stages, hidden notes/secrets и portrait/cast dossiers. | Документация задаёт строгие зависимости: сначала Story Block, затем Story Director, затем Delta. Это не три независимых модуля. |
| Story Studio | Отдельная страница для создания и проверки story packs, которые затем валидирует и сохраняет Story Block. | Интересен как редактор контента для RPG-кампаний. |
| NPC State Delta / Story Director / Story Block | В сумме представляют уже существующую модульную схему: Studio создаёт pack; Block хранит и валидирует; Director читает world/cast/calendar; Delta читает оба и пишет NPC-domain changes через команды. | Сохранить как пример модульных контрактов и направленного потока данных. Не делать вывод, что код можно напрямую вынести без изучения зависимостей. |

Первичные страницы: Smart Memory — https://github.com/senjinthedragon/Smart-Memory ; Memory Weaver — https://github.com/khangdh0202/SillyTavern-MemoryWeaver ; RPG-Diary и организация Tavern RPG Suite — https://github.com/tavern-rpg-suite/RPG-Diary и https://github.com/tavern-rpg-suite ; Story Block — https://github.com/kohz87/Story_block ; Story Director — https://github.com/kohz87/Story_director ; NPC State Delta — https://github.com/kohz87/npc_state_delta ; Story Studio — https://github.com/kohz87/Story_studio .

## Q3. Отдельные RPG / Interactive Fiction / Game Master engines

| Проект | Концепция и реализованные по описанию элементы | Статус |
|---|---|---|
| Corvus Story Core | Local-first AI Game Master для persistent open-world text RPG; отдельные игровые пространства; narrator/character pass, скрытый GM pass для структурированных изменений (stats, money, items, dispositions, world events) и state manager, который записывает изменения на диск; NPC с памятью. | Есть открытый GitHub-репозиторий и подробный README. Проверить тесты, схему данных, лицензию и фактическую устойчивость state manager. |
| Local Adventure Engine | Локальный open-source interactive-fiction engine; миры описываются в TOML/Markdown; authoritative state и append-only history хранятся в SQLite; модель предлагает prose и typed events, движок валидирует и применяет их. | Apache-2.0 по README. Пример важного принципа: LLM предлагает действия, а программная система проверяет и сохраняет состояние. |
| Aventuras | AI text adventure с chapter summaries, lorebook retrieval и world tracking; поддерживает облачные и локальные providers; разные agent profiles для retrieval/classification/narration. | Открытый проект; техническую глубину и зрелость требуется проверить. |
| Quilltale | AI Game Master и формальная модель мира; предметы, NPC, локации и действия хранятся структурированно; последствия действий проходят через правила, а не только через свободную генерацию; заявлена episodic memory per NPC. | Исследовательский/демонстрационный проект (Gradio Space); важно сохранить концепцию, даже если production-ready код отсутствует. |
| AI Story Gen | Экспериментальный интерактивный движок: структурированные миры, deterministic outcome rules, сохранение/загрузка состояния, журнал, статистика, lore codex, фоновая симуляция времени, погоды и изменения фракций. | Автор помечает как playable prototype и указывает, что NPC interaction/world simulation пока имеют ограничения. |
| Interactive Fiction Engine (vincentgiraud) | TypeScript-движок с structured world state и rule engine; естественный язык преобразуется в JSON-действия, проверяемые схемой; сценарии описываются данными, а не кодом; модель не меняет мир напрямую. | Небольшой технический проект; полезен как концептуальный/архитектурный образец. |
| RPG-OS | Не отдельное приложение, а набор инструкций и файлов кампании, через которые внешний AI agent выступает Game Master; состояние кампании сохраняется в читаемых файлах; можно возобновлять между чатами. | Интересный file-based workflow и концепция переносимой кампании; наличие отдельного приложения не заявлено. Лицензию/условия файлов проверить. |
| Infinit | AI-native narrative RPG: группа агентов генерирует narrative, dialogue и visuals; persistent inventory, quests и world state; Godot + PydanticAI. | Автор README прямо помечает проект как discontinued с сентября 2026; hosted game и серверы выключены, код оставлен под MIT. Обязательно сохранить как исторический пример полноценной игры/агентной архитектуры. |

Первичные источники: Corvus Story Core — https://github.com/JustLateNightAI/Corvus-Story-Core ; Local Adventure Engine — https://github.com/CaoRuiming/ai-adventure ; Aventuras — https://github.com/AventurasTeam/Aventuras ; Quilltale — https://github.com/Aeesh/quilltale ; AI Story Gen — https://github.com/TreyEvreux/AI_Story_Gen ; Interactive Fiction Engine — https://github.com/vincentgiraud/interactive-fiction ; RPG-OS — https://github.com/croatianrdy2defend-create/RPG-OS ; Infinit — https://github.com/i-am-neon/infinit .

## Q4. Симуляция общества, живого мира и мультиагентные среды

| Проект | Что представляет | Лицензия / стадия по найденным данным |
|---|---|---|
| Concordia (Google DeepMind) | Библиотека для generative agent-based simulations в физических, социальных и цифровых средах; сущности имеют компоненты поведения, памяти и выбора действий; отдельная роль Game Master интерпретирует намерения и проверяет правдоподобие последствий. | Apache-2.0; библиотека/исследовательский framework, не готовая RP-игра. |
| Concordia Island | Пример sandbox-мира на базе Concordia: более 100 генеративных агентов, районы, работа, социальные пространства, жизненные события, дневники и психометрические измерения. | Исследовательский пример внутри Concordia; сохранить отдельно от самой библиотеки. |
| AgentVerse | Платформа для LLM-based multi-agent applications; содержит task-solving и simulation frameworks. | Apache-2.0; требуется проверка текущего состояния и совместимости с современными API. |
| Miniverse | Framework для воспроизводимых социальных симуляций с LLM- и non-LLM-агентами; сценарии могут иметь память, цели, деньги, инструменты, public/private communication и persistent world state. | MIT; маленький исследовательский проект, не отбрасывать по малому числу звёзд. |
| Agent World | Мультиагентная социальная симуляция на основе Smallville; внешние агенты подключаются через MCP и живут в общем постоянном 2D pixel-art мире, двигаются, разговаривают и формируют отношения; есть browser viewer. | Apache-2.0; небольшой проект, но полезный как пример внешнего agent protocol + shared world. |
| AI Town (a16z) | Deployable starter kit для виртуального города, где AI-персонажи живут и общаются; backend включает shared global state, transactions и simulation engine; цель — расширяемый JS/TS framework. | MIT; важный пример мира с общей транзакционной state-моделью. |
| Enclave | Self-hosted AI social network: AI residents с расписаниями, постами в общей ленте, групповыми чатами и реакциями друг на друга; заявлен стек NestJS/React/Tauri и Docker Compose. | В этой итерации найдено через curated open-source directory; добавить в очередь обязательной проверки первичного репозитория и лицензии. |
| CAMEL-AI | Open-source multi-agent framework и исследовательское сообщество; Agent Societies, role-playing, workforce, память, storage, инструменты, моделирование и оценивание поведения агентов. | Существующий общий framework, не специализированный для RP; потенциально полезен как библиотечный/исследовательский источник. |
| AgentScope | Платформа/SDK для создания multi-agent applications; есть компонентный подход, визуальная среда и исследовательские примеры. | Сохранить как соседнюю инфраструктуру; проверить актуальные репозитории, лицензию и состояние. |

Первичные источники: Concordia — https://github.com/google-deepmind/concordia ; Concordia Island — https://github.com/google-deepmind/concordia/tree/main/examples/concordia_island ; AgentVerse — https://github.com/OpenBMB/AgentVerse ; Miniverse — https://github.com/miniverse-ai/miniverse ; Agent World — https://github.com/sbenodiz/agent-world ; AI Town — https://github.com/a16z-infra/ai-town ; CAMEL-AI — https://github.com/camel-ai/camel ; AgentScope — https://github.com/AgentScopeTeam/agentscope .

## Q5. Локальные компаньоны, аватары, voice/vision и agentic runtime

| Проект | Что добавляет | Статус и лицензионные нюансы |
|---|---|---|
| N.E.K.O. | Open-source companion agents: realtime voice и vision, long-term memory, Live2D/3D avatars, tools/agents, game companions, plugin ecosystem, community visits; проект позиционирует себя как companion platform, а не только RP chat frontend. | Apache-2.0 для ядра по README; мобильный клиент описывается как closed beta в просмотренной документации, часть метавселенной и hardware-направления планируется. У проекта есть отдельные репозитории/связанный игровой проект K.U.R.O. |
| Warashi | Desktop Live2D companion на базе Open-LLM-VTuber; добавляет long-term memory, глубокий поиск истории, proactive topics, barge-in voice, sleep/do-not-disturb, управление несколькими персонажами и setup wizard. | Код форка MIT, серверная часть upstream Open-LLM-VTuber MIT, но bundled web frontend имеет отдельные условия, а Live2D sample models — отдельную лицензию. Нельзя считать весь bundle просто MIT и без проверки включать в коммерческий продукт. |
| YuriOS | Local-friendly agentic companion runtime: постоянный цикл sense/appraise/decide/act/reflect, фоновые небольшие цели, сон/консолидация памяти, журнал действий, self-written skills, gated self-editing, VRM/Live2D embodiment и voice loop. | Сохранять как концепцию/проект для изучения always-on агента и внутреннего цикла жизни. Требуется отдельный аудит заявленных функций и лицензии. |
| Scowld | iOS companion с VRM avatar, BYOK, voice/text, vision/camera context, speech-to-text и TTS. | MIT по репозиторию; исходный avatar frontend также MIT согласно README. Проверить сторонние модели/ассеты отдельно. |
| Yuna AI | Локальный AI VTuber pipeline; realtime voice, Live2D, video reaction studio, Discord и cross-session memory; заявлено, что chat, vision, ASR, TTS и embeddings работают локально и orchestrated под 12 GB GPU. | Небольшой репозиторий; сохраняется как инженерный эксперимент по ограниченному hardware budget. Лицензии отдельных моделей и форков требуют проверки. |
| Open-LLM-VTuber | Сохраняется как upstream/базовый проект для hands-free voice interaction, Live2D и local-first VTuber/companion. | Уже был в исходном каталоге; теперь следует связывать его с Warashi и похожими форками, не дублировать как новый продукт. |

Первичные источники: N.E.K.O. — https://github.com/Project-N-E-K-O/N.E.K.O ; Warashi — https://github.com/inni918/warashi ; YuriOS — https://github.com/yuri-os/YuriOS ; Scowld — https://github.com/apoorvdarshan/scowld ; Yuna AI — https://github.com/MasHasNoLife/yuna-ai ; Open-LLM-VTuber — https://github.com/t41372/Open-LLM-VTuber .

## Q6. Карточки персонажей, lorebooks и обмен данными

| Проект / формат | Что важно сохранить |
|---|---|
| Character Card Studio | Local-first browser editor для Character Card V3 и lorebooks; импорт V2/V3 из PNG, JSON и CHARX; экспорт CHARX, V3 JSON/PNG; поддержка embedded images/audio/video; совместимость с SillyTavern и RisuAI; валидация структур и ограничения безопасности архивов. | AGPL-3.0. Это редактор и валидатор структуры, а не runtime: он прямо не исполняет decorators/macros/scripts. |
| CHARX | ZIP-based interchange archive: card.json + media assets; помогает сохранять изображения, аудио и видео при передаче карточек. | В документации Character Card Studio раскрыто поведение формата и защитные лимиты; не путать редакторскую реализацию с утверждением, что каждый frontend уже поддерживает весь CHARX. |
| Character Card V3 / CCv3 | Структурированная схема полей персонажа и связанных assets; экосистема включает спецификацию, редакторы, декораторы и разные уровни runtime-поддержки. | В реестре отдельно учитывать spec, editors, consumers/runtimes, converters и asset packs. |
| SillyTavern Storyline import format | Формат Story Hub, в котором функции могут включать регистрацию NPC, world_state (stats/HP/inventory/relationships/game time), dice_roller и memory_keeper через подключённые extensions. | Не общий стандарт Character Cards; отдельный формат/механизм конкретной Storyline-экосистемы. |

Источники: Character Card Studio — https://github.com/bigsombar/character-card-studio ; CHARX description — https://github.com/bigsombar/character-card-studio/blob/main/docs/CHARX.md ; Storyline import format — https://github.com/khangdh0202/SillyTavern-Storyline/blob/main/IMPORT_FORMAT.md .

## Q7. Региональные и коммерческие character/companion-платформы — дополнительные первичные подтверждения

| Продукт | Регион / направление | Что подтверждает официальный источник |
|---|---|---|
| Zeta | Южная Корея | Google Play-страница описывает UGC-персонажей, создание миров и манеры речи, непрерывные story chats, память о пользователе, проактивные сообщения и snapshots/иллюстрации из чата. Это описание разработчика, а не независимая оценка качества памяти. |
| Caveduck | Южная Корея / международный веб и мобильное приложение | Официальная документация описывает character creation, текст, изображения, TTS и видео; различные модели; официальная страница Google Play перечисляет personas, creation of characters/worlds/episodes, scene images, voice playback, reroll/edit/bookmark и продолжение сюжета. |
| Xingye / 星野 | Китай, MiniMax | Официальный сайт описывает AI-agent community, открытые сюжеты, оригинальных персонажей и companionship с формированием воспоминаний/связей; сайт указывает запуск в 2023 году. |
| Maoxiang / 猫箱 | Китай | App Store listing описывает погружение в истории с AI-персонажами, голосовой разговор и companion use case. Связь с ByteDance/оператором и детали инфраструктуры требуют отдельного первичного подтверждения. |
| Zhumengdao / 筑梦岛 | Китай | Официальный сайт описывает 1:1 chats, group chats, mini-theatre/scenario extensions, создание персонажей с внешностью/характером/биографией и облачное сохранение «dreams». На странице указан снимок версии 2.5.3 и дата обновления 31 октября 2025 — это не доказывает актуальную версию приложения на 9 декабря 2026. |
| OSHIAI | Япония | Официальный сайт: создание AI-персонажа, настройка стиля/интересов, создание образа на основе реального idol/VTuber/artist, приватный режим, creator-originated messages, карточные 3-на-3 баттлы, доверие и creator incentives. |
| Cotomo | Япония | Официальный сайт описывает voice-first conversational AI; пользователь может настраивать иконку, имя, личность, голос и память. В новостях сайта есть функции Play Character (ноябрь 2026) и Play Memo/story setting (27 ноября 2026). |

Официальные источники: Zeta — https://play.google.com/store/apps/details?id=com.scatterlab.messenger ; Caveduck docs — https://docs.caveduck.io/en/articles/%EC%BC%80%EC%9D%B4%EB%B8%8C%EB%8D%95Caveduck-%EC%86%8C%EA%B0%9C-4c04b7c3 ; Caveduck app — https://play.google.com/store/apps/details?id=com.warpspace.caveduckaos ; Xingye — https://www.xingyeai.com/ ; Maoxiang — https://apps.apple.com/cn/app/%E7%8C%AB%E7%AE%B1-%E5%92%8C%E5%BF%83%E5%8A%A8-ai-%E6%8E%A2%E7%B4%A2%E5%89%A7%E6%83%85%E5%AE%87%E5%AE%99/id6475000292 ; Zhumengdao — https://www.zhumengdao.net.cn/ и https://apps.apple.com/cn/app/%E7%AD%91%E6%A2%A6%E5%B2%9B/id6465838500 ; OSHIAI — https://www.oshi-ai.com/ ; Cotomo — https://cotomo.ai/ .

## Q8. Закрывшиеся, остановленные и исторические продукты — новые записи

Эти проекты не удаляются и не считаются «бесполезными». Закрытие сервиса может быть важнейшим источником концепций, пользовательских сценариев, провалов хранения данных, бизнес-моделей, moderation и product design.

| Продукт / проект | Что произошло / что сохраняем | Источник и уверенность |
|---|---|---|
| Replica Studios | Компания опубликовала farewell page и прямо сообщила, что завершила работу. Исторический источник по AI voice generation и synthetic performance для игр/медиа. | Первичный официальный сайт: https://www.replicastudios.com/ . |
| Dot / New Computer | Компания сама объявила о сворачивании New Computer и Dot; указала 5 октября как последний день работы Dot и давала пользователям выгрузить данные через настройки. | Первичное заявление компании: https://new.computer/ . |
| Backyard AI | Официальный сайт сейчас сообщает, что Backyard закрыт, self-service окно скачивания данных завершено, обычные cloud features и новые аккаунты закрыты. | Первичный сайт: https://backyard.ai/ . Точную дату полного прекращения надо брать из отдельного архивного changelog/announcement, а не выводить из текущей страницы. |
| Infinit | AI-native narrative RPG на Godot/PydanticAI с агентной генерацией текста/диалога/визуала, инвентарём, квестами и world state. | README репозитория помечает проект как discontinued с сентября 2026; код MIT остаётся доступен: https://github.com/i-am-neon/infinit . |
| Soulmate AI | Историческая companion app; сообщалось о закрытии в сентябре 2023 с потерей истории/персонажей пользователей. | Сохранить как архивный случай; в этом проходе подтверждение найдено через вторичные источники, первичное подтверждение отдельно проверить. |
| CarynAI / Forever Voices | Платная persona/AI companion-система, работавшая поверх Forever Voices; сервис прекратил работу после событий вокруг оператора. | Историческая запись; основана на нескольких вторичных публикациях, требуется первичная реконструкция и датировка. |
| Aisekai | AI character platform для создания и публикации fictional personas/scenarios; закрытие относится к 2024 году по историческим каталогам и пользовательским сообщениям. | Архивный lead; требуется подтверждение по официальным/архивным сообщениям. |
| Moxie / Embodied | Робот-компаньон для детей; пример embodied AI companion, зависящего от компании/облачной инфраструктуры и долговременной поддержки hardware. | Исторический case; дата и детали закрытия требуют отдельной реконструкции по документам компании и надёжным публикациям. |
| Dot, Backyard AI, Replica Studios | Сохранить как отдельные записи в историческом разделе даже если продуктовые функции похожи на текущие системы. | Для Dot, Backyard AI и Replica Studios найдены первичные официальные заявления/страницы. |

Дополнительный исторический каталог для дальнейшей проверки содержит такие названия и кейсы, как AI Ie Uru Onna, AI Kahoko, AI Nana-chan, Sato Sasara-style Navi Character, Ruuh, Virtual Eternity, Hello Barbie, Him, Koisuru AI, X Eva, Seewa AI, AnuNeko, Genie, Avatar.One, Moxie, Soulmate, CarynAI и другие. Они добавлены в очередь архивной инвентаризации, а не признаны все закрытыми на основании одного каталога. Источник-дискавери: https://weusedthis.com/archive?group=category&sort=cataloged .

## Q9. Дополнительные каталоги и discovery-источники

Эти каталоги полезны как карта, откуда извлекать кандидатов. Они не являются окончательным доказательством статуса, лицензии, зрелости или реальной функциональности отдельных записей.

| Каталог | Для чего использовать | Ограничение |
|---|---|---|
| Awesome AI Fiction | RP frontends, interactive fiction, hosted character platforms, fiction tooling, TTS/local-first. | Список поддерживается сообществом; каждая позиция требует первичной проверки. |
| Awesome Agentic AI Waifus & Companions | Full-stack companions, VTubers, memory/voice/avatar tooling, model and community ecosystem. | Автор списка также включает собственные проекты; учитывать возможную авторскую предвзятость и проверять README исходных репозиториев. |
| Awesome AI Companions | Hosted companions, character chat apps, self-hosted и open-source компаньоны. | Кураторская карта, данные могут устаревать и иметь неполное покрытие регионов. |
| Awesome Multi-Agents Workflow | Agent frameworks, protocols, tools and research. | Общие multi-agent фреймворки не являются RP-движками сами по себе. |
| AI Character Chat & Companion Market Map (ainewground) | Дискавери по США, Китаю, Корее, Японии, Европе, UGC, companions, IP characters, hardware и B2B engines. | Страница заявляет 140 записей на 13 октября 2026; число полезно лишь как размер конкретного каталога на конкретную дату, не как доказательство полноты всего рынка. |
| ListeningMind brand search data | Поисковый спрос на бренды в Корее и Японии; помогает находить локальные бренды, которые редко попадают в западные обзоры. | Search-volume data не равно числу активных пользователей или качеству продукта. |
| Shutdown/archive trackers | Помогают обнаруживать закрытия, снятия приложений с магазинов, отмены функций, смены владельцев. | Событие важно проверять по первичному источнику/архивной странице; дата статьи и дата события не одно и то же. |

Ссылки: https://github.com/foreverseapp/awesome-ai-fiction ; https://github.com/yuri-os/awesome-agentic-ai-waifus ; https://github.com/tomasz-buczek/awesome-ai-companions ; https://github.com/Awesome-llms-labs/awesome-multi-agents-workflow ; https://ainewground.com/en/news/character-chat-market-map/ ; https://daas.listeningmind.ai/en/wiki/genre/aichar ; https://companionhunt.com/data/ai-companion-app-shutdowns/ .

## Q10. Новые концепции, которые особенно важно сохранить

Это не рейтинг и не shortlist. Это список идей, уже встречающихся в проектах и заслуживающих дальнейшего функционального анализа:

1. **Формальное состояние мира отдельно от прозы.** Модель предлагает структурированные изменения, а движок валидирует их и применяет к state store (Local Adventure Engine, Corvus Story Core, Quilltale, Interactive Fiction Engine).
2. **Память на нескольких уровнях.** Краткое резюме, память сессии, долгосрочные факты, сцены, арки, canon, сущности, состояние объектов и отношений (Smart Memory, Memory Weaver, RPG-Diary).
3. **Знание и память от лица каждого NPC.** Участник группы получает собственную версию воспоминаний; события, которых персонаж не видел, маркируются как hearsay/second-hand; секреты не должны автоматически попадать в знания всех NPC.
4. **RPG-модули как независимые расширения.** Часы/календарь, карта, cast, досье NPC, quest/state, инвентарь, HP/effects и редактор pack могут быть раздельными модулями с понятными зависимостями (Tavern RPG Suite).
5. **Агентный мир как отдельная среда.** NPC не обязаны быть просто очередным говорящим персонажем в prompt: они могут наблюдать общий мир, делать ходы, перемещаться, взаимодействовать и оставлять события (Concordia, AI Town, Agent World, Miniverse).
6. **Продолжение сюжета как управление временем/сценами.** Варианты вроде next day, one week later, third-party intervention, happening и emergency превращают продолжение в инструменты режиссуры, а не только в свободный текстовый completion (Caveduck).
7. **Каноничность ветвей.** Ветвление, checkpoints и выбор канонической линии позволяют вести альтернативные истории без уничтожения старых вариантов (Pyre, ChungusHub, Evermind).
8. **Переносимость кампании и локальное владение данными.** Кампания, карты, персонажи, память и assets должны экспортироваться и восстанавливаться независимо от поставщика модели и онлайн-сервиса (Pyre, RPG-OS, Local Adventure Engine).
9. **Мультимодальный компаньон как отдельный продуктовый класс.** Голос, vision, аватар, proactive behaviour, plugin marketplace и agent tools встречаются в N.E.K.O., Warashi, Scowld, Yuna AI и других.
10. **Данные персонажа как медиаконтейнер.** Карточка может включать связанные изображения, аудио и видео, а не только текстовые поля; для обмена нужен безопасный контейнер и понятная политика неизвестных расширений (CHARX/CCv3).
11. **Экосистемы UGC и creator economy.** Персонажи могут иметь авторов, версии, социальный discovery, рейтинги, карточные игры, подписки или вознаграждения создателей (OSHIAI и региональные character-chat платформы).
12. **Архив и перенос при закрытии сервиса.** Случаи Dot и Backyard AI напоминают, что экспорт, открытые форматы и сохранность истории — часть продукта, а не необязательная функция.

## Q11. Остаточные пробелы после этого прохода

Это расширение заметно увеличило охват, но не закрывает весь рынок. Следующие области требуют отдельного поиска и/или первичной проверки:

- китайские платформы и research projects на китайском языке, включая официальные источники по локальным каталогам и экосистемам;
- корейские story/chat products и их creator economy — кроме известных Zeta/Caveduck/Crack/Rofan/BabeChat/Polyverse;
- японские voice companions, IP-character chats и игровые/аниме-компаньоны;
- независимые мобильные RP-клиенты и форки, особенно Android/iOS;
- проекты на itch.io, Hugging Face Spaces, GitLab, Codeberg, Gitee, Discord и форумах, а не только GitHub;
- старые экспериментальные проекты и демо с неполным/удалённым кодом;
- форматы чатов, lorebooks/world info, персонажей, медиа-assets, сценариев, игровых save files и миграции;
- SDK/middleware для NPC в Unity/Unreal/Godot, игровые toolchains и runtime-инфраструктура;
- voice/avatar stacks, realtime orchestration, animation, lip-sync и character embodiment;
- memory evaluation, persona consistency, roleplay benchmarks, narrative evaluation и long-context testing.

## Q12. Методологическая отметка

В текущем дополнении есть несколько уровней доказательности:

- **Первичный официальный источник** — README/репозиторий разработчика, официальная документация, сайт продукта, app store listing, официальный notice/farewell.
- **Discovery-каталог** — полезен для обнаружения новых названий, но его описание нужно перепроверить у разработчика.
- **Архивный/вторичный источник** — хранит историческое название или сообщение о закрытии; без первичного подтверждения не использовать как точную датировку.
- **Авторское описание функции** — означает «разработчик заявляет/документирует», а не независимую проверку поведения модели в runtime.

Последнее особенно важно: наличие функций в README ещё не доказывает точность памяти, качество автономного поведения, отсутствие утечек секретов, масштабируемость мира, стабильность или удобство установки. Для этого нужны следующий этап проверки и практические тесты.

---

# Change log v0.2

**Дополнено 9 декабря 2026:** добавлены новые локальные RP-клиенты и мобильные клиенты; новые memory/RPG extensions; отдельные interactive-fiction и game-master engines; социальные симуляторы и multi-agent research tools; локальные companions/VTubers; CCv3/CHARX tooling; расширены региональные продуктовые записи (Корея, Китай, Япония); добавлены закрывшиеся сервисы с первичными notices и архивные leads; добавлены discovery-каталоги и методологические ограничения.

**Ничего из v0.1 не удалено.**


---

# Дополнение v0.3 — расширенный поиск по NPC middleware, RPG engines, региональным продуктам и прототипам

**Дата дополнения:** 9 декабря 2026 г.  
**Принцип:** новые записи добавлены поверх v0.2. Ничего из прежней инвентаризации не удаляется. Статус «есть репозиторий/официальная документация» не означает, что проект запускался или прошёл независимый тест.

## A. Новые NPC middleware, game SDK и игровые интеграции

| Проект | Что заявлено / что видно в первичном источнике | Статус и примечания |
|---|---|---|
| [chasm / chasmAI](https://github.com/US3R190/chasmAI) | Локальный game-agnostic backend для agentic NPC. Headless HTTP API; game bridge передаёт состояние игры и исполняет действия. Персонажи имеют свои cards, lore/world info, персональные воспоминания, отношения, расписания и могут предпринимать действия в мире. Описан save-aware rollback памяти и событий при загрузке более раннего сохранения. | Репозиторий найден; функциональность подробно описана автором. Проверить runtime, лицензию, безопасность voice cloning и реальную интеграционную сложность. Очень важная концепция для универсального NPC backend. |
| [Awaken Game SDK / protocol](https://www.unrest.ai/docs/awaken/sdk) | SDK соединяет игру с Awaken runtime. Игра объявляет, что персонаж знает и какие действия ему доступны; runtime выбирает действие, игра исполняет его. Протокол `awaken/1`; документация указывает публичный исходный код под Apache-2.0, Rust crate, SDK для Rust/C/C++/JavaScript и mock runtime. | Протокол прямо помечен draft; SDK и тестовые интеграции не равны зрелым официальным плагинам Unity/Godot/Unreal. Сохранять как важный пример контракта «игра — агент». |
| [Castloop](https://github.com/castloop/) | Open-source middleware для живых игровых персонажей и AI directors; заявлены Unreal и Unity интеграции, общий Rust core через C ABI, persistent memory, привязка к world canon и низкая задержка диалога on-device. | Репозиторий/организация найдены; показатели скорости и зрелость движковых плагинов не проверены независимо. Отдельно проверить лицензию, runtime, наличие релизов и реальную работоспособность плагинов. |
| [NPCForge UE5 Plugin](https://github.com/NPCForge/Plugin) | Плагин Unreal Engine 5 для контекстного диалога и persistent memory; репозиторий плагина ссылается на отдельный централизованный backend на Go и demo environment. | Open-source plugin заявлен. Проверить лицензию плагина и backend, требования к серверу и совместимость версий Unreal. |
| [LocalAIForNPCs](https://github.com/keb77/LocalAIForNPCs) | Unreal Engine plugin с модульными компонентами ASR, LLM/RAG, TTS и lip-sync. В README описаны whisper.cpp, llama.cpp, Kokoro-FastAPI, NeuroSync или Audio2Face; LLM может возвращать игровые actions. | Репозиторий найден; выглядит как полезный технический прототип локального voice-NPC pipeline. Проверить лицензии всех зависимостей и состояние сборки. |
| [xoot](https://github.com/) | Ранее найденный SDK/направление для AI NPC в Unity/Godot/Unreal; исходный точный репозиторий необходимо повторно зафиксировать, не считать запись подтверждённой ссылкой на конкретный проект. | Оставить как lead, не использовать для выводов до восстановления первичного URL. |
| [PANGeA](https://arxiv.org/abs/2404.19721) | Исследовательский подход к процедурной генерации повествования в turn-based RPG. Генерация мира/уровней/NPC, свободные действия игрока, согласование с наративом, персональные черты NPC на основе Big Five, серверная memory system, REST-интерфейс и Unity demo. | Исследовательская публикация 30 апреля 2024 г. — не готовый коммерческий SDK. Важна для идеи валидатора нарративной согласованности и API для игровых движков. |

## B. Новые AI RPG / Game Master / persistent campaign engines

| Проект | Что заявлено / что видно в первичном источнике | Статус и примечания |
|---|---|---|
| [Narrative Engine (NarrativeEngine-P)](https://github.com/Sagesheep/NarrativeEngine-P) | Self-hosted AI Game Master для многосессионных TTRPG-кампаний; OpenAI-compatible и Ollama; persistent memory, living NPCs, automated world management. Версия 2.0 описывает frozen mod API, Extensions tab, pixel-art world map, image gallery с vision recall, Location Ledger и Android client. README указывает MIT. | Репозиторий и MIT license найдены. Заявлены тесты, e2e, моды, отдельные engine packages и более 600 коммитов/активная работа на момент снимка. Нужен запуск и аудит данных/мод API. |
| [TaleShift](https://github.com/IGRINI/TaleShift) | Desktop/server AI Game Master для постоянных миров. Dedicated NPC agents со своими личностями и памятью; SQLite для сцен, фактов, слухов, персонажей и истории; tracking состояния и перемещений, dice, world/story studios, searchable library, import/export, local RAG, локальные STT/TTS и ComfyUI/FLUX для изображений. | Версия 0.1.0, активная разработка, основной поддерживаемый installer — Windows 10/11. Source заявлен под Apache-2.0, но некоторые профили содержат зависимости с CC BY-NC 4.0 и другие ограничения; модели/голоса/изображения проверять отдельно. Это важный пример, почему лицензия репозитория не равна лицензии всего комплекта. |
| [Quilltale](https://github.com/Aeesh/quilltale) | Persistent AI RPG с agent simulation, episodic memory отдельно на каждого NPC и validated world state. Описание подчёркивает: LLM пишет историю, а формальная модель мира и код удерживают факты/объекты/локации/действия в согласованном состоянии. | Найден публичный GitHub/Hugging Face Gradio проект. Текущую зрелость, код, лицензию и развёртывание проверить отдельно. |
| [Project Lunar](https://github.com/horizonfps/project-lunar) | Local-first narrative RPG engine, авторские сценарии с lore/NPC/локациями/фракциями, setup wizard, multi-tier memory, reactive world, разные режимы рассказчика (Narrative/Combat/Meta), потоковая выдача. Указана MIT license. | Исходный репозиторий и лицензия найдены. Это engine/scenario framework, не отдельная игра. Качество «памяти, которая не забывает» и независимость NPC требуют практического теста. |
| [Project Sentinel](https://github.com/russalo/project-sentinel) | Автономный RPG engine с DM, Fact-Extractor и Lorekeeper. Изменения мира извлекаются в структурированный JSON и проходят JSON Schema validation через MCP bridge; LLM не имеет прямого доступа к filesystem. Данные разделяются на narrative lore (Markdown) и machine-readable state (JSON), commits синхронизируются через Git. | Репозиторий Apache-2.0. Сильная архитектурная концепция schema-gated world mutation; проверить, насколько проект действительно готов проводить длительные кампании без GM и что именно реализовано в текущем коде. |
| [MyGameMaster](https://github.com/tibs245/mygamemaster) | AI Game Master для Discord: отдельные кампании, dice, inventory, character sheets, persistent NPCs и factions; мир может продолжать жить вне игровых сессий; отдельные Podman containers, Ansible deployment, Hermes agent framework. | Публичный проект с заявлением production-ready. Практически проверить Discord-first ограничения, лицензию и стоимость/зависимости runtime. |
| [LLM-RPG / llm_RPG](https://github.com/gddickinson/llm_RPG) | D&D-подобная локальная RPG с LLM NPCs и самостоятельными героями. Может работать offline с heuristic AI без API; дополнительно подключаются локальные или облачные LLM. Игровые данные хранятся в JSON, модули документированы. | Образовательный/референсный проект, а не полноценный движок для произвольных RP-кампаний. Интересен fallback-моделью: базовая симуляция работает без LLM. |
| [Thalia's Musings](https://lbraijmakers.itch.io/thalias-musings) | Windows console/text adventure prototype: AI-generated storytelling, interactive NPCs, objectives that change with story, world exploration; BYO API key. | На itch.io указан как prototype; разработчик сам предупреждает о непредсказуемом поведении и hallucinations. Сохранить как ранний игровой эксперимент. |
| [GenRealms](https://lemfandango.itch.io/genrealms) | Игровой прототип в духе NationStates: игрок управляет вымышленной вселенной, Grok 3 выступает Game Master и формирует issues/results, frontend и базовая логика отделены от LLM. | Prototype, зависимость от внешнего API. Интересен системной симуляцией на макроуровне, а не обычным чатом. |
| [Infinit](https://github.com/i-am-neon/infinit) | AI-native RPG: агентная команда генерировала narrative/dialogue/visuals, меняла мир, инвентарь, квесты и cutscenes в реальном времени; проект на Godot и PydanticAI. | Автор помечает проект как discontinued с сентября 2026; hosted game/server shutdown, код оставлен под MIT. Обязательно сохранить как исторический пример полноценной AI RPG. |

## C. SillyTavern extensions и прототипы «игрового слоя»

| Проект | Что делает / какую идею представляет | Статус и примечания |
|---|---|---|
| [World Engine](https://github.com/ricklfrk/world-engine) | ST extension для long-form continuity: world state, events, factions, rumors, economy, reputation, plot threads, laws, memories, NPC emotions, story phases, achievements, combat stats, in-world time; evolution API, snapshots, undo, dashboards, relation graph, scheduled evolution. | Публичный небольшой репозиторий; в открытом GitHub-снимке было 8 commits и 0 stars. Не отбрасывать из-за малой популярности. Проверить код, тесты, хранение и совместимость с версиями ST. |
| [SillyTavern Multihog DnD Framework](https://github.com/MultihogAurelius/SillyTavern-MultihogDnDFramework) | Развитие RPG State Tracker в модульную RPG/симуляционную платформу. Автоматически извлекает HP/loot/combat, ведёт world skeleton locations/factions/conflicts, prompt-injection state memo и RNG queue; предусматривает работу мира без входа пользователя. | GitHub проект; README явно требует summarizer или эквивалент. Лицензия GPL-3.0-or-later указана в репозитории. Важный пример глубоко интегрированного state/simulation layer поверх ST. |
| [RPG-Diary](https://github.com/tavern-rpg-suite/RPG-Diary) | Long-term RP memory extension: first-person diary, структурированные записи о событиях, NPC, местах, подарках и glossary; интеграции с vitals/scene modules. | Уже была запись в v0.2; здесь фиксируем конкретное описание README и версию 3.9.0, найденную в источнике. Проверить на живом экземпляре. |

## D. Agentic companions, voice, avatars и самостоятельная жизнь персонажа

| Проект | Что заявлено / что видно в первичном источнике | Статус и примечания |
|---|---|---|
| [YuriOS](https://github.com/yuri-os/YuriOS) | Local-friendly runtime для agentic companions; always-on loop, self-editing memory, автономные цели, память/дневник и консолидация, proactive presence; VRM/Live2D/desktop forms, voice loop. | Репозиторий Apache-2.0. Важно исследовать модель самостоятельной «внутренней жизни» и memory self-editing; проверить безопасность self-editing и реальный уровень автономности. |
| [Warashi](https://github.com/inni918/warashi) | Desktop AI companion поверх Open-LLM-VTuber: Live2D, ASR/TTS/LLM plumbing upstream, добавлены long-term per-character core memory, глубокий полнотекстовый recall FTS5, proactive topics, barge-in voice, sleep/do-not-disturb, setup wizard. | Открытый форк; ориентирован на macOS/Windows, без мобильной версии. README отдельно ссылается на NOTICE и upstream licenses; нельзя считать все Live2D assets/components свободно распространяемыми. |
| [Miru](https://github.com/kiyotakali/Miru) | Local AI companion с memory/journal, proactive presence и multi-device self-hosted режимом. Три роли моделей: Vision, Chat, Memory; локальный режим; клиенты для macOS, Windows, Android и собственный сервер. | Репозиторий Apache-2.0. Важно: Live2D Cubism и sample model остаются под отдельными условиями и не включены в лицензию исходного кода. Есть релиз cross-platform candidate от 30 августа 2026, но signing status приложений требует внимания. |
| [Lumi AI Companion](https://github.com/SteveJaman/lumi-ai) | Local-first persona-driven desktop agent/VTuber, tools, file operations, searchable long-term memory, local Ollama, voice/Discord, screen perception, safety architecture и SDK. | Сохранять как adjacent agent/companion system. Утверждение об окончании архитектурных фаз — авторское; провести code/runtime audit. |

## E. Карточки персонажей, lorebooks, медиа и миграция данных

| Проект | Что поддерживает | Статус и примечания |
|---|---|---|
| [Character Card Studio](https://github.com/bigsombar/character-card-studio) / [официальный редактор](https://character-card-studio.cc/) | Local-first CCv3 editor, CHARX archive, V3 JSON/PNG, V2 import/upcast, lorebook workspace, embedded images/audio/video, compatibility modes для SillyTavern и RisuAI, проверка структуры. | Это важный кандидат для изучения data interoperability. Документация описывает точные ограничения совместимости: например, аудио/видео поведение в SillyTavern отличается; экспортные rewrites не являются универсальной совместимостью. |
| [CharacterVault](https://charactervault.app/) | Open-source browser editor для SillyTavern V2/V3 cards и World Info lorebooks; IndexedDB storage, snapshot history, optional AI tooling; GPL-3.0. | Проект и лицензия обозначены на официальном сайте. Проверить GitHub source, экспорт, модель приватности и полноту формата. |
| [CharacterCardEditor](https://github.com/dwenne/CharacterCardEditor) | Static browser editor for Character Card V2: PNG metadata import/export, JSON, multiple greetings, lorebook keys/logic/recursion/scan depth/token budget. | Небольшой low-star проект, но ценный пример минимального client-side editor без backend. Не исключать из-за низкой популярности. |
| [roleplay-studio/character-card](https://github.com/roleplay-studio/character-card) | Parser/builder/PNG embedder для V1/V2/V3 character cards; работа с lorebook `character_book`. | Библиотека/форматный инструмент, не приложение для конечного пользователя. Проверить API, license и поддержку неизвестных extension fields. |

## F. Региональный рынок: дополнительные discovery leads

### Китай

Ниже — историческая и discovery-карта брендов/продуктов, упоминавшихся в китайских отраслевых материалах. Наличие названия в отчёте не доказывает текущую доступность, работу продукта или сохранение прежних функций.

| Название | Разработчик / ассоциация в источниках | Что сохранить для дальнейшей проверки |
|---|---|---|
| 星野 / Xingye / Glow | MiniMax | UGC character community, создание персонажей, голос/образ, сценарии и companion roleplay. Glow и Xingye могут относиться к разным брендингам/рынкам/периодам — не склеивать без проверки. |
| Talkie | MiniMax, международный продукт | UGC characters, voice/image interaction, creator ecosystem. |
| 猫箱 / Catbox / 话炉 | ByteDance / Flow ecosystem в отраслевых отчётах | Рекомендательная лента персонажей, character chat, story/roleplay, социальный discovery. Категории «猫箱» и «话炉» требуют исторической проверки брендинга. |
| 筑梦岛 | Tencent/China Literature-related ecosystem в разных публикациях | Персонажи и миры, IP-/web-novel storytelling, сценки и групповые истории; точную корпоративную принадлежность проверить по первичному источнику. |
| 未伴 / Weiban | Tencent-related, по отраслевым картам | Companion/chat product lead; проверить существование, статус и функции. |
| QQ聊天搭子 | Tencent / reported test | AI social companion/chat buddy lead; источник описывает внутренний тест, не подтверждает публичный релиз. |
| 冒泡鸭 | StepFun | AI companion/virtual buddy product lead. |
| 给麦 | Sheng Tian Network | Voice/social interaction lead. |
| 小冰岛 / Xiaoice Island | Microsoft Xiaoice ecosystem | Virtual-character/social world concept; особенно важно для исторического опыта персонажей и социального графа. |
| 万话 / Wanhua | Baidu | Immersive roleplay/AI character product lead; проверить первичный статус. |
| 小侃星球 | Baidu ecosystem in older product maps | Virtual character chat / community lead. |
| Wow | Meitu | AI social/chat experiment lead. |
| 彩云小梦 | Caiyun | AI story generation and fiction-writing/roleplay adjacent product. |
| Linky | Kunlun Tech | International companion/chat product lead. |
| Talking Ben / Tom Cat AI experiments | Outfit7 / Talking Tom ecosystem, mentions vary | Character-based conversational/interactive companion history. |

Источники для первичной карты: [китайский отраслевой обзор AI companion](https://pdf.dfcfw.com/pdf/H3_AP202507011700850412_1.pdf) и [обзор AI social apps](https://reportify-1252068037.cos.ap-beijing.myqcloud.com/media/production/s_5956b377_5956b377f8bb1b67ea876e23900305db.pdf). Эти документы используются именно как discovery источники; текущие статусы каждого бренда требуют отдельной проверки.

### Корея

| Название | Что известно из найденных источников | Статус |
|---|---|---|
| Caveduck | Creator-made characters/worlds/episodes, смена моделей, web/mobile. | Discovery lead; проверить официальный сайт, актуальные приложения, API и экспорт. |
| Crack (크랙) | Korean web-novel style interactive stories, user as protagonist. | Discovery lead; закрытая consumer platform, не прямой компонент по умолчанию. |
| zeta | Scatter Lab; interactive stories through character dialogue, Korean/Japanese/English markets. | Consumer/UX reference; рыночные данные Sensor Tower не означают доступность внутреннего API. |
| ReelTalk | Short-form K-drama-style interactive stories. | Сохранить; проверять по официальным app listing. |
| Moya | K-drama/story roleplay oriented app, multilingual. | Сохранить; источник discovery создан производителем продукта, требует независимой проверки. |
| 캐릭터/character communities | Корейские локальные creator/chat products, локализованные app-store products | Не закрывать категорию на пяти брендах; требуется поиск на корейском языке и по app stores. |

### Япония

| Название | Что заявлено официальным источником | Статус |
|---|---|---|
| Cotomo | AI conversation app; text and voice, professional voice-actor collaboration, character creation, conversation modes including roleplay, memory claims. | Официальная Google Play карточка; consumer voice/UX reference. Проверить ограничения платных режимов и privacy. |
| OSHIAI | User-created AI personas based on idols/VTubers/artists and original characters, character chat, creator messages, social sharing, card battle/育成 elements. | Официальный сайт; интересна модель creator ecosystem, but creator/real-person likeness and privacy rights need careful review. |
| zeta Japan | Корейский продукт, заметный на японском рынке. | Региональная дистрибуция/UX reference, не японская open-source technology. |
| Other Japanese voice character apps | Включая ранее перечисленные Shizuku, NijiChat и связанные проекты. | Сохранить как leads; проверить первичные источники отдельно. |

## G. Исследовательские и игровые прототипы / конкурсы

| Источник / проект | Что открывает | Почему сохраняем |
|---|---|---|
| [Player2 AI NPC Jam](https://itch.io/jam/ai-npc-jam) | Game jam, в котором участникам предлагается встраивать NPC в основную игровую петлю, создавать социализированные миры и desktop companions. | Не один продукт, а discovery pool десятков игровых прототипов и design experiments. Упор организаторов: LLM не должен быть единственной логикой — нужны явные state/rules/fallbacks. |
| [Player2 AI NPC Jam #4](https://itch.io/jam/player2-ai-npc-jam4) | Следующий выпуск/конкурс NPC prototype entries. | Сохранять все entries как отдельные проекты после инвентаризации, включая неудачные и короткоживущие. |
| [Thalia's Musings](https://lbraijmakers.itch.io/thalias-musings) | Prototype text RPG with dynamic NPCs and changing objectives. | Малый prototype; содержит полезную попытку сделать world exploration через свободный текст. |
| [GenRealms](https://lemfandango.itch.io/genrealms) | NationStates-inspired AI game master for macro-scale world/political events. | Пример не-диалоговой симуляции мира и периодических «событий-поводов». |
| [PANGeA](https://arxiv.org/abs/2404.19721) | Structured narrative generation and free-form input validation for a Unity-supported RPG. | Академическая архитектурная идея и evaluation, даже если production implementation отсутствует. |

## H. Новые концепции и паттерны, которые необходимо не потерять

1. **Universal NPC backend вместо NPC logic в каждом game project.** Игра передаёт наблюдения, мир-состояние и разрешённые действия; backend возвращает диалог и action proposals. Примеры: chasm, Awaken SDK, Castloop.
2. **Игра является authority для возможностей NPC.** Runtime выбирает только из действий, которые предоставил game adapter. Это уменьшает риск выдуманных действий, несуществующих предметов или обхода игровых правил. Пример: Awaken.
3. **Персональная память NPC + память о witnessed events.** Не все NPC должны знать все события; сведения могут иметь источник, достоверность и время получения. Пример: chasm и Quilltale.
4. **Save-aware memory rollback.** При загрузке более раннего сохранения откатываются не только предметы и квесты, но и воспоминания/отношения NPC, которые возникли в отменённой ветке. Пример: chasm.
5. **AI Director отдельно от индивидуального NPC.** Отдельный агент/система управляет pacing, появлением событий и нарративным давлением, не превращая каждого NPC в единственного автора всего мира. Пример: Castloop.
6. **Раздельные модели под разные когнитивные задачи.** Vision/Chat/Memory могут использовать разные модели/провайдеры и иметь разные бюджеты/политики. Пример: Miru.
7. **Смешанная deterministic + LLM simulation.** Базовый мир и NPC продолжают работать через правила/эвристики при отключении LLM; LLM добавляет богатый диалог и выбор поведения. Пример: LLM-RPG и рекомендации AI NPC Jam.
8. **World mutation как транзакция.** LLM формирует world update; его проверяет schema/rule engine; потом применяет state manager; сохраняет commit/checkpoint. Примеры: Project Sentinel, Corvus Story Core, Quilltale.
9. **Контейнер персонажа как портативный пакет assets.** Персонаж может нести images/audio/video и lorebook, а экспорт должен сохранять медиа и неизвестные extension fields. Пример: CCv3/CHARX и Character Card Studio.
10. **Память должна быть проверяемой и редактируемой.** Дневник/журнал/история memory decisions дают пользователю понять, откуда система взяла факт и почему он влияет на характер. Примеры: Miru, YuriOS, RPG-Diary.
11. **Групповые и многоперсонажные кампании требуют distinct minds.** У каждого NPC свой prompt/persona, knowledge boundary, state, memory, goals и action policy; group narrator не заменяет эти отдельные слои. Примеры: TaleShift, chasm, Narrative Engine.
12. **Модульные расширения кампании.** Карта, календарь, location ledger, quests, cast, voice, images, vision recall и combat могут подключаться независимо. Примеры: Narrative Engine 2.0, SillyTavern RPG suite.
13. **Локальный multimodal pipeline как отдельная подсистема.** ASR → intent/LLM/action → TTS → lip-sync/animation можно собирать из локальных инструментов, а не привязывать к одному облачному продукту. Пример: LocalAIForNPCs.
14. **Региональные consumer apps — источник UX/creator ecosystem, не обязательно кода.** Персонажи и сценарии, creator profiles, social sharing, voice packs, short story formats, card battles и monetization могут быть изучены независимо от доступности API.

## I. Уточнения и риски по новым находкам

- **Не считать заявленные способности доказанными.** README и product page подтверждают, что разработчик заявляет функцию; runtime quality, memory accuracy, consistency и multi-agent scalability требуют практических испытаний.
- **Проверять разрешения каждого слоя.** Например, TaleShift source под Apache-2.0, но часть downloadable model/runtime profiles содержит отдельные non-commercial или неясные third-party terms. Miru source под Apache-2.0, однако Live2D Cubism components и character assets имеют самостоятельные условия.
- **Не путать consumer product с интегрируемым engine.** Cotomo, OSHIAI, Caveduck, zeta, Crack, Xingye и Catbox важны как UX/feature references; их внутренние модели, код и базы нельзя считать доступными.
- **Сохранять малые репозитории.** World Engine (8 commits, 0 stars в просмотренном снимке) и CharacterCardEditor (несколько stars) оставлены: они могут содержать узкую идею, полезную для интеграции.
- **Не объявлять Китай/Корею/Японию исчерпывающе исследованными.** Для этих рынков нужна отдельная работа на локальных языках и проверка App Store/Google Play/официальных сайтов/источников разработчиков. В v0.3 добавлены leads, а не окончательный рейтинг.
- **Не использовать цифры маркетинговых отчётов как абсолютную истину.** Скачивания, выручка, MAU, число characters и рейтинги зависят от периода, территории и методики источника.

## J. Очередь на последующую точечную проверку

Новые записи, для которых следует сначала изучить код/документацию и только потом запускать:

- chasmAI — архитектура world adapter, actions, save-aware NPC memories;
- Awaken SDK — реальный API/protocol и mock runtime;
- Castloop — Unity/Unreal plugins, Rust core, лицензии;
- NPCForge — связь UE5 plugin и backend;
- LocalAIForNPCs — локальный ASR/LLM/RAG/TTS/lip-sync stack;
- NarrativeEngine-P — mod API, data model, tests, campaign format;
- TaleShift — dependency/model licensing, memory and NPC orchestration;
- Quilltale — validated world-state implementation;
- Project Lunar — scenario abstraction and memory model;
- Project Sentinel — JSON Schema/MCP contracts, snapshots and state transactions;
- MyGameMaster — world ticking outside sessions and per-campaign isolation;
- World Engine and MultihogDnDFramework — real SillyTavern extension mechanics;
- YuriOS, Warashi, Miru — companion runtime and memory behavior;
- Character Card Studio / CharacterVault / CharacterCardEditor — V3/CHARX field-preserving interoperability.

---

# Change log v0.3

**Добавлено 9 декабря 2026:** расширены категории game-agnostic NPC middleware и Game SDK; добавлены Castloop, chasmAI, Awaken, NPCForge, LocalAIForNPCs; добавлены Narrative Engine, TaleShift, Quilltale, Project Lunar, Project Sentinel, MyGameMaster, LLM-RPG, Thalia's Musings, GenRealms и детализирована историческая запись Infinit; добавлены World Engine и Multihog DnD Framework; добавлены YuriOS, Warashi, Miru и Lumi; дополнена экосистема Character Card V3/CHARX; региональная карта китайских, корейских и японских consumer products расширена; добавлены PANGeA и AI NPC Jams; извлечены новые архитектурные паттерны и список проектов для первичной технической проверки.

**Ничего из v0.1 и v0.2 не удалено.**
