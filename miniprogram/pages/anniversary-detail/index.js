const { guardPrivateSpace } = require('../../utils/guards');
const { findAnniversaryPlan } = require('../../utils/anniversary-service');

Page({
  data: {
    anniversary: null,
    currentPlan: null,
    latestMemory: null,
    loading: false,
    planYear: '',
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
      const planYear = String(new Date().getFullYear());
      const currentPlan = findAnniversaryPlan(result.plans, planYear);
      this.setData({
        anniversary: result.anniversary,
        currentPlan,
        latestMemory: result.anniversary.memories[0] || null,
        planYear,
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '纪念日没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  onPullDownRefresh() {
    if (this.previewCover()) {
      wx.stopPullDownRefresh();
      return;
    }
    this.loadDetail().finally(() => wx.stopPullDownRefresh());
  },

  previewCover() {
    const url = this.data.anniversary && this.data.anniversary.coverPreviewUrl;
    if (!url) {
      return false;
    }
    wx.previewImage({
      current: url,
      urls: [url],
    });
    return true;
  },

  handlePreviewCover() {
    this.previewCover();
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
    if (this.data.currentPlan) {
      wx.navigateTo({
        url: `/pages/wish-detail/index?id=${this.data.currentPlan.id}`,
      });
      return;
    }
    const anniversary = this.data.anniversary;
    const title = encodeURIComponent(`庆祝${anniversary.title}`);
    wx.navigateTo({
      url: `/pages/add-wish/index?anniversaryId=${anniversary.id}&anniversaryYear=${this.data.planYear}&title=${title}`,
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

  handleOpenMemories() {
    wx.navigateTo({
      url: `/pages/anniversary-memories/index?id=${this.anniversaryId}`,
    });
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
