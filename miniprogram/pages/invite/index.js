Page({
  data: {
    code: '',
    mode: '',
    myName: '',
    partnerName: '',
    spaceId: '',
  },

  onLoad(query) {
    this.notificationService = getApp().notificationService;
    this.notificationService.getStatus().catch(() => null);
    this.setData({
      code: decodeURIComponent(query.code || '').trim().toUpperCase(),
      mode: decodeURIComponent(query.mode || '同城但忙碌'),
      myName: decodeURIComponent(query.myName || '我'),
      partnerName: decodeURIComponent(query.partnerName || 'TA'),
      spaceId: decodeURIComponent(query.spaceId || ''),
    });
  },

  onShareAppMessage() {
    return {
      path: `/pages/accept-invite/index?code=${encodeURIComponent(this.data.code)}`,
      title: `${this.data.myName} 邀请你打开一个小空间`,
    };
  },

  async handleSent() {
    if (!this.data.spaceId) {
      wx.showToast({
        icon: 'none',
        title: '空间信息还没有准备好',
      });
      return;
    }
    try {
      await this.notificationService.request(['partner_joined']);
    } catch (error) {
      // 用户拒绝不影响邀请流程。
    }
    wx.navigateTo({
      url: `/pages/waiting/index?spaceId=${encodeURIComponent(this.data.spaceId)}`,
    });
  },
});
