const { appendSelectedMedia } = require('../../utils/state');
const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    media: [],
    mediaLimitRemaining: 3,
    mood: '被看见',
    moods: ['被看见', '开心', '想抱抱', '想补上'],
    record: null,
    responseType: 'seen',
    responseText: '',
    successText: '',
    successTitle: '',
    submitText: '这样留下',
    submitted: false,
    submitting: false,
  },

  onLoad(query) {
    this.recordId = query.id || '';
    this.todayService = getApp().todayService;
  },

  async onShow() {
    if (guardPrivateSpace() || this.data.submitted) {
      return;
    }
    try {
      const record = this.recordId
        ? await this.todayService.getRecord(this.recordId)
        : (await this.todayService.load()).pendingRecord;
      this.setData({ record });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '待回应没有加载成功' });
    }
  },

  handleInput(event) {
    this.setData({ responseText: event.detail.value });
  },

  handleMood(event) {
    this.setData({ mood: event.currentTarget.dataset.mood });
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

  async submitResponse(responseType) {
    if (!this.data.record || this.data.submitting) {
      wx.showToast({ icon: 'none', title: '暂时没有待回应' });
      return;
    }
    this.setData({ submitting: true });
    try {
      const result = await this.todayService.respond(this.data.record.id, {
        media: this.data.media,
        mood: this.data.mood,
        responseText: this.data.responseText,
        responseType,
      });
      if (!result.mediaRegistered) {
        wx.showToast({ icon: 'none', title: '回应已保存，图片索引稍后补充' });
      }
      const success = {
        completed: {
          text: '你们都给这件小事留下了一半。',
          title: '一起完成了',
        },
        later: {
          text: '这件事已经回到愿望池，合适的时候可以再继续。',
          title: '已经放进愿望池',
        },
        note: {
          text: '你补上的内容会留在同一天里。',
          title: '已经补上了',
        },
        seen: {
          text: '这件小事会进入你们的时间线。',
          title: '已经轻轻回应了',
        },
      }[responseType];
      this.setData({
        record: result.record,
        submitted: true,
        successText: success.text,
        successTitle: success.title,
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '回应没有成功' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  handleSeen() {
    return this.submitResponse('seen');
  },

  handleCompleted() {
    this.setData({
      responseText: this.data.responseText || '我也完成了',
      responseType: 'completed',
      submitText: '这样一起完成',
    });
  },

  handleLater() {
    return this.submitResponse('later');
  },

  handleReplenish() {
    this.setData({
      responseText: this.data.responseText || '今天我也想把这件小事留住。',
      responseType: 'note',
      submitText: '补上我这一半',
    });
  },

  handleSubmit() {
    const hasSupplement =
      Boolean(this.data.responseText.trim()) ||
      this.data.media.length > 0 ||
      this.data.mood !== '被看见';
    const responseType =
      this.data.responseType === 'seen' && hasSupplement ? 'note' : this.data.responseType;
    return this.submitResponse(responseType);
  },

  handleBackToday() {
    wx.switchTab({ url: '/pages/today/index' });
  },
});
