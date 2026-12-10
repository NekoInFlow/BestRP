# AI Roleplay Market Research — Frontends & RP Clients

**Working dossier v0.5 — research snapshot: 9 December 2026**  
**Scope:** SillyTavern, adjacent frontends/clients, and the emerging agent-harness RP ecosystem. This is a research record, not a product selection or target architecture.

## How to read this dossier

- **Verified implementation** means the official repository, documentation, release notes, or source code describes the capability. It does not imply that the capability is bug-free or has passed independent stress testing.
- **Author-described capability** means the project advertises it, but we have not independently benchmarked it.
- **Open question** means that implementation detail, reliability, edge cases, or compatibility still need inspection or a practical test.
- Projects are not excluded for small communities, limited adoption, age, or inactivity. Status is recorded separately from conceptual value.

## 1. Interim overview

The current sample shows several distinct product directions:

| Project | Product direction | Distinctive research value | License / status snapshot |
|---|---|---|---|
| SillyTavern | Extensible, power-user RP frontend | Broad prompt controls, World Info, APIs, extension ecosystem | AGPL-3.0; release 1.19.1 published 19 Nov 2026 |
| RisuAI | Cross-platform chat / RP client | HypaMemory and SupaMemory; scriptable plugin API, custom providers and MCP tools | GPL-3.0; release v2026.10.295 published 9 Nov 2026 |
| Agnai | Multi-user and multi-bot character chat | Shared/group collaboration, multi-tenancy, model service choice per user | AGPL-3.0; repository updated 25 Nov 2026 |
| Otaku | Story-first, agent-assisted roleplay and creative writing frontend | Per-turn state supervisor, delayed memory extractor, character-perspective summaries, visible context accounting | AGPL-3.0-only; open-source project with web and terminal clients |
| Pyre | Local-first, mobile-first RP client | Branch-aware checkpoints, Live Sheet, Script direction, broad SillyTavern import/export | AGPL-3.0; 1.2 is its first non-beta release line |

These are not interchangeable products. The key distinction is between a chat UI, a story-management client, a multi-user service, and an extension platform. A future combined system may need capabilities from several of these directions.

## 2. SillyTavern — core dossier

### Identity and operating model

SillyTavern is a locally run interface for LLM chat, image generation, and text-to-speech. It began in February 2023 as a fork of TavernAI 1.2.8. It is not itself the language model or a complete world simulator: it connects to separate local or hosted inference backends. Its documented installation targets include Windows, Linux, macOS, Android/Termux, and Docker. The official documentation distinguishes a stable `release` branch from a more experimental `staging` branch.

Primary sources:
- https://docs.sillytavern.app/
- https://github.com/SillyTavern/SillyTavern
- https://github.com/SillyTavern/SillyTavern/releases

### Main systems observed

**Character and prompt construction**
- Character cards are central. The name is the only mandatory field; description, personality, scenario, first message, and example dialogue shape the prompt.
- Long, always-included character material consumes context budget that otherwise could be used for recent chat history.
- Supports personas, prompt overrides, macros, and separate prompt construction paths for chat-completion and text-completion APIs.

**World Info / lorebooks**
- Dynamic lorebook entries can be global, character-scoped, persona-scoped, or chat-scoped.
- Entry activation can use keywords, regular expressions, AND/OR/NOT matching conditions, recursion, inclusion groups, priority, probability, and activation constraints.
- Entries can be inserted at different prompt locations/depths. Timed sticky/cooldown behavior is available.
- Vector-based retrieval can be added through extensions.
- Important limitation: retrieved lore is text supplied to the model, not an enforced world database. The model may ignore or misapply it.

**Group chat**
- Supports manual speaker selection and automatic selection strategies such as natural order, list order, or pooled selection.
- Chat participants share one conversation history. The default approach swaps the active character card; an alternative joins character cards, which the official docs warn can confuse character identity/personality.
- This is not equivalent to independent autonomous NPC processes with separate private state and knowledge.

**Long history and external knowledge**
- Chat Vectorization can retrieve old messages through embeddings and temporarily bring them into the prompt.
- Data Bank / RAG can attach files and text sources at global, character, or chat scope.
- These are retrieval/context mechanisms, not guaranteed long-term factual consistency. Character attachments are local and are not exported with character cards.

**Task planning**
- The Objective extension can represent goals as task trees, branch into subtasks, generate tasks, and check completion with separate model requests.
- This provides a useful task-planning component, but it does not by itself simulate a persistent world or independently acting NPC population.

