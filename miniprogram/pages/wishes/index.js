const { getWeeklyCandidates } = require('../../utils/state');
const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    empty: false,
    loading: false,
    weeklyCandidates: [],
    wishes: [],
  },

  async onShow() {
    if (guardPrivateSpace() || this.data.loading) {
      return;
    }
    this.wishService = getApp().wishService;
    this.setData({ loading: true });
    try {
      const wishes = await this.wishService.list();
      this.setData({ wishes });
      this.refreshCandidate();
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '愿望池没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  refreshCandidate() {
    this.setData({
      empty: this.data.wishes.length === 0,
      weeklyCandidates: getWeeklyCandidates(this.data.wishes),
    });
  },

  async handleDoToday(event) {
    const wishId = event.currentTarget && event.currentTarget.dataset.id;
    const wish =
      (event.detail && event.detail.wish) ||
      this.data.wishes.find((item) => item.id === wishId);
    if (!wish || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await this.wishService.startToday(wish.id);
      wx.navigateTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '先完成今天的小事' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleAddWish() {
    wx.navigateTo({ url: '/pages/add-wish/index' });
  },

  handlePickWish() {
    wx.navigateTo({ url: '/pages/pick-wish/index' });
  },

  handleSelectWish(event) {
    const wishId =
      (event.detail && event.detail.wish && event.detail.wish.id) ||
      (event.currentTarget && event.currentTarget.dataset.id);
    if (wishId) {
      wx.navigateTo({ url: `/pages/wish-detail/index?id=${wishId}` });
    }
  },
});
