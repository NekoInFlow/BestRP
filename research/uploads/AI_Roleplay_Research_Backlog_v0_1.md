# AI Roleplay Research — Coverage & Backlog v0.1

**Дата:** 9 декабря 2026 г.  
**Связанный документ:** [AI_Roleplay_Research_Findings_v0_1.md](AI_Roleplay_Research_Findings_v0_1.md)  
**Исходные файлы:** `ai_roleplay_market_inventory_v0_3 (2).md` и `ai_roleplay_frontends_dossier_v0_5(1).md`.

Этот файл нужен, чтобы не потерять позиции из первоначального списка. Ниже указано, что было разобрано в первом исследовательском проходе и что остаётся индивидуально проверить. Категории и названия сохранены по смыслу исходного реестра; проект не вычёркивается из-за малой популярности, закрытия, коммерческой модели или отсутствия открытого кода.

## Статусы покрытия

- **Разобрано в pass 1** — есть отдельная карточка в Findings v0.1 с первичными источниками.
- **Частично затронуто** — найдено подтверждение или включено в сравнительный контекст, но отдельного профиля пока нет.
- **Очередь** — проект присутствует в исходном реестре, но в этом проходе отдельно не исследован.
- **Историческое/закрытое** — сохранять как рыночный/UX/исторический референс, даже если его нельзя сейчас использовать.

# 1. Frontends и RP clients

| Проект | Покрытие | Примечание |
|---|---|---|
| SillyTavern | Разобрано в pass 1 | World Info, group chat, APIs/extensions, security release |
| RisuAI | Разобрано в pass 1 | HypaMemory, plugin API, MCP, CCv3 proposal |
| Agnai / Agnaistic | Разобрано в pass 1 | Multi-user/multi-bot, provider settings, persistence |
| Otaku | Разобрано в pass 1 | Supervisor/Extractor, NPC journals, scenes, branch |
| Pyre | Разобрано в pass 1 | Live Sheet, Script, checkpoints, import/export, changelog |
| TavernAI 2 | Частично затронуто | MultiChat; отдельно проверить текущий продукт и source/licensing |
| CatCup-Tavern | Разобрано в pass 1 | Structured Game Mode, declarative package, validation |
| ChungusHub | Разобрано в pass 1 | Story Map, branch tree, canon branch |
| DeepSeek Harness | Разобрано в pass 1 | Plugin composition, event-sourced sessions |
| DSH Tavern | Разобрано в pass 1 | Agentic RP plugin, staged tasks |
| dsh-NextTavern | Разобрано в pass 1 | Branch-aware memory, MVU, source-grounded notes |
| RPClient | Очередь | Android/local-first, SillyTavern JSONL import/export |
| Foreverse | Очередь | Закрытый mobile UX reference |
| KoboldAI Lite / KoboldCpp | Частично затронуто | API compatibility and runtime surface researched; Lite separately pending |
| TavernAI / TavernAI 2 branches | Очередь | Historical and current branches must be resolved separately |
| KoboldAI Client | Историческое/закрытое к проверке | Preserve historical lineage |
| Backyard AI | Историческое/закрытое | исходный dossier отмечает shutdown; отдельно проверить архивируемые форматы и статусные даты |
| HammerAI, Local Waifu, UnoRouter, Mikupad, ZoltanAI, Tavernary, Characloud, Character Tavern, SillyInnkeeper | Очередь | Не исключать; проверить индивидуальные первоисточники и текущие версии |

# 2. Hosted character-chat и UGC platforms