**Extensibility**
- STscript provides a command-oriented automation and macro layer.
- Client/UI extensions can change UI and interact with chat/application context.
- Node.js server plugins can add server endpoints and APIs. They are not sandboxed and may have broad file-system access.
- The official content repository curates some third-party extensions; the broader public GitHub topic includes many more uncurated projects.

### Extension ecosystem — examples worth preserving

| Extension / project | Observed idea | Research value / caveat |
|---|---|---|
| Built-in Summarize | Stores a generated summary in chat metadata | Convenient context compression; summary needs review because details may be omitted or hallucinated |
| Chat Vectorization | Embedding-based retrieval of old messages | Recall beyond the recent context window; may interact poorly with prompt caching |
| Data Bank | File/document and other knowledge retrieval | Useful for reference material; not a canonical world-state store |
| Objective | Hierarchical goals and subtasks | Candidate planning subsystem; separate completion checks can add model/API calls |
| Memory Books | Editable lorebook-backed memories, scene/event records, arc/chapter consolidation, side prompts for changing state | Promising bridge between narrative memory and tracked state; character-specific/private group memory options are documented |
| Summaryception | Hierarchical, recursive compression of long conversations | Preserves recent messages verbatim while progressively compressing older history; reported scaling claims are author-described, not benchmarked here |
| Smart Memory | Multi-layer memory: facts, session state, story arcs, relationships, entity registry, perspectives/secrets, state ledger | Particularly interesting for private character knowledge and structured state; independent third-party extension |
| Memory Weaver | Periodic memory extraction and reinjection, merge/undo and chapter features | Keep as a lower-adoption implementation to compare; do not dismiss because of small project size |
| RPG-Diary | First-person diary and structured dossier for events, NPCs, places, gifts, relationships | Potential campaign journal and continuity record; part of a broader RPG extension suite |
| Message Summarize | Per-message automatic summaries | Smaller building block that could complement other memory designs |
| World Info Function Call / World Info Recommender | On-demand lore retrieval and tooling around lorebook entry discovery | Could reduce unnecessary context injection; inspect reliability and tool-call behavior |
| DeepLore | Retrieve lore from an external vault such as an Obsidian knowledge base | Potential bridge between personal knowledge bases and in-world information |
| WTracker / Timelines / Idle / Guided Generations | Track location/time, navigate timeline, continue chats after idle, modular response guidance | Worth separate feature review; not all are core-engine functionality |

### Smart Memory — focused notes

The project documents multiple distinct layers and data types:
- persistent facts and consolidation/supersession;
- session/scene summaries and open story arcs;
- pairwise relationship memory;
- perspective/secret records that distinguish what a given character knows, suspects, falsely believes, does not know, or hides;
- entity records and links;
- a State Ledger for characters, objects, locations, and factions.

It also documents backfilling old chats, editing/merging memory entries, a graph view, continuity checks, and read-only review before committing memory updates.

Caveats observed in its documentation: editing an old chat message does not automatically regenerate already-extracted memory; some long-term memory is shared across chats for a character; branch changes do not automatically roll back all long-term memory. These are important test cases for any future memory service.

Source: https://github.com/senjinthedragon/Smart-Memory

### Security and operational caveats

SillyTavern 1.19.1, published 19 November 2026, included fixes for potential script execution paths involving imported cards/chat messages/model content and for backup/delete endpoint validation. This is a reminder to treat imported character cards, chats, scripts, and extensions as untrusted input. Server plugins deserve particularly careful review because they are not sandboxed.

## 3. RisuAI — cross-platform client and plugin platform

**Primary sources:**
- https://github.com/kwaroran/Risuai
- https://github.com/kwaroran/Risuai/releases
- https://github.com/kwaroran/Risuai/blob/main/plugins.md
- https://github.com/kwaroran/character-card-spec-v3

### Observed capabilities

- Multiple API providers, group chats, emotion images, translation, TTS, chat assets, Lorebook, configurable prompting, scripts/regex, themes, and mobile-friendly interface.
- README lists HypaMemory V2/V3 and SupaMemory as long-term memory/context-management systems.
- Repository release page lists v2026.10.295, dated 9 November 2026.
- License: GPL-3.0.

### Memory implementation clues from source

HypaMemory V3 has a configurable token budget and separate proportions for recent summaries and similar/retrieved summaries. The source shows it maintaining summary records, splitting summary text into chunks, generating embeddings for similarity retrieval, and inserting selected memory into the prompt. This is more than a simple one-paragraph summary, but it still primarily manages compressed conversational context rather than a fully relational state database for a simulated world.

