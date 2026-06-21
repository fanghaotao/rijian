const { appendSelectedMedia } = require('../../utils/state');
const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    action: {},
    media: [],
    mediaLimitRemaining: 3,
    mode: 'create',
    mood: '轻松',
    moods: ['轻松', '开心', '想念', '有点累'],
    note: '',
    recordId: '',
    submitting: false,
  },

  onLoad(query) {
    this.setData({
      mode: query.mode === 'append' ? 'append' : 'create',
      recordId: query.id || '',
    });
  },

  async onShow() {
    if (guardPrivateSpace()) {
      return;
    }
    this.todayService = getApp().todayService;
    this.notificationService = getApp().notificationService;
    try {
      const [data] = await Promise.all([
        this.todayService.load(),
        this.notificationService.getStatus().catch(() => null),
      ]);
      this.setData({
        action: data.dailyAction,
        recordId: this.data.recordId || (data.waitingRecord && data.waitingRecord.id) || '',
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '任务没有加载成功' });
    }
  },

  handleMood(event) {
    this.setData({ mood: event.currentTarget.dataset.mood });
  },

  handleInput(event) {
    this.setData({ note: event.detail.value });
  },

  handleChooseMedia() {
    if (this.data.mediaLimitRemaining <= 0) {
      wx.showToast({ icon: 'none', title: '最多上传 3 张' });
      return;
    }
    wx.chooseMedia({
      count: this.data.mediaLimitRemaining,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const next = appendSelectedMedia(this.data.media, res.tempFiles || [], 3);
        this.setData({ media: next.media, mediaLimitRemaining: next.remaining });
      },
    });
  },

  handlePreviewMedia(event) {
    const urls = this.data.media.map((item) => item.tempFilePath);
    wx.previewImage({ current: urls[event.currentTarget.dataset.index], urls });
  },

  async handleSubmit() {
    if (this.data.submitting) {
      return;
    }
    this.setData({ submitting: true });
    try {
      if (this.data.mode === 'create') {
        try {
          await this.notificationService.request(['response_received']);
        } catch (error) {
          // 用户拒绝或通知能力暂不可用时，不阻塞记录保存。
        }
      }
      const payload = {
        dailyAction: this.data.action,
        media: this.data.media,
        mood: this.data.mood,
        note: this.data.note,
      };
      const result =
        this.data.mode === 'append'
          ? await this.todayService.append(this.data.recordId, payload)
          : await this.todayService.submit(payload);
      if (!result.mediaRegistered) {
        wx.showToast({ icon: 'none', title: '记录已保存，图片索引稍后补充' });
      }
      wx.redirectTo({ url: `/pages/action-saved/index?id=${result.record.id}` });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '记录没有保存成功' });
    } finally {
      this.setData({ submitting: false });
    }
  },
});
