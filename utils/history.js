const STORAGE_KEY = "riichi_calc_history_v1";
const DEFAULT_LIMIT = 50;

function getHistory(limit = DEFAULT_LIMIT) {
  const list = wx.getStorageSync(STORAGE_KEY) || [];
  if (!Array.isArray(list)) {
    return [];
  }
  return list.slice(0, limit);
}

function addHistory(record, limit = DEFAULT_LIMIT) {
  const list = getHistory(limit);
  const next = [{
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    ...record
  }].concat(list).slice(0, limit);
  wx.setStorageSync(STORAGE_KEY, next);
  return next;
}

function clearHistory() {
  wx.removeStorageSync(STORAGE_KEY);
}

module.exports = {
  STORAGE_KEY,
  getHistory,
  addHistory,
  clearHistory
};
