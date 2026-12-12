export function renderNightChronicleHtml(): string {
  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BestRP — Живой мир</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg: #141619;
      --surface: #1b1e23;
      --surface-2: #22262d;
      --border: #2d323b;
      --fg: #e8e6e1;
      --muted: #a3a8b3;
      --accent: #c9a25e;
      --accent-fg: #141619;
      --accent-soft: rgba(201, 162, 94, 0.12);
      --ok: #68b087;
      --warn: #d4a359;
      --err: #d97777;
      --prose-font: Georgia, "Times New Roman", serif;
    }
    html, body {
      height: 100%;
      background: var(--bg);
      color: var(--fg);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.5;
    }
    .shell {
      height: 100vh;
      display: grid;
      grid-template-rows: auto 1fr;
      overflow: hidden;
    }
    .topbar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 10px 16px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 600;
      font-size: 14px;
    }
    .world-pill {
      padding: 3px 10px;
      border-radius: 5px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      font-size: 12px;
      color: var(--muted);
    }
    .world-pill strong { color: var(--fg); font-weight: 600; }
    .top-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .btn {
      appearance: none;
      background: var(--bg);
      color: var(--fg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 6px 11px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background 0.14s ease, border-color 0.14s ease;
    }
    .btn:hover { background: var(--surface-2); }
    .btn.active { border-color: var(--accent); background: var(--accent-soft); }
    .btn.primary {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: var(--accent);
      font-weight: 600;
    }
    .btn.primary:hover { filter: brightness(1.06); }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }

    .workspace {
      display: grid;
      grid-template-columns: 245px minmax(0, 1fr) 335px;
      min-height: 0;
      overflow: hidden;
    }
    .workspace.director-hidden {
      grid-template-columns: 245px minmax(0, 1fr);
    }
    @media (max-width: 1024px) {
      .workspace, .workspace.director-hidden { grid-template-columns: 1fr; overflow-y: auto; }
    }

    .sidebar {
      background: var(--surface);
      border-right: 1px solid var(--border);
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 18px;
      overflow-y: auto;
    }
    .sec-head {
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .branch-list { display: flex; flex-direction: column; gap: 5px; }
    .branch-btn {
      width: 100%;
      text-align: left;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 6px;
      padding: 8px 10px;
      color: var(--fg);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .branch-btn:hover { background: rgba(255,255,255,0.03); }
    .branch-btn.active { background: var(--surface-2); border-color: var(--border); }
    .branch-name { font-size: 13px; font-weight: 500; }
    .branch-meta { font-size: 12px; color: var(--muted); }

    .inline-form { display: flex; gap: 6px; margin-top: 8px; }
    .input, .select {
      width: 100%;
      background: var(--bg);
      color: var(--fg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 7px 10px;
      font-size: 13px;
    }
    .input:focus, .select:focus { outline: 1px solid var(--accent); border-color: var(--accent); }

    .plugin-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 0;
      border-bottom: 1px solid var(--border);
      font-size: 12px;
      gap: 8px;
    }
    .plugin-row:last-child { border-bottom: none; }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      display: inline-block;
      margin-right: 6px;
      background: var(--ok);
    }
    .dot.fail { background: var(--err); }

    /* Center story column */
    .story-col {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      background: var(--bg);
    }
    .scene-strip {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 9px 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .exits-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .exit-btn {
      background: var(--surface-2);
      color: var(--fg);
      border: 1px solid var(--border);
      border-radius: 5px;
      padding: 3px 8px;
      font-size: 12px;
      cursor: pointer;
    }
    .exit-btn:hover { border-color: var(--accent); }

    .feed {
      flex: 1;
      overflow-y: auto;
      padding: 24px 28px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .feed-inner {
      max-width: 720px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .turn { display: flex; flex-direction: column; gap: 6px; }
    .turn-meta {
      font-size: 12px;
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .turn-prose {
      font-family: var(--prose-font);
      font-size: 16px;
      line-height: 1.72;
      color: var(--fg);
      white-space: pre-wrap;
    }
    .turn-user {
      padding: 10px 14px;
      border: 1px solid var(--border);
      background: var(--surface);
      border-radius: 6px;
      font-size: 14px;
      color: var(--fg);
    }
    .turn-system {
      padding: 10px 14px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      border-radius: 6px;
      font-size: 13px;
      line-height: 1.55;
      color: var(--muted);
      white-space: pre-line;
    }
    .time-controls {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px;
      margin-top: 8px;
    }
    .time-controls .btn {
      justify-content: center;
      padding: 6px 6px;
    }
    .sim-bar {
      width: 100%;
      height: 6px;
      border-radius: 3px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      overflow: hidden;
      margin-top: 4px;
    }
    .sim-bar-fill {
      height: 100%;
      background: var(--accent);
    }
    .tag-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .tag {
      font-size: 12px;
      padding: 2px 8px;
      border-radius: 4px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .tag.dice { color: var(--fg); background: var(--surface-2); }
    .tag.warn { border-color: var(--warn); color: var(--warn); }

    .composer {
      background: var(--surface);
      border-top: 1px solid var(--border);
      padding: 12px 20px;
    }
    .composer-inner {
      max-width: 720px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .composer-row { display: flex; gap: 8px; align-items: center; }
    .composer-opts {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .check-label { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: var(--fg); }

    /* Right Director panel */
    .director {
      background: var(--surface);
      border-left: 1px solid var(--border);
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      overflow-y: auto;
      font-size: 12px;
    }
    .director.hidden { display: none; }
    .dir-tabs {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 3px;
      background: var(--bg);
      padding: 3px;
      border-radius: 6px;
      border: 1px solid var(--border);
    }
    .dir-tab {
      background: transparent;
      border: none;
      color: var(--muted);
      padding: 6px 2px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .dir-tab.active { background: var(--surface-2); color: var(--fg); }

    .card {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .kv { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; }
    .kv span:first-child { color: var(--muted); }
    .kv span:last-child { color: var(--fg); font-weight: 500; text-align: right; }

    .fact-item {
      padding: 8px;
      border-radius: 5px;
      background: var(--surface);
      border: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .fact-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 12px;
      color: var(--muted);
    }
    .mini-btn {
      background: transparent;
      border: 1px solid var(--border);
      color: var(--muted);
      border-radius: 4px;
      padding: 2px 7px;
      font-size: 12px;
      cursor: pointer;
    }
    .mini-btn:hover { color: var(--fg); border-color: var(--warn); }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.65);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      z-index: 40;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 520px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .modal-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 15px;
      font-weight: 600;
    }
    .field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
    .notice {
      padding: 8px 10px;
      border-radius: 6px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      font-size: 12px;
      color: var(--muted);
    }
    .preset-card {
      padding: 10px 12px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--bg);
      display: flex;
      flex-direction: column;
      gap: 4px;
      cursor: pointer;
      text-align: left;
      color: var(--fg);
    }
    .preset-card:hover { border-color: var(--accent); background: var(--surface-2); }
    .preset-meta { font-size: 12px; color: var(--muted); }
    svg.ico {
      width: 14px;
      height: 14px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.75;
      stroke-linecap: round;
      stroke-linejoin: round;
      flex-shrink: 0;
    }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <svg class="ico" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        <select id="world-select" class="select" style="width:auto;min-width:170px;padding:4px 8px;font-weight:600;" aria-label="Выбор мира"></select>
        <span id="world-pill" class="world-pill">Загрузка...</span>
      </div>
      <div class="top-actions">
        <button id="play-mode-btn" type="button" class="btn">Режим: Живой мир</button>
        <span id="mode-pill" class="world-pill">Демо-режим (без API-ключа)</span>
        <button id="open-wizard-btn" type="button" class="btn primary">+ Мастер Миров</button>
        <button id="open-cards-btn" type="button" class="btn">Импорт карточки</button>
        <button id="toggle-director-btn" type="button" class="btn active">Режиссёр</button>
        <button id="open-models-btn" type="button" class="btn">Модели</button>
      </div>
    </header>

    <div id="workspace" class="workspace">
      <aside class="sidebar">
        <div id="living-clock-box">
          <div class="sec-head">
            <span>Часы и жизнь мира</span>
            <span id="sidebar-clock">—</span>
          </div>
          <p class="notice">
            Промотка времени двигает NPC по расписанию, цели и слухи за кадром без траты токенов.
          </p>
          <div class="time-controls">
            <button id="wait-1h-btn" type="button" class="btn">+1 ч</button>
            <button id="wait-4h-btn" type="button" class="btn">+4 ч</button>
            <button id="wait-morning-btn" type="button" class="btn">До утра</button>
          </div>
        </div>

        <div>
          <div class="sec-head">
            <span>Ветки времени</span>
          </div>
          <div id="branch-list" class="branch-list"></div>
          <div class="inline-form">
            <input id="new-branch-name" class="input" type="text" placeholder="Имя новой ветки..." />
            <button id="fork-branch-btn" type="button" class="btn">+ Ветка</button>
          </div>
        </div>

        <div>
          <div class="sec-head">
            <span>Подключённые плагины</span>
            <span id="plugin-count">0</span>
          </div>
          <div id="plugin-list"></div>
          <p class="notice" style="margin-top:8px;">
            Внешние плагины из папки <code>plugins/</code> подключаются напрямую без песочницы.
          </p>
        </div>
      </aside>

      <main class="story-col">
        <div class="scene-strip">
          <div class="exits-row">
            <span>Выходы:</span>
            <div id="exits-list" class="exits-row"></div>
          </div>
          <div id="scene-actors">Рядом: —</div>
        </div>

        <div id="feed" class="feed">
          <div id="feed-inner" class="feed-inner"></div>
        </div>

        <div class="composer">
          <form id="turn-form" class="composer-inner">
            <div class="composer-row">
              <input id="action-input" class="input" type="text" placeholder="Что делает твой персонаж? Например: Иду в таверну поговорить с Марией" autocomplete="off" />
              <button id="stop-btn" type="button" class="btn" style="display:none;">Прервать</button>
              <button id="send-btn" type="submit" class="btn primary">Отправить</button>
            </div>
            <div class="composer-opts">
              <label class="check-label">
                <input id="roll-dice-chk" type="checkbox" />
                <span>Бросить кубик d20 (внешний плагин dice)</span>
              </label>
              <span id="cost-summary">Расход: $0.0000</span>
            </div>
          </form>
        </div>
      </main>

      <aside id="director-panel" class="director">
        <div class="dir-tabs" role="tablist">
          <button type="button" class="dir-tab active" data-tab="world">Мир</button>
          <button type="button" class="dir-tab" data-tab="sim">Жизнь</button>
          <button type="button" class="dir-tab" data-tab="lore">Лорбук</button>
          <button type="button" class="dir-tab" data-tab="facts">Факты</button>
          <button type="button" class="dir-tab" data-tab="prompt">Промпт</button>
        </div>

        <div id="tab-world" style="display:flex;flex-direction:column;gap:10px;">
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;">
              <span>Паспорт мира</span>
              <button id="validator-toggle-btn" type="button" class="mini-btn">Строгий канон</button>
            </div>
            <div id="dir-world-kv" style="display:flex;flex-direction:column;gap:6px;"></div>
          </div>

          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Жители и предметы</span></div>
            <div id="dir-entities" style="display:flex;flex-direction:column;gap:6px;"></div>
          </div>

          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Ручная правка Режиссёра</span></div>
            <div class="field">
              <span>Перенести героя в любую локацию (обход дорог)</span>
              <div class="inline-form" style="margin-top:2px;">
                <select id="dir-move-loc" class="select"></select>
                <button id="dir-move-btn" type="button" class="btn">Перенести</button>
              </div>
            </div>
            <button id="dir-time-btn" type="button" class="btn">+60 минут (живой тик мира)</button>
          </div>
        </div>

        <div id="tab-sim" style="display:none;flex-direction:column;gap:10px;">
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;">
              <span>Живые NPC и расписание</span>
              <span id="sim-ticks-badge">0 тиков</span>
            </div>
            <div id="dir-sim-npcs" style="display:flex;flex-direction:column;gap:8px;"></div>
          </div>
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Цели, 6 полос и карма</span></div>
            <div id="dir-sim-goals" style="display:flex;flex-direction:column;gap:8px;"></div>
          </div>
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Хроника за кадром и слухи (AD-6)</span></div>
            <div id="dir-sim-chronicle" style="display:flex;flex-direction:column;gap:6px;"></div>
          </div>
        </div>

        <div id="tab-lore" style="display:none;flex-direction:column;gap:10px;">
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Новая запись лорбука</span></div>
            <input id="new-lore-title" class="input" type="text" placeholder="Название записи..." />
            <input id="new-lore-keys" class="input" type="text" placeholder="Ключевые слова через запятую (напр.: маяк, туман)" />
            <input id="new-lore-content" class="input" type="text" placeholder="Текст лора..." />
            <div class="inline-form" style="margin-top:0;">
              <select id="new-lore-pos" class="select">
                <option value="after">По триггеру (ближе к сцене)</option>
                <option value="before">Фон мира (в вечный кэш)</option>
              </select>
              <button id="add-lore-btn" type="button" class="btn primary">Добавить</button>
            </div>
          </div>
          <div id="dir-lore-list" style="display:flex;flex-direction:column;gap:8px;"></div>
        </div>

        <div id="tab-facts" style="display:none;flex-direction:column;gap:10px;">
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Добавить факт / секрет (AD-6)</span></div>
            <input id="new-fact-text" class="input" type="text" placeholder="Текст нового факта..." />
            <div class="inline-form" style="margin-top:0;">
              <select id="new-fact-vis" class="select">
                <option value="public">Публичный факт</option>
                <option value="maria">Секрет: знает только Мария</option>
                <option value="veld">Секрет: знает только Вельд</option>
              </select>
              <button id="add-fact-btn" type="button" class="btn primary">Добавить</button>
            </div>
          </div>
          <div id="dir-facts-list" style="display:flex;flex-direction:column;gap:8px;"></div>
        </div>

        <div id="tab-prompt" style="display:none;flex-direction:column;gap:10px;">
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Инспектор последнего промпта</span></div>
            <div id="dir-prompt-summary" style="display:flex;flex-direction:column;gap:6px;"></div>
          </div>
          <div id="dir-prompt-blocks" style="display:flex;flex-direction:column;gap:6px;"></div>
        </div>
      </aside>
    </div>
  </div>

  <!-- AI World Wizard modal -->
  <div id="wizard-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="wizard-modal-title">
    <div class="modal" style="max-width:600px;">
      <div class="modal-head">
        <span id="wizard-modal-title">AI-Мастер Миров — без чистого листа</span>
        <button id="close-wizard-btn" type="button" class="btn">Закрыть</button>
      </div>
      <div class="field">
        <label for="wiz-hero">Имя твоего героя</label>
        <input id="wiz-hero" class="input" type="text" value="Герой" placeholder="Имя героя..." />
      </div>
      <div class="field">
        <label for="wiz-idea">Создать свой мир из 1 фразы идеи (ИИ при наличии ключа или автосборка)</label>
        <div class="inline-form" style="margin-top:2px;">
          <input id="wiz-idea" class="input" type="text" placeholder="Например: Нуарный город часовщиков, где остановились все часы..." />
          <button id="wiz-idea-btn" type="button" class="btn primary">Собрать мир</button>
        </div>
      </div>
      <div class="sec-head" style="margin-bottom:0;"><span>Или запусти готовый проработанный пресет (карта + жители + лорбук + тайны)</span></div>
      <div id="wiz-presets" style="display:flex;flex-direction:column;gap:8px;"></div>
      <div id="wiz-status" class="notice" style="display:none;"></div>
    </div>
  </div>

  <!-- Character Card Import modal -->
  <div id="cards-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cards-modal-title">
    <div class="modal">
      <div class="modal-head">
        <span id="cards-modal-title">Импорт карточки PNG v2 / CCv3 / JSON</span>
        <button id="close-cards-btn" type="button" class="btn">Закрыть</button>
      </div>
      <p class="notice">
        Поддерживаются карточки из SillyTavern (PNG и JSON). Встроенные скрипты автоматически вырезаются (Тест №8), а встроенный лорбук переносится в этот мир.
      </p>
      <div class="field">
        <label for="card-file">Выберите файл карточки (.png или .json)</label>
        <input id="card-file" class="input" type="file" accept=".png,.json" />
      </div>
      <div id="card-status" class="notice" style="display:none;"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button id="import-card-btn" type="button" class="btn primary">Импортировать в мир</button>
      </div>
    </div>
  </div>

  <!-- Models settings modal -->
  <div id="models-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="models-modal-title">
    <div class="modal">
      <div class="modal-head">
        <span id="models-modal-title">Настройки облачных моделей</span>
        <button id="close-models-btn" type="button" class="btn">Закрыть</button>
      </div>
      <p class="notice">
        API-ключи сохраняются только в локальной базе SQLite на сервере и никогда не возвращаются в браузер. Без ключа работает встроенный демо-режим.
      </p>
      <div class="field">
        <label for="slot-select">Слот модели</label>
        <select id="slot-select" class="select">
          <option value="writer">Писатель (основная проза)</option>
          <option value="worker">Рабочий (быстрый фон / починка)</option>
        </select>
      </div>
      <div class="field">
        <label for="slot-url">OpenAI-совместимый Base URL</label>
        <input id="slot-url" class="input" type="text" placeholder="https://api.openai.com/v1" />
      </div>
      <div class="field">
        <label for="slot-model">Название модели</label>
        <input id="slot-model" class="input" type="text" placeholder="gpt-4o-mini / deepseek-chat / ..." />
      </div>
      <div class="field">
        <label for="slot-key">API-ключ (оставьте пустым, чтобы не менять текущий)</label>
        <input id="slot-key" class="input" type="password" placeholder="sk-..." />
      </div>
      <div id="slot-status" class="notice">Ключ не задан — активен локальный демо-режим.</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button id="save-model-btn" type="button" class="btn primary">Сохранить слот</button>
      </div>
    </div>
  </div>

  <script>
    let state = null;
    let streaming = false;
    let activeDirTab = 'world';

    function pad2(n) { return String(n).padStart(2, '0'); }

    async function apiJson(url, opts) {
      const res = await fetch(url, opts);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      return data;
    }

    async function loadBootstrap(storyId, branchId) {
      const params = new URLSearchParams();
      if (storyId) params.set('storyId', storyId);
      if (branchId) params.set('branchId', branchId);
      const qs = params.toString() ? ('?' + params.toString()) : '';
      state = await apiJson('/api/bootstrap' + qs);
      renderAll();
    }

    function renderAll() {
      if (!state) return;
      const ws = state.worldState;
      const proj = state.projection;
      const clockStr = 'День ' + ws.clock.day + ', ' + pad2(ws.clock.hour) + ':' + pad2(ws.clock.minute);

      const worldSel = document.getElementById('world-select');
      worldSel.innerHTML = '';
      (state.stories || [state.story]).forEach(function (st) {
        const opt = document.createElement('option');
        opt.value = st.id;
        opt.textContent = st.title;
        if (st.id === state.story.id) opt.selected = true;
        worldSel.appendChild(opt);
      });
      document.getElementById('world-pill').innerHTML =
        clockStr + ' · <strong>' + escapeHtml(proj.location.name) + '</strong>';

      const hasWriterKey = Boolean(state.modelSlots && state.modelSlots.writer && state.modelSlots.writer.hasApiKey);
      document.getElementById('mode-pill').textContent = hasWriterKey
        ? ('Облако: ' + state.modelSlots.writer.model)
        : 'Демо-режим (без API-ключа)';

      const cost = (state.usageStats && state.usageStats.totalCostUsd) || 0;
      document.getElementById('cost-summary').textContent = 'Расход: $' + cost.toFixed(4);

      renderBranches();
      renderPlugins();
      renderSceneStrip();
      renderFeed();
      renderDirector();
      syncModalFields();
    }

    function renderBranches() {
      const list = document.getElementById('branch-list');
      list.innerHTML = '';
      state.branches.forEach(function (b) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'branch-btn' + (b.id === state.activeBranchId ? ' active' : '');
        btn.innerHTML =
          '<span class="branch-name">' + escapeHtml(b.name) + '</span>' +
          '<span class="branch-meta">Событий: ' + b.headSeq + (b.parentBranchId ? (' · от хода ' + b.forkSeq) : ' · корень') + '</span>';
        btn.addEventListener('click', async function () {
          if (streaming || b.id === state.activeBranchId) return;
          state = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/branches/switch', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ branchId: b.id }),
          });
          renderAll();
        });
        list.appendChild(btn);
      });
    }

    function renderPlugins() {
      const el = document.getElementById('plugin-list');
      el.innerHTML = '';
      const plugins = state.plugins || [];
      document.getElementById('plugin-count').textContent = String(plugins.length);
      plugins.forEach(function (p) {
        const row = document.createElement('div');
        row.className = 'plugin-row';
        const dotCls = p.status === 'active' ? 'dot' : 'dot fail';
        row.innerHTML =
          '<span><span class="' + dotCls + '"></span>' + escapeHtml(p.id) + '</span>' +
          '<span style="color:var(--muted);">' + (p.external ? 'plugins/' : 'встроен') + '</span>';
        el.appendChild(row);
      });
    }

    function renderSceneStrip() {
      const proj = state.projection;
      const exits = document.getElementById('exits-list');
      exits.innerHTML = '';
      proj.connectedLocations.forEach(function (loc) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'exit-btn';
        btn.textContent = loc.name;
        btn.addEventListener('click', function () {
          document.getElementById('action-input').value = 'Иду в ' + loc.name;
          document.getElementById('action-input').focus();
        });
        exits.appendChild(btn);
      });

      const others = proj.actorsHere.filter(function (a) { return !a.isPlayer; }).map(function (a) { return a.name; });
      document.getElementById('scene-actors').textContent =
        'Рядом: ' + (others.length > 0 ? others.join(', ') : 'никого');
    }

    function renderFeed() {
      const inner = document.getElementById('feed-inner');
      inner.innerHTML = '';

      // Sync Lite / Living World toggle visibility
      const playMode = state.playMode || 'living';
      const pmBtn = document.getElementById('play-mode-btn');
      if (pmBtn) {
        pmBtn.textContent = playMode === 'lite' ? 'Режим: Лайт' : 'Режим: Живой мир';
        pmBtn.classList.toggle('active', playMode === 'living');
      }
      const clockBox = document.getElementById('living-clock-box');
      if (clockBox) {
        clockBox.style.display = playMode === 'lite' ? 'none' : 'block';
      }

      state.turns.forEach(function (t) {
        const art = document.createElement('article');
        art.className = 'turn';
        const variants = Array.isArray(t.variants) && t.variants.length > 0 ? t.variants : [t.text];
        const vIdx = typeof t.activeVariantIndex === 'number' ? t.activeVariantIndex : 0;

        let actionsHtml = '';
        if (t.role === 'assistant') {
          if (variants.length > 1) {
            actionsHtml +=
              '<button type="button" class="mini-btn" data-op="swipe" data-dir="-1">‹</button>' +
              '<span>' + (vIdx + 1) + '/' + variants.length + '</span>' +
              '<button type="button" class="mini-btn" data-op="swipe" data-dir="1">›</button>';
          }
          actionsHtml += '<button type="button" class="mini-btn" data-op="regen">Перегенерировать</button>';
        }
        if (t.role === 'user' || t.role === 'assistant') {
          actionsHtml +=
            '<button type="button" class="mini-btn" data-op="edit">Править</button>' +
            '<button type="button" class="mini-btn" data-op="fork">Ветка отсюда</button>' +
            '<button type="button" class="mini-btn" data-op="del">Удалить</button>';
        }

        const toolsBar = actionsHtml
          ? '<span style="margin-left:auto;display:inline-flex;gap:4px;align-items:center;">' + actionsHtml + '</span>'
          : '';

        if (t.role === 'user') {
          art.innerHTML =
            '<div class="turn-meta"><span>Твоё действие · шаг ' + t.seq + (t.edited ? ' · ред.' : '') + '</span>' + toolsBar + '</div>' +
            '<div class="turn-user">' + escapeHtml(t.text) + '</div>';
        } else if (t.role === 'system') {
          art.innerHTML =
            '<div class="turn-meta"><span>Хроника мира · шаг ' + t.seq + '</span><span>за кадром · $0</span></div>' +
            '<div class="turn-system">' + escapeHtml(t.text) + '</div>';
        } else {
          let tagsHtml = '';
          if (t.diceNote) {
            tagsHtml += '<span class="tag dice">' + escapeHtml(t.diceNote) + '</span>';
          }
          (t.appliedDeltas || []).forEach(function (d) {
            tagsHtml += '<span class="tag">' + escapeHtml(formatDelta(d)) + '</span>';
          });
          (t.warnings || []).forEach(function (w) {
            tagsHtml += '<span class="tag warn">' + escapeHtml(w) + '</span>';
          });
          art.innerHTML =
            '<div class="turn-meta"><span>Рассказчик · шаг ' + t.seq + (t.edited ? ' · ред.' : '') + '</span><span>' + (t.mode === 'cloud' ? 'облако' : 'демо') + '</span>' + toolsBar + '</div>' +
            '<p class="turn-prose">' + escapeHtml(t.text) + '</p>' +
            (tagsHtml ? ('<div class="tag-row">' + tagsHtml + '</div>') : '');
        }

        art.querySelectorAll('[data-op]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            if (streaming || !state) return;
            const op = btn.dataset.op;
            const base = '/api/stories/' + encodeURIComponent(state.story.id);
            if (op === 'swipe') {
              const dir = Number(btn.dataset.dir || 0);
              const nextIdx = (vIdx + dir + variants.length) % variants.length;
              const r = await apiJson(base + '/turns/' + encodeURIComponent(t.id) + '/swipe', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ branchId: state.activeBranchId, variantIndex: nextIdx }),
              });
              if (r.bootstrap) { state = r.bootstrap; renderAll(); }
            } else if (op === 'regen') {
              btn.disabled = true;
              btn.textContent = '...';
              const r = await apiJson(base + '/turns/' + encodeURIComponent(t.id) + '/regenerate', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ branchId: state.activeBranchId }),
              });
              if (r.bootstrap) { state = r.bootstrap; renderAll(); }
            } else if (op === 'edit') {
              const updated = window.prompt('Отредактируй текст сообщения (только в этой ветке):', t.text);
              if (updated && updated.trim() && updated.trim() !== t.text) {
                const r = await apiJson(base + '/turns/' + encodeURIComponent(t.id) + '/edit', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ branchId: state.activeBranchId, text: updated.trim() }),
                });
                if (r.bootstrap) { state = r.bootstrap; renderAll(); }
              }
            } else if (op === 'del') {
              const r = await apiJson(base + '/turns/' + encodeURIComponent(t.id) + '/delete', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ branchId: state.activeBranchId }),
              });
              if (r.bootstrap) { state = r.bootstrap; renderAll(); }
            } else if (op === 'fork') {
              const bRes = await apiJson(base + '/branches', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                  fromBranchId: state.activeBranchId,
                  atSeq: t.seq,
                  name: 'От шага ' + t.seq,
                }),
              });
              state = await apiJson(base + '/branches/switch', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ branchId: bRes.branch.id }),
              });
              renderAll();
            }
          });
        });

        inner.appendChild(art);
      });
      const feed = document.getElementById('feed');
      feed.scrollTop = feed.scrollHeight;
    }

    function formatDelta(d) {
      if (d.kind === 'move_actor') return 'Переход → ' + d.locationId;
      if (d.kind === 'transfer_item') return 'Предмет ' + d.itemId + ' → ' + (d.holderId || 'удалён');
      if (d.kind === 'adjust_relationship') return 'Доверие ' + d.targetActorId + ': ' + (d.appliedDelta >= 0 ? '+' : '') + d.appliedDelta;
      if (d.kind === 'set_quest_status') return 'Квест ' + d.questId + ': ' + d.status;
      if (d.kind === 'advance_time') return 'Время +' + d.minutes + ' мин';
      return d.kind;
    }

    function renderDirector() {
      const ws = state.worldState;
      const valBtn = document.getElementById('validator-toggle-btn');
      valBtn.textContent = state.validatorMode === 'strict' ? 'Строгий канон' : 'Мягкий режим';

      const hero = ws.actors[ws.playerActorId];
      const loc = ws.locations[hero.locationId];
      const kv = document.getElementById('dir-world-kv');
      const clockLabel = 'День ' + ws.clock.day + ', ' + pad2(ws.clock.hour) + ':' + pad2(ws.clock.minute);
      const sidebarClockEl = document.getElementById('sidebar-clock');
      if (sidebarClockEl) sidebarClockEl.textContent = clockLabel;
      kv.innerHTML =
        kvRow('Локация', loc.name) +
        kvRow('Часы', clockLabel) +
        kvRow('Здоровье героя', String(hero.stats.hp)) +
        kvRow('Квест', ws.quests.warehouse_key ? ws.quests.warehouse_key.status : '—');

      const ent = document.getElementById('dir-entities');
      const actorLines = Object.values(ws.actors).map(function (a) {
        const l = ws.locations[a.locationId];
        return kvRow(a.name, l ? l.name : a.locationId);
      }).join('');
      const itemLines = Object.values(ws.items).map(function (it) {
        return kvRow('Предмет: ' + it.name, it.holderType + ':' + (it.holderId || 'none'));
      }).join('');
      ent.innerHTML = actorLines + itemLines;

      const sel = document.getElementById('dir-move-loc');
      sel.innerHTML = '';
      Object.values(ws.locations).forEach(function (l) {
        const opt = document.createElement('option');
        opt.value = l.id;
        opt.textContent = l.name + ' (' + l.id + ')';
        if (l.id === hero.locationId) opt.selected = true;
        sel.appendChild(opt);
      });

      // Simulation tab (Wave 3)
      const sim = state.simulation;
      const simTicks = document.getElementById('sim-ticks-badge');
      const simNpcs = document.getElementById('dir-sim-npcs');
      const simGoals = document.getElementById('dir-sim-goals');
      const simChron = document.getElementById('dir-sim-chronicle');
      if (sim && simNpcs && simGoals && simChron) {
        simTicks.textContent = String(sim.totalTicksRun || 0) + ' тиков';
        simNpcs.innerHTML = (sim.profiles || []).map(function (p) {
          const routine = (sim.routines || []).find(function (r) { return r.actorId === p.actorId; });
          const nextSlots = routine ? routine.slots.map(function (s) { return pad2(s.startHour) + ':00 ' + s.locationId; }).join(' → ') : 'без распорядка';
          const tierRu = p.tier === 'deep' ? 'активный' : 'фоновый';
          return '<div class="fact-item">' +
            '<div class="fact-top"><span>' + escapeHtml(p.actorName) + '</span><span>' + escapeHtml(p.locationName + ' · ' + tierRu) + '</span></div>' +
            '<div style="color:var(--muted);font-size:12px;">Маршрут: ' + escapeHtml(nextSlots) + '</div>' +
            (p.voiceCues && p.voiceCues.length ? ('<div style="color:var(--muted);font-size:12px;">' + escapeHtml(p.voiceCues[0]) + '</div>') : '') +
            '</div>';
        }).join('') || '<div class="notice">Нет профилей NPC.</div>';

        simGoals.innerHTML = (sim.goals || []).map(function (g) {
          const pct = Math.min(100, Math.round((g.progress / Math.max(1, g.quota)) * 100));
          const karmaBadge = g.karma > 0 ? (' · карма +' + g.karma) : '';
          const statusRu = g.status === 'completed' ? 'выполнена' : (g.progress + '/' + g.quota + karmaBadge);
          return '<div class="fact-item">' +
            '<div class="fact-top"><span>' + escapeHtml(g.actorName) + '</span><span>' + escapeHtml(statusRu) + '</span></div>' +
            '<div>' + escapeHtml(g.title) + '</div>' +
            '<div class="sim-bar"><div class="sim-bar-fill" style="width:' + pct + '%"></div></div>' +
            '</div>';
        }).join('') || '<div class="notice">Активных целей пока нет.</div>';

        const chronItems = (sim.chronicle || []).slice(0, 10).map(function (e) {
          const c = e.atClock;
          const timeTag = 'Д' + c.day + ' ' + pad2(c.hour) + ':' + pad2(c.minute);
          const visTag = e.visibility === 'direct' ? 'видно' : (e.visibility === 'report' ? 'сводка' : 'скрыто');
          return '<div class="fact-item">' +
            '<div class="fact-top"><span>' + escapeHtml(timeTag) + '</span><span>' + escapeHtml(visTag) + '</span></div>' +
            '<div>' + escapeHtml(e.summary) + '</div>' +
            '</div>';
        });
        const rumorItems = (sim.rumors || []).slice(0, 5).map(function (r) {
          const stRu = r.resultingState === 'false_belief' ? 'искажён' : (r.resultingState === 'suspects' ? 'подозревает' : 'знает');
          return '<div class="fact-item">' +
            '<div class="fact-top"><span>Слух: ' + escapeHtml(r.fromActorId + ' → ' + r.toActorId) + '</span><span>' + escapeHtml(stRu) + '</span></div>' +
            '<div>' + escapeHtml(r.factExcerpt) + '</div>' +
            '</div>';
        });
        simChron.innerHTML = (chronItems.concat(rumorItems)).join('') || '<div class="notice">Нажми «+1 ч» или «+4 ч» слева, чтобы мир прожил время без тебя.</div>';
      }

      // Lorebook tab
      const lList = document.getElementById('dir-lore-list');
      lList.innerHTML = '';
      (state.loreEntries || []).forEach(function (entry) {
        const div = document.createElement('div');
        div.className = 'fact-item';
        const posLabel = entry.constant ? 'Постоянный фон (кэш)' : (entry.position === 'before' ? 'Фон (кэш)' : 'Триггер (сцена)');
        const secLabel = (entry.viewerFilter && entry.viewerFilter.length > 0) ? (' · Секрет: ' + entry.viewerFilter.join(', ')) : '';
        div.innerHTML =
          '<div class="fact-top"><span>' + escapeHtml(entry.title) + '</span><span>' + escapeHtml(posLabel + secLabel) + '</span></div>' +
          '<div style="color:var(--muted);">Ключи: ' + escapeHtml((entry.keys || []).join(', ') || 'всегда') + '</div>' +
          '<div>' + escapeHtml(entry.content) + '</div>';
        lList.appendChild(div);
      });

      // Facts tab
      const fList = document.getElementById('dir-facts-list');
      fList.innerHTML = '';
      (state.facts || []).forEach(function (f) {
        const div = document.createElement('div');
        div.className = 'fact-item';
        div.innerHTML =
          '<div class="fact-top"><span>' + (f.isPublic ? 'Публичный факт' : 'Секрет (AD-6)') + '</span>' +
          '<button type="button" class="mini-btn">Отменить (AD-5)</button></div>' +
          '<div>' + escapeHtml(f.content) + '</div>';
        div.querySelector('button').addEventListener('click', async function () {
          await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/director/facts/' + encodeURIComponent(f.id) + '/invalidate', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ branchId: state.activeBranchId }),
          });
          await loadBootstrap(state.story.id, state.activeBranchId);
        });
        fList.appendChild(div);
      });

      // Prompt inspector tab
      const pSum = document.getElementById('dir-prompt-summary');
      const pBlocks = document.getElementById('dir-prompt-blocks');
      if (!state.lastPromptMeta) {
        pSum.innerHTML = '<div style="color:var(--muted);">Сделайте хотя бы один ход, чтобы увидеть разбивку промпта и кэш-префикса.</div>';
        pBlocks.innerHTML = '';
      } else {
        const m = state.lastPromptMeta;
        pSum.innerHTML =
          kvRow('Хеш кэш-префикса', m.immutablePrefixHash.slice(0, 12) + '...') +
          kvRow('Итого токенов (RU)', m.totalTokens + ' / ' + m.availableBudget);
        pBlocks.innerHTML = (m.breakdown || []).map(function (b) {
          return '<div class="card" style="padding:7px 10px;">' +
            kvRow(b.id + ' (' + b.tier + ')', (b.included ? (b.tokens + ' ток.') : ('обрезан: ' + b.trimmedReason))) +
            '</div>';
        }).join('');
      }
    }

    function kvRow(k, v) {
      return '<div class="kv"><span>' + escapeHtml(k) + '</span><span>' + escapeHtml(v) + '</span></div>';
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    // Lite / Living World toggle
    document.getElementById('play-mode-btn').addEventListener('click', async function () {
      if (!state || streaming) return;
      const nextMode = (state.playMode || 'living') === 'living' ? 'lite' : 'living';
      const r = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/mode', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ playMode: nextMode }),
      });
      if (r.bootstrap) { state = r.bootstrap; renderAll(); }
    });

    // Turn submission with SSE streaming + Real-time Interruption (AbortController)
    let activeStreamAbort = null;
    document.getElementById('stop-btn').addEventListener('click', function () {
      if (activeStreamAbort) activeStreamAbort.abort();
    });

    document.getElementById('turn-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      if (streaming || !state) return;
      const input = document.getElementById('action-input');
      const action = input.value.trim();
      if (!action) return;

      streaming = true;
      activeStreamAbort = new AbortController();
      document.getElementById('send-btn').disabled = true;
      document.getElementById('stop-btn').style.display = 'inline-flex';
      input.value = '';

      const inner = document.getElementById('feed-inner');
      const userArt = document.createElement('article');
      userArt.className = 'turn';
      userArt.innerHTML = '<div class="turn-meta"><span>Твоё действие</span></div><div class="turn-user">' + escapeHtml(action) + '</div>';
      inner.appendChild(userArt);

      const liveArt = document.createElement('article');
      liveArt.className = 'turn';
      liveArt.innerHTML = '<div class="turn-meta"><span>Рассказчик пишет...</span></div><p class="turn-prose"></p>';
      inner.appendChild(liveArt);
      const liveP = liveArt.querySelector('p');
      const feed = document.getElementById('feed');
      feed.scrollTop = feed.scrollHeight;

      try {
        const res = await fetch('/api/stories/' + encodeURIComponent(state.story.id) + '/turn/stream', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: activeStreamAbort.signal,
          body: JSON.stringify({
            branchId: state.activeBranchId,
            action: action,
            rollDice: document.getElementById('roll-dice-chk').checked,
          }),
        });
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        let currentEvent = 'message';

        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          buf += decoder.decode(chunk.value, { stream: true });
          const lines = buf.split(/\\r?\\n/);
          buf = lines.pop() || '';
          for (const raw of lines) {
            if (raw.startsWith('event:')) {
              currentEvent = raw.slice(6).trim();
            } else if (raw.startsWith('data:')) {
              const payload = JSON.parse(raw.slice(5).trim());
              if (currentEvent === 'delta') {
                liveP.textContent += payload.text;
                feed.scrollTop = feed.scrollHeight;
              } else if (currentEvent === 'done' && payload.bootstrap) {
                state = payload.bootstrap;
              }
            }
          }
        }
      } catch (_abortErr) {
        await loadBootstrap(state.story.id, state.activeBranchId);
      } finally {
        streaming = false;
        activeStreamAbort = null;
        document.getElementById('send-btn').disabled = false;
        document.getElementById('stop-btn').style.display = 'none';
        renderAll();
      }
    });

    // Branch fork
    document.getElementById('fork-branch-btn').addEventListener('click', async function () {
      if (!state) return;
      const inp = document.getElementById('new-branch-name');
      const name = inp.value.trim();
      const res = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/branches', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: name || undefined, fromBranchId: state.activeBranchId }),
      });
      inp.value = '';
      state = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/branches/switch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ branchId: res.branch.id }),
      });
      renderAll();
    });

    // Director panel toggle & tabs
    document.getElementById('toggle-director-btn').addEventListener('click', function () {
      const panel = document.getElementById('director-panel');
      const wsEl = document.getElementById('workspace');
      const hidden = panel.classList.toggle('hidden');
      wsEl.classList.toggle('director-hidden', hidden);
      this.classList.toggle('active', !hidden);
    });

    document.querySelectorAll('.dir-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeDirTab = btn.dataset.tab;
        document.querySelectorAll('.dir-tab').forEach(function (b) {
          b.classList.toggle('active', b.dataset.tab === activeDirTab);
        });
        document.getElementById('tab-world').style.display = activeDirTab === 'world' ? 'flex' : 'none';
        document.getElementById('tab-sim').style.display = activeDirTab === 'sim' ? 'flex' : 'none';
        document.getElementById('tab-lore').style.display = activeDirTab === 'lore' ? 'flex' : 'none';
        document.getElementById('tab-facts').style.display = activeDirTab === 'facts' ? 'flex' : 'none';
        document.getElementById('tab-prompt').style.display = activeDirTab === 'prompt' ? 'flex' : 'none';
      });
    });

    // Validator strict/soft toggle
    document.getElementById('validator-toggle-btn').addEventListener('click', async function () {
      const next = state.validatorMode === 'strict' ? 'soft' : 'strict';
      await apiJson('/api/settings/validator', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mode: next }),
      });
      await loadBootstrap(state.story.id, state.activeBranchId);
    });

    // Director manual teleport
    document.getElementById('dir-move-btn').addEventListener('click', async function () {
      const locId = document.getElementById('dir-move-loc').value;
      await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/director/events', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          branchId: state.activeBranchId,
          events: [{
            kind: 'move_actor',
            actorId: state.worldState.playerActorId,
            locationId: locId,
            allowUnconnected: true,
            reason: 'Ручной перенос Режиссёром',
          }],
        }),
      });
      await loadBootstrap(state.story.id, state.activeBranchId);
    });

    // Living world advance helper (Wave 3)
    async function advanceLivingWorld(payload) {
      if (!state || streaming) return;
      const btns = ['wait-1h-btn', 'wait-4h-btn', 'wait-morning-btn', 'dir-time-btn'];
      btns.forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.disabled = true;
      });
      try {
        const res = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/world/advance', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(Object.assign({ branchId: state.activeBranchId }, payload)),
        });
        if (res.bootstrap) {
          state = res.bootstrap;
          renderAll();
        } else {
          await loadBootstrap(state.story.id, state.activeBranchId);
        }
      } finally {
        btns.forEach(function (id) {
          const el = document.getElementById(id);
          if (el) el.disabled = false;
        });
      }
    }

    document.getElementById('wait-1h-btn').addEventListener('click', function () {
      advanceLivingWorld({ minutes: 60, reason: 'Игрок выждал 1 час' });
    });
    document.getElementById('wait-4h-btn').addEventListener('click', function () {
      advanceLivingWorld({ minutes: 240, reason: 'Игрок выждал 4 часа' });
    });
    document.getElementById('wait-morning-btn').addEventListener('click', function () {
      advanceLivingWorld({ untilHour: 8, reason: 'Игрок дождался утра' });
    });

    // Director advance clock +60m (runs full living simulation tick!)
    document.getElementById('dir-time-btn').addEventListener('click', function () {
      advanceLivingWorld({ minutes: 60, reason: 'Перемотка часов Режиссёром (+60 мин)' });
    });

    // Director add fact
    document.getElementById('add-fact-btn').addEventListener('click', async function () {
      const inp = document.getElementById('new-fact-text');
      const content = inp.value.trim();
      if (!content) return;
      const vis = document.getElementById('new-fact-vis').value;
      await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/director/facts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          branchId: state.activeBranchId,
          content: content,
          isPublic: vis === 'public',
          holders: vis === 'public' ? [] : [vis],
        }),
      });
      inp.value = '';
      await loadBootstrap(state.story.id, state.activeBranchId);
    });

    // Multi-world switcher
    document.getElementById('world-select').addEventListener('change', async function () {
      if (streaming) return;
      await loadBootstrap(this.value);
    });

    // Director add lorebook entry
    document.getElementById('add-lore-btn').addEventListener('click', async function () {
      const title = document.getElementById('new-lore-title').value.trim();
      const keysRaw = document.getElementById('new-lore-keys').value.trim();
      const content = document.getElementById('new-lore-content').value.trim();
      const position = document.getElementById('new-lore-pos').value;
      if (!content) return;
      const keys = keysRaw ? keysRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];
      await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/director/lore', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          branchId: state.activeBranchId,
          title: title || 'Запись лорбука',
          keys: keys,
          content: content,
          position: position,
          constant: keys.length === 0,
        }),
      });
      document.getElementById('new-lore-title').value = '';
      document.getElementById('new-lore-keys').value = '';
      document.getElementById('new-lore-content').value = '';
      await loadBootstrap(state.story.id, state.activeBranchId);
    });

    // AI World Wizard modal
    function renderWizardPresets() {
      const box = document.getElementById('wiz-presets');
      box.innerHTML = '';
      (state.wizardPresets || []).forEach(function (p) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-card';
        btn.innerHTML =
          '<div style="display:flex;justify-content:space-between;gap:8px;"><strong>' + escapeHtml(p.title) + '</strong><span class="preset-meta">' + escapeHtml(p.genre) + '</span></div>' +
          '<div class="preset-meta">' + escapeHtml(p.tagline) + ' (' + p.locationsCount + ' лок., ' + p.actorsCount + ' жит.)</div>';
        btn.addEventListener('click', async function () {
          const stEl = document.getElementById('wiz-status');
          stEl.style.display = 'block';
          stEl.textContent = 'Собираю мир «' + p.title + '»...';
          const res = await apiJson('/api/wizard/preset', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ presetId: p.id, heroName: document.getElementById('wiz-hero').value.trim() }),
          });
          state = res.bootstrap;
          stEl.style.display = 'none';
          document.getElementById('wizard-modal').classList.remove('open');
          renderAll();
        });
        box.appendChild(btn);
      });
    }

    document.getElementById('open-wizard-btn').addEventListener('click', function () {
      renderWizardPresets();
      document.getElementById('wizard-modal').classList.add('open');
    });
    document.getElementById('close-wizard-btn').addEventListener('click', function () {
      document.getElementById('wizard-modal').classList.remove('open');
    });
    document.getElementById('wiz-idea-btn').addEventListener('click', async function () {
      const idea = document.getElementById('wiz-idea').value.trim();
      if (!idea) return;
      const stEl = document.getElementById('wiz-status');
      stEl.style.display = 'block';
      stEl.textContent = 'Мастер Миров собирает локации, жителей, лорбук и тайны...';
      try {
        const res = await apiJson('/api/wizard/idea', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ idea: idea, heroName: document.getElementById('wiz-hero').value.trim() }),
        });
        state = res.bootstrap;
        document.getElementById('wiz-idea').value = '';
        stEl.style.display = 'none';
        document.getElementById('wizard-modal').classList.remove('open');
        renderAll();
      } catch (err) {
        stEl.textContent = 'Ошибка: ' + err.message;
      }
    });

    // Character Card Import modal
    document.getElementById('open-cards-btn').addEventListener('click', function () {
      document.getElementById('card-status').style.display = 'none';
      document.getElementById('cards-modal').classList.add('open');
    });
    document.getElementById('close-cards-btn').addEventListener('click', function () {
      document.getElementById('cards-modal').classList.remove('open');
    });
    document.getElementById('import-card-btn').addEventListener('click', async function () {
      const fileInput = document.getElementById('card-file');
      const file = fileInput.files && fileInput.files[0];
      const stEl = document.getElementById('card-status');
      if (!file) {
        stEl.style.display = 'block';
        stEl.textContent = 'Выберите .png или .json файл карточки.';
        return;
      }
      stEl.style.display = 'block';
      stEl.textContent = 'Проверяю и очищаю карточку...';
      try {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        const b64 = btoa(bin);
        const res = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/cards/import', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            branchId: state.activeBranchId,
            filename: file.name,
            base64Data: b64,
          }),
        });
        state = res.bootstrap;
        stEl.textContent = 'Импортирован персонаж «' + res.summary.name + '» (записей лорбука: ' + res.summary.lorebookEntriesImported + (res.warnings.length ? (', вырезано скриптов: ' + res.warnings.length) : '') + ').';
        renderAll();
      } catch (err) {
        stEl.textContent = 'Ошибка импорта: ' + err.message;
      }
    });

    // Models modal
    function syncModalFields() {
      if (!state) return;
      const slot = document.getElementById('slot-select').value;
      const cfg = state.modelSlots && state.modelSlots[slot];
      document.getElementById('slot-url').value = (cfg && cfg.baseUrl) || 'https://api.openai.com/v1';
      document.getElementById('slot-model').value = (cfg && cfg.model) || 'gpt-4o-mini';
      document.getElementById('slot-key').value = '';
      document.getElementById('slot-status').textContent = (cfg && cfg.hasApiKey)
        ? 'API-ключ сохранён на сервере (никогда не передаётся обратно в браузер).'
        : 'Ключ не задан — активен локальный демо-режим.';
    }

    document.getElementById('open-models-btn').addEventListener('click', function () {
      syncModalFields();
      document.getElementById('models-modal').classList.add('open');
    });
    document.getElementById('close-models-btn').addEventListener('click', function () {
      document.getElementById('models-modal').classList.remove('open');
    });
    document.getElementById('slot-select').addEventListener('change', syncModalFields);

    document.getElementById('save-model-btn').addEventListener('click', async function () {
      const slot = document.getElementById('slot-select').value;
      const baseUrl = document.getElementById('slot-url').value.trim();
      const model = document.getElementById('slot-model').value.trim();
      const apiKey = document.getElementById('slot-key').value.trim();
      await apiJson('/api/settings/models', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slot: slot, baseUrl: baseUrl, model: model, apiKey: apiKey }),
      });
      await loadBootstrap(state.story.id, state.activeBranchId);
      document.getElementById('models-modal').classList.remove('open');
    });

    loadBootstrap();
  </script>
</body>
</html>`;
}
