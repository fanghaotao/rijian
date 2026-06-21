const { isWishActionable } = require('../../utils/state');
const { guardPrivateSpace } = require('../../utils/guards');

const SUPPLEMENT_LABELS = {
  budget: '预算',
  note: '备注',
  place: '地点',
  reason: '为什么想做',
  timing: '适合时间',
};

function decorateWish(wish) {
  if (!wish) {
    return null;
  }
  return {
    ...wish,
    supplements: (wish.supplements || []).map((item) => ({
      ...item,
      kindLabel: SUPPLEMENT_LABELS[item.kind] || '补充',
    })),
  };
}

Page({
  data: {
    canDoToday: false,
    canInteract: false,
    isDone: false,
    isPaused: false,
    isPickedToday: false,
    loading: false,
    relatedRecord: null,
    supplementKind: 'note',
    supplementValue: '',
    wish: null,
  },

  onLoad(query) {
    this.wishId = query.id;
  },

  async onShow() {
    if (guardPrivateSpace() || this.data.loading) {
      return;
    }
    this.wishService = getApp().wishService;
    this.timelineService = getApp().timelineService;
    this.setData({ loading: true });
    try {
      const wishes = await this.wishService.list();
      const wish = wishes.find((item) => item.id === this.wishId) || null;
      this.applyWish(wish);
      await this.loadRelatedRecord(wish);
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '愿望没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  async loadRelatedRecord(wish) {
    if (!wish || !wish.completedRecordId) {
      this.setData({ relatedRecord: null });
      return;
    }
    try {
      const relatedRecord = await this.timelineService.get(wish.completedRecordId);
      this.setData({ relatedRecord });
    } catch (error) {
      this.setData({ relatedRecord: null });
    }
  },

  applyWish(wish) {
    const nextWish = decorateWish(wish);
    const canInteract = nextWish ? isWishActionable(nextWish) : false;
    this.setData({
      canDoToday: canInteract,
      canInteract,
      isDone: nextWish ? nextWish.status === 'done' : false,
      isPaused: nextWish ? nextWish.status === 'paused' : false,
      isPickedToday: nextWish ? nextWish.status === 'picked_today' : false,
      wish: nextWish,
    });
  },

  async handleDoToday() {
    if (!this.data.wish || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await this.wishService.startToday(this.data.wish.id);
      wx.redirectTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '先完成今天的小事' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleLater() {
    wx.switchTab({ url: '/pages/wishes/index' });
  },

  async updateStatus(status) {
    if (!this.data.wish || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      const wish = await this.wishService.updateStatus(this.data.wish.id, status);
      this.applyWish(wish);
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '愿望状态没有更新成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handlePause() {
    return this.updateStatus('paused');
  },

  handleDone() {
    return this.completeWish();
  },

  handleReactivate() {
    return this.updateStatus('active');
  },

  async completeWish() {
    if (!this.data.wish || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      const result = await this.wishService.complete(this.data.wish.id);
      this.applyWish(result.wish);
      this.setData({ relatedRecord: result.record });
      wx.showToast({ icon: 'none', title: '这个愿望已经变成回忆' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '愿望没有完成成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleOpenRelatedRecord() {
    if (this.data.relatedRecord) {
      wx.navigateTo({
        url: `/pages/timeline-detail/index?id=${this.data.relatedRecord.id}`,
      });
    }
  },

  handleOpenAnniversary() {
    if (this.data.wish && this.data.wish.anniversaryId) {
      wx.navigateTo({
        url: `/pages/anniversary-detail/index?id=${this.data.wish.anniversaryId}`,
      });
    }
  },

  async handleToggleCandidate() {
    if (!this.data.wish || !this.data.canInteract || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      const wish = await this.wishService.setWeeklyCandidate(
        this.data.wish.id,
        !this.data.wish.isWeeklyCandidate,
      );
      this.applyWish(wish);
      wx.showToast({
        icon: 'none',
        title: wish.isWeeklyCandidate ? '已经放到本周候选' : '已经从本周候选移下',
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '本周候选没有更新成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  async handleReaction(event) {
    const reaction = event.currentTarget.dataset.reaction;
    if (!this.data.wish || !reaction || !this.data.canInteract || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      const wish = await this.wishService.react(this.data.wish.id, reaction);
      this.applyWish(wish);
      wx.showToast({ icon: 'none', title: '已经轻轻回应了' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '回应没有保存成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleSupplementKind(event) {
    this.setData({ supplementKind: event.currentTarget.dataset.kind });
  },

  handleSupplementInput(event) {
    this.setData({ supplementValue: event.detail.value });
  },

  async handleAddSupplement() {
    const value = this.data.supplementValue.trim();
    if (!this.data.wish || !this.data.canInteract || this.data.loading) {
      return;
    }
    if (!value) {
      wx.showToast({ icon: 'none', title: '先写一点补充信息' });
      return;
    }
    this.setData({ loading: true });
    try {
      const wish = await this.wishService.addSupplement(this.data.wish.id, {
        kind: this.data.supplementKind,
        value,
      });
      this.applyWish(wish);
      this.setData({ supplementValue: '' });
      wx.showToast({ icon: 'none', title: '补充信息已经留下' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '补充信息没有保存成功' });
    } finally {
      this.setData({ loading: false });
    }
  },
});
