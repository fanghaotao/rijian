const { guardPrivateSpace } = require('../../utils/guards');

function getRemainingNotificationCount(status) {
  const remainingByTemplate = (status.subscriptions || []).reduce(
    (result, item) => {
      if (item.templateId) {
        result[item.templateId] = Number(item.remainingCount || 0);
      }
      return result;
    },
    {},
  );
  return Object.values(remainingByTemplate).reduce(
    (total, count) => total + count,
    0,
  );
}

function getNotificationSummary(status) {
  const configured = (status.configuredTypes || []).length > 0;
  if (!configured) {
    return '';
  }
  const remainingCount = getRemainingNotificationCount(status);
  return remainingCount > 0
    ? `目前还有 ${remainingCount} 次已同意的微信通知`
    : '需要点击保存，再向微信申请一次通知';
}

Page({
  data: {
    anniversaryReminderEnabled: true,
    notificationConfigured: false,
    notificationSummary: '正在读取微信通知状态',
    platformTemplateCount: 0,
    pendingReminderEnabled: true,
    reminderTime: '21:30',
    saving: false,
    todayReminderEnabled: true,
  },

  async onShow() {
    if (guardPrivateSpace()) {
      return;
    }
    const app = getApp();
    this.spaceService = app.spaceService;
    this.notificationService = app.notificationService;
    try {
      const [settings, notificationStatus] = await Promise.all([
        this.spaceService.getReminderSettings(),
        this.notificationService.getStatus().catch(() => ({
          configuredTypes: [],
          subscriptions: [],
        })),
      ]);
      const configured = (notificationStatus.configuredTypes || []).length > 0;
      const platformTemplates = configured
        ? []
        : await this.notificationService.listPlatformTemplates().catch(() => []);
      this.setData({
        ...settings,
        notificationConfigured: configured,
        notificationSummary: configured
          ? getNotificationSummary(notificationStatus)
          : platformTemplates.length
            ? `微信后台已有 ${platformTemplates.length} 个模板，等待完成业务映射`
            : '微信后台还没有可用的订阅消息模板',
        platformTemplateCount: platformTemplates.length,
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '提醒设置没有加载成功' });
    }
  },

  handleSwitch(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },

  handleTime(event) {
    this.setData({ reminderTime: event.detail.value });
  },

  async handleSave() {
    if (this.data.saving) {
      return;
    }
    this.setData({ saving: true });
    try {
      const types = [];
      if (this.data.todayReminderEnabled) {
        types.push('daily_action');
      }
      if (this.data.pendingReminderEnabled) {
        types.push('pending_response');
      }
      if (this.data.anniversaryReminderEnabled) {
        types.push('anniversary');
      }
      let subscriptionResult = null;
      try {
        subscriptionResult = await this.notificationService.request(types);
      } catch (error) {
        subscriptionResult = {
          acceptedTypes: [],
          configured: this.data.notificationConfigured,
        };
      }
      await this.spaceService.updateReminderSettings({
        anniversaryReminderEnabled: this.data.anniversaryReminderEnabled,
        pendingReminderEnabled: this.data.pendingReminderEnabled,
        reminderTime: this.data.reminderTime,
        todayReminderEnabled: this.data.todayReminderEnabled,
      });
      const refreshedStatus = await this.notificationService
        .getStatus()
        .catch(() => null);
      if (refreshedStatus) {
        this.setData({
          notificationConfigured:
            (refreshedStatus.configuredTypes || []).length > 0,
          notificationSummary: getNotificationSummary(refreshedStatus),
        });
      }
      const acceptedCount = (subscriptionResult.acceptedTypes || []).length;
      wx.showToast({
        icon: 'none',
        title: acceptedCount
          ? `设置已保存，同意 ${acceptedCount} 类提醒`
          : subscriptionResult.configured === false
            ? '设置已保存，模板配置后可推送'
            : '设置已保存',
      });
    } catch (error) {
      wx.showToast({ icon: 'none', title: error.message || '提醒设置没有保存成功' });
    } finally {
      this.setData({ saving: false });
    }
  },
});
