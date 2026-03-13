const { getHistory, clearHistory } = require("../../utils/history");

function formatTime(ts) {
  const d = new Date(ts);
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

Page({
  data: {
    list: []
  },

  onShow() {
    const list = getHistory().map((item) => ({
      ...item,
      createdAtText: formatTime(item.createdAt)
    }));
    this.setData({ list });
  },

  onSelect(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const record = this.data.list[idx];
    if (!record) {
      return;
    }
    const app = getApp();
    app.globalData.selectedHistoryRecord = record;
    wx.navigateBack();
  },

  onClear() {
    wx.showModal({
      title: "确认清空",
      content: "将删除全部历史记录，是否继续？",
      success: (res) => {
        if (!res.confirm) {
          return;
        }
        clearHistory();
        this.setData({ list: [] });
      }
    });
  }
});
