const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    action: {},
    submitting: false,
  },

  async onShow() {
    if (guardPrivateSpace()) {
      return;
    }
    this.todayService = getApp().todayService;
    try {
      const data = await this.todayService.load();
      this.setData({ action: data.dailyAction });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '任务没有加载成功' });
    }
  },

  async handleAccept() {
    if (this.data.submitting) {
      return;
    }
    this.setData({ submitting: true });
    try {
      await this.todayService.accept(this.data.action);
      wx.redirectTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '暂时无法接受任务' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  async handleChange() {
    if (this.data.submitting) {
      return;
    }
    this.setData({ submitting: true });
    try {
      await this.todayService.change(this.data.action);
      wx.navigateBack();
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '暂时换不了任务' });
    } finally {
      this.setData({ submitting: false });
    }
  },
});
