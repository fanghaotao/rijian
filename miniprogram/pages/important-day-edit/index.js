const { guardPrivateSpace } = require('../../utils/guards');

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

Page({
  data: {
    anniversaryId: '',
    category: 'relationship',
    coverFileID: '',
    coverPreviewUrl: '',
    dateText: formatDate(new Date()),
    isFeatured: false,
    loading: false,
    reminderEnabled: true,
    story: '',
    title: '',
    type: 'count_up',
  },

  onLoad(query) {
    this.anniversaryId = query.id || '';
    this.setData({ anniversaryId: this.anniversaryId });
    const app = getApp();
    this.anniversaryService = app.anniversaryService;
    this.notificationService = app.notificationService;
    this.notificationService.getStatus().catch(() => null);
  },

  async onShow() {
    if (guardPrivateSpace() || !this.anniversaryId || this.loaded) {
      return;
    }
    this.loaded = true;
    this.setData({ loading: true });
    try {
      const result = await this.anniversaryService.get(this.anniversaryId);
      const anniversary = result.anniversary;
      this.initialReminderEnabled = anniversary.reminderEnabled !== false;
      this.setData({
        category: anniversary.category,
        coverFileID: anniversary.coverFileID || '',
        coverPreviewUrl: anniversary.coverPreviewUrl || '',
        dateText: anniversary.dateText,
        isFeatured: Boolean(anniversary.isFeatured),
        reminderEnabled: anniversary.reminderEnabled !== false,
        story: anniversary.story || '',
        title: anniversary.title,
        type: anniversary.type,
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '纪念日没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleInput(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },

  handleDate(event) {
    this.setData({ dateText: event.detail.value });
  },

  handleType(event) {
    this.setData({ type: event.currentTarget.dataset.type });
  },

  handleCategory(event) {
    this.setData({ category: event.currentTarget.dataset.category });
  },

  handleFeatured(event) {
    this.setData({ isFeatured: event.detail.value });
  },

  handleReminder(event) {
    this.setData({ reminderEnabled: event.detail.value });
  },

  handleChooseCover() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (result) => {
        const file = (result.tempFiles || [])[0];
        if (file) {
          this.coverFile = file;
          this.setData({ coverPreviewUrl: file.tempFilePath });
        }
      },
    });
  },

  handleRemoveCover() {
    this.coverFile = null;
    this.setData({ coverFileID: '', coverPreviewUrl: '' });
  },

  async handleSave() {
    const title = this.data.title.trim();
    if (!title || this.data.loading) {
      wx.showToast({ icon: 'none', title: '先写下这个纪念日的名字' });
      return;
    }
    this.setData({ loading: true });
    try {
      if (
        this.data.reminderEnabled &&
        (!this.anniversaryId || this.initialReminderEnabled === false)
      ) {
        try {
          await this.notificationService.request(['anniversary']);
        } catch (error) {
          // 拒绝微信通知不影响纪念日保存。
        }
      }
      let coverFileID = this.data.coverFileID;
      if (this.coverFile) {
        const uploaded = await this.anniversaryService.uploadCover(this.coverFile);
        coverFileID = uploaded ? uploaded.fileID : '';
      }
      const anniversary = await this.anniversaryService.upsert({
        anniversaryId: this.anniversaryId,
        category: this.data.category,
        coverFileID,
        dateText: this.data.dateText,
        isFeatured: this.data.isFeatured,
        reminderEnabled: this.data.reminderEnabled,
        story: this.data.story,
        title,
        type: this.data.type,
      });
      if (this.anniversaryId) {
        wx.navigateBack();
      } else {
        wx.redirectTo({ url: `/pages/anniversary-detail/index?id=${anniversary.id}` });
      }
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '纪念日没有保存成功' });
    } finally {
      this.setData({ loading: false });
    }
  },
});
