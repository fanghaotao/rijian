const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    anniversary: null,
    loading: false,
    plans: [],
  },

  onLoad(query) {
    this.anniversaryId = query.id;
    this.anniversaryService = getApp().anniversaryService;
  },

  async onShow() {
    if (guardPrivateSpace() || !this.anniversaryId || this.data.loading) {
      return;
    }
    await this.loadDetail();
  },

  async loadDetail() {
    this.setData({ loading: true });
    try {
      const result = await this.anniversaryService.get(this.anniversaryId);
      this.setData({
        anniversary: result.anniversary,
        plans: result.plans,
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '纪念日没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleEdit() {
    wx.navigateTo({ url: `/pages/important-day-edit/index?id=${this.anniversaryId}` });
  },

  async handleFeatured() {
    if (!this.data.anniversary || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      const anniversary = await this.anniversaryService.setFeatured(
        this.anniversaryId,
        !this.data.anniversary.isFeatured,
      );
      this.setData({ anniversary });
      wx.showToast({
        icon: 'none',
        title: anniversary.isFeatured ? '已经展示在首页' : '已经取消首页展示',
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '首页展示没有更新成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handlePlan() {
    const anniversary = this.data.anniversary;
    const title = encodeURIComponent(`庆祝${anniversary.title}`);
    const year = String(anniversary.nextDateText || '').slice(0, 4);
    wx.navigateTo({
      url: `/pages/add-wish/index?anniversaryId=${anniversary.id}&anniversaryYear=${year}&title=${title}`,
    });
  },

  handleOpenPlan(event) {
    wx.navigateTo({ url: `/pages/wish-detail/index?id=${event.currentTarget.dataset.id}` });
  },

  handleOpenMemory(event) {
    wx.navigateTo({
      url: `/pages/timeline-detail/index?id=${event.currentTarget.dataset.id}`,
    });
  },

  async handleStartMemory() {
    if (this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await getApp().todayService.startFromAnniversary(this.anniversaryId);
      wx.navigateTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '先完成今天的小行动' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleArchive() {
    wx.showModal({
      cancelText: '继续保留',
      confirmColor: '#c65f54',
      confirmText: '移出纪念墙',
      content: '时间线中的共同回忆会继续保留，只是不再展示这个纪念日。',
      title: '移出纪念墙？',
      success: async (result) => {
        if (!result.confirm) {
          return;
        }
        try {
          await this.anniversaryService.archive(this.anniversaryId);
          wx.navigateBack();
        } catch (error) {
          wx.showToast({ icon: 'none', title: error.message || '暂时无法移出纪念墙' });
        }
      },
    });
  },
});
