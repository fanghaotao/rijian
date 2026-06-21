const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    homeAnniversary: null,
    loading: false,
    recentRecord: null,
    settings: [
      { title: '隐私与数据', desc: '谁可见、谁可改、关闭后怎样' },
      { title: '提醒设置', desc: '今日提醒和待回应提醒各自独立' },
      { danger: true, title: '关闭这个小空间', desc: '冷静说明影响，不做情绪挽留' },
    ],
    space: null,
  },

  async onShow() {
    if (guardPrivateSpace() || this.data.loading) {
      return;
    }
    const app = getApp();
    this.spaceService = app.spaceService;
    this.anniversaryService = app.anniversaryService;
    this.timelineService = app.timelineService;
    this.setData({ loading: true });
    try {
      const [anniversaryResult, timeline] = await Promise.all([
        this.anniversaryService.list(),
        this.timelineService.list(),
      ]);
      this.setData({
        homeAnniversary: anniversaryResult.homeAnniversary,
        recentRecord: timeline.records[0] || null,
        space: this.spaceService.readSpace(),
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '我们的小空间没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleSetting(event) {
    const routes = {
      '关闭这个小空间': '/pages/close-space/index',
      '提醒设置': '/pages/reminder-settings/index',
      '隐私与数据': '/pages/privacy-data/index',
    };
    const url = routes[event.detail.title];
    if (url) {
      wx.navigateTo({ url });
    }
  },

  handleOpenAnniversaries() {
    wx.navigateTo({ url: '/pages/anniversaries/index' });
  },

  handleOpenAnniversary(event) {
    const anniversary =
      event.detail && event.detail.anniversary
        ? event.detail.anniversary
        : this.data.homeAnniversary;
    if (anniversary && anniversary.id) {
      wx.navigateTo({ url: `/pages/anniversary-detail/index?id=${anniversary.id}` });
      return;
    }
    this.handleOpenAnniversaries();
  },

  handleOpenRecord() {
    if (!this.data.recentRecord) {
      wx.switchTab({ url: '/pages/timeline/index' });
      return;
    }
    wx.navigateTo({ url: `/pages/timeline-detail/index?id=${this.data.recentRecord.id}` });
  },
});
