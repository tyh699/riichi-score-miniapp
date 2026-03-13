const { calculate } = require("../utils/riichi-engine/index");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function runCase(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

runCase("平和断幺九基本和牌", () => {
  const out = calculate({
    concealedTiles: [0, 1, 2, 3, 4, 5, 10, 11, 12, 21, 22, 23, 13, 13],
    melds: [],
    winTile: 12,
    tsumo: false,
    isDealer: false,
    roundWind: 27,
    seatWind: 28,
    riichi: true,
    ippatsu: false,
    doraIndicators: [],
    uraDoraIndicators: [],
    redDoraCount: 0
  });
  assert(out.ok, "应可和牌");
  assert(out.result.totalHan >= 2, "应至少有立直+平和/断幺九中的两番");
});

runCase("七对子识别", () => {
  const out = calculate({
    concealedTiles: [0, 0, 1, 1, 9, 9, 10, 10, 18, 18, 19, 19, 27, 27],
    melds: [],
    winTile: 27,
    tsumo: false,
    isDealer: false,
    roundWind: 27,
    seatWind: 28,
    riichi: false,
    ippatsu: false,
    doraIndicators: [],
    uraDoraIndicators: [],
    redDoraCount: 0
  });
  assert(out.ok, "七对子应可和牌");
  assert(out.result.totalFu === 25, "七对子应为25符");
});

runCase("国士无双识别", () => {
  const out = calculate({
    concealedTiles: [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 33],
    melds: [],
    winTile: 33,
    tsumo: true,
    isDealer: false,
    roundWind: 27,
    seatWind: 27,
    riichi: false,
    ippatsu: false,
    doraIndicators: [],
    uraDoraIndicators: [],
    redDoraCount: 0
  });
  assert(out.ok, "国士应可和牌");
  const hasKokushi = out.result.yaku.some((y) => y.name === "国士无双");
  assert(hasKokushi, "应识别国士无双");
});

runCase("无役失败", () => {
  const out = calculate({
    concealedTiles: [0, 1, 2, 3, 4, 5, 6, 7],
    melds: [
      { type: "chi", tile: 9 },
      { type: "chi", tile: 18 }
    ],
    winTile: 7,
    tsumo: false,
    isDealer: false,
    roundWind: 27,
    seatWind: 28,
    riichi: false,
    ippatsu: false,
    doraIndicators: [],
    uraDoraIndicators: [],
    redDoraCount: 0
  });
  assert(!out.ok, "无役应失败");
});

runCase("宝牌加番", () => {
  const out = calculate({
    concealedTiles: [0, 1, 2, 3, 4, 5, 10, 11, 12, 21, 22, 23, 13, 13],
    melds: [],
    winTile: 12,
    tsumo: false,
    isDealer: false,
    roundWind: 27,
    seatWind: 28,
    riichi: true,
    ippatsu: false,
    doraIndicators: [12],
    uraDoraIndicators: [],
    redDoraCount: 1
  });
  assert(out.ok, "应可和牌");
  const names = out.result.yaku.map((y) => y.name);
  assert(names.includes("宝牌"), "应统计宝牌");
  assert(names.includes("赤宝"), "应统计赤宝");
});

runCase("赤宝需要对应的五牌实际存在", () => {
  const out = calculate({
    concealedTiles: [0, 1, 2, 3, 3, 3, 10, 11, 12, 21, 22, 23, 13, 13],
    melds: [],
    winTile: 12,
    tsumo: false,
    isDealer: false,
    roundWind: 27,
    seatWind: 28,
    riichi: true,
    ippatsu: false,
    doraIndicators: [],
    uraDoraIndicators: [],
    redDoraTiles: [4]
  });
  assert(!out.ok, "没有 5m 时不应允许标记 5m 赤宝");
  assert(out.errors.some((msg) => msg.includes("赤宝")), "应提示赤宝录入错误");
});

runCase("副露平和形自摸应计 30 符", () => {
  const out = calculate({
    concealedTiles: [1, 2, 2, 3, 3, 4, 14, 14],
    melds: [
      { type: "chi", tile: 10 },
      { type: "chi", tile: 19 }
    ],
    winTile: 4,
    tsumo: true,
    isDealer: false,
    roundWind: 27,
    seatWind: 28,
    riichi: false,
    ippatsu: false,
    doraIndicators: [],
    uraDoraIndicators: [],
    redDoraCount: 0
  });
  assert(out.ok, "应可和牌");
  assert(out.result.totalFu === 30, "副露平和形自摸应为 30 符");
});

if (process.exitCode) {
  process.exit(process.exitCode);
}
