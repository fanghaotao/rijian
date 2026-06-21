const { createBindingService, getCloudErrorMessage } = require('../../utils/binding-service');

Page({
  data: {
    mode: '同城但忙碌',
    myName: '',
    partnerName: '',
    pendingSpaceId: '',
    submitting: false,
  },

  onLoad() {
    const app = getApp();
    const session = app.readCloudSession();
    this.bindingService = createBindingService(app);
    this.setData({
      myName: (session.user && session.user.nickName) || '',
    });
  },

  handleInput(event) {
    this.setData({
      [event.currentTarget.dataset.field]: event.detail.value,
    });
  },

  handleMode(event) {
    this.setData({
      mode: event.currentTarget.dataset.mode,
    });
  },

  handleNicknameReview(event) {
    const result = event.detail || {};
    if (result.pass === false && !result.timeout) {
      wx.showToast({
        icon: 'none',
        title: '这个昵称未通过审核，也可以手动填写称呼',
      });
    }
  },

  async handleNext() {
    if (this.data.submitting) {
      return;
    }

    const myName = this.data.myName.trim();
    const partnerName = this.data.partnerName.trim();
    if (!myName || !partnerName) {
      wx.showToast({
        icon: 'none',
        title: '先写下你们怎么称呼彼此',
      });
      return;
    }

    this.setData({ submitting: true });
    try {
      const result = await this.bindingService.createSpaceInvitation({
        myName,
        mode: this.data.mode,
        names: `${myName} 和 ${partnerName}`,
        note: '这是只属于你们两个人的小空间。',
        partnerName,
        spaceId: this.data.pendingSpaceId,
      });
      const query = [
        `spaceId=${encodeURIComponent(result.space._id)}`,
        `code=${encodeURIComponent(result.invitation.code)}`,
        `myName=${encodeURIComponent(myName)}`,
        `partnerName=${encodeURIComponent(partnerName)}`,
        `mode=${encodeURIComponent(this.data.mode)}`,
      ].join('&');
      wx.navigateTo({
        url: `/pages/invite/index?${query}`,
      });
    } catch (error) {
      if (error && error.spaceId) {
        this.setData({ pendingSpaceId: error.spaceId });
      }
      wx.showToast({
        icon: 'none',
        title: getCloudErrorMessage(error),
      });
    } finally {
      this.setData({ submitting: false });
    }
  },
});
