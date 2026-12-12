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
    .pulse-result {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .pulse-turn {
      padding: 8px 10px;
      background: var(--surface-2);
      border-radius: 8px;
    }
    .pulse-turn-action {
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 4px;
    }
    .pulse-turn-text {
      font-family: var(--prose-font);
      font-size: 14px;
      line-height: 1.5;
      color: var(--fg);
    }
    .pulse-notes {
      margin: 0;
      padding-left: 18px;
      font-size: 12px;
      color: var(--muted);
    }
    .pulse-notes li { margin: 2px 0; }

    .continue-card {
      margin: 14px 20px 0;
      padding: 14px 16px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .continue-card[hidden] { display: none; }
    .continue-top {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: baseline;
      justify-content: space-between;
    }
    .continue-kicker { font-size: 12px; color: var(--muted); }
    .continue-meta { font-size: 12px; color: var(--muted); }
    .continue-last {
      margin: 0;
      font-family: var(--prose-font);
      font-size: 15px;
      line-height: 1.55;
      color: var(--fg);
    }
    .continue-digest-head { font-size: 12px; color: var(--muted); margin: 2px 0 4px; }
    .continue-digest ul { margin: 0; padding-left: 18px; font-size: 13px; color: var(--muted); }
    .continue-digest li { margin: 2px 0; }
    .continue-card .btn { align-self: flex-start; }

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
        <div id="continue-card" class="continue-card" hidden>
          <div class="continue-top">
            <span class="continue-kicker">Вы остановились здесь</span>
            <span id="continue-meta" class="continue-meta"></span>
          </div>
          <p id="continue-last" class="continue-last"></p>
          <div id="continue-digest" class="continue-digest" hidden>
            <div class="continue-digest-head">Пока вас не было</div>
            <ul id="continue-digest-list"></ul>
          </div>
          <button id="continue-btn" type="button" class="btn primary">Продолжить</button>
        </div>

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
          <button type="button" class="dir-tab" data-tab="people">Люди</button>
          <button type="button" class="dir-tab" data-tab="sim">Жизнь</button>
          <button type="button" class="dir-tab" data-tab="lore">Лорбук</button>
          <button type="button" class="dir-tab" data-tab="facts">Тайны</button>
          <button type="button" class="dir-tab" data-tab="start">Старт</button>
          <button type="button" class="dir-tab" data-tab="prompt">Промпт</button>
        </div>
        <div id="dir-notice" class="notice" style="display:none;margin:0 6px;"></div>

        <div id="tab-world" style="display:flex;flex-direction:column;gap:10px;">
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;">
              <span>Паспорт мира</span>
              <button id="validator-toggle-btn" type="button" class="mini-btn">Строгий канон</button>
            </div>
            <div id="dir-world-kv" style="display:flex;flex-direction:column;gap:6px;"></div>
          </div>

          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Места мира</span></div>
            <div id="dir-places-list" style="display:flex;flex-direction:column;gap:6px;"></div>
          </div>

          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Новое место</span></div>
            <input id="new-place-name" class="input" type="text" placeholder="Название (напр.: Рыбная улица)" />
            <input id="new-place-desc" class="input" type="text" placeholder="Как выглядит место..." />
            <div class="inline-form" style="margin-top:0;">
              <select id="new-place-near" class="select"></select>
              <button id="add-place-btn" type="button" class="btn primary">Создать место</button>
            </div>
            <div class="inline-form" style="margin-top:0;">
              <select id="connect-from" class="select"></select>
              <select id="connect-to" class="select"></select>
              <button id="connect-btn" type="button" class="btn">Соединить дорогой</button>
            </div>
          </div>

          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Из готового</span></div>
            <p class="dir-hint" style="margin:0;">Кирпичи: место, житель, тайна, закон. Нажми — появится в мире. Подробности потом можно поправить.</p>
            <div id="dir-bricks" style="display:flex;flex-direction:column;gap:8px;"></div>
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

          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Пульс: два пробных хода</span></div>
            <p class="dir-hint" style="margin:0;">Проверить, не пусто ли и не скучно ли. Ничего не записывается, мир не меняется.</p>
            <button id="pulse-btn" type="button" class="btn">Прогнать два хода</button>
            <div id="pulse-result" class="pulse-result" hidden></div>
          </div>
        </div>

        <div id="tab-people" style="display:none;flex-direction:column;gap:10px;">
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Новый житель</span></div>
            <input id="new-actor-name" class="input" type="text" placeholder="Имя (напр.: Вдова Грет)" />
            <input id="new-actor-desc" class="input" type="text" placeholder="Кто это и чего хочет..." />
            <div class="inline-form" style="margin-top:0;">
              <select id="new-actor-loc" class="select"></select>
              <button id="add-actor-btn" type="button" class="btn primary">Поселить в мир</button>
            </div>
          </div>
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Кто живёт в мире</span></div>
            <div id="dir-people-list" style="display:flex;flex-direction:column;gap:6px;"></div>
          </div>

          <div class="card" id="passport-card" style="display:none;flex-direction:column;gap:8px;">
            <div class="sec-head" style="margin-bottom:0;">
              <span id="passport-name">Паспорт</span>
              <span id="passport-place"></span>
            </div>
            <div id="passport-attitude" class="dir-hint" style="margin:0;"></div>
            <div id="passport-goal-fear" style="font-size:13px;line-height:1.5;"></div>
            <div>
              <div style="font-weight:600;font-size:13px;margin-bottom:4px;">Что знает</div>
              <div id="passport-knows" style="display:flex;flex-direction:column;gap:4px;font-size:13px;"></div>
            </div>
            <div id="passport-secret-box" style="display:none;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:13px;">Тайна под конвертом</span>
              <button id="passport-secret-toggle" type="button" class="mini-btn">Показать</button>
              <div id="passport-secret" hidden style="font-size:13px;color:var(--muted);width:100%;"></div>
            </div>
          </div>

          <div class="card" id="sheet-card" style="display:none;flex-direction:column;gap:8px;">
            <div class="sec-head" style="margin-bottom:0;">
              <span>Карточка жителя</span>
              <span id="sheet-who"></span>
            </div>
            <p class="dir-hint" style="margin:0;">Блоки идут в промпт по частям: манера, цель и страх — в сцену. Тайна хранится, но в промпт не попадает, иначе модель выдаст её сразу.</p>
            <input id="sheet-appearance" class="input" type="text" placeholder="Внешность" />
            <input id="sheet-character" class="input" type="text" placeholder="Характер" />
            <input id="sheet-speech-tags" class="input" type="text" placeholder="Манера речи: до трёх, через запятую" />
            <textarea id="sheet-speech-examples" class="input" rows="3" placeholder="Примеры фраз: по одной в строке"></textarea>
            <input id="sheet-goal" class="input" type="text" placeholder="Цель в сцене" />
            <input id="sheet-fear" class="input" type="text" placeholder="Чего боится" />
            <input id="sheet-secret" class="input" type="text" placeholder="Тайна (в промпт не идёт)" />
            <button id="save-sheet-btn" type="button" class="btn primary">Сохранить карточку</button>
          </div>
        </div>

        <div id="tab-start" style="display:none;flex-direction:column;gap:10px;">
          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>С чего начинается история</span></div>
            <p class="dir-hint" style="margin:0;">Место, время, крючки и первая строка. Крючков от одного до трёх — каждый с новой строки.</p>
            <div class="field">
              <span>Где начинается</span>
              <select id="start-location" class="select"></select>
            </div>
            <div class="inline-form" style="margin-top:0;">
              <input id="start-day" class="input" type="number" min="1" placeholder="День" />
              <input id="start-hour" class="input" type="number" min="0" max="23" placeholder="Часы" />
              <input id="start-minute" class="input" type="number" min="0" max="59" placeholder="Минуты" />
            </div>
            <textarea id="start-hooks" class="input" rows="3" placeholder="Крючки: по одному в строке"></textarea>
            <textarea id="start-first-line" class="input" rows="3" placeholder="Первая строка истории"></textarea>
            <button id="save-start-btn" type="button" class="btn primary">Сохранить старт</button>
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
            <div class="sec-head" style="margin-bottom:0;"><span>Законы мира</span></div>
            <p class="dir-hint" style="margin:0;">Законы всегда в промпте, даже если о них не зашла речь: «магии нет», «оружие не проносят в цитадель».</p>
            <input id="new-law-text" class="input" type="text" placeholder="Например: магии в этом мире нет" />
            <button id="add-law-btn" type="button" class="btn primary">Добавить закон</button>
            <div id="dir-laws-list" style="display:flex;flex-direction:column;gap:6px;"></div>
          </div>

          <div class="card">
            <div class="sec-head" style="margin-bottom:0;"><span>Новая запись лорбука</span></div>
            <input id="new-lore-title" class="input" type="text" placeholder="Название записи..." />
            <input id="new-lore-keys" class="input" type="text" placeholder="Ключевые слова через запятую (напр.: маяк, туман)" />
            <input id="new-lore-content" class="input" type="text" placeholder="Текст лора..." />
            <div class="inline-form" style="margin-top:0;">
              <select id="new-lore-pos" class="select">
                <option value="after">По триггеру (ближе к сцене)</option>
                <option value="before">Фон мира (в вечный кэш)</option>
                <option value="law">Закон мира (всегда в промпте)</option>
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
      renderContinueCard();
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

    function renderContinueCard() {
      const card = document.getElementById('continue-card');
      const point = state.continuePoint;
      if (!card) return;

      if (!point || !point.hasNews) {
        card.hidden = true;
        return;
      }

      const clock = point.clock;
      document.getElementById('continue-meta').textContent =
        'День ' + clock.day + ', ' + pad2(clock.hour) + ':' + pad2(clock.minute) +
        ' · ' + point.locationName;

      const lastEl = document.getElementById('continue-last');
      if (point.lastLine) {
        const text = point.lastLine.length > 260 ? point.lastLine.slice(0, 260) + '…' : point.lastLine;
        lastEl.textContent = text;
        lastEl.hidden = false;
      } else {
        lastEl.hidden = true;
      }

      const digestBox = document.getElementById('continue-digest');
      const list = document.getElementById('continue-digest-list');
      list.innerHTML = '';
      point.digest.forEach(function (line) {
        const li = document.createElement('li');
        li.textContent = line;
        list.appendChild(li);
      });
      digestBox.hidden = point.digest.length === 0;
      card.hidden = false;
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
      if (d.kind === 'add_actor') return 'Новый житель: ' + d.name;
      if (d.kind === 'add_location') return 'Новое место: ' + d.name;
      if (d.kind === 'update_location') return 'Место изменено: ' + d.locationId;
      if (d.kind === 'connect_locations') return 'Путь: ' + d.fromId + ' ↔ ' + d.toId;
      if (d.kind === 'add_item') return 'Новый предмет: ' + d.name;
      if (d.kind === 'add_quest') return 'Новое дело: ' + d.name;
      return d.kind;
    }

    const TRANSLIT = {
      а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i',
      й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
      у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '',
      э: 'e', ю: 'yu', я: 'ya',
    };

    /** Внутренний ID из обычного названия: игрок не должен видеть технические ключи. */
    function slugId(name, existingKeys, fallbackPrefix) {
      let base = String(name).toLowerCase().split('').map(function (ch) {
        return TRANSLIT[ch] !== undefined ? TRANSLIT[ch] : ch;
      }).join('');
      base = base.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
      if (!base) base = fallbackPrefix;
      let id = base;
      let n = 2;
      while (existingKeys.indexOf(id) !== -1) { id = base + '_' + n; n++; }
      return id;
    }

    function showDirNotice(text, isError) {
      const el = document.getElementById('dir-notice');
      if (!el) return;
      el.textContent = text;
      el.style.color = isError ? '#d99a8a' : 'var(--muted)';
      el.style.display = 'block';
    }

    /** Правки мастерской идут через тот же валидатор мира, что и Пульт. */
    async function applyDirectorEvents(events) {
      try {
        const r = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/director/events', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ branchId: state.activeBranchId, events: events }),
        });
        if (r.errors && r.errors.length > 0) {
          showDirNotice('Мир отказал: ' + r.errors[0], true);
          return false;
        }
        await loadBootstrap(state.story.id, state.activeBranchId);
        return true;
      } catch (err) {
        showDirNotice('Не вышло: ' + err.message, true);
        return false;
      }
    }

    function fillSelect(id, locations, selectedId) {
      const sel = document.getElementById(id);
      if (!sel) return;
      sel.innerHTML = '';
      Object.values(locations).forEach(function (l) {
        const opt = document.createElement('option');
        opt.value = l.id;
        opt.textContent = l.name;
        if (selectedId && l.id === selectedId) opt.selected = true;
        sel.appendChild(opt);
      });
    }

    let passportActorId = null;

    function attitudeWord(v) {
      if (v >= 15) return 'тёплое';
      if (v >= 6) return 'дружеское';
      if (v >= -5) return 'ровное';
      if (v >= -14) return 'настороженное';
      return 'враждебное';
    }

    async function openPassport(actorId) {
      const card = document.getElementById('passport-card');
      try {
        const r = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) +
          '/people/' + encodeURIComponent(actorId) + '/passport?branchId=' + encodeURIComponent(state.activeBranchId));
        const p = r.passport;
        passportActorId = actorId;

        document.getElementById('passport-name').textContent = p.name;
        document.getElementById('passport-place').textContent = p.locationName;

        const lines = [];
        const mine = p.playerToActor.trust;
        const theirs = p.actorToPlayer.trust;
        if (typeof mine === 'number') lines.push('ты к нему: ' + attitudeWord(mine) + ' (' + mine + ')');
        if (typeof theirs === 'number') lines.push('он к тебе: ' + attitudeWord(theirs) + ' (' + theirs + ')');
        document.getElementById('passport-attitude').textContent = lines.join(' · ') || 'отношение пока не задано';

        const gf = [];
        if (p.goal) gf.push('<div><b>Цель:</b> ' + escapeHtml(p.goal) + '</div>');
        if (p.fear) gf.push('<div><b>Боится:</b> ' + escapeHtml(p.fear) + '</div>');
        if (p.speechTags.length > 0) gf.push('<div><b>Манера:</b> ' + escapeHtml(p.speechTags.join(', ')) + '</div>');
        if (!p.hasSheet) gf.push('<div style="color:var(--muted);">Карточки нет — нажми «Карточка» под именем.</div>');
        document.getElementById('passport-goal-fear').innerHTML = gf.join('');

        const knows = document.getElementById('passport-knows');
        knows.innerHTML = '';
        if (p.knows.length === 0) {
          const empty = document.createElement('div');
          empty.style.color = 'var(--muted)';
          empty.textContent = 'Не знает ничего, что стоило бы запомнить.';
          knows.appendChild(empty);
        } else {
          p.knows.forEach(function (k) {
            const rowF = document.createElement('div');
            rowF.className = 'fact-item';
            const mark = k.state === 'suspects' ? 'подозревает' :
              k.state === 'false_belief' ? 'уверен ошибочно' :
              k.state === 'hides' ? 'скрывает' : '';
            const who = k.source && k.source !== 'public'
              ? ((state.worldState.actors[k.source] ? state.worldState.actors[k.source].name : k.source))
              : null;
            rowF.innerHTML = '<div>' + escapeHtml(k.content) + '</div>' +
              '<div style="color:var(--muted);font-size:12px;">' +
              escapeHtml([mark, who ? 'узнал от: ' + who : ''].filter(Boolean).join(' · ')) +
              '</div>';
            knows.appendChild(rowF);
          });
        }

        const box = document.getElementById('passport-secret-box');
        const secretText = document.getElementById('passport-secret');
        document.getElementById('passport-secret-toggle').textContent = 'Показать';
        secretText.hidden = true;
        secretText.textContent = p.secret || '';
        box.style.display = p.secret ? 'flex' : 'none';

        card.style.display = 'flex';
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (err) {
        showDirNotice('Паспорт не открылся: ' + err.message, true);
      }
    }

    document.getElementById('passport-secret-toggle').addEventListener('click', function () {
      const box = document.getElementById('passport-secret');
      box.hidden = !box.hidden;
      this.textContent = box.hidden ? 'Показать' : 'Спрятать';
    });

    let sheetActorId = null;

    function openSheet(actorId) {
      sheetActorId = actorId;
      const card = document.getElementById('sheet-card');
      const sheet = (state.peopleSheets || []).find(function (s) { return s.actorId === actorId; });
      const who = state.worldState.actors[actorId];
      document.getElementById('sheet-who').textContent = who ? who.name : actorId;

      document.getElementById('sheet-appearance').value = sheet ? sheet.appearance : '';
      document.getElementById('sheet-character').value = sheet ? sheet.character : '';
      document.getElementById('sheet-speech-tags').value = sheet ? sheet.speechTags.join(', ') : '';
      document.getElementById('sheet-speech-examples').value = sheet ? sheet.speechExamples.join('\\n') : '';
      document.getElementById('sheet-goal').value = sheet ? sheet.goal : '';
      document.getElementById('sheet-fear').value = sheet ? sheet.fear : '';
      document.getElementById('sheet-secret').value = sheet ? sheet.secret : '';

      card.style.display = 'flex';
      document.getElementById('sheet-appearance').focus();
    }

    function renderWorkshop() {
      const ws = state.worldState;
      if (!ws) return;

      const placeList = document.getElementById('dir-places-list');
      if (placeList) {
        placeList.innerHTML = Object.values(ws.locations).map(function (l) {
          const exits = l.connections.map(function (id) {
            return ws.locations[id] ? ws.locations[id].name : id;
          });
          return '<div class="fact-item">' +
            '<div class="fact-top"><span>' + escapeHtml(l.name) + '</span><span>' + escapeHtml(exits.join(', ') || 'в стороне') + '</span></div>' +
            '<div style="color:var(--muted);font-size:12px;">' + escapeHtml(l.description) + '</div>' +
            '</div>';
        }).join('');
      }

      const bricksBox = document.getElementById('dir-bricks');
      if (bricksBox) {
        bricksBox.innerHTML = '';
        const kinds = ['place', 'person', 'secret', 'law'];
        kinds.forEach(function (kind) {
          const group = (state.bricks || []).filter(function (b) { return b.kind === kind; });
          if (group.length === 0) return;

          const head = document.createElement('div');
          head.className = 'fact-top';
          head.innerHTML = '<span>' + escapeHtml(group[0].kindLabel) + '</span><span></span>';
          bricksBox.appendChild(head);

          const row = document.createElement('div');
          row.style.display = 'flex';
          row.style.flexWrap = 'wrap';
          row.style.gap = '6px';

          group.forEach(function (brick) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mini-btn';
            btn.textContent = brick.title;
            btn.title = brick.summary;
            btn.addEventListener('click', async function () {
              btn.disabled = true;
              try {
                const r = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/bricks', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ brickId: brick.id, branchId: state.activeBranchId }),
                });
                if (r.errors && r.errors.length > 0) {
                  showDirNotice('Мир отказал: ' + r.errors[0], true);
                } else {
                  showDirNotice(brick.kindLabel + ' «' + brick.title + '» в мире.', false);
                }
                if (r.bootstrap) { state = r.bootstrap; renderAll(); }
              } catch (err) {
                showDirNotice('Не вышло: ' + err.message, true);
              } finally {
                btn.disabled = false;
              }
            });
            row.appendChild(btn);
          });

          bricksBox.appendChild(row);
        });
      }

      const hero = ws.actors[ws.playerActorId];
      fillSelect('new-place-near', ws.locations, hero ? hero.locationId : null);
      fillSelect('connect-from', ws.locations, null);
      fillSelect('connect-to', ws.locations, null);
      fillSelect('new-actor-loc', ws.locations, hero ? hero.locationId : null);
      const opening = ws.opening;
      fillSelect('start-location', ws.locations, opening ? opening.locationId : (hero ? hero.locationId : null));

      const people = document.getElementById('dir-people-list');
      if (people) {
        people.innerHTML = '';
        Object.values(ws.actors).forEach(function (a) {
          const l = ws.locations[a.locationId];
          const row = document.createElement('div');
          row.className = 'fact-item';
          row.innerHTML =
            '<div class="fact-top"><span>' + escapeHtml(a.name) + (a.isPlayer ? ' · герой' : '') + '</span><span>' + escapeHtml(l ? l.name : a.locationId) + '</span></div>' +
            '<div style="color:var(--muted);font-size:12px;">' + escapeHtml(a.description) + '</div>';
          const nameEl = row.querySelector('.fact-top span');
          if (nameEl && !a.isPlayer) {
            nameEl.style.cursor = 'pointer';
            nameEl.style.textDecoration = 'underline dotted';
            nameEl.title = 'Паспорт: отношение, что знает, чего боится';
            nameEl.addEventListener('click', function () { openPassport(a.id); });
          }

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'mini-btn';
          btn.style.marginTop = '6px';
          btn.textContent = 'Карточка';
          btn.addEventListener('click', function () { openSheet(a.id); });
          row.appendChild(btn);
          people.appendChild(row);
        });
      }

      const dayInput = document.getElementById('start-day');
      if (dayInput) {
        const clock = opening ? opening.clock : ws.clock;
        dayInput.value = String(clock.day);
        document.getElementById('start-hour').value = String(clock.hour);
        document.getElementById('start-minute').value = String(clock.minute);
        document.getElementById('start-hooks').value = opening ? opening.hooks.join('\\n') : '';
        document.getElementById('start-first-line').value = opening ? opening.firstLine : '';
      }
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

      renderWorkshop();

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

      // Lorebook tab: законы мира — отдельным списком, остальное — обычные записи
      const lawsList = document.getElementById('dir-laws-list');
      const lList = document.getElementById('dir-lore-list');
      if (lawsList) lawsList.innerHTML = '';
      lList.innerHTML = '';
      (state.loreEntries || []).forEach(function (entry) {
        const isLaw = entry.kind === 'law';
        if (isLaw && lawsList) {
          const lawDiv = document.createElement('div');
          lawDiv.className = 'fact-item';
          lawDiv.innerHTML =
            '<div class="fact-top"><span>' + escapeHtml(entry.title) + '</span><span>закон</span></div>' +
            '<div>' + escapeHtml(entry.content) + '</div>';
          lawsList.appendChild(lawDiv);
          return;
        }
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
        ['world', 'people', 'sim', 'lore', 'facts', 'start', 'prompt'].forEach(function (tab) {
          const pane = document.getElementById('tab-' + tab);
          if (pane) pane.style.display = activeDirTab === tab ? 'flex' : 'none';
        });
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
      const positionRaw = document.getElementById('new-lore-pos').value;
      if (!content) return;
      // Закон мира — это постоянная запись без ключей: она в промпте всегда.
      const isLaw = positionRaw === 'law';
      const position = isLaw ? 'before' : positionRaw;
      const keys = isLaw
        ? []
        : (keysRaw ? keysRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : []);
      await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/director/lore', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          branchId: state.activeBranchId,
          title: title || (isLaw ? 'Закон мира' : 'Запись лорбука'),
          keys: keys,
          content: content,
          position: position,
          constant: isLaw || keys.length === 0,
          ...(isLaw ? { kind: 'law' } : {}),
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

    document.getElementById('continue-btn').addEventListener('click', function () {
      document.getElementById('continue-card').hidden = true;
      const input = document.getElementById('action-input');
      if (input) input.focus();
    });

    document.getElementById('save-sheet-btn').addEventListener('click', async function () {
      if (!sheetActorId || !state) return;
      const actor = state.worldState.actors[sheetActorId];
      if (!actor) return;

      const tags = document.getElementById('sheet-speech-tags').value
        .split(',')
        .map(function (t) { return t.trim(); })
        .filter(Boolean);
      const examples = document.getElementById('sheet-speech-examples').value
        .split('\\n')
        .map(function (t) { return t.trim(); })
        .filter(Boolean);

      try {
        const r = await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/people/sheets', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            branchId: state.activeBranchId,
            sheet: {
              actorId: sheetActorId,
              name: actor.name,
              appearance: document.getElementById('sheet-appearance').value,
              character: document.getElementById('sheet-character').value,
              speechTags: tags,
              speechExamples: examples,
              goal: document.getElementById('sheet-goal').value,
              fear: document.getElementById('sheet-fear').value,
              secret: document.getElementById('sheet-secret').value,
            },
          }),
        });
        if (r.bootstrap) { state = r.bootstrap; renderAll(); }
        showDirNotice('Карточка «' + actor.name + '» сохранена.', false);
      } catch (err) {
        showDirNotice('Не вышло: ' + err.message, true);
      }
    });

    document.getElementById('add-law-btn').addEventListener('click', async function () {
      const text = document.getElementById('new-law-text').value.trim();
      if (!text) { showDirNotice('Напишите закон словами.', true); return; }
      try {
        await apiJson('/api/stories/' + encodeURIComponent(state.story.id) + '/director/lore', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            branchId: state.activeBranchId,
            title: 'Закон мира',
            keys: [],
            content: text,
            position: 'before',
            constant: true,
            kind: 'law',
          }),
        });
      } catch (err) {
        showDirNotice('Не вышло: ' + err.message, true);
        return;
      }
      document.getElementById('new-law-text').value = '';
      await loadBootstrap(state.story.id, state.activeBranchId);
      showDirNotice('Закон записан и теперь всегда в промпте.', false);
    });

    document.getElementById('add-place-btn').addEventListener('click', async function () {
      const name = document.getElementById('new-place-name').value.trim();
      const desc = document.getElementById('new-place-desc').value.trim();
      if (!name) { showDirNotice('Нужно название места.', true); return; }
      const ws = state.worldState;
      const locationId = slugId(name, Object.keys(ws.locations), 'place');
      const near = document.getElementById('new-place-near').value;
      const ok = await applyDirectorEvents([
        {
          kind: 'add_location',
          locationId: locationId,
          name: name,
          description: desc || name,
          ...(near ? { connections: [near] } : {}),
          reason: 'Мастерская: новое место «' + name + '»',
        },
      ]);
      if (ok) {
        document.getElementById('new-place-name').value = '';
        document.getElementById('new-place-desc').value = '';
        showDirNotice('Место «' + name + '» появилось в мире.', false);
      }
    });

    document.getElementById('connect-btn').addEventListener('click', async function () {
      const fromId = document.getElementById('connect-from').value;
      const toId = document.getElementById('connect-to').value;
      if (!fromId || !toId) return;
      if (fromId === toId) { showDirNotice('Нельзя соединить место с самим собой.', true); return; }
      const ws = state.worldState;
      const ok = await applyDirectorEvents([
        {
          kind: 'connect_locations',
          fromId: fromId,
          toId: toId,
          reason:
            'Мастерская: дорога между «' + ws.locations[fromId].name + '» и «' + ws.locations[toId].name + '»',
        },
      ]);
      if (ok) showDirNotice('Дорога проложена.', false);
    });

    document.getElementById('add-actor-btn').addEventListener('click', async function () {
      const name = document.getElementById('new-actor-name').value.trim();
      const desc = document.getElementById('new-actor-desc').value.trim();
      const locationId = document.getElementById('new-actor-loc').value;
      if (!name) { showDirNotice('Нужно имя жителя.', true); return; }
      const ws = state.worldState;
      const actorId = slugId(name, Object.keys(ws.actors), 'actor');
      const ok = await applyDirectorEvents([
        {
          kind: 'add_actor',
          actorId: actorId,
          name: name,
          locationId: locationId,
          description: desc || 'Новый житель мира.',
          reason: 'Мастерская: новый житель «' + name + '»',
        },
      ]);
      if (ok) {
        document.getElementById('new-actor-name').value = '';
        document.getElementById('new-actor-desc').value = '';
        showDirNotice('Житель «' + name + '» поселился в мире.', false);
      }
    });

    document.getElementById('save-start-btn').addEventListener('click', async function () {
      const ws = state.worldState;
      const locationId = document.getElementById('start-location').value;
      const day = parseInt(document.getElementById('start-day').value, 10);
      const hour = parseInt(document.getElementById('start-hour').value, 10);
      const minute = parseInt(document.getElementById('start-minute').value, 10);
      const hooks = document.getElementById('start-hooks').value
        .split('\\n')
        .map(function (h) { return h.trim(); })
        .filter(function (h) { return h.length > 0; });
      const firstLine = document.getElementById('start-first-line').value.trim();

      if (!locationId) { showDirNotice('Выберите место старта.', true); return; }
      if (!Number.isFinite(day) || day < 1) { showDirNotice('День должен быть числом от 1.', true); return; }
      if (!Number.isFinite(hour) || hour < 0 || hour > 23) { showDirNotice('Часы: от 0 до 23.', true); return; }
      if (!Number.isFinite(minute) || minute < 0 || minute > 59) { showDirNotice('Минуты: от 0 до 59.', true); return; }
      if (hooks.length < 1 || hooks.length > 3) { showDirNotice('Крючков нужно от одного до трёх.', true); return; }
      if (!firstLine) { showDirNotice('Нужна первая строка истории.', true); return; }

      const present = Object.values(ws.actors)
        .filter(function (a) { return a.locationId === locationId && a.id !== ws.playerActorId; })
        .map(function (a) { return a.id; });

      const ok = await applyDirectorEvents([
        {
          kind: 'set_opening',
          locationId: locationId,
          clock: { day: day, hour: hour, minute: minute },
          presentActorIds: present,
          hooks: hooks,
          firstLine: firstLine,
          reason: 'Мастерская: старт истории',
        },
      ]);
      if (ok) showDirNotice('Старт сохранён.', false);
    });

    function renderPulse(data) {
      const box = document.getElementById('pulse-result');
      box.innerHTML = '';

      (data.turns || []).forEach(function (turn, i) {
        const wrap = document.createElement('div');
        wrap.className = 'pulse-turn';

        const action = document.createElement('div');
        action.className = 'pulse-turn-action';
        action.textContent = 'Ход ' + (i + 1) + ' · ' + turn.action;

        const text = document.createElement('div');
        text.className = 'pulse-turn-text';
        text.textContent = turn.text;

        wrap.appendChild(action);
        wrap.appendChild(text);
        box.appendChild(wrap);
      });

      if (data.notes && data.notes.length > 0) {
        const list = document.createElement('ul');
        list.className = 'pulse-notes';
        data.notes.forEach(function (note) {
          const li = document.createElement('li');
          li.textContent = note;
          list.appendChild(li);
        });
        box.appendChild(list);
      }

      const status = document.createElement('div');
      status.className = 'pulse-turn-action';
      status.textContent = data.worldUnchanged && data.historyUnchanged
        ? 'Мир и история не изменились.'
        : 'Внимание: пульс что-то изменил — сообщите об этом.';
      box.appendChild(status);

      box.hidden = false;
    }

    document.getElementById('pulse-btn').addEventListener('click', async function () {
      const btn = document.getElementById('pulse-btn');
      const box = document.getElementById('pulse-result');
      btn.disabled = true;
      btn.textContent = 'Прогоняю…';
      box.hidden = true;
      try {
        const data = await apiJson('/api/stories/' + state.story.id + '/pulse', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ branchId: state.activeBranchId }),
        });
        renderPulse(data);
      } catch (err) {
        box.innerHTML = '';
        const note = document.createElement('div');
        note.className = 'pulse-turn-action';
        note.textContent = 'Не вышло: ' + err.message;
        box.appendChild(note);
        box.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Прогнать два хода';
      }
    });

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
