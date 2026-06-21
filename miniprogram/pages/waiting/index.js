const { createBindingService, getCloudErrorMessage } = require('../../utils/binding-service');

Page({
  data: {
    checking: false,
    spaceId: '',
  },

  onLoad(query) {
    this.bindingService = createBindingService(getApp());
    this.setData({
      spaceId: decodeURIComponent(query.spaceId || ''),
    });
  },

  async handleDone() {
    if (this.data.checking) {
      return;
    }

    this.setData({ checking: true });
    try {
      const session = await this.bindingService.bootstrap();
      if (session.space && session.space.status === 'active') {
        wx.redirectTo({
          url: '/pages/bind-success/index',
        });
        return;
      }
      wx.showToast({
        icon: 'none',
        title: 'TA 还没有接受邀请',
      });
    } catch (error) {
      wx.showToast({
        icon: 'none',
        title: getCloudErrorMessage(error),
      });
    } finally {
      this.setData({ checking: false });
    }
  },

  handleBack() {
    wx.navigateBack();
  },
});