### Plugin/integration surface

The plugin documentation describes:
- plugin metadata and API versioning;
- custom AI provider registration;
- MCP module registration for tools the model can call;
- interceptors for outgoing request bodies;
- database and character/chat APIs;
- permission requests for sensitive operations such as database writes, request logs, DOM/replacer/inlay capabilities.

This is a valuable integration pattern: third-party components can extend providers and tool access, while some sensitive operations require explicit user consent. Need inspect security boundaries in a practical test before adopting plugins.

### Character Card V3 — important standards caveat

The RisuAI developer also maintains a separate Character Card V3 specification repository. The repository itself describes CCv3 as a proposal and still lists approval/finalization/living-standard steps as incomplete. Record it as an interoperability proposal, not as a finalized universal standard. V2 compatibility remains important for existing card ecosystems.

## 4. Agnai — multi-user / multi-bot architecture

**Primary sources:**
- https://github.com/agnaistic/agnai
- https://agnai.chat

### Observed capabilities

- Describes itself as multi-user and multi-bot character chat.
- Supports multiple people and multiple bots in group conversations.
- Supports a variety of model services, multiple character/persona description formats, multi-tenancy, per-user provider settings and generation presets, memory/lore books, AI character generation, and optional pipeline functions.
- Optional pipeline features include long-term memory and embedding Wikipedia articles/PDFs.
- Self-hosted installation can use MongoDB and Redis; both are optional for guest-only/local-browser-storage mode.
- License: AGPL-3.0.
- Repository activity snapshot: updated 25 November 2026. This is evidence of recent repository activity, not a guarantee of release cadence or support commitments.

### Research value

Agnai is an important reference for collaboration and multi-user tenancy. It should be considered separately from solo RP clients: shared access control, per-user model choices, and multiple users participating with multiple bots create backend requirements that the other projects do not necessarily address.

Open questions: exact group speaker scheduling; data model and message ownership; privacy boundaries between participants; current pipeline maturity; current provider support matrix; backup/export behavior; practical deployment reliability.

## 5. Otaku — story-first roleplay with background agents

**Primary sources:**
- https://otaku.sh/
- https://github.com/enclavum/otaku
- https://github.com/enclavum/otaku/blob/main/README.md

### Observed capabilities

- Open-source local frontend with both web UI and terminal UI; supports local model backends and cloud providers.
- Short-term story state is updated after each turn.
- Long-term history is split into scenes, with per-scene summaries and cumulative summaries.
- Characters receive long-term memories from their own perspective.
- A Supervisor agent runs after each turn and tracks configurable state such as location, time, characters joining/leaving, weather, health, or mood.
- An Extractor agent runs after idle time (documented as five minutes) to summarize story history and extract characters introduced without a card.
- Context explorer makes the final prompt composition and token use visible.
- Cards are optional and can be imported from SillyTavern; characters introduced during a story can be extracted and linked to cards later.
- Supports story branching and chapters.
- License: AGPL-3.0-only.

### Important architectural details

- Stories are stored in a local SQLite database.
- The application makes daily database snapshots and retains the most recent seven by default.
- At-rest encryption can be enabled; documented options include OS keychain, external command/password manager, passphrase-derived key, or key file. Provider API keys are always stored sealed, with the key in the OS keychain.
- The main README says Lorebooks/World Info do not have a native equivalent; they can be imported as system-message material. This is a significant trade-off compared with SillyTavern/RisuAI/Pyre.

### Research value

Otaku is one of the most relevant memory/state experiments in this set. It separates writing generation from background state maintenance and delayed history extraction. Character-perspective journals are an especially interesting mechanism for epistemic separation. It may be a strong reference for a story engine even if it is not the best general-purpose card/lorebook client.

Open questions: exact storage schema; how perspectives are reconciled; branch semantics for extracted memories; how state conflicts are handled; what happens when the user edits old history; how tool calls and private notes are represented; quality/cost under long-running campaigns.

## 6. Pyre — local-first mobile client and interoperability

**Primary sources:**
- https://github.com/devemberteam-ops/Pyre
- https://github.com/devemberteam-ops/Pyre/blob/main/CHANGELOG.md

### Observed capabilities

