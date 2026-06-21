const { guardPrivateSpace } = require('../../utils/guards');

function getYearOptions(anniversary) {
  const originYear = Number(String(anniversary.dateText || '').slice(0, 4));
  const currentYear = new Date().getFullYear();
  const memoryYears = (anniversary.memories || [])
    .map((memory) => Number(memory.displayYear))
    .filter(Number.isInteger);
  const latestYear = Math.max(currentYear, ...memoryYears);
  const earliestYear = originYear || latestYear;
  const years = [];
  for (let year = latestYear; year >= earliestYear; year -= 1) {
    years.push(String(year));
  }
  return years.length ? years : [String(currentYear)];
}

function groupMemories(memories) {
  const groups = new Map();
  for (const memory of memories || []) {
    const year = memory.displayYear || String(memory.date || '').slice(0, 4);
    if (!groups.has(year)) {
      groups.set(year, []);
    }
    groups.get(year).push(memory);
  }
  return Array.from(groups.entries())
    .sort(([left], [right]) => String(right).localeCompare(String(left)))
    .map(([year, records]) => ({ records, year }));
}

Page({
  data: {
    anniversary: null,
    loading: false,
    memories: [],
    selectedYear: '',
    yearGroups: [],
    yearIndex: 0,
    yearOptions: [],
  },

  onLoad(query) {
    this.anniversaryId = query.id;
    const app = getApp();
    this.anniversaryService = app.anniversaryService;
    this.todayService = app.todayService;
  },

  async onShow() {
    if (guardPrivateSpace() || !this.anniversaryId || this.data.loading) {
      return;
    }
    await this.loadMemories();
  },

  async loadMemories() {
    this.setData({ loading: true });
    try {
      const result = await this.anniversaryService.get(this.anniversaryId);
      const memories = result.anniversary.memories || [];
      const yearOptions = getYearOptions(result.anniversary);
      const selectedYear = yearOptions.includes(this.data.selectedYear)
        ? this.data.selectedYear
        : yearOptions[0];
      this.setData({
        anniversary: result.anniversary,
        memories,
        selectedYear,
        yearGroups: groupMemories(memories),
        yearIndex: Math.max(yearOptions.indexOf(selectedYear), 0),
        yearOptions,
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '历年回忆没有加载成功' });
    } finally {
      this.setData({ loading: false });
    }
  },

  handleYearChange(event) {
    const yearIndex = Number(event.detail.value || 0);
    this.setData({
      selectedYear: this.data.yearOptions[yearIndex],
      yearIndex,
    });
  },

  handleOpenMemory(event) {
    wx.navigateTo({
      url: `/pages/timeline-detail/index?id=${event.currentTarget.dataset.id}`,
    });
  },

  async handleStartMemory() {
    if (!this.data.selectedYear || this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      await this.todayService.startFromAnniversary(this.anniversaryId, {
        anniversaryYear: this.data.selectedYear,
      });
      wx.navigateTo({ url: '/pages/action-complete/index' });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '先完成今天的小行动' });
    } finally {
      this.setData({ loading: false });
    }
  },
});
