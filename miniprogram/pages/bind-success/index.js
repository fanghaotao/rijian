Page({
  handleToday() {
    wx.switchTab({
      url: '/pages/today/index',
    });
  },

  handleWishes() {
    wx.switchTab({
      url: '/pages/wishes/index',
    });
  },
});