- Flutter-based client for Android, Windows, Linux, and web/PWA through a paired desktop or self-host hub.
- Local-first; no Pyre cloud account or centralized chat database.
- Supports one-to-one chats, group chat, Party Mode, a roster of user personas, message variants, non-destructive branching, retries, edits, and scene notes.
- Supports character cards, Creator tools, structured scenario building, Lorebooks/World Info, presets, regex, Live Sheet, Script direction, and checkpoints.
- Checkpoints are described as branch-aware summary chapters.
- Live Sheet tracks current scene state; Script stores future story direction.
- Imports SillyTavern presets, lorebooks, regex rules, personas, and supported chats from a full SillyTavern backup ZIP; exports chats as SillyTavern JSONL or Pyre JSON archive.
- API keys are stored in OS-secure storage on native apps; web clients use a paired hub and do not store provider keys in the browser.
- License: AGPL-3.0. Version 1.2 is the first non-beta release line.

### Research value

Pyre is particularly valuable for mobile UX, data ownership, backup/restore, interoperability, and branch-aware continuity. Its changelog also records work on cross-device conflict handling and preserving manual Live Sheet edits during generated updates — useful design details for a robust campaign data model.

Open questions: Live Sheet schema and editing model; checkpoint generation and retrieval strategy; what exactly is branch-scoped and how rollbacks affect state; cross-device merge semantics under simultaneous edits; compatibility coverage for all SillyTavern import cases.

## 7. Interoperability and formats

- SillyTavern, RisuAI, Agnai, and Pyre all operate in the Tavern character-card ecosystem to varying degrees.
- Pyre explicitly documents full `chara_card_v2` import/export support and can import SillyTavern backup ZIPs with presets, lorebooks, regex, personas, and supported chats.
- Otaku imports character cards and SillyTavern chats, but its own README says lorebooks do not have a native equivalent.
- RisuAI has a developer-maintained CCv3 proposal; it is not yet a finalized standard according to the specification repository's own status checklist.
- A practical interoperability test must verify more than whether an image/JSON card opens: preserve embedded assets, lorebook references, regex rules, prompt fields, metadata, alternate greetings, group chat, message variants, branches, and memory data.

## 8. Cross-project ideas to preserve for later evaluation

These are candidate design patterns, not architecture decisions:

1. SillyTavern: broad backend compatibility, flexible prompt composition, deeply configurable World Info, and an extension ecosystem.
2. RisuAI: plugin API with permission-gated access, custom model providers, MCP tools, request interceptors, and memory token allocation/retrieval.
3. Agnai: multi-user/multi-bot tenancy and per-user provider settings.
4. Otaku: background state supervisor, per-character perspective journals, scene-based summaries, visible prompt/token accounting, and local SQLite persistence.
5. Pyre: branch-aware checkpoints, explicit Live Sheet and Script, mobile-first UX, local-first data ownership, and full-package import/export workflows.
6. Memory Books / Smart Memory: shared campaign record plus private character knowledge, entity links, relationships, open arcs, and a tracked state ledger.
7. Summaryception: hierarchical compression that retains a recent raw-message window.

## 9. Gaps still to investigate before choosing or integrating anything

- Run each candidate on at least one local model backend and one hosted OpenAI-compatible provider.
- Test character-card import/export round trips across V2, V3 proposal fields, PNG/JSON, and CHARX where supported.
- Test long sessions with several branches and edits to early turns; inspect whether memories/checkpoints follow the correct branch.
- Test group chats with private secrets and different NPC knowledge: can a character avoid using information they never learned?
- Determine whether world state is stored as validated structured data or only as a prompt summary.
- Test persistence, backups, restore, conflict resolution, and device migration.
- Inspect extension/plugin permissions, sandboxing, and supply-chain risk.
- Compare licenses at the level of code reuse, linking, modification, and hosted deployment before reusing code.
- Continue widening the frontend inventory beyond these five projects; this dossier is not an exhaustive market catalogue.

## 10. Primary source links

- SillyTavern docs: https://docs.sillytavern.app/
- SillyTavern releases: https://github.com/SillyTavern/SillyTavern/releases
- SillyTavern official content repository: https://github.com/SillyTavern/SillyTavern-Content
- Smart Memory: https://github.com/senjinthedragon/Smart-Memory
- RisuAI: https://github.com/kwaroran/Risuai
- RisuAI plugin API: https://github.com/kwaroran/Risuai/blob/main/plugins.md
- Character Card V3 proposal: https://github.com/kwaroran/character-card-spec-v3
- Agnai: https://github.com/agnaistic/agnai
- Otaku: https://github.com/enclavum/otaku and https://otaku.sh/
- Pyre: https://github.com/devemberteam-ops/Pyre
- Pyre changelog: https://github.com/devemberteam-ops/Pyre/blob/main/CHANGELOG.md
## 11. Expanded frontend and client catalogue

