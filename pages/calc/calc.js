const {
  TILE_GROUPS,
  TILE_LABELS,
  isHonor,
  suitOf
} = require("../../utils/riichi-engine/tiles");
const { calculate, HISTORY_LIMIT } = require("../../utils/riichi-engine/index");
const { addHistory } = require("../../utils/history");

const RED_DORA_TILES = [4, 13, 22];
const HONOR_ASSET_NAMES = ["east", "south", "west", "north", "white", "green", "red"];

function getRedDoraLabel(tile) {
  const suit = suitOf(tile);
  return suit >= 0 ? `0${["m", "p", "s"][suit]}` : TILE_LABELS[tile];
}

function createTileVisual(tile) {
  if (isHonor(tile)) {
    return {
      tile,
      image: `/assets/tiles/${HONOR_ASSET_NAMES[tile - 27]}.svg`,
      shortLabel: TILE_LABELS[tile]
    };
  }

  const label = TILE_LABELS[tile];
  const redLabel = getRedDoraLabel(tile);
  return {
    tile,
    image: `/assets/tiles/${label}.svg`,
    redImage: `/assets/tiles/${redLabel}.svg`,
    shortLabel: label
  };
}

const TILE_VISUALS = TILE_LABELS.map((_, tile) => createTileVisual(tile));
const RED_DORA_OPTIONS = RED_DORA_TILES.map((tile) => ({
  tile,
  label: getRedDoraLabel(tile)
}));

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
  const meldTiles = melds.reduce((sum, m) => {
    if (m.type === "chi" || m.type === "pon") {
      return sum + 3;
    }
    return sum + 4;
  }, 0);
  return concealed + meldTiles;
}

