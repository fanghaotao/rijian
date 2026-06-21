const { isWishActionable, pickWishCandidate } = require('../../utils/state');
const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    candidate: null,
    loading: false,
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
      this.setData({ candidate: pickWishCandidate(wishes), wishes });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '愿望没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleChangeCandidate() {
    const active = this.data.wishes.filter(isWishActionable);
    if (!active.length || !this.data.candidate) {
      return;
    }
    const currentIndex = active.findIndex((wish) => wish.id === this.data.candidate.id);
    this.setData({ candidate: active[(currentIndex + 1) % active.length] });
  },

  async handleDoToday(event) {
    const wish = (event.detail && event.detail.wish) || this.data.candidate;
    if (!wish || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await this.wishService.startToday(wish.id);
      wx.redirectTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '先完成今天的小事' });
    } finally {
      this.setData({ loading: false });
    }
  },

  async handleSetWeeklyCandidate() {
    if (!this.data.candidate || this.data.candidate.isWeeklyCandidate || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      const wish = await this.wishService.setWeeklyCandidate(this.data.candidate.id, true);
      this.setData({
        candidate: wish,
        wishes: this.data.wishes.map((item) => (item.id === wish.id ? wish : item)),
      });
      wx.showToast({ icon: 'none', title: '已经放到本周候选' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '本周候选没有更新成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleAddWish() {
    wx.navigateTo({ url: '/pages/add-wish/index' });
  },
});