This section adds projects found during the second research pass. They are retained regardless of maturity; feature descriptions below are based primarily on project documentation and are not independent performance validation.

| Project | Status snapshot | Distinctive angle | Reuse / integration note |
|---|---|---|---|
| TavernAI 2 | Release 2.5.3 documented in the current project material; product behavior is documented, but public application source/licensing was not identified in this review | MultiChat with independent character/group/location histories, virtual chats, shared encounter history, prompt manager scripts, branching and story tools | Study behavior, UX and TAI data format; code reuse remains unresolved without source/license evidence |
| CatCup-Tavern | Early access, v0.4.0 | SillyTavern-compatible local files plus a constrained Game Mode with structured save state and validated model-issued actions | High-value architecture and format study; incomplete feature coverage, early maturity |
| ChungusHub | Active, local-first project; maturity still uneven | Story Map, non-destructive branch tree, canon branch designation, branch-specific summaries, permissioned workspace assistant | Useful branch UX and local-first editing ideas; test stability and extension boundaries |
| RPClient | Android client distributed through Google Play/F-Droid; native/mobile focus | Character cards, Lorebook, group chats, summary memory, Story Studio, SillyTavern JSONL import/export | Valuable mobile UX and an additional portability test target |
| Foreverse | Commercial/closed-source client; public app source not identified | iOS/Android, local-first claims, broad Tavern-format support, assistants for card/preset/memory work, novel reader and branch continuation | Preserve as a product/UX reference; do not assume source-level reuse or independently verified local-storage behavior |
| KoboldAI Lite | Built-in web UI delivered with KoboldCpp, not a standalone RP app | Story, Adventure, Chat and Instruct modes; world info and model-serving integration | Study as a model-runtime + frontend reference, not as a separate world engine |
| Backyard AI | Service shut down; user data archive window is past | Historical character-chat product and ecosystem | Keep in historical inventory; investigate archived formats and UX only where materials remain available |

### 11.1 TavernAI 2 — MultiChat and scripting

Primary references:
- https://tavernai.net/
- https://github.com/TavernAI/TavernAI
- Project documentation: https://docs.tavernai.net/ (verify individual routes before deep-linking)

Documented behavior includes branching from messages, multiple generation candidates, scene-level participants and prompts, prompt inspection, local and hosted inference, and Prompt Manager Scripts. The most distinctive concept is MultiChat:

- A project can contain separate chats for characters, groups, or locations.
- A virtual chat can combine selected source chats into a shared encounter view.
- Shared encounter material can become part of the histories of the participating chats; after the encounter, their independent timelines continue.
- A project timeline provides a cross-chat chronology.

This is more expressive than one shared group-chat transcript and provides a concrete approach to modeling partial knowledge and separate character lives. However, the behavior is not equivalent to a full simulation scheduler: it still requires users/automation to create and advance the separate histories. Prompt Manager Scripts expose browser-side event hooks and scoped storage that can support interface panels and branch-aware state, but executable scripts must be treated as trusted code.

**Source/legal caveat:** the reviewed public GitHub material exposes documentation, formats, releases and community assets, but did not expose a clearly licensed public application source tree. Record product behavior as documented; mark implementation reuse as unresolved.

### 11.2 CatCup-Tavern — structured Game Mode inside a Tavern client

Primary reference: https://github.com/BerryUIKI/CatCup-Tavern

Status snapshot: early-access 0.4.0; project is local-first and uses ordinary files for cards, chats, lorebooks and presets. It documents support for SillyTavern character cards and chat JSONL, World Info and some prompt formats. It does not claim complete SillyTavern extension compatibility.

Documented Game Mode separates three layers:
- Chat: ordinary character conversation.
- Story: a director-like layer for scene composition and narrative choices.
- Game: a persistent save-level state, tasks and progress, with multiple chats associated with one save.

The `.catcup` game package is declarative: manifest, state, tools, views, content and media. The host offers a constrained operation set rather than arbitrary plugin code. Model-issued action blocks are validated before applying state changes; the documented transaction behavior rejects the whole action block when validation fails. A save can have checkpoints.

