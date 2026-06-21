const { resolveTodayViewModel } = require('../../utils/state');
const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    dailyAction: {},
    homeAnniversary: null,
    loading: false,
    pendingRecord: null,
    recentRecord: null,
    todayState: '',
    view: {},
    waitingRecord: null,
  },

  async onShow() {
    if (guardPrivateSpace() || this.data.loading) {
      return;
    }
    this.todayService = getApp().todayService;
    this.anniversaryService = getApp().anniversaryService;
    this.setData({ loading: true });
    try {
      const [data, anniversaryResult] = await Promise.all([
        this.todayService.load(),
        this.anniversaryService.list(),
      ]);
      this.setData({
        dailyAction: data.dailyAction,
        homeAnniversary: anniversaryResult.homeAnniversary,
        pendingRecord: data.pendingRecord,
        recentRecord: data.recentRecord,
        todayState: data.todayState,
        waitingRecord: data.waitingRecord,
      });
      this.refreshView();
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '今天暂时没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  refreshView() {
    this.setData({
      view: resolveTodayViewModel({
        dailyAction: this.data.dailyAction,
        pendingRecord: this.data.pendingRecord,
        todayState: this.data.todayState,
      }),
    });
  },

  handleAccept() {
    wx.navigateTo({ url: '/pages/action-detail/index' });
  },

  handleComplete() {
    wx.navigateTo({ url: '/pages/action-complete/index' });
  },

  async handleSeen() {
    if (!this.data.pendingRecord || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await this.todayService.respond(this.data.pendingRecord.id, {
        media: [],
        mood: '被看见',
        responseText: '我看见了',
      });
      this.setData({ loading: false });
      await this.onShow();
      return;
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '回应没有成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleReplenish() {
    if (this.data.view.kind === 'waiting_partner') {
      const id = this.data.waitingRecord ? this.data.waitingRecord.id : '';
      wx.navigateTo({ url: `/pages/action-complete/index?mode=append&id=${id}` });
      return;
    }
    const id = this.data.pendingRecord ? this.data.pendingRecord.id : '';
    wx.navigateTo({ url: `/pages/respond/index?id=${id}` });
  },

  async handleChange() {
    if (this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      const state = await this.todayService.change(this.data.dailyAction);
      this.setData({
        dailyAction: state.dailyAction,
        todayState: state.status,
      });
      this.refreshView();
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '暂时换不了任务' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handlePickWish() {
    wx.navigateTo({ url: '/pages/pick-wish/index' });
  },

  handleCustomAction() {
    wx.navigateTo({ url: '/pages/custom-action/index' });
  },

  handleOpenRecord(event) {
    const record = event.detail && event.detail.record ? event.detail.record : this.data.recentRecord;
    if (!record) {
      wx.switchTab({ url: '/pages/timeline/index' });
      return;
    }
    wx.navigateTo({ url: `/pages/timeline-detail/index?id=${record.id}` });
  },

  handleAddWish() {
    wx.navigateTo({ url: '/pages/add-wish/index' });
  },

  handleOpenAnniversary(event) {
    const anniversary = event.detail.anniversary;
    if (anniversary && anniversary.id) {
      wx.navigateTo({ url: `/pages/anniversary-detail/index?id=${anniversary.id}` });
    }
  },

  async handleStartAnniversary(event) {
    const anniversary = event.detail.anniversary;
    if (!anniversary || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await this.todayService.startFromAnniversary(anniversary.id);
      wx.navigateTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '先完成今天的小行动' });
    } finally {
      this.setData({ loading: false });
    }
  },
});