| Проект/группа | Покрытие | Примечание |
|---|---|---|
| Character.AI | Разобрано в pass 1 | Lorebook beta, shared world entries across characters |
| Zeta | Разобрано в pass 1 | App Store facts; Korea market search signal |
| BabeChat | Разобрано в pass 1 | Chat/Novel modes, assets, lorebook, creator tools |
| Caveduck | Разобрано в pass 1 | Creator Center, incentives, tiers and official creators |
| Crack | Разобрано в pass 1 | Korea app product page, Original creator rewards, summary memory |
| Xingye | Частично затронуто | Official MiniMax AI content community; deeper feature review pending |
| Cotomo | Частично затронуто | Voice-first companion, roleplay and character creation |
| Nomi | Частично затронуто | Memory across solo/group chats; product details need further official-source verification |
| Kindroid | Разобрано в pass 1 | Five memory systems, learned context, per-character group memory isolation |
| Replika | Очередь | Relationship-first UX, avatar, long-term companion |
| Talkie / Talkie Lab | Очередь | MiniMax UGC/collectible character ecosystem |
| PolyBuzz, CHAI, JanitorAI, Chub AI/Venus, SpicyChat, CrushOn.AI, Joyland, Emochi, Dopple.AI, Hi Waifu, Linky, Yodayo, Botify, Nastia, Paradot, Anima, EVA, QLumis, Elyvie | Очередь | Individual service, feature, policy, API and regional availability checks pending |
| Rofan AI, Polyverse, Iruda, Bloom AI, BabeChat, Caveduck, Crack, Zeta | Частично затронуто | Korea market discovery; all need direct feature/status pass except entries above |
| Maoxiang, Doubao, Adot, Kanana | Очередь | China/adjacent persona products; check official product docs and current regional availability |
| LoveyDovey, Melting, byUs | Очередь | Gamified / interactive character app category |
| Soulmate AI | Историческое/закрытое к проверке | Keep as historical competitor/reference |
| Kajiwoto | Историческое/к проверке | Companion/AI pets; verify current product status |

# 3. Companion / relationship-first products

**Разобрано или частично:** Kindroid, Nomi, Cotomo.  
**Остальные в очереди:** Replika, Paradot, Anima, EVA AI, Tolan, Pengu, Candy.AI, Nectar AI, OurDream AI, Fantasy.ai, DreamGF, FantasyGF, HeyGF, SweetDream AI, HoneyChat, GirlfriendGPT, Muah AI, Kupid AI, Secrets AI, Tipsy Chat, Lucid Dreams, PromptChan, Intimate AI, Desire.  

Для каждой записи требуется разделить: relationship memory, user profile, voice, avatar/selfie generation, group dynamics, user-created characters, safety/age policies, monetization и export/data portability.

# 4. Interactive fiction / AI RPG / narrative products

| Проект | Покрытие | Примечание |
|---|---|---|
| NovelAI | Частично затронуто | Lorebook import/export, hidden entries, generator, placement/cascading activation |
| Friends & Fables | Частично затронуто | AI GM, world tools, tactical 5e combat, quests, multiplayer up to 6 players |
| AI Dungeon | Очередь | Story cards, scenarios, multiplayer, world memory |
| DreamGen, Sudowrite, AI Novelist | Очередь | Long-form RP / writing systems |
| Voyage, Hidden Door, AI Roguelite, Euphoria: AI Choices | Очередь | Verify official status and product capabilities |
| Foreverse Reader, StoryLord, Freeroam, Plotta, iFable, Glimmer | Очередь | Branching and reader/story experiences |
| Caiyun Xiaomeng / Dreamily / Waqu Pinwen | Очередь/историческое | Chinese story continuation services; check region/status and archival availability |
| Poe / FlowGPT | Очередь | Adjacent bot/prompt discovery, not dedicated RP engine |

# 5. Agentic RP frameworks / AI Game Masters / world engines

| Проект | Покрытие | Примечание |
|---|---|---|
| Narrative Engine | Разобрано в pass 1 | v2.0, mod API, world map, location ledger, scene notebook |
| TaleShift | Разобрано в pass 1 | Dedicated NPC agents, SQLite, local RAG/STT/TTS |
| Quilltale | Разобрано в pass 1 | Per-NPC episodic memory, validated world state, known limitations |
| Project Sentinel | Разобрано в pass 1 | Schema-gated state updates via MCP |
| Project Lunar | Частично затронуто | Local-first narrative RPG, multi-tier memory |
| Corvus Story Core | Очередь | Local-first GM, structured state, NPC memory/voices |
| Covel | Очередь | Modular agent-driven AI RPG framework |
| Soul of Waifu | Очередь | Desktop roleplay/companion, tabletop RPG and memory |
| Yumina, Tryll Engine, Upstreet, GladeCore, Eposyne Architect/Director | Очередь | Resolve product identities and current primary sources |
| AI Dungeon engine concepts | Очередь | Game-master loop and scenario authoring reference |
| MyGameMaster, LLM-RPG, Thalia's Musings, GenRealms, Infinit | Очередь/историческое | Discord GM, offline heuristic RPG, prototypes and discontinued AI RPG |