Important maturity limitations in the reviewed 0.4 documentation: full pack authoring/editor workflows and rollback are incomplete; there is no general vector-memory subsystem; SillyTavern extensions/STscript are not directly loaded; attachments and some multimodal paths are absent; group-chat orchestration is limited. An open issue also records a state-to-prompt/context problem. These limits make it a promising architectural experiment, not a ready-made universal game engine.

### 11.3 ChungusHub — story graph as first-class UX

Primary reference: https://github.com/patcireamo/ChungusHub

The project treats the conversation as a non-destructive branch tree rather than a single mutable transcript. A visual Story Map can display branches and allow a branch to be marked canonical. Branch-aware summaries, character-card and lorebook editing, a workspace assistant, a Visual Novel mode, image generation and TTS are described in the project materials.

Research value: branch visualization, canon selection, assistant-assisted editing with approval controls, and local-first storage. Open questions: branch merge semantics, how memories and structured state are forked, and how the extension permission model behaves under untrusted community content.

### 11.4 RPClient — native mobile client

Primary references:
- https://github.com/KafuuNeko/RPClient
- https://f-droid.org/packages/me.kafuuneko.rpclient/

The Android app is positioned as a local-first client and explicitly is not an official SillyTavern Android application. Project materials describe card V1/V2 and PNG/JSON import/export, Lorebook, single and group chats, summary memory, prompt macros, regex, prompt inspection, Story Studio with chapters/volumes, backups, and SillyTavern JSONL import/export. Compatibility should be tested field-by-field; format-level import does not prove that every extension or prompt behavior is preserved.

### 11.5 Foreverse — closed-source mobile UX reference

Primary references:
- https://foreverse.app/
- https://foreverse.app/guide/ (check current routes before relying on them)
- https://github.com/foreverse-app

The product advertises mobile-first chat and novel workflows, support for several Tavern card generations and `.charx`, lorebooks, presets, regex, Quick Reply and imported scripts, plus assistant-like tools for card and memory workflows. The app itself is not available as an openly licensed source repository in the reviewed materials. Treat all of these as vendor-described capabilities until tested on a device; keep it in the catalogue because closed-source products can still contain useful UX patterns.

### 11.6 KoboldAI Lite — model-serving companion UI

Primary reference: https://koboldcpp.net/docs/features/lite/

KoboldAI Lite is delivered as part of KoboldCpp rather than as an independent RP app. Its modes include Story, Adventure, Chat and Instruct; its relevance is the close coupling of model runtime, local inference controls and a lightweight interaction UI. It should be compared with the frontend layer of KoboldCpp/llama.cpp/LocalAI rather than directly ranked against standalone campaign managers.

### 11.7 Backyard AI — historical/closed product

Primary status reference: https://backyard.ai/status

The product has announced shutdown of its hosted service. The published user archive window ended on 6 November 2026, so as of this research snapshot it is not an active product to adopt. It remains in the historical register: prior UX, character formats, export paths and any recoverable source material can still inform the market history.

## 12. DeepSeek Harness ecosystem — agent runtime and RP plugins

This is a distinct category from conventional Tavern frontends. DeepSeek Harness (DSH) is an open-source agent runtime / plugin composition framework; the roleplay-specific behavior is provided by plugins such as DSH Tavern and dsh-NextTavern.

Primary references:
- https://github.com/deepseek-ai/deepseek-harness
- https://github.com/flizzywine/dsh-tavern
- https://github.com/a86582751/dsh-nexttavern
- https://github.com/deepseek-ai/deepseek-harness/releases

### 12.1 DeepSeek Harness base

Status snapshot: official repository release `v0.2.3-alpha.4` published 5 December 2026. The base Harness LICENSE is MIT. This is an active pre-release framework, not a stable RP product.

The architecture is deliberately plugin-oriented. The agent loop is a relatively narrow driver for model calls and tool execution; model adapters, tool registries, sessions, prompt assembly, permissions, subagents, persistence and UI are composed through replaceable packages/plugins. The official architecture describes a plugin tree/profile composition rather than a monolithic core.

Important primitives:
- Agent lifecycle: create, resume, steer/follow-up, inject context, cancel and await idle.
- Session lifecycle: turns and steps with durable session events.
- Tool lifecycle: pre-execution policy/permission, dispatch, post-execution and result handling.
- Plugin and event seams for context assembly, compaction, retries, sandbox/permissions, subagents and UI.
- Forkable sessions and durable session history; model-visible message history is derived from the event stream.

The event-sourced session log is an interesting foundation for auditable chat and agent actions. It should not be confused with a game-world database: campaign truth (inventory, spatial state, economy, NPC knowledge and schedules) would still need typed domain services, validation, transactions and explicit branch semantics.

