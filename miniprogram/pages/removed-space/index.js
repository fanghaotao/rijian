Page({
  onLoad() {
    this.spaceService = getApp().spaceService;
  },

  handleCreate() {
    this.spaceService.clearSession();
    wx.reLaunch({ url: '/pages/welcome/index?new=1' });
  },
});
