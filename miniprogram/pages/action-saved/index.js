const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    record: null,
  },

  onLoad(query) {
    this.recordId = query.id;
    this.todayService = getApp().todayService;
  },

  async onShow() {
    if (guardPrivateSpace()) {
      return;
    }
    try {
      const record = await this.todayService.getRecord(this.recordId);
      this.setData({ record });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '记录没有加载成功' });
    }
  },

  handleToday() {
    wx.switchTab({ url: '/pages/today/index' });
  },

  handleTimeline() {
    wx.switchTab({ url: '/pages/timeline/index' });
  },
});
