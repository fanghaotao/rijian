const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    anniversaryId: '',
    anniversaryYear: '',
    category: '想一起做',
    description: '',
    submitting: false,
    title: '',
  },

  onLoad(query) {
    this.setData({
      anniversaryId: query.anniversaryId || '',
      anniversaryYear: query.anniversaryYear || '',
      title: query.title ? decodeURIComponent(query.title) : '',
    });
  },

  onShow() {
    guardPrivateSpace();
    this.wishService = getApp().wishService;
  },

  handleInput(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },

  handleCategory(event) {
    this.setData({ category: event.currentTarget.dataset.category });
  },

  async handleSave() {
    const title = this.data.title.trim();
    if (!title || this.data.submitting) {
      wx.showToast({ icon: 'none', title: '先写一个愿望' });
      return;
    }
    const categoryIcon = { 想一起做: '做', 想去: '去', 想吃: '吃' };
    this.setData({ submitting: true });
    try {
      const wish = await this.wishService.create({
        anniversaryId: this.data.anniversaryId,
        anniversaryYear: this.data.anniversaryYear,
        category: this.data.category,
        description: this.data.description || '先放在这里，合适的时候再一起做。',
        iconText: categoryIcon[this.data.category] || '愿',
        isWeeklyCandidate: false,
        title,
      });
      wx.redirectTo({ url: `/pages/wish-detail/index?id=${wish.id}` });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '愿望没有保存成功' });
    } finally {
      this.setData({ submitting: false });
    }
  },
});