function formatTime(ts) {
  const d = new Date(ts);
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function countTileInMeld(meld, targetTile) {
  if (meld.type === "chi") {
    return (targetTile >= meld.tile && targetTile <= meld.tile + 2) ? 1 : 0;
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
  const concealedCount = counts[tile] || 0;
  const meldCount = melds.reduce((sum, meld) => sum + countTileInMeld(meld, tile), 0);
  return concealedCount + meldCount;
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
  const availableTiles = RED_DORA_TILES.filter((tile) => countTileInHand(counts, melds, tile) > 0);
  return availableTiles.slice(0, count);
}

function buildRedDoraState(redDoraTiles, counts, melds) {
  const normalizedTiles = normalizeRedDoraTiles(redDoraTiles, counts, melds);
  return {
    redDoraTiles: normalizedTiles,
    redDoraOptions: RED_DORA_OPTIONS.map((option) => ({
      tile: option.tile,
      label: option.label,
      selected: normalizedTiles.includes(option.tile),
      available: countTileInHand(counts, melds, option.tile) > 0
    }))
  };
}

function normalizeWinTile(winTile, counts, melds) {
  if (countTileInHand(counts, melds, winTile) > 0) {
    return winTile;
  }
  for (let tile = 0; tile < TILE_LABELS.length; tile += 1) {
    if (countTileInHand(counts, melds, tile) > 0) {
      return tile;
    }
  }
  return 0;
}

function buildQuickWinTiles(counts, melds, winTile) {
  const normalizedWinTile = normalizeWinTile(winTile, counts, melds);
  const quickWinTiles = [];
  for (let tile = 0; tile < TILE_LABELS.length; tile += 1) {
    if (countTileInHand(counts, melds, tile) <= 0) {
      continue;
    }
    quickWinTiles.push({
      tile,
      label: TILE_LABELS[tile],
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

Page({
  data: {
    tileGroups: TILE_GROUPS,
    tileLabels: TILE_LABELS,
    tileVisuals: TILE_VISUALS,
    concealedCounts: createZeroCounts(),
    melds: [],
    totalTiles: 0,
    meldTypeOptions: [
      { label: "吃", value: "chi" },
      { label: "碰", value: "pon" },
      { label: "明杠", value: "minkan" },
      { label: "暗杠", value: "ankan" }
    ],
    meldTypeIndex: 0,
    meldTile: 0,
    winTile: 0,
    doraIndicators: [],
    uraDoraIndicators: [],
    indicatorTile: 0,
    roundWind: 27,
    seatWind: 27,
    windOptions: [27, 28, 29, 30],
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
    calcWarningsText: "",
    calcResult: null,
    lastCalcAt: ""
  },

  onShow() {
    const app = getApp();
    if (app.globalData.selectedHistoryRecord) {
      const record = app.globalData.selectedHistoryRecord;
      app.globalData.selectedHistoryRecord = null;
      this.restoreFromRecord(record);
      wx.showToast({ title: "已回填历史记录", icon: "none" });
    }
  },

  restoreFromRecord(record) {
    const input = record.input;
    const counts = createZeroCounts();
    for (const tile of input.concealedTiles || []) {
      counts[tile] += 1;
    }
    const melds = input.melds || [];
    const roundWindIndex = this.data.windOptions.indexOf(input.roundWind);
    const seatWindIndex = this.data.windOptions.indexOf(input.seatWind);
    const derivedState = buildDerivedState({
      counts,
      melds,
      redDoraTiles: deriveRedDoraTiles(input, counts, melds),
      winTile: input.winTile
    });

    this.setData({
      concealedCounts: counts,
      melds,
      totalTiles: derivedState.totalTiles,
      winTile: derivedState.winTile,
      tsumo: Boolean(input.tsumo),
      isDealer: Boolean(input.isDealer),
      riichi: Boolean(input.riichi),
      ippatsu: Boolean(input.ippatsu),
      roundWind: input.roundWind,
      seatWind: input.seatWind,
      roundWindIndex: roundWindIndex >= 0 ? roundWindIndex : 0,
      seatWindIndex: seatWindIndex >= 0 ? seatWindIndex : 0,
      doraIndicators: input.doraIndicators || [],
      uraDoraIndicators: input.uraDoraIndicators || [],
      redDoraTiles: derivedState.redDoraTiles,
      redDoraOptions: derivedState.redDoraOptions,
      quickWinTiles: derivedState.quickWinTiles,
      calcResult: record.result || null,
      calcError: "",
      calcWarnings: [],
      calcWarningsText: "",
      lastCalcAt: formatTime(Date.now())
    });
  },

  onIncTile(e) {
    const tile = Number(e.currentTarget.dataset.tile);
    const counts = this.data.concealedCounts.slice();
    if (counts[tile] >= 4) {
      return;
    }
    counts[tile] += 1;
    const nextTotalTiles = computeTotalTileCount(counts, this.data.melds);
    const nextWinTile = nextTotalTiles === 14 ? tile : this.data.winTile;
    const derivedState = buildDerivedState({
      counts,
      melds: this.data.melds,
      redDoraTiles: this.data.redDoraTiles,
      winTile: nextWinTile
    });
    this.setData({
      concealedCounts: counts,
      totalTiles: derivedState.totalTiles,
      redDoraTiles: derivedState.redDoraTiles,
      redDoraOptions: derivedState.redDoraOptions,
      winTile: derivedState.winTile,
      quickWinTiles: derivedState.quickWinTiles
    });
  },

  onDecTile(e) {
    const tile = Number(e.currentTarget.dataset.tile);
    const counts = this.data.concealedCounts.slice();
    if (counts[tile] <= 0) {
      return;
    }
    counts[tile] -= 1;
    const derivedState = buildDerivedState({
      counts,
      melds: this.data.melds,
      redDoraTiles: this.data.redDoraTiles,
      winTile: this.data.winTile
    });
    this.setData({
      concealedCounts: counts,
      totalTiles: derivedState.totalTiles,
      redDoraTiles: derivedState.redDoraTiles,
      redDoraOptions: derivedState.redDoraOptions,
      winTile: derivedState.winTile,
      quickWinTiles: derivedState.quickWinTiles
    });
  },

  onResetTiles() {
    const counts = createZeroCounts();
    const derivedState = buildDerivedState({
      counts,
      melds: this.data.melds,
      redDoraTiles: this.data.redDoraTiles,
      winTile: this.data.winTile
    });
    this.setData({
      concealedCounts: counts,
      totalTiles: derivedState.totalTiles,
      redDoraTiles: derivedState.redDoraTiles,
      redDoraOptions: derivedState.redDoraOptions,
      winTile: derivedState.winTile,
      quickWinTiles: derivedState.quickWinTiles
    });
  },

  onChangeMeldType(e) {
    this.setData({ meldTypeIndex: Number(e.detail.value) });
  },

  onChangeMeldTile(e) {
    this.setData({ meldTile: Number(e.detail.value) });
  },

  onAddMeld() {
    const type = this.data.meldTypeOptions[this.data.meldTypeIndex].value;
    const tile = this.data.meldTile;

    if (type === "chi") {
      if (tile >= 27) {
        wx.showToast({ title: "字牌不能吃", icon: "none" });
        return;
      }
      const rank = (tile % 9) + 1;
      if (rank > 7) {
        wx.showToast({ title: "顺子起点需在1-7", icon: "none" });
        return;
      }
    }

    const melds = this.data.melds.concat([{ type, tile }]);
    const derivedState = buildDerivedState({
      counts: this.data.concealedCounts,
      melds,
      redDoraTiles: this.data.redDoraTiles,
      winTile: this.data.winTile
    });
    this.setData({
      melds,
      totalTiles: derivedState.totalTiles,
      redDoraTiles: derivedState.redDoraTiles,
      redDoraOptions: derivedState.redDoraOptions,
      winTile: derivedState.winTile,
      quickWinTiles: derivedState.quickWinTiles
    });
  },

  onRemoveMeld(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const melds = this.data.melds.slice();
    melds.splice(idx, 1);
    const derivedState = buildDerivedState({
      counts: this.data.concealedCounts,
      melds,
      redDoraTiles: this.data.redDoraTiles,
      winTile: this.data.winTile
    });
    this.setData({
      melds,
      totalTiles: derivedState.totalTiles,
      redDoraTiles: derivedState.redDoraTiles,
      redDoraOptions: derivedState.redDoraOptions,
      winTile: derivedState.winTile,
      quickWinTiles: derivedState.quickWinTiles
    });
  },

  onChangeIndicatorTile(e) {
    this.setData({ indicatorTile: Number(e.detail.value) });
  },

  onAddDora() {
    this.setData({
      doraIndicators: this.data.doraIndicators.concat([this.data.indicatorTile])
    });
  },

  onAddUraDora() {
    this.setData({
      uraDoraIndicators: this.data.uraDoraIndicators.concat([this.data.indicatorTile])
    });
  },

  onRemoveDora(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const arr = this.data.doraIndicators.slice();
    arr.splice(idx, 1);
    this.setData({ doraIndicators: arr });
  },

  onRemoveUraDora(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const arr = this.data.uraDoraIndicators.slice();
    arr.splice(idx, 1);
    this.setData({ uraDoraIndicators: arr });
  },

  onChangeRoundWind(e) {
    const idx = Number(e.detail.value);
    this.setData({ roundWindIndex: idx, roundWind: this.data.windOptions[idx] });
  },

  onChangeSeatWind(e) {
    const idx = Number(e.detail.value);
    this.setData({ seatWindIndex: idx, seatWind: this.data.windOptions[idx] });
  },

  onSwitchTsumo(e) {
    this.setData({ tsumo: Boolean(e.detail.value) });
  },

  onSwitchDealer(e) {
    this.setData({ isDealer: Boolean(e.detail.value) });
  },

  onSwitchRiichi(e) {
    const riichi = Boolean(e.detail.value);
    this.setData({
      riichi,
      ippatsu: riichi ? this.data.ippatsu : false,
      uraDoraIndicators: riichi ? this.data.uraDoraIndicators : []
    });
  },

  onSwitchIppatsu(e) {
    this.setData({ ippatsu: Boolean(e.detail.value) });
  },

  onToggleRedDora(e) {
    const tile = Number(e.currentTarget.dataset.tile);
    if (countTileInHand(this.data.concealedCounts, this.data.melds, tile) <= 0) {
      wx.showToast({ title: "当前没有这张 5，不能标记赤宝", icon: "none" });
      return;
    }

    const current = this.data.redDoraTiles.slice();
    const idx = current.indexOf(tile);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(tile);
    }

    const derivedState = buildDerivedState({
      counts: this.data.concealedCounts,
      melds: this.data.melds,
      redDoraTiles: current,
      winTile: this.data.winTile
    });
    this.setData({
      redDoraTiles: derivedState.redDoraTiles,
      redDoraOptions: derivedState.redDoraOptions,
      winTile: derivedState.winTile,
      quickWinTiles: derivedState.quickWinTiles
    });
  },

  onQuickSetWinTile(e) {
    const tile = Number(e.currentTarget.dataset.tile);
    const derivedState = buildDerivedState({
      counts: this.data.concealedCounts,
      melds: this.data.melds,
      redDoraTiles: this.data.redDoraTiles,
      winTile: tile
    });
    this.setData({
      winTile: derivedState.winTile,
      quickWinTiles: derivedState.quickWinTiles
    });
  },

  onResetAll() {
    const counts = createZeroCounts();
    const melds = [];
    const derivedState = buildDerivedState({
      counts,
      melds,
      redDoraTiles: [],
      winTile: 0
    });
    this.setData({
      concealedCounts: counts,
      melds,
      totalTiles: derivedState.totalTiles,
      winTile: derivedState.winTile,
      meldTypeIndex: 0,
      meldTile: 0,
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
      redDoraTiles: derivedState.redDoraTiles,
      redDoraOptions: derivedState.redDoraOptions,
      quickWinTiles: derivedState.quickWinTiles,
      calcError: "",
      calcWarnings: [],
      calcWarningsText: "",
      calcResult: null,
      lastCalcAt: ""
    });
  },

  onCalculate() {
    const input = {
      concealedTiles: countsToTiles(this.data.concealedCounts),
      melds: this.data.melds,
      winTile: this.data.winTile,
      tsumo: this.data.tsumo,
      isDealer: this.data.isDealer,
      roundWind: this.data.roundWind,
      seatWind: this.data.seatWind,
      riichi: this.data.riichi,
      ippatsu: this.data.ippatsu,
      doraIndicators: this.data.doraIndicators,
      uraDoraIndicators: this.data.uraDoraIndicators,
      redDoraTiles: this.data.redDoraTiles,
      redDoraCount: this.data.redDoraTiles.length
    };

    const output = calculate(input);
    if (!output.ok) {
      const calcWarningsText = (output.warnings || []).join("；");
      this.setData({
        calcError: output.errors.join("；"),
        calcWarnings: output.warnings || [],
        calcWarningsText,
        calcResult: null,
        lastCalcAt: formatTime(Date.now())
      });
      return;
    }

    const calcWarningsText = (output.warnings || []).join("；");
    this.setData({
      calcError: "",
      calcWarnings: output.warnings || [],
      calcWarningsText,
      calcResult: output.result,
      lastCalcAt: formatTime(Date.now())
    });

    addHistory(
      {
        input,
        result: output.result
      },
      HISTORY_LIMIT
    );
  },

  onGotoHistory() {
    wx.navigateTo({ url: "/pages/history/history" });
  }
});
