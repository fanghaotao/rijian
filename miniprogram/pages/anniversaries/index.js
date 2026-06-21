const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    anniversaries: [],
    loading: false,
  },

  async onShow() {
    if (guardPrivateSpace() || this.data.loading) {
      return;
    }
    this.anniversaryService = getApp().anniversaryService;
    this.setData({ loading: true });
    try {
      const result = await this.anniversaryService.list();
      this.setData({ anniversaries: result.anniversaries });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '纪念墙没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleAdd() {
    wx.navigateTo({ url: '/pages/important-day-edit/index' });
  },

  handleOpen(event) {
    const anniversary = event.detail.anniversary;
    if (anniversary && anniversary.id) {
      wx.navigateTo({ url: `/pages/anniversary-detail/index?id=${anniversary.id}` });
    }
  },

  async handleStart(event) {
    const anniversary = event.detail.anniversary;
    if (!anniversary || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await getApp().todayService.startFromAnniversary(anniversary.id);
      wx.navigateTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '先完成今天的小行动' });
    } finally {
      this.setData({ loading: false });
    }
  },

  async handleFeatured(event) {
    const anniversary = event.detail.anniversary;
    if (!anniversary || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await this.anniversaryService.setFeatured(
        anniversary.id,
        !anniversary.isFeatured,
      );
      const result = await this.anniversaryService.list();
      this.setData({ anniversaries: result.anniversaries });
      wx.showToast({
        icon: 'none',
        title: anniversary.isFeatured ? '已经取消置顶' : '已经置顶',
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '置顶状态没有更新成功' });
    } finally {
      this.setData({ loading: false });
    }
  },
});
