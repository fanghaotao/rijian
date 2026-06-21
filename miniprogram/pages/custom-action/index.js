const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    categories: ['陪伴', '约会', '美食', '生活', '半异地', '表达', '关系'],
    category: '陪伴',
    hint: '',
    submitting: false,
    title: '',
  },

  onLoad() {
    this.todayService = getApp().todayService;
  },

  onShow() {
    guardPrivateSpace();
  },

  handleTitle(event) {
    this.setData({ title: event.detail.value });
  },

  handleHint(event) {
    this.setData({ hint: event.detail.value });
  },

  handleCategory(event) {
    this.setData({ category: event.currentTarget.dataset.category });
  },

  async handleSubmit() {
    const title = this.data.title.trim();
    if (!title) {
      wx.showToast({ icon: 'none', title: '先写下想一起做的小事' });
      return;
    }
    if (this.data.submitting) {
      return;
    }

    this.setData({ submitting: true });
    try {
      await this.todayService.accept({
        category: this.data.category,
        hint: this.data.hint.trim() || '这是你们自己定下的一件小事。',
        id: `custom-${Date.now()}`,
        source: 'custom',
        tags: ['自定义', this.data.category],
        title,
      });
      wx.redirectTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '这件小事暂时没有开始成功' });
    } finally {
      this.setData({ submitting: false });
    }
  },
});
