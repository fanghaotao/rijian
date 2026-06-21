const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    editTraceId: '',
    editTraceText: '',
    managing: false,
    moodOptions: ['轻松', '开心', '想念', '被看见', '想抱抱', '有点累'],
    record: null,
  },

  onLoad(query) {
    this.recordId = query.id;
    this.timelineService = getApp().timelineService;
  },

  async onShow() {
    if (guardPrivateSpace()) {
      return;
    }
    try {
      const record = await this.timelineService.get(this.recordId);
      this.setData({ record });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '记录没有加载成功' });
    }
  },

  handlePreviewMedia(event) {
    const media = (this.data.record.media || []).filter(
      (item) => !item.removed && item.previewUrl,
    );
    const currentId = event.currentTarget.dataset.id;
    const current = media.find((item) => item.id === currentId);
    const urls = media.map((item) => item.previewUrl);
    if (current && urls.length) {
      wx.previewImage({ current: current.previewUrl, urls });
    }
  },

  handleRespond() {
    wx.navigateTo({ url: `/pages/respond/index?id=${this.data.record.id}` });
  },

  handleOpenWish() {
    if (this.data.record && this.data.record.wishId) {
      wx.navigateTo({
        url: `/pages/wish-detail/index?id=${this.data.record.wishId}`,
      });
    }
  },

  handleOpenAnniversary() {
    if (this.data.record && this.data.record.anniversaryId) {
      wx.navigateTo({
        url: `/pages/anniversary-detail/index?id=${this.data.record.anniversaryId}`,
      });
    }
  },

  handleToggleManage() {
    this.setData({
      editTraceId: '',
      editTraceText: '',
      managing: !this.data.managing,
    });
  },

  handleStartEditTrace(event) {
    const trace = this.data.record.traces.find(
      (item) => item.id === event.currentTarget.dataset.id,
    );
    if (trace && trace.userId === 'me' && !trace.removed) {
      this.setData({
        editTraceId: trace.id,
        editTraceText: trace.text,
      });
    }
  },

  handleTraceInput(event) {
    this.setData({ editTraceText: event.detail.value });
  },

  async manageOwnContent(payload, successText) {
    try {
      const record = await this.timelineService.manageOwnContent(this.data.record.id, payload);
      this.setData({
        editTraceId: '',
        editTraceText: '',
        record,
      });
      if (successText) {
        wx.showToast({ icon: 'none', title: successText });
      }
      return record;
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '内容没有更新成功' });
      return null;
    }
  },

  handleSaveTrace() {
    const value = this.data.editTraceText.trim();
    if (!value) {
      wx.showToast({ icon: 'none', title: '先写一点内容' });
      return;
    }
    return this.manageOwnContent(
      {
        contentId: this.data.editTraceId,
        contentType: 'trace',
        operation: 'update',
        value,
      },
      '文字已经更新',
    );
  },

  handleCancelTraceEdit() {
    this.setData({ editTraceId: '', editTraceText: '' });
  },

  confirmRemoval(content, callback) {
    wx.showModal({
      cancelText: '先保留',
      confirmColor: '#c65f54',
      confirmText: '确认移除',
      content: `只会移除你留下的${content}，不会删除整条共同记录。`,
      success: (result) => {
        if (result.confirm) {
          callback();
        }
      },
      title: `移除${content}？`,
    });
  },

  handleRemoveTrace(event) {
    const contentId = event.currentTarget.dataset.id;
    this.confirmRemoval('这段文字', () =>
      this.manageOwnContent(
        { contentId, contentType: 'trace', operation: 'remove' },
        '文字已经移除',
      ),
    );
  },

  handleRemoveMedia(event) {
    const contentId = event.currentTarget.dataset.id;
    this.confirmRemoval('这张图片', () =>
      this.manageOwnContent(
        { contentId, contentType: 'media', operation: 'remove' },
        '图片已经移除',
      ),
    );
  },

  handleMoodSelect(event) {
    return this.manageOwnContent(
      {
        contentType: 'mood',
        operation: 'update',
        value: event.currentTarget.dataset.mood,
      },
      '心情已经更新',
    );
  },

  handleRemoveMood() {
    this.confirmRemoval('心情', () =>
      this.manageOwnContent(
        { contentType: 'mood', operation: 'remove' },
        '心情已经移除',
      ),
    );
  },
});