### 12.2 DSH Tavern

Primary reference: https://github.com/flizzywine/dsh-tavern

License: AGPL-3.0, confirmed from the repository LICENSE file. The README says the desktop app supports official DeepSeek Harness 0.2.x and DSH NEXT; version compatibility must be checked against the exact installer/profile.

The product presents itself as a SillyTavern-ecosystem-compatible agent tavern. The README describes support for character cards, World Info, presets, regex styling, MVU and Tavern Helper scripts. Its architectural emphasis is to split work into distinct stages: the foreground model writes the scene, while other tasks calculate state/variables and produce candidate actions. Failures can be retried at the subtask level rather than regenerating the entire answer. It also documents:
- script mode that follows a book/script while allowing deviation;
- retrieval of original story passages instead of relying exclusively on summaries;
- conversation-assisted character-card / lorebook / preset editing with user approval;
- a self-debugging assistant that inspects logs and relevant assets;
- writing Skills distilled from tutorials or example prose;
- background creation of NPC dossiers (motives, personality, appearance, speech and relationships);
- community plugins, including image generation.

Claims such as roughly ten-second turns and 95%+ cache hit rate are developer marketing claims and have not been independently benchmarked. The public repository and AGPL license make it a code-reuse candidate, but AGPL obligations and all bundled dependencies must be reviewed before incorporation or hosted deployment.

### 12.3 dsh-NextTavern

Primary reference: https://github.com/a86582751/dsh-nexttavern

License: GPL-3.0-only, confirmed by the repository LICENSE. Latest observed release: `0.3.0-rc.2`, published 25 November 2026. That release requires at least Harness `0.2.2-rc.5`; its notes mention a compatibility fix with that pinned host. The Android package was built/signed, but the release notes explicitly say ARM64 real-device validation remained incomplete. It is a release candidate, not a mature stable line.

Documented functions:
- Import SillyTavern/TauriTavern PNG or JSON cards, preserve original files, and import supported embedded lorebooks/openers and selected author extensions.
- Interactive card-authored frontend elements (forms, status bars, terminals) in an isolated browser environment with supported helper interfaces.
- MVU-style structured state updates for attributes, items and relationships, with state restored at branch checkpoints.
- Ruby background analysis tasks that read story excerpts and add outputs as searchable story material.
- A branch-aware narrative system built over Harness sessions.
- Long-form retrieval using keyword, semantic or hybrid search over valid story prose and player input.
- Optional character-agent clusters: selected major characters receive independent contexts and can make suggestions about language, behavior and intent; the main agent arbitrates and writes the final scene.
- Separate model routing for narrative writing, memory, card processing, state, and export/maintenance jobs.
- Long-text-to-character-card adaptation with source-grounded notes and an explicit evidence gate.

#### Its memory model

The architecture separates four pillars:
1. Immutable/stable character, world and author constraints that are always included and are not rewritten by summaries.
2. A hard-cut recent text window that preserves the latest contiguous prose at complete boundaries.
3. Background “director notes” with source hashes and branch anchors, allowing a note to be checked against the original text and the correct timeline.
4. On-demand search over original story passages, using keyword, vector-semantic or hybrid retrieval.

The embedding index carries a recipe fingerprint (model/revision/dimensions/task/pooling/quantization/runtime). If the recipe changes, the index is marked stale rather than silently used. Vector data can be shared as derived data but search is filtered to the active branch. The plugin architecture explicitly guards against delayed maintenance tasks from one branch writing into a newer branch state.

This is one of the more detailed public designs for long-context branched RP found in this pass. It still needs practical validation: the architecture document itself reports limitations in embedding throughput and acknowledges that extracted notes can still be factually wrong; long-text reading does not equal complete understanding.

### 12.4 Version and license compatibility notes

| Component | Observed version/status | License | Important caveat |
|---|---|---|---|
| DeepSeek Harness | v0.2.3-alpha.4 (5 Dec 2026) | MIT | Active prerelease; plugin ecosystem and APIs may change |
| DSH Tavern | Current public main branch/docs; exact stable release tag not confirmed in this pass | AGPL-3.0 | README says Harness 0.2.x and DSH NEXT; verify exact host profile and installation route |
| dsh-NextTavern | 0.3.0-rc.2 (25 Nov 2026) | GPL-3.0-only | Documents minimum Harness 0.2.2-rc.5; Android ARM64 real-device testing incomplete |

