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
