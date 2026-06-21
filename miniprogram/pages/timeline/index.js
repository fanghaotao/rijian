const { groupTimelineRecords } = require('../../utils/state');
const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    empty: false,
    groups: [],
    loading: false,
    pendingRecord: null,
  },

  async onShow() {
    if (guardPrivateSpace() || this.data.loading) {
      return;
    }
    this.timelineService = getApp().timelineService;
    this.setData({ loading: true });
    try {
      const data = await this.timelineService.list();
      this.setData({
        empty: data.records.length === 0 && !data.pendingRecord,
        groups: groupTimelineRecords(data.records),
        pendingRecord: data.pendingRecord,
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '时间线没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleRespond() {
    wx.navigateTo({ url: `/pages/respond/index?id=${this.data.pendingRecord.id}` });
  },

  handleOpenRecord(event) {
    wx.navigateTo({ url: `/pages/timeline-detail/index?id=${event.detail.record.id}` });
  },
});