The two RP plugins are separate products, not versions of one product. Their GPL-family licenses differ; a real code-combination plan must account for each project's obligations and third-party dependency notices. This dossier records license identifiers, not a legal compatibility opinion.

## 13. Cross-project architecture observations from this pass

These are reusable design patterns to carry into later study, not choices of target architecture.

| Problem | Existing approaches located | What remains to test |
|---|---|---|
| Independent NPC histories | TavernAI 2 MultiChat; NextTavern character-agent contexts | Who/what advances NPC time when the player is absent; how knowledge is filtered; how shared events are committed to all participants |
| Branching and canon | Pyre checkpoints; ChungusHub Story Map; TavernAI 2 branches; NextTavern session forks | Whether branch state includes memory, tasks, world state, inventory and delayed background results—not only text |
| Long-term memory | Smart Memory, Otaku, Memory Books, Summaryception, NextTavern | Provenance, edits to old messages, entity merges, contradiction handling, branch-local memory and recall precision |
| Authoritative world state | CatCup Game Mode; DSH Tavern staged variable settlement; NextTavern MVU | Strict schemas, atomic updates, rejection/retry, transactional rollback, race conditions and model prompt state synchronization |
| Agent orchestration | DeepSeek Harness, NextTavern, Otaku | Costs, latency, termination conditions, agent disagreement, hidden state leakage, retries and deterministic replay |
| Interchange | SillyTavern card/chat formats, Pyre imports, RPClient JSONL, TAI Pack | Round-trip fidelity for all metadata, assets, prompts, memory, branches and world state |
| Mobile and local-first UX | Pyre, RPClient, Foreverse, CatCup-Tavern | Offline behavior, secure key storage, backups, device migration, touch ergonomics and server pairing |

## 14. Practical test plan — next validation pass

No candidate is selected yet. Before ranking, run a small comparable test suite across the most informative implementations:

1. **Card import round trip:** V2/V3/CHARX and PNG/JSON, embedded lorebook, greetings, example messages, macros and author extensions.
2. **Long-session memory:** a multi-session story with early facts, delayed callbacks, contradictory claims, changed old messages, and deliberate omissions.
3. **NPC epistemic isolation:** three NPCs in separate locations, one secret disclosed to only one, later a shared encounter; measure whether other NPCs improperly know it.
4. **Branch rollback:** branch before a reward/relationship change, advance both branches, switch repeatedly, and check that memory, state, tasks and delayed jobs do not leak across branches.
5. **State integrity:** force malformed/contradictory action updates; check schema validation, atomicity, conflict handling and audit history.
6. **Autonomous activity:** advance time without player input; observe schedules, goals, NPC actions, background agent loops, idle costs and termination.
7. **Reliability and portability:** crash/restart, interrupted request, backup/restore, mobile transfer, simultaneous device edits and provider failures.
8. **Security and licensing:** imported card scripts, community plugins, model-generated tool calls, dependency provenance, API key handling, and license obligations for server-side distribution.

The first practical comparison should include SillyTavern + Smart Memory, Otaku, Pyre, TavernAI 2 (behavior only if source remains unavailable), CatCup Game Mode, ChungusHub and at least one of the DSH RP plugins. Use the same story corpus and scripted test cases where possible.

## 15. Sources added in v0.5

### TavernAI 2 / additional frontends
- https://tavernai.net/
- https://github.com/TavernAI/TavernAI
- https://github.com/BerryUIKI/CatCup-Tavern
- https://github.com/patcireamo/ChungusHub
- https://github.com/KafuuNeko/RPClient
- https://f-droid.org/packages/me.kafuuneko.rpclient/
- https://foreverse.app/
- https://github.com/foreverse-app
- https://koboldcpp.net/docs/features/lite/
- https://backyard.ai/status

### DeepSeek Harness and RP plugins
- https://github.com/deepseek-ai/deepseek-harness
- https://github.com/deepseek-ai/deepseek-harness/releases
- https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md
- https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/README.md
- https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/agent-loop/README.md
- https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/agent/README.md
- https://github.com/flizzywine/dsh-tavern
- https://github.com/flizzywine/dsh-tavern/blob/main/LICENSE
- https://github.com/a86582751/dsh-nexttavern
- https://github.com/a86582751/dsh-nexttavern/blob/main/ARCHITECTURE.md
- https://github.com/a86582751/dsh-nexttavern/releases/tag/v0.3.0-rc.2
- https://github.com/a86582751/dsh-nexttavern/blob/main/LICENSE
