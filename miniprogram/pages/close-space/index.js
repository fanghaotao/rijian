const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    checked: false,
    submitting: false,
  },

  onShow() {
    guardPrivateSpace();
    this.spaceService = getApp().spaceService;
  },

  handleCheck(event) {
    this.setData({ checked: event.detail.value.length > 0 });
  },

  async handleClose() {
    if (!this.data.checked || this.data.submitting) {
      wx.showToast({ icon: 'none', title: '请先确认已了解影响' });
      return;
    }
    this.setData({ submitting: true });
    try {
      await this.spaceService.close();
      wx.redirectTo({ url: '/pages/removed-space/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '空间没有关闭成功' });
    } finally {
      this.setData({ submitting: false });
    }
  },
});