# 6. NPC middleware / game SDKs

| Проект | Покрытие | Примечание |
|---|---|---|
| chasmAI | Разобрано в pass 1 | Headless API, actions, witness memory, save-aware rollback |
| Awaken Game SDK | Разобрано в pass 1 | Game/runtime protocol, draft status |
| Castloop | Частично затронуто | Unity/Unreal/Rust middleware claims; license and runtime pending |
| NPCForge | Частично затронуто | UE5 plugin and Go backend |
| LocalAIForNPCs | Частично затронуто | Unreal local ASR/LLM/RAG/TTS/lip-sync stack |
| NVIDIA ACE | Частично затронуто | Commercial character tech ecosystem |
| Inworld AI, Convai, Neocortex | Частично затронуто | Need detailed SDK/API/pricing and integration review |
| Artificial Agency, Eposyne, Replica Studios, ChatdollKit, xoot | Очередь/историческое | Verify current status, APIs, code and licenses individually |

# 7. Social simulation / multi-agent environments

| Проект | Покрытие | Примечание |
|---|---|---|
| Stanford Generative Agents / Smallville | Разобрано в pass 1 | Original paper and memory/reflection/planning concepts |
| AI Town | Разобрано в pass 1 | Shared global state, transactions, simulation engine |
| Google DeepMind Concordia | Разобрано в pass 1 | Entity components and game-master resolution loop |
| Project Sid | Разобрано в pass 1 | Research prototype with 10–1000+ agent simulations |
| AgentSociety, AgentVerse, Agent Sandbox, Agent World | Очередь | Compare research goals, environment, code status, test scale |
| AI Town forks/ports | Очередь | Track individual forks separately |

# 8. Agent runtimes / orchestration

**Разобрано в pass 1:** DeepSeek Harness, plus LangGraph / OpenAI Agents SDK / Letta are touched as references in source links and memory notes but not profiled in full.

**Очередь:** elizaOS, LangGraph, LangChain, AutoGen, CrewAI, OpenAI Agents SDK, Claude Agent SDK, Pydantic AI, Mastra, Strands Agents, OpenClaw, Hermes Agent, MCP servers ecosystem. 

Для каждого runtime нужно проверить: lifecycle, durable state, event log, cancellation, retries, tool permissions, subagents, human approval, tracing, multi-tenancy, persistence backend and version compatibility.

# 9. Memory / RAG / graph / vector storage

| Проект | Покрытие | Примечание |
|---|---|---|
| Smart Memory | Разобрано в pass 1 | Per-character knowledge, secrets, state ledger, arcs |
| Hindsight | Разобрано в pass 1 | Retain/recall/reflect, fact provenance, temporal facts |
| Graphiti | Разобрано в pass 1 | Temporal context graph, validity windows, episode provenance |
| Mem0 | Разобрано в pass 1 | Extraction/retrieval, graph memory, ADD-only algorithm notes |
| Letta / MemGPT / MemFS | Разобрано в pass 1 | Stateful agents, git-backed memory filesystem, archival memory |
| Cognee | Частично затронуто | Graph/vector/session memory; detailed architecture/benchmarks pending |
| MemPalace | Частично затронуто | Verbatim local-first retrieval; benchmark reproducibility pending |
| Zep, Supermemory, Honcho, LangMem, MemOS, MemU, Memori, OpenViking, GraphRAG, Graphify, EverOS, Fraise, GoodMem | Очередь | Individual mechanism, license, managed/OSS split and fair benchmark comparison pending |
| Qdrant, Chroma, pgvector, Weaviate, Neo4j, FalkorDB, Kuzu | Очередь | Infrastructure layer review separate from memory-system review |

