(function () {
  const { calculate, HISTORY_LIMIT } = window.RiichiEngine;
  const STORAGE_KEY = "riichi_calc_history_v1";
  const RED_DORA_TILES = [4, 13, 22];
  const WIND_OPTIONS = [27, 28, 29, 30];
  const MELD_TYPE_OPTIONS = [
    { label: "吃", value: "chi" },
    { label: "碰", value: "pon" },
    { label: "明杠", value: "minkan" },
    { label: "暗杠", value: "ankan" }
  ];
  const TILE_LABELS = Array.from({ length: 34 }, (_, tile) => {
    if (tile < 9) return `${tile + 1}m`;
    if (tile < 18) return `${tile - 8}p`;
    if (tile < 27) return `${tile - 17}s`;
    return ["东", "南", "西", "北", "白", "发", "中"][tile - 27];
  });
  const TILE_GROUPS = [
    { title: "万子", indices: Array.from({ length: 9 }, (_, i) => i) },
    { title: "筒子", indices: Array.from({ length: 9 }, (_, i) => i + 9) },
    { title: "索子", indices: Array.from({ length: 9 }, (_, i) => i + 18) },
    { title: "字牌", indices: Array.from({ length: 7 }, (_, i) => i + 27) }
  ];
  const HONOR_ASSET_NAMES = ["east", "south", "west", "north", "white", "green", "red"];

  let installPromptEvent = null;

  function getRedDoraLabel(tile) {
    if (tile === 4) return "0m";
    if (tile === 13) return "0p";
    return "0s";
  }

  function createTileVisual(tile) {
    if (tile >= 27) {
      return {
        image: `assets/tiles/${HONOR_ASSET_NAMES[tile - 27]}.svg`,
        redImage: null,
        label: TILE_LABELS[tile]
      };
    }
    const label = TILE_LABELS[tile];
    return {
      image: `assets/tiles/${label}.svg`,
      redImage: RED_DORA_TILES.includes(tile) ? `assets/tiles/${getRedDoraLabel(tile)}.svg` : null,
      label
    };
  }

  const TILE_VISUALS = TILE_LABELS.map((_, tile) => createTileVisual(tile));

  function createZeroCounts() {
    return new Array(34).fill(0);
  }

  function countsToTiles(counts) {
    const out = [];
    for (let i = 0; i < 34; i += 1) {
      for (let k = 0; k < counts[i]; k += 1) {
        out.push(i);
      }
    }
    return out;
  }

  function computeTotalTileCount(counts, melds) {
    const concealed = counts.reduce((sum, x) => sum + x, 0);
    const meldTiles = melds.reduce((sum, meld) => sum + ((meld.type === "chi" || meld.type === "pon") ? 3 : 4), 0);
    return concealed + meldTiles;
  }

  function countTileInMeld(meld, targetTile) {
    if (meld.type === "chi") {
      return targetTile >= meld.tile && targetTile <= meld.tile + 2 ? 1 : 0;
    }
    if (meld.tile !== targetTile) {
      return 0;
    }
    if (meld.type === "pon") {
      return 3;
    }
    if (meld.type === "minkan" || meld.type === "ankan") {
      return 4;
    }
    return 0;
  }

  function countTileInHand(counts, melds, tile) {
    return (counts[tile] || 0) + melds.reduce((sum, meld) => sum + countTileInMeld(meld, tile), 0);
  }

  function normalizeRedDoraTiles(redDoraTiles, counts, melds) {
    const seen = new Set();
    const next = [];
    for (const tile of redDoraTiles || []) {
      if (!RED_DORA_TILES.includes(tile) || seen.has(tile)) {
        continue;
      }
      if (countTileInHand(counts, melds, tile) <= 0) {
        continue;
      }
      seen.add(tile);
      next.push(tile);
    }
    return next;
  }

  function deriveRedDoraTiles(input, counts, melds) {
    if (Array.isArray(input.redDoraTiles) && input.redDoraTiles.length > 0) {
      return normalizeRedDoraTiles(input.redDoraTiles, counts, melds);
    }
    const count = Number.isInteger(input.redDoraCount) ? Math.max(0, Math.min(3, input.redDoraCount)) : 0;
    const available = RED_DORA_TILES.filter((tile) => countTileInHand(counts, melds, tile) > 0);
    return available.slice(0, count);
  }

  function buildRedDoraState(redDoraTiles, counts, melds) {
    const normalizedTiles = normalizeRedDoraTiles(redDoraTiles, counts, melds);
    return {
      redDoraTiles: normalizedTiles,
      redDoraOptions: RED_DORA_TILES.map((tile) => ({
        tile,
        label: getRedDoraLabel(tile),
        selected: normalizedTiles.includes(tile),
        available: countTileInHand(counts, melds, tile) > 0
      }))
    };
  }

  function normalizeWinTile(winTile, counts, melds) {
    if (countTileInHand(counts, melds, winTile) > 0) {
      return winTile;
    }
    for (let tile = 0; tile < 34; tile += 1) {
      if (countTileInHand(counts, melds, tile) > 0) {
        return tile;
      }
    }
    return 0;
  }

  function buildQuickWinTiles(counts, melds, winTile) {
    const normalizedWinTile = normalizeWinTile(winTile, counts, melds);
    const quickWinTiles = [];
    for (let tile = 0; tile < 34; tile += 1) {
      if (countTileInHand(counts, melds, tile) <= 0) {
        continue;
      }
      quickWinTiles.push({
        tile,
        selected: tile === normalizedWinTile
      });
    }
    return {
      winTile: normalizedWinTile,
      quickWinTiles
    };
  }

  function buildDerivedState({ counts, melds, redDoraTiles, winTile }) {
    const redDoraState = buildRedDoraState(redDoraTiles, counts, melds);
    const winTileState = buildQuickWinTiles(counts, melds, winTile);
    return {
      totalTiles: computeTotalTileCount(counts, melds),
      redDoraTiles: redDoraState.redDoraTiles,
      redDoraOptions: redDoraState.redDoraOptions,
      winTile: winTileState.winTile,
      quickWinTiles: winTileState.quickWinTiles
    };
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const pad = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function getHistory(limit = HISTORY_LIMIT) {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(list) ? list.slice(0, limit) : [];
    } catch {
      return [];
    }
  }

  function addHistory(record, limit = HISTORY_LIMIT) {
    const next = [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        createdAt: Date.now(),
        ...record
      },
      ...getHistory(limit)
    ].slice(0, limit);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  function clearHistory() {
    localStorage.removeItem(STORAGE_KEY);
  }

  const state = {
    concealedCounts: createZeroCounts(),
    melds: [],
    totalTiles: 0,
    meldTypeIndex: 0,
    meldTile: 0,
    winTile: 0,
    doraIndicators: [],
    uraDoraIndicators: [],
    indicatorTile: 0,
    roundWind: 27,
    seatWind: 27,
    roundWindIndex: 0,
    seatWindIndex: 0,
    tsumo: true,
    isDealer: false,
    riichi: false,
    ippatsu: false,
    redDoraTiles: [],
    redDoraOptions: buildRedDoraState([], createZeroCounts(), []).redDoraOptions,
    quickWinTiles: [],
    calcError: "",
    calcWarnings: [],
    calcResult: null,
    lastCalcAt: "",
    historyOpen: false,
    historyList: getHistory().map((item) => ({
      ...item,
      createdAtText: formatTime(item.createdAt)
    }))
  };

  function setDerivedState(partial = {}) {
    const counts = partial.concealedCounts || state.concealedCounts;
    const melds = partial.melds || state.melds;
    const redDoraTiles = partial.redDoraTiles || state.redDoraTiles;
    const winTile = Object.prototype.hasOwnProperty.call(partial, "winTile") ? partial.winTile : state.winTile;
    const derived = buildDerivedState({ counts, melds, redDoraTiles, winTile });
    Object.assign(state, partial, derived);
  }

  function summarizeInput(input) {
    const tiles = (input.concealedTiles || []).map((tile) => TILE_LABELS[tile]);
    const melds = (input.melds || []).map((meld) => `${meld.type} ${TILE_LABELS[meld.tile]}`);
    return `${tiles.join(" ")}${melds.length ? ` | ${melds.join(" / ")}` : ""}`;
  }

  function summarizeYaku(result) {
    return (result.yaku || []).map((item) => item.name).join(" / ");
  }

  function renderTileGroups() {
    return TILE_GROUPS.map((group) => `
      <section>
        <div class="tile-group-title">${group.title}</div>
        <div class="tile-grid">
          ${group.indices.map((tile) => `
            <article class="tile-card ${state.concealedCounts[tile] > 0 && state.winTile === tile ? "tile-card-win" : ""}">
              <div class="tile-card-main" data-action="inc-tile" data-tile="${tile}">
                <img class="tile-image" src="${TILE_VISUALS[tile].image}" alt="${TILE_VISUALS[tile].label}" />
                <div class="tile-card-label">${TILE_VISUALS[tile].label}</div>
                <div class="tile-card-count">${state.concealedCounts[tile]}</div>
              </div>
              <div class="tile-card-actions">
                <button class="tile-action-btn" data-action="dec-tile" data-tile="${tile}" ${state.concealedCounts[tile] === 0 ? "disabled" : ""}>减 1</button>
                <button class="tile-action-btn ${state.winTile === tile ? "active" : ""}" data-action="set-win" data-tile="${tile}" ${state.concealedCounts[tile] === 0 ? "disabled" : ""}>和牌</button>
              </div>
            </article>
          `).join("")}
        </div>
      </section>
    `).join("");
  }

  function renderQuickWins() {
    if (state.quickWinTiles.length === 0) {
      return `<div class="empty-box">先录入手牌，再点其中一张设为和牌。</div>`;
    }
    return `
      <div class="quick-grid">
        ${state.quickWinTiles.map((item) => `
          <button class="quick-card ${item.selected ? "active" : ""}" data-action="set-win" data-tile="${item.tile}">
            <img class="tile-image mini" src="${TILE_VISUALS[item.tile].image}" alt="${TILE_VISUALS[item.tile].label}" />
            <div class="quick-text">${TILE_VISUALS[item.tile].label}</div>
          </button>
        `).join("")}
      </div>
    `;
  }

  function renderRedDoras() {
    return `
      <div class="red-grid">
        ${state.redDoraOptions.map((item) => `
          <button class="red-card ${item.selected ? "active" : ""} ${item.available ? "" : "disabled"}" data-action="toggle-red" data-tile="${item.tile}" ${item.available ? "" : "disabled"}>
            <img class="tile-image mini" src="${TILE_VISUALS[item.tile].redImage}" alt="${item.label}" />
            <div class="red-text">${item.label}</div>
          </button>
        `).join("")}
      </div>
    `;
  }

  function renderMeldList() {
    if (state.melds.length === 0) {
      return `<div class="empty-box">暂无副露</div>`;
    }
    return `
      <div class="meld-list">
        ${state.melds.map((meld, index) => `
          <div class="list-row">
            <div class="chip">
              <img class="tile-image mini" src="${TILE_VISUALS[meld.tile].image}" alt="${TILE_VISUALS[meld.tile].label}" />
              <div class="chip-text">${MELD_TYPE_OPTIONS.find((item) => item.value === meld.type).label} ${TILE_VISUALS[meld.tile].label}</div>
            </div>
            <button class="btn-danger" data-action="remove-meld" data-index="${index}">删除</button>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderIndicatorList(type) {
    const indicators = type === "ura" ? state.uraDoraIndicators : state.doraIndicators;
    if (indicators.length === 0) {
      return `<div class="empty-box">暂无</div>`;
    }
    const action = type === "ura" ? "remove-ura" : "remove-dora";
    return `
      <div class="indicator-list">
        ${indicators.map((tile, index) => `
          <div class="list-row">
            <div class="chip">
              <img class="tile-image mini" src="${TILE_VISUALS[tile].image}" alt="${TILE_VISUALS[tile].label}" />
              <div class="chip-text">${TILE_VISUALS[tile].label}</div>
            </div>
            <button class="btn-danger" data-action="${action}" data-index="${index}">删</button>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderResult() {
    if (state.calcError) {
      return `<div class="error-box">${state.calcError}</div>`;
    }
    if (!state.calcResult) {
      return `<div class="empty-box">录完牌后点“计算番符与打点”，结果会显示在这里。</div>`;
    }

    const result = state.calcResult;
    return `
      <div class="result-head">
        <div class="stat-card">
          <div class="stat-label">番数</div>
          <div class="stat-value">${result.totalHan} 番</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">符数</div>
          <div class="stat-value">${result.totalFu} 符</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">打点</div>
          <div class="stat-value">${result.score.text}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">番型 / 等级</div>
          <div class="stat-value">${result.score.limitName || "通常"}</div>
        </div>
      </div>
      <div class="result-columns">
        <section class="subpanel">
          <h3>役种明细</h3>
          <div class="yaku-list">
            ${result.yaku.map((item) => `<div>${item.name} ${item.han ? `+${item.han}番` : `${item.yakuman}倍役满`}</div>`).join("")}
          </div>
        </section>
        <section class="subpanel">
          <h3>符数明细</h3>
          <div class="fu-list">
            ${result.fuDetails.map((item) => `<div>${item}</div>`).join("")}
          </div>
        </section>
      </div>
    `;
  }

  function renderHistory() {
    if (state.historyList.length === 0) {
      return `<div class="empty-box">还没有历史记录。</div>`;
    }
    return `
      <div class="history-list">
        ${state.historyList.map((item, index) => `
          <button class="history-item" data-action="restore-history" data-index="${index}">
            <div class="history-item-title">${item.result ? item.result.score.text : "历史记录"}</div>
            <div class="history-item-meta">${item.createdAtText}</div>
            <div class="history-item-meta">${summarizeInput(item.input)}</div>
            <div class="history-item-yaku">${item.result ? summarizeYaku(item.result) : ""}</div>
          </button>
        `).join("")}
      </div>
    `;
  }

  function getInstallHintClass() {
    return installPromptEvent ? "install-banner visible" : "install-banner";
  }

  function renderApp() {
    const app = document.getElementById("app");
    const selectedWinLabel = state.totalTiles > 0 ? TILE_VISUALS[state.winTile].label : "未选择";
    const selectedWinImage = state.totalTiles > 0 ? TILE_VISUALS[state.winTile].image : "assets/pwa/icon.svg";
    app.innerHTML = `
      <div class="app-shell">
        <header class="app-header">
          <div class="app-kicker">PWA / 可安装 / 可离线</div>
          <h1 class="app-title">立直麻将打点器</h1>
          <p class="app-subtitle">给自己和朋友用的轻量版日麻番符工具。打开就是牌局，装到手机桌面后更像正式 App。</p>
          <div class="summary-strip">
            <div class="summary-card">
              <div class="summary-label">当前总牌数</div>
              <div class="summary-value">${state.totalTiles}</div>
            </div>
            <div class="summary-card">
              <div class="summary-label">当前和牌</div>
              <div class="summary-value">${selectedWinLabel}</div>
            </div>
            <div class="summary-card">
              <div class="summary-label">最近计算</div>
              <div class="summary-value">${state.lastCalcAt ? "已更新" : "暂无"}</div>
            </div>
          </div>
          <div class="header-actions">
            <button class="btn-soft" data-action="toggle-history">历史记录</button>
            <button class="btn-soft" data-action="install-app">安装到手机</button>
            <button class="btn-ghost" data-action="reset-all">清空本局</button>
          </div>
          <div class="${getInstallHintClass()}">
            浏览器已经允许安装时，点“安装到手机”即可；如果按钮没反应，就在浏览器菜单里使用“添加到主屏幕”。
          </div>
          <div class="usage-card">
            使用顺序：先点手牌和副露，再在“和牌条件”里确认和牌、自摸和场风，最后点底部“计算番符与打点”。
          </div>
        </header>

        <main class="app-main">
          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">手牌点选</h2>
              <div class="panel-badge">第 14 张自动设为和牌</div>
            </div>
            <p class="panel-note">当前总牌数：${state.totalTiles}。点牌面加 1，点“减 1”回退；第 14 张牌会自动设为和牌。</p>
            <div class="toolbar-row">
              <button class="btn-soft" data-action="reset-tiles">清空暗手</button>
              <button class="btn-soft" data-action="toggle-history">查看历史</button>
            </div>
            ${renderTileGroups()}
          </section>

          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">和牌条件</h2>
              <div class="panel-badge">和牌可随时切换</div>
            </div>
            <div class="toolbar-row">
              <div class="chip">
                <img class="tile-image mini" src="${selectedWinImage}" alt="${selectedWinLabel}" />
                <div class="chip-text">和牌：${selectedWinLabel}</div>
              </div>
            </div>
            <div class="select-stack">
              <div class="select-field">
                <label for="round-wind">场风</label>
                <select id="round-wind">
                  ${WIND_OPTIONS.map((tile, index) => `<option value="${index}" ${state.roundWindIndex === index ? "selected" : ""}>${TILE_LABELS[tile]}</option>`).join("")}
                </select>
              </div>
              <div class="select-field">
                <label for="seat-wind">自风</label>
                <select id="seat-wind">
                  ${WIND_OPTIONS.map((tile, index) => `<option value="${index}" ${state.seatWindIndex === index ? "selected" : ""}>${TILE_LABELS[tile]}</option>`).join("")}
                </select>
              </div>
            </div>
            <div style="margin-top:12px;">
              <div class="panel-note" style="margin-bottom:8px;">和牌快捷切换</div>
              ${renderQuickWins()}
            </div>
            <div class="switch-grid" style="margin-top:12px;">
              <label class="switch-card"><span>自摸</span><input type="checkbox" id="tsumo" ${state.tsumo ? "checked" : ""} /></label>
              <label class="switch-card"><span>庄家</span><input type="checkbox" id="dealer" ${state.isDealer ? "checked" : ""} /></label>
              <label class="switch-card"><span>立直</span><input type="checkbox" id="riichi" ${state.riichi ? "checked" : ""} /></label>
              <label class="switch-card"><span>一发</span><input type="checkbox" id="ippatsu" ${state.ippatsu ? "checked" : ""} /></label>
            </div>
          </section>

          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">副露输入</h2>
              <div class="panel-badge">吃 / 碰 / 杠</div>
            </div>
            <div class="select-stack">
              <div class="select-field">
                <label for="meld-type">类型</label>
                <select id="meld-type">
                  ${MELD_TYPE_OPTIONS.map((item, index) => `<option value="${index}" ${state.meldTypeIndex === index ? "selected" : ""}>${item.label}</option>`).join("")}
                </select>
              </div>
              <div class="select-field">
                <label for="meld-tile">牌</label>
                <select id="meld-tile">
                  ${TILE_LABELS.map((label, tile) => `<option value="${tile}" ${state.meldTile === tile ? "selected" : ""}>${label}</option>`).join("")}
                </select>
              </div>
              <button class="btn-main" data-action="add-meld">添加副露</button>
            </div>
            <div style="margin-top:12px;">${renderMeldList()}</div>
          </section>

          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">赤宝与宝牌</h2>
              <div class="panel-badge">三赤规则</div>
            </div>
            <p class="panel-note">用 0m / 0p / 0s 表示红五万、红五筒、红五索，且当前手牌或副露中要实际存在对应的 5。</p>
            ${renderRedDoras()}
            <div class="select-stack" style="margin-top:14px;">
              <div class="select-field">
                <label for="indicator-tile">指示牌</label>
                <select id="indicator-tile">
                  ${TILE_LABELS.map((label, tile) => `<option value="${tile}" ${state.indicatorTile === tile ? "selected" : ""}>${label}</option>`).join("")}
                </select>
              </div>
              <button class="btn-soft" data-action="add-dora">加宝牌</button>
              <button class="btn-soft" data-action="add-ura">加里宝</button>
            </div>
            <div class="result-columns">
              <section class="subpanel">
                <h3>宝牌指示牌</h3>
                ${renderIndicatorList("dora")}
              </section>
              <section class="subpanel">
                <h3>里宝指示牌</h3>
                ${renderIndicatorList("ura")}
              </section>
            </div>
          </section>

          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">结果</h2>
              <div class="panel-badge">${state.calcResult ? "已生成" : "待计算"}</div>
            </div>
            ${state.calcWarnings.length > 0 ? `<div class="warning-box">警告：${state.calcWarnings.join("；")}</div>` : ""}
            ${state.lastCalcAt ? `<div class="result-message">上次计算：${state.lastCalcAt}</div>` : ""}
            ${renderResult()}
          </section>
        </main>

        <aside class="history-panel ${state.historyOpen ? "open" : ""}" data-action="close-history-panel">
          <div class="history-sheet" role="dialog" aria-modal="true">
            <div class="history-head">
              <div>
                <div class="panel-title" style="margin:0;">历史记录</div>
                <div class="history-meta">本地保存最近 ${HISTORY_LIMIT} 条计算结果。</div>
              </div>
              <div class="inline-row">
                <button class="btn-danger" data-action="clear-history">清空历史</button>
                <button class="btn-soft" data-action="close-history">关闭</button>
              </div>
            </div>
            ${renderHistory()}
          </div>
        </aside>

        <div class="floating-bar">
          <button class="btn-main" data-action="calculate">计算番符与打点</button>
          <button class="btn-soft" data-action="toggle-history">历史</button>
          <button class="btn-ghost" data-action="install-app">安装</button>
        </div>
      </div>
    `;
  }

  function refreshHistory() {
    state.historyList = getHistory().map((item) => ({
      ...item,
      createdAtText: formatTime(item.createdAt)
    }));
  }

  function restoreFromRecord(record) {
    const counts = createZeroCounts();
    for (const tile of record.input.concealedTiles || []) {
      counts[tile] += 1;
    }
    const melds = record.input.melds || [];
    setDerivedState({
      concealedCounts: counts,
      melds,
      winTile: record.input.winTile,
      tsumo: Boolean(record.input.tsumo),
      isDealer: Boolean(record.input.isDealer),
      riichi: Boolean(record.input.riichi),
      ippatsu: Boolean(record.input.ippatsu),
      roundWind: record.input.roundWind,
      seatWind: record.input.seatWind,
      roundWindIndex: WIND_OPTIONS.indexOf(record.input.roundWind),
      seatWindIndex: WIND_OPTIONS.indexOf(record.input.seatWind),
      doraIndicators: record.input.doraIndicators || [],
      uraDoraIndicators: record.input.uraDoraIndicators || [],
      redDoraTiles: deriveRedDoraTiles(record.input, counts, melds),
      calcResult: record.result || null,
      calcError: "",
      calcWarnings: [],
      lastCalcAt: formatTime(Date.now()),
      historyOpen: false
    });
    renderApp();
  }

  function onCalculate() {
    const input = {
      concealedTiles: countsToTiles(state.concealedCounts),
      melds: state.melds,
      winTile: state.winTile,
      tsumo: state.tsumo,
      isDealer: state.isDealer,
      roundWind: state.roundWind,
      seatWind: state.seatWind,
      riichi: state.riichi,
      ippatsu: state.ippatsu,
      doraIndicators: state.doraIndicators,
      uraDoraIndicators: state.uraDoraIndicators,
      redDoraTiles: state.redDoraTiles,
      redDoraCount: state.redDoraTiles.length
    };
    const output = calculate(input);
    state.lastCalcAt = formatTime(Date.now());
    if (!output.ok) {
      state.calcError = output.errors.join("；");
      state.calcWarnings = output.warnings || [];
      state.calcResult = null;
      renderApp();
      return;
    }
    state.calcError = "";
    state.calcWarnings = output.warnings || [];
    state.calcResult = output.result;
    addHistory({ input, result: output.result });
    refreshHistory();
    renderApp();
  }

  function resetAll() {
    const counts = createZeroCounts();
    setDerivedState({
      concealedCounts: counts,
      melds: [],
      winTile: 0,
      doraIndicators: [],
      uraDoraIndicators: [],
      indicatorTile: 0,
      roundWind: 27,
      seatWind: 27,
      roundWindIndex: 0,
      seatWindIndex: 0,
      tsumo: true,
      isDealer: false,
      riichi: false,
      ippatsu: false,
      redDoraTiles: [],
      calcResult: null,
      calcError: "",
      calcWarnings: [],
      lastCalcAt: ""
    });
    renderApp();
  }

  function addMeld() {
    const type = MELD_TYPE_OPTIONS[state.meldTypeIndex].value;
    const tile = state.meldTile;
    if (type === "chi") {
      if (tile >= 27) {
        alert("字牌不能吃");
        return;
      }
      const rank = (tile % 9) + 1;
      if (rank > 7) {
        alert("顺子起点需在 1-7");
        return;
      }
    }
    const melds = state.melds.concat([{ type, tile }]);
    setDerivedState({ melds });
    renderApp();
  }

  function handleAction(action, target) {
    if (action === "inc-tile") {
      const tile = Number(target.dataset.tile);
      if (state.concealedCounts[tile] >= 4) return;
      const counts = state.concealedCounts.slice();
      counts[tile] += 1;
      const nextTotalTiles = computeTotalTileCount(counts, state.melds);
      const nextWinTile = nextTotalTiles === 14 ? tile : state.winTile;
      setDerivedState({ concealedCounts: counts, winTile: nextWinTile });
      renderApp();
      return;
    }
    if (action === "dec-tile") {
      const tile = Number(target.dataset.tile);
      if (state.concealedCounts[tile] <= 0) return;
      const counts = state.concealedCounts.slice();
      counts[tile] -= 1;
      setDerivedState({ concealedCounts: counts });
      renderApp();
      return;
    }
    if (action === "set-win") {
      setDerivedState({ winTile: Number(target.dataset.tile) });
      renderApp();
      return;
    }
    if (action === "toggle-red") {
      const tile = Number(target.dataset.tile);
      if (countTileInHand(state.concealedCounts, state.melds, tile) <= 0) {
        return;
      }
      const current = state.redDoraTiles.slice();
      const index = current.indexOf(tile);
      if (index >= 0) {
        current.splice(index, 1);
      } else {
        current.push(tile);
      }
      setDerivedState({ redDoraTiles: current });
      renderApp();
      return;
    }
    if (action === "add-meld") {
      addMeld();
      return;
    }
    if (action === "remove-meld") {
      const melds = state.melds.slice();
      melds.splice(Number(target.dataset.index), 1);
      setDerivedState({ melds });
      renderApp();
      return;
    }
    if (action === "add-dora") {
      state.doraIndicators = state.doraIndicators.concat([state.indicatorTile]);
      renderApp();
      return;
    }
    if (action === "add-ura") {
      state.uraDoraIndicators = state.uraDoraIndicators.concat([state.indicatorTile]);
      renderApp();
      return;
    }
    if (action === "remove-dora") {
      state.doraIndicators.splice(Number(target.dataset.index), 1);
      renderApp();
      return;
    }
    if (action === "remove-ura") {
      state.uraDoraIndicators.splice(Number(target.dataset.index), 1);
      renderApp();
      return;
    }
    if (action === "calculate") {
      onCalculate();
      return;
    }
    if (action === "reset-tiles") {
      setDerivedState({ concealedCounts: createZeroCounts() });
      renderApp();
      return;
    }
    if (action === "reset-all") {
      resetAll();
      return;
    }
    if (action === "toggle-history") {
      state.historyOpen = true;
      renderApp();
      return;
    }
    if (action === "close-history") {
      state.historyOpen = false;
      renderApp();
      return;
    }
    if (action === "close-history-panel" && target.classList.contains("history-panel")) {
      state.historyOpen = false;
      renderApp();
      return;
    }
    if (action === "restore-history") {
      const record = state.historyList[Number(target.dataset.index)];
      if (record) {
        restoreFromRecord(record);
      }
      return;
    }
    if (action === "clear-history") {
      if (!confirm("确认清空全部历史记录吗？")) {
        return;
      }
      clearHistory();
      refreshHistory();
      renderApp();
      return;
    }
    if (action === "install-app") {
      if (installPromptEvent) {
        installPromptEvent.prompt();
        installPromptEvent.userChoice.finally(() => {
          installPromptEvent = null;
          renderApp();
        });
      } else {
        alert("如果当前浏览器没有直接弹出安装，请在浏览器菜单里选择“添加到主屏幕”或“安装应用”。");
      }
    }
  }

  function attachEvents() {
    document.addEventListener("click", (event) => {
      const actionTarget = event.target.closest("[data-action]");
      if (!actionTarget) return;
      const action = actionTarget.dataset.action;
      handleAction(action, actionTarget);
    });

    document.addEventListener("change", (event) => {
      const target = event.target;
      if (target.id === "meld-type") {
        state.meldTypeIndex = Number(target.value);
      } else if (target.id === "meld-tile") {
        state.meldTile = Number(target.value);
      } else if (target.id === "indicator-tile") {
        state.indicatorTile = Number(target.value);
      } else if (target.id === "round-wind") {
        state.roundWindIndex = Number(target.value);
        state.roundWind = WIND_OPTIONS[state.roundWindIndex];
      } else if (target.id === "seat-wind") {
        state.seatWindIndex = Number(target.value);
        state.seatWind = WIND_OPTIONS[state.seatWindIndex];
      } else if (target.id === "tsumo") {
        state.tsumo = target.checked;
      } else if (target.id === "dealer") {
        state.isDealer = target.checked;
      } else if (target.id === "riichi") {
        state.riichi = target.checked;
        if (!state.riichi) {
          state.ippatsu = false;
          state.uraDoraIndicators = [];
        }
      } else if (target.id === "ippatsu") {
        state.ippatsu = target.checked;
      }
      renderApp();
    });
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPromptEvent = event;
    renderApp();
  });

  setDerivedState({});
  renderApp();
  attachEvents();
  registerServiceWorker();
})();
