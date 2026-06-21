const { createBindingService, getCloudErrorMessage } = require('../../utils/binding-service');
const { getCloudSpaceRedirect } = require('../../utils/cloud-session');

Page({
  data: {
    loading: false,
  },

  onLoad(query) {
    this.bindingService = createBindingService(getApp());
    this.startOver = query.new === '1';
  },

  async onShow() {
    if (this.data.loading) {
      return;
    }

    this.setData({ loading: true });
    try {
      const session = await this.bindingService.bootstrap();
      const redirectUrl = getCloudSpaceRedirect(session);
      if (this.startOver && session.status === 'closed') {
        return;
      }
      if (redirectUrl === '') {
        wx.switchTab({ url: '/pages/today/index' });
        return;
      }
      if (redirectUrl && redirectUrl !== '/pages/welcome/index') {
        wx.redirectTo({ url: redirectUrl });
      }
    } catch (error) {
      wx.showToast({
        icon: 'none',
        title: getCloudErrorMessage(error),
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleCreate() {
    if (this.data.loading) {
      return;
    }
    wx.navigateTo({
      url: '/pages/create-space/index',
    });
  },

  handleAcceptDemo() {
    if (this.data.loading) {
      return;
    }
    wx.showToast({
      icon: 'none',
      title: '请从 TA 发来的微信邀请卡片进入',
    });
  },
});