# 10. Benchmarks / datasets

| Resource | Покрытие | Примечание |
|---|---|---|
| LongMemEval | Разобрано в pass 1 | 500 questions, five memory skills |
| LoCoMo | Разобрано в pass 1 | Long multi-session conversations |
| BEAM / OmniMemEval | Разобрано в pass 1 | Large-context memory comparison; read methodology carefully |
| RoleLLM | Разобрано в pass 1 | 100 roles, RoleBench |
| CharacterEval | Разобрано в pass 1 | Chinese multi-turn character benchmark |
| TwinBench | Разобрано в pass 1 | Persona fidelity and style consistency |
| REMP | Разобрано в pass 1 | Relationship/Emotion/Memory/Persona over long roleplay |
| Mana RP Bench | Разобрано в pass 1 | Live blind preference leaderboard, 9 Dec 2026 snapshot |
| PersonaMem, FAMA, MT-Bench, Mana RP Bench historical snapshots, BenchLM, Caliper Bench | Очередь | Verify original papers, dataset and reproducibility |

# 11. Inference, models, voice, avatars, hardware

**Частично затронуто:** KoboldCpp API compatibility, LiveKit Agents, Pipecat, N.E.K.O., AIRI, Open-LLM-VTuber, NovelAI Lorebook, NVIDIA ACE.

**Очередь:** llama.cpp, Ollama, LM Studio, vLLM, SGLang, MLX/mlx-lm, TensorRT-LLM, Jan, LocalAI, GPT4All, OpenRouter, LiteLLM, AI Horde, Hugging Face; roleplay-tuned model families (TheDrummer, Gryphe, Sao10K, anthracite-org); ElevenLabs, Hume, Whisper, Piper, OpenVoice, GPT-SoVITS, Kokoro, three-vrm/VRM, Live2D; Super Agent Party, Ikaros-521, LingChat, z-waif, AIwaifu, Voxta, Utsuwa, MyNeuro, Miko, ChatdollKit and other small projects.

Hardware/embodied records — Friend, LOVOT, Moflin, BubblePal, Hyodol, ElliQ, Gatebox, Ropet, Xiaoice, rinna, SimSimi, Cleverbot — remain in the register as adjacent products/history and have not been independently reviewed in this pass.

# 12. Next source pass (continuation queue)

1. Frontend long tail and historical clients: individual repository/product availability and import/export.
2. Hosted UGC products: JanitorAI, Chub/Venus, Talkie, CHAI, PolyBuzz, SpicyChat, CrushOn, Joyland and regional markets China/Korea/Japan.
3. Companion products: Replika, Nomi, Tolan, Pengu and remaining companion services; focus on memory, relationship continuity, voice, group chat and creator content.
4. Agentic RPG engines: Corvus Story Core, Covel, MyGameMaster, TaleShift deeper runtime inspection, Narrative Engine code, Project Lunar, Infinit history.
5. NPC SDKs: Inworld, Convai, Artificial Agency, ChatdollKit, xoot, Awaken draft API and Castloop.
6. World simulations: AgentSociety, AgentVerse, Agent Sandbox, Agent World, Concordia examples and AI Town forks.
7. Memory systems: Hindsight/Graphiti/Mem0/Cognee/Letta deeper code-level comparison; Zep, Honcho, Supermemory, MemOS, OpenViking; infrastructure backends separately.
8. Formats/tools: Character Card V2/V3/CHARX round trips across SillyTavern, RisuAI, Pyre, Otaku, Foreverse, editors and converters.
9. Roleplay model tests: roleplay fine-tune models and benchmarks; preserve model/license separation.
10. Voice/avatar/hardware: AIRI, N.E.K.O., Open-LLM-VTuber and smaller projects; then TTS/ASR and hardware companions.

---

## Принцип сохранения

Все строки исходного inventory остаются действующими объектами исследования. Статус «Очередь» означает только, что в этом исследовательском проходе проект не получил отдельную карточку с первичными источниками. Это не означает, что проект не существует, неактивен, слаб или бесполезен.
