const { createBindingService, getCloudErrorMessage } = require('../../utils/binding-service');

Page({
  data: {
    code: '',
    submitting: false,
  },

  onLoad(query) {
    this.bindingService = createBindingService(getApp());
    this.setData({
      code: decodeURIComponent(query.code || '').trim().toUpperCase(),
    });
  },

  async handleAccept() {
    if (!this.data.code || this.data.submitting) {
      wx.showToast({
        icon: 'none',
        title: '这份邀请缺少有效信息',
      });
      return;
    }

    this.setData({ submitting: true });
    try {
      await this.bindingService.acceptInvitation(this.data.code);
      wx.redirectTo({
        url: '/pages/bind-success/index',
      });
    } catch (error) {
      wx.showToast({
        icon: 'none',
        title: getCloudErrorMessage(error),
      });
    } finally {
      this.setData({ submitting: false });
    }
  },

  handleLater() {
    wx.reLaunch({
      url: '/pages/welcome/index',
    });
  },
});
