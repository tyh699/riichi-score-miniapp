;(function(global) {
  const moduleCache = {};
  const moduleDefinitions = {
  "./tiles": function(module, exports, require) {
const SUIT_NAMES = ["m", "p", "s"];
const HONOR_LABELS = ["东", "南", "西", "北", "白", "发", "中"];

const TILE_LABELS = [];
for (let suit = 0; suit < 3; suit += 1) {
  for (let n = 1; n <= 9; n += 1) {
    TILE_LABELS.push(`${n}${SUIT_NAMES[suit]}`);
  }
}
for (const honor of HONOR_LABELS) {
  TILE_LABELS.push(honor);
}

const TILE_GROUPS = [
  { title: "万子", indices: Array.from({ length: 9 }, (_, i) => i) },
  { title: "筒子", indices: Array.from({ length: 9 }, (_, i) => i + 9) },
  { title: "索子", indices: Array.from({ length: 9 }, (_, i) => i + 18) },
  { title: "字牌", indices: Array.from({ length: 7 }, (_, i) => i + 27) }
];

function isValidTile(tile) {
  return Number.isInteger(tile) && tile >= 0 && tile < 34;
}

function isHonor(tile) {
  return tile >= 27;
}

function suitOf(tile) {
  if (tile < 9) {
    return 0;
  }
  if (tile < 18) {
    return 1;
  }
  if (tile < 27) {
    return 2;
  }
  return -1;
}

function rankOf(tile) {
  if (tile < 27) {
    return (tile % 9) + 1;
  }
  return -1;
}

function isTerminal(tile) {
  if (isHonor(tile)) {
    return false;
  }
  const rank = rankOf(tile);
  return rank === 1 || rank === 9;
}

function isTerminalOrHonor(tile) {
  return isHonor(tile) || isTerminal(tile);
}

function isSimple(tile) {
  return !isTerminalOrHonor(tile);
}

function createEmptyCounts() {
  return new Array(34).fill(0);
}

function listToCounts(tiles) {
  const counts = createEmptyCounts();
  for (const tile of tiles) {
    if (!isValidTile(tile)) {
      return null;
    }
    counts[tile] += 1;
  }
  return counts;
}

function nextDoraFromIndicator(indicator) {
  if (!isValidTile(indicator)) {
    return -1;
  }

  if (indicator < 27) {
    const suit = suitOf(indicator);
    const rank = rankOf(indicator);
    const nextRank = rank === 9 ? 1 : rank + 1;
    return suit * 9 + (nextRank - 1);
  }

  if (indicator >= 27 && indicator <= 30) {
    return indicator === 30 ? 27 : indicator + 1;
  }

  if (indicator >= 31 && indicator <= 33) {
    return indicator === 33 ? 31 : indicator + 1;
  }

  return -1;
}

module.exports = {
  TILE_GROUPS,
  TILE_LABELS,
  createEmptyCounts,
  isValidTile,
  isHonor,
  suitOf,
  rankOf,
  isTerminal,
  isTerminalOrHonor,
  isSimple,
  listToCounts,
  nextDoraFromIndicator
};

  },
  "./index": function(module, exports, require) {
const {
  TILE_LABELS,
  createEmptyCounts,
  isValidTile,
  isHonor,
  suitOf,
  rankOf,
  isTerminalOrHonor,
  isSimple,
  listToCounts,
  nextDoraFromIndicator
} = require("./tiles");

const HISTORY_LIMIT = 50;
const RED_DORA_TILES = [4, 13, 22];

function cloneCounts(counts) {
  return counts.slice();
}

function ceilTo100(num) {
  return Math.ceil(num / 100) * 100;
}

function tileLabel(tile) {
  return TILE_LABELS[tile] || `#${tile}`;
}

function expandMeldTiles(meld) {
  const { type, tile } = meld;
  if (!isValidTile(tile)) {
    return null;
  }
  if (type === "chi") {
    if (isHonor(tile)) {
      return null;
    }
    const rank = rankOf(tile);
    if (rank < 1 || rank > 7) {
      return null;
    }
    return [tile, tile + 1, tile + 2];
  }
  if (type === "pon") {
    return [tile, tile, tile];
  }
  if (type === "minkan" || type === "ankan") {
    return [tile, tile, tile, tile];
  }
  return null;
}

function normalizeInput(input) {
  const redDoraTiles = Array.isArray(input.redDoraTiles) ? input.redDoraTiles.slice() : [];
  const redDoraCount = redDoraTiles.length > 0
    ? redDoraTiles.length
    : (Number.isInteger(input.redDoraCount) ? input.redDoraCount : 0);
  return {
    concealedTiles: Array.isArray(input.concealedTiles) ? input.concealedTiles.slice() : [],
    melds: Array.isArray(input.melds) ? input.melds.slice() : [],
    winTile: input.winTile,
    tsumo: Boolean(input.tsumo),
    isDealer: Boolean(input.isDealer),
    roundWind: Number.isInteger(input.roundWind) ? input.roundWind : 27,
    seatWind: Number.isInteger(input.seatWind) ? input.seatWind : 27,
    riichi: Boolean(input.riichi),
    ippatsu: Boolean(input.ippatsu),
    doraIndicators: Array.isArray(input.doraIndicators) ? input.doraIndicators.slice() : [],
    uraDoraIndicators: Array.isArray(input.uraDoraIndicators) ? input.uraDoraIndicators.slice() : [],
    redDoraTiles,
    redDoraCount
  };
}

function countAvailableRedDoraSlots(totalCounts) {
  return RED_DORA_TILES.reduce((sum, tile) => sum + (totalCounts[tile] > 0 ? 1 : 0), 0);
}

function validateInput(input) {
  const errors = [];
  const warnings = [];

  const concealedCounts = listToCounts(input.concealedTiles);
  if (!concealedCounts) {
    errors.push("手牌中存在非法牌编码。");
    return { ok: false, errors, warnings };
  }

  const meldDetails = [];
  const meldTileCounts = createEmptyCounts();
  let kanCount = 0;
  for (const meld of input.melds) {
    if (!meld || typeof meld !== "object") {
      errors.push("副露信息格式错误。");
      continue;
    }
    const type = meld.type;
    const tile = meld.tile;
    const tiles = expandMeldTiles({ type, tile });
    if (!tiles) {
      errors.push("存在非法副露（顺子起点、牌种或牌值不合法）。");
      continue;
    }
    if ((type === "chi") && isHonor(tile)) {
      errors.push("字牌不能组成吃。");
      continue;
    }
    if (type === "minkan" || type === "ankan") {
      kanCount += 1;
    }
    for (const t of tiles) {
      meldTileCounts[t] += 1;
    }
    meldDetails.push({
      type,
      tile,
      tiles,
      open: type === "chi" || type === "pon" || type === "minkan",
      kan: type === "minkan" || type === "ankan"
    });
  }

  if (!isValidTile(input.winTile)) {
    errors.push("和牌牌张无效。");
  }

  if (input.redDoraCount < 0 || input.redDoraCount > 3) {
    errors.push("三赤规则下赤宝数量应在 0 到 3 之间。");
  }

  if (input.redDoraTiles.length > 3) {
    errors.push("赤宝只能从 5m、5p、5s 中各选择 1 张。");
  }

  const redDoraTileSet = new Set();
  for (const tile of input.redDoraTiles) {
    if (!RED_DORA_TILES.includes(tile)) {
      errors.push("赤宝只能选择 5m、5p、5s。");
      break;
    }
    if (redDoraTileSet.has(tile)) {
      errors.push("同一种花色的赤宝只能选择 1 张。");
      break;
    }
    redDoraTileSet.add(tile);
  }

  const totalCounts = createEmptyCounts();
  for (let i = 0; i < 34; i += 1) {
    totalCounts[i] = concealedCounts[i] + meldTileCounts[i];
    if (totalCounts[i] > 4) {
      errors.push(`牌 ${tileLabel(i)} 超过 4 张。`);
    }
  }

  if (input.winTile >= 0 && totalCounts[input.winTile] <= 0) {
    errors.push("和牌牌张不在当前手牌中。");
  }

  const totalTileCount = totalCounts.reduce((sum, x) => sum + x, 0);
  const expectedTotal = 14 + kanCount;
  if (totalTileCount !== expectedTotal) {
    errors.push(`牌张总数应为 ${expectedTotal}（含杠补牌），当前为 ${totalTileCount}。`);
  }

  const availableRedDoraSlots = countAvailableRedDoraSlots(totalCounts);
  if (input.redDoraTiles.length > 0) {
    for (const tile of input.redDoraTiles) {
      if (totalCounts[tile] <= 0) {
        errors.push(`赤宝 ${tileLabel(tile)} 未在当前手牌或副露中出现。`);
      }
    }
  } else if (input.redDoraCount > availableRedDoraSlots) {
    errors.push(`当前手牌最多只能包含 ${availableRedDoraSlots} 张赤宝（5m/5p/5s 各 1 张）。`);
  }

  const menzen = meldDetails.every((m) => !m.open);
  if (input.riichi && !menzen) {
    errors.push("存在明副露时不能立直。");
  }
  if (input.ippatsu && !input.riichi) {
    errors.push("一发仅在立直后有效。");
  }
  if (input.uraDoraIndicators.length > 0 && !input.riichi) {
    warnings.push("未立直时里宝无效，里宝将被忽略。");
  }

  for (const tile of input.doraIndicators) {
    if (!isValidTile(tile)) {
      errors.push("存在非法宝牌指示牌。");
      break;
    }
  }
  for (const tile of input.uraDoraIndicators) {
    if (!isValidTile(tile)) {
      errors.push("存在非法里宝指示牌。");
      break;
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    concealedCounts,
    meldDetails,
    totalCounts,
    menzen,
    kanCount
  };
}

function detectKokushi(totalCounts, meldDetails) {
  if (meldDetails.length > 0) {
    return null;
  }
  const required = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  let hasPair = false;
  for (const tile of required) {
    if (totalCounts[tile] === 0) {
      return null;
    }
    if (totalCounts[tile] >= 2) {
      hasPair = true;
    }
  }
  for (let i = 0; i < 34; i += 1) {
    if (!required.includes(i) && totalCounts[i] > 0) {
      return null;
    }
  }
  if (!hasPair) {
    return null;
  }
  return {
    type: "kokushi",
    yakuman: [{ name: "国士无双", value: 1 }]
  };
}

function detectChuuren(totalCounts, meldDetails) {
  if (meldDetails.length > 0) {
    return null;
  }
  let suit = -1;
  for (let i = 0; i < 34; i += 1) {
    if (totalCounts[i] === 0) {
      continue;
    }
    if (isHonor(i)) {
      return null;
    }
    const s = suitOf(i);
    if (suit === -1) {
      suit = s;
    } else if (suit !== s) {
      return null;
    }
  }
  if (suit === -1) {
    return null;
  }
  const base = suit * 9;
  if (totalCounts[base] < 3 || totalCounts[base + 8] < 3) {
    return null;
  }
  for (let i = 1; i <= 7; i += 1) {
    if (totalCounts[base + i] < 1) {
      return null;
    }
  }
  return {
    type: "chuuren",
    yakuman: [{ name: "九莲宝灯", value: 1 }]
  };
}

function detectChiitoi(concealedCounts, meldDetails) {
  if (meldDetails.length > 0) {
    return null;
  }
  let pairs = 0;
  for (let i = 0; i < 34; i += 1) {
    if (concealedCounts[i] === 2) {
      pairs += 1;
    } else if (concealedCounts[i] !== 0) {
      return null;
    }
  }
  if (pairs === 7) {
    return { type: "chiitoi" };
  }
  return null;
}

function isSequenceStart(tile, counts) {
  if (isHonor(tile)) {
    return false;
  }
  const rank = rankOf(tile);
  if (rank > 7) {
    return false;
  }
  return counts[tile + 1] > 0 && counts[tile + 2] > 0;
}

function collectMeldsRecursive(counts, setsNeeded, out, result) {
  if (out.length === setsNeeded) {
    for (let i = 0; i < 34; i += 1) {
      if (counts[i] !== 0) {
        return;
      }
    }
    result.push(out.slice());
    return;
  }

  let first = -1;
  for (let i = 0; i < 34; i += 1) {
    if (counts[i] > 0) {
      first = i;
      break;
    }
  }
  if (first === -1) {
    return;
  }

  if (counts[first] >= 3) {
    counts[first] -= 3;
    out.push({ kind: "triplet", tile: first, open: false, kan: false });
    collectMeldsRecursive(counts, setsNeeded, out, result);
    out.pop();
    counts[first] += 3;
  }

  if (isSequenceStart(first, counts)) {
    counts[first] -= 1;
    counts[first + 1] -= 1;
    counts[first + 2] -= 1;
    out.push({ kind: "sequence", tile: first, open: false, kan: false });
    collectMeldsRecursive(counts, setsNeeded, out, result);
    out.pop();
    counts[first] += 1;
    counts[first + 1] += 1;
    counts[first + 2] += 1;
  }
}

function findStandardPatterns(concealedCounts, setsNeeded) {
  const patterns = [];
  for (let pair = 0; pair < 34; pair += 1) {
    if (concealedCounts[pair] < 2) {
      continue;
    }
    const counts = cloneCounts(concealedCounts);
    counts[pair] -= 2;
    const melds = [];
    collectMeldsRecursive(counts, setsNeeded, [], melds);
    for (const m of melds) {
      patterns.push({
        pair,
        concealedMelds: m
      });
    }
  }
  return patterns;
}

function toFixedMeld(meld) {
  if (meld.type === "chi") {
    return { kind: "sequence", tile: meld.tile, open: true, kan: false };
  }
  if (meld.type === "pon") {
    return { kind: "triplet", tile: meld.tile, open: true, kan: false };
  }
  if (meld.type === "minkan") {
    return { kind: "triplet", tile: meld.tile, open: true, kan: true };
  }
  return { kind: "triplet", tile: meld.tile, open: false, kan: true };
}

function candidateWaitTypes(pattern, winTile) {
  const waits = new Set();
  if (pattern.pair === winTile) {
    waits.add("tanki");
  }

  for (const meld of pattern.concealedMelds) {
    if (meld.kind === "triplet" && meld.tile === winTile) {
      waits.add("shanpon");
    }
    if (meld.kind !== "sequence") {
      continue;
    }
    const a = meld.tile;
    const b = meld.tile + 1;
    const c = meld.tile + 2;
    if (winTile !== a && winTile !== b && winTile !== c) {
      continue;
    }
    const rankA = rankOf(a);
    if (winTile === b) {
      waits.add("kanchan");
    } else if (winTile === a && rankA === 7) {
      waits.add("penchan");
    } else if (winTile === c && rankA === 1) {
      waits.add("penchan");
    } else {
      waits.add("ryanmen");
    }
  }

  if (waits.size === 0) {
    waits.add("ryanmen");
  }

  return Array.from(waits);
}

function allTilesFromShape(shape) {
  if (Array.isArray(shape.tiles) && shape.tiles.length > 0) {
    return shape.tiles.slice();
  }
  const out = [];
  for (const meld of shape.melds) {
    if (meld.kind === "sequence") {
      out.push(meld.tile, meld.tile + 1, meld.tile + 2);
    } else if (meld.kan) {
      out.push(meld.tile, meld.tile, meld.tile, meld.tile);
    } else {
      out.push(meld.tile, meld.tile, meld.tile);
    }
  }
  if (Number.isInteger(shape.pair) && shape.pair >= 0) {
    out.push(shape.pair, shape.pair);
  }
  return out;
}

function countDora(totalCounts, indicators) {
  let cnt = 0;
  for (const indicator of indicators) {
    const dora = nextDoraFromIndicator(indicator);
    if (dora >= 0) {
      cnt += totalCounts[dora];
    }
  }
  return cnt;
}

function isValuePair(pairTile, seatWind, roundWind) {
  if (pairTile >= 31 && pairTile <= 33) {
    return true;
  }
  if (pairTile === seatWind) {
    return true;
  }
  if (pairTile === roundWind) {
    return true;
  }
  return false;
}

function calcFu(shape, ctx) {
  if (shape.type === "chiitoi") {
    return {
      fu: 25,
      details: ["七对子固定 25 符"]
    };
  }

  const details = [];
  let fu = 20;
  details.push("副底 20 符");

  const isPinfuShape =
    shape.melds.every((m) => m.kind === "sequence") &&
    !isValuePair(shape.pair, ctx.seatWind, ctx.roundWind) &&
    shape.waitType === "ryanmen";
  const isClosedPinfuShape = ctx.menzen && isPinfuShape;

  if (ctx.tsumo && !isClosedPinfuShape) {
    fu += 2;
    details.push("自摸 +2 符");
  }

  if (!ctx.tsumo && ctx.menzen) {
    fu += 10;
    details.push("门清荣和 +10 符");
  }

  let pairFu = 0;
  if (shape.pair >= 31 && shape.pair <= 33) {
    pairFu += 2;
  }
  if (shape.pair === ctx.roundWind) {
    pairFu += 2;
  }
  if (shape.pair === ctx.seatWind) {
    pairFu += 2;
  }
  if (pairFu > 0) {
    fu += pairFu;
    details.push(`雀头役牌 +${pairFu} 符`);
  }

  for (const meld of shape.melds) {
    if (meld.kind !== "triplet") {
      continue;
    }
    const yao = isTerminalOrHonor(meld.tile);
    let v = 0;
    if (meld.kan && meld.open) {
      v = yao ? 16 : 8;
    } else if (meld.kan && !meld.open) {
      v = yao ? 32 : 16;
    } else if (!meld.kan && meld.open) {
      v = yao ? 4 : 2;
    } else {
      v = yao ? 8 : 4;
    }
    fu += v;
    const text = meld.kan ? "杠子" : "刻子";
    details.push(`${meld.open ? "明" : "暗"}${text} ${tileLabel(meld.tile)} +${v} 符`);
  }

  if (shape.waitType === "tanki" || shape.waitType === "kanchan" || shape.waitType === "penchan") {
    fu += 2;
    details.push("听牌形 +2 符");
  }

  if (ctx.tsumo && isClosedPinfuShape) {
    return {
      fu: 20,
      details: ["平和自摸按 20 符计"]
    };
  }

  if (!ctx.tsumo && !ctx.menzen && fu === 20) {
    fu = 30;
    details.push("副露平和形荣和按 30 符计");
    return { fu, details };
  }

  const rounded = Math.ceil(fu / 10) * 10;
  if (rounded !== fu) {
    details.push(`符数进位至 ${rounded}`);
  }
  return {
    fu: rounded,
    details
  };
}

function detectYaku(shape, ctx) {
  const yaku = [];
  const tiles = allTilesFromShape(shape);
  const closedOnly = !shape.melds.some((m) => m.open);

  if (ctx.riichi) {
    yaku.push({ name: "立直", han: 1 });
  }
  if (ctx.ippatsu && ctx.riichi) {
    yaku.push({ name: "一发", han: 1 });
  }
  if (ctx.tsumo && closedOnly) {
    yaku.push({ name: "门前清自摸和", han: 1 });
  }

  if (tiles.every(isSimple)) {
    yaku.push({ name: "断幺九", han: 1 });
  }

  if (shape.type === "chiitoi") {
    yaku.push({ name: "七对子", han: 2 });
  }

  if (shape.type === "standard") {
    const seqMelds = shape.melds.filter((m) => m.kind === "sequence");
    const tripletMelds = shape.melds.filter((m) => m.kind === "triplet");

    const pinfu =
      closedOnly &&
      seqMelds.length === 4 &&
      !isValuePair(shape.pair, ctx.seatWind, ctx.roundWind) &&
      shape.waitType === "ryanmen";
    if (pinfu) {
      yaku.push({ name: "平和", han: 1 });
    }

    if (closedOnly) {
      const seqCounts = {};
      for (const m of seqMelds) {
        const key = `${suitOf(m.tile)}-${rankOf(m.tile)}`;
        seqCounts[key] = (seqCounts[key] || 0) + 1;
      }
      if (Object.values(seqCounts).some((v) => v >= 2)) {
        yaku.push({ name: "一杯口", han: 1 });
      }
    }

    let yakuhaiHan = 0;
    for (const m of tripletMelds) {
      if (m.tile >= 31 && m.tile <= 33) {
        yakuhaiHan += 1;
      }
      if (m.tile === ctx.roundWind) {
        yakuhaiHan += 1;
      }
      if (m.tile === ctx.seatWind) {
        yakuhaiHan += 1;
      }
    }
    if (yakuhaiHan > 0) {
      yaku.push({ name: "役牌", han: yakuhaiHan });
    }

    if (tripletMelds.length === 4) {
      yaku.push({ name: "对对和", han: 2 });
    }

    const concealedTriplets = tripletMelds.filter((m) => !m.open).length;
    if (concealedTriplets >= 3) {
      yaku.push({ name: "三暗刻", han: 2 });
    }

    const sanshokuMap = {};
    for (const m of seqMelds) {
      const r = rankOf(m.tile);
      const s = suitOf(m.tile);
      sanshokuMap[r] = sanshokuMap[r] || new Set();
      sanshokuMap[r].add(s);
    }
    if (Object.values(sanshokuMap).some((set) => set.size === 3)) {
      yaku.push({ name: "三色同顺", han: closedOnly ? 2 : 1 });
    }

    const ittsuuBySuit = [new Set(), new Set(), new Set()];
    for (const m of seqMelds) {
      const s = suitOf(m.tile);
      const r = rankOf(m.tile);
      if (r === 1 || r === 4 || r === 7) {
        ittsuuBySuit[s].add(r);
      }
    }
    if (ittsuuBySuit.some((set) => set.has(1) && set.has(4) && set.has(7))) {
      yaku.push({ name: "一气通贯", han: closedOnly ? 2 : 1 });
    }

    const allGroups = shape.melds.map((m) => {
      if (m.kind === "sequence") {
        return [m.tile, m.tile + 1, m.tile + 2];
      }
      return [m.tile, m.tile, m.tile];
    });
    allGroups.push([shape.pair, shape.pair]);

    const allContainYao = allGroups.every((g) => g.some(isTerminalOrHonor));
    const allContainTerminal = allGroups.every((g) => g.some((t) => !isHonor(t) && isTerminalOrHonor(t)));

    if (allContainYao) {
      yaku.push({ name: "混全带幺九", han: closedOnly ? 2 : 1 });
    }
    const hasHonor = tiles.some(isHonor);
    if (allContainTerminal && !hasHonor) {
      yaku.push({ name: "纯全带幺九", han: closedOnly ? 3 : 2 });
    }

    let suit = -1;
    let mixed = false;
    let hasHonorTiles = false;
    for (const t of tiles) {
      if (isHonor(t)) {
        hasHonorTiles = true;
        continue;
      }
      const s = suitOf(t);
      if (suit === -1) {
        suit = s;
      } else if (suit !== s) {
        mixed = true;
      }
    }
    if (!mixed && suit !== -1) {
      if (hasHonorTiles) {
        yaku.push({ name: "混一色", han: closedOnly ? 3 : 2 });
      } else {
        yaku.push({ name: "清一色", han: closedOnly ? 6 : 5 });
      }
    }

    if (tripletMelds.length === 4 && closedOnly && ctx.tsumo) {
      yaku.push({ name: "四暗刻", yakuman: 1 });
    }
  }

  return yaku;
}

function calcPoints(han, fu, isDealer, tsumo, yakumanCount) {
  let base;
  let limitName = "";

  if (yakumanCount > 0) {
    base = 8000 * yakumanCount;
    limitName = yakumanCount > 1 ? `${yakumanCount}倍役满` : "役满";
  } else {
    if (han <= 0) {
      return null;
    }

    if (han >= 13) {
      base = 8000;
      limitName = "累计役满";
    } else if (han >= 11) {
      base = 6000;
      limitName = "三倍满";
    } else if (han >= 8) {
      base = 4000;
      limitName = "倍满";
    } else if (han >= 6) {
      base = 3000;
      limitName = "跳满";
    } else {
      base = fu * Math.pow(2, han + 2);
      if (han === 5 || (han === 4 && fu >= 40) || (han === 3 && fu >= 70)) {
        base = 2000;
        limitName = "满贯";
      }
    }
  }

  const ronPoints = ceilTo100(base * (isDealer ? 6 : 4));
  const tsumoPayDealer = ceilTo100(base * 2);
  const tsumoPayNonDealer = ceilTo100(base);

  if (tsumo) {
    if (isDealer) {
      return {
        base,
        limitName,
        total: tsumoPayDealer * 3,
        text: `庄家自摸：每家 ${tsumoPayDealer} 点，共 ${tsumoPayDealer * 3} 点`
      };
    }
    return {
      base,
      limitName,
      total: tsumoPayDealer + tsumoPayNonDealer * 2,
      text: `子家自摸：庄家付 ${tsumoPayDealer}，闲家各付 ${tsumoPayNonDealer}`
    };
  }

  return {
    base,
    limitName,
    total: ronPoints,
    text: `${isDealer ? "庄家" : "子家"}荣和：${ronPoints} 点`
  };
}

function chooseBestResult(candidates) {
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort((a, b) => {
    if (b.score.total !== a.score.total) {
      return b.score.total - a.score.total;
    }
    if (b.han !== a.han) {
      return b.han - a.han;
    }
    return b.fu - a.fu;
  });
  return candidates[0];
}

function calculate(rawInput) {
  const input = normalizeInput(rawInput);
  const validation = validateInput(input);
  if (!validation.ok) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings
    };
  }

  const {
    concealedCounts,
    meldDetails,
    totalCounts,
    menzen,
    warnings
  } = validation;

  const ctx = {
    tsumo: input.tsumo,
    isDealer: input.isDealer,
    seatWind: input.seatWind,
    roundWind: input.roundWind,
    riichi: input.riichi,
    ippatsu: input.ippatsu,
    menzen
  };

  const fixedMelds = meldDetails.map(toFixedMeld);

  const yakumanCandidates = [];
  const kokushi = detectKokushi(totalCounts, meldDetails);
  if (kokushi) {
    yakumanCandidates.push({
      shape: { type: "kokushi", melds: [], pair: -1, waitType: "special" },
      yakuman: kokushi.yakuman,
      yaku: []
    });
  }
  const chuuren = detectChuuren(totalCounts, meldDetails);
  if (chuuren) {
    yakumanCandidates.push({
      shape: { type: "chuuren", melds: [], pair: -1, waitType: "special" },
      yakuman: chuuren.yakuman,
      yaku: []
    });
  }

  const normalCandidates = [];
  const chiitoi = detectChiitoi(concealedCounts, meldDetails);
  if (chiitoi) {
    const chiitoiTiles = [];
    for (let i = 0; i < 34; i += 1) {
      for (let k = 0; k < concealedCounts[i]; k += 1) {
        chiitoiTiles.push(i);
      }
    }
    const shape = {
      type: "chiitoi",
      pair: -1,
      melds: [],
      tiles: chiitoiTiles,
      waitType: "special"
    };
    const yaku = detectYaku(shape, ctx);
    normalCandidates.push({ shape, yaku });
  }

  const setsNeeded = 4 - fixedMelds.length;
  if (setsNeeded >= 0) {
    const patterns = findStandardPatterns(concealedCounts, setsNeeded);
    for (const pattern of patterns) {
      const waits = candidateWaitTypes(pattern, input.winTile);
      for (const waitType of waits) {
        const shape = {
          type: "standard",
          pair: pattern.pair,
          melds: fixedMelds.concat(pattern.concealedMelds),
          waitType
        };
        const yaku = detectYaku(shape, ctx);
        normalCandidates.push({ shape, yaku });
      }
    }
  }

  const doraCount = countDora(totalCounts, input.doraIndicators);
  const uraIndicators = input.riichi ? input.uraDoraIndicators : [];
  const uraCount = countDora(totalCounts, uraIndicators);

  const scored = [];
  for (const c of normalCandidates) {
    const yakuman = c.yaku.filter((y) => y.yakuman);
    if (yakuman.length > 0) {
      const yakumanCount = yakuman.reduce((s, y) => s + y.yakuman, 0);
      const score = calcPoints(0, 0, input.isDealer, input.tsumo, yakumanCount);
      scored.push({
        shape: c.shape,
        yaku: c.yaku,
        yakuman,
        yakumanCount,
        fu: 0,
        fuDetails: [],
        han: 0,
        score
      });
      continue;
    }

    const fuResult = calcFu(c.shape, ctx);
    const baseHan = c.yaku.reduce((sum, y) => sum + (y.han || 0), 0);
    const bonusYaku = [];
    if (doraCount > 0) {
      bonusYaku.push({ name: "宝牌", han: doraCount });
    }
    if (input.redDoraCount > 0) {
      bonusYaku.push({ name: "赤宝", han: input.redDoraCount });
    }
    if (uraCount > 0) {
      bonusYaku.push({ name: "里宝", han: uraCount });
    }

    const han = baseHan + doraCount + input.redDoraCount + uraCount;
    if (han <= 0) {
      continue;
    }

    const score = calcPoints(han, fuResult.fu, input.isDealer, input.tsumo, 0);
    scored.push({
      shape: c.shape,
      yaku: c.yaku.concat(bonusYaku),
      yakuman: [],
      yakumanCount: 0,
      fu: fuResult.fu,
      fuDetails: fuResult.details,
      han,
      score
    });
  }

  for (const y of yakumanCandidates) {
    const yakumanCount = y.yakuman.reduce((s, x) => s + x.value, 0);
    const score = calcPoints(0, 0, input.isDealer, input.tsumo, yakumanCount);
    scored.push({
      shape: y.shape,
      yaku: y.yakuman.map((x) => ({ name: x.name, yakuman: x.value })),
      yakuman: y.yakuman,
      yakumanCount,
      fu: 0,
      fuDetails: ["役满牌型不计符"],
      han: 0,
      score
    });
  }

  const best = chooseBestResult(scored);
  if (!best) {
    return {
      ok: false,
      errors: ["未能构成有效和牌，或未满足任一役种（无役）。"],
      warnings
    };
  }

  return {
    ok: true,
    warnings,
    result: {
      yaku: best.yaku,
      totalHan: best.han,
      totalFu: best.fu,
      fuDetails: best.fuDetails,
      score: best.score,
      waitType: best.shape.waitType,
      shapeType: best.shape.type
    }
  };
}

module.exports = {
  HISTORY_LIMIT,
  calculate
};

  }
  };

  function requireModule(id) {
    if (moduleCache[id]) {
      return moduleCache[id].exports;
    }
    const definition = moduleDefinitions[id];
    if (!definition) {
      throw new Error("Unknown module: " + id);
    }
    const module = { exports: {} };
    moduleCache[id] = module;
    definition(module, module.exports, requireModule);
    return module.exports;
  }

  global.RiichiEngine = requireModule("./index");
})(window);
