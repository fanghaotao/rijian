const { createAppServices } = require('./utils/app-services');
const { createAnniversaryService } = require('./utils/anniversary-service');
const { createNotificationService } = require('./utils/notification-service');
const { createUnknownCloudSession, normalizeCloudSession } = require('./utils/cloud-session');
const { createSpaceService } = require('./utils/space-service');
const { createTimelineService } = require('./utils/timeline-service');
const { createTodayService } = require('./utils/today-service');
const { createWishService } = require('./utils/wish-service');

App({
  onLaunch() {
    const services = createAppServices(wx);
    this.store = services.store;
    this.cloudStore = services.cloudStore;
    this.cloudEnabled = services.cloudEnabled;
    this.cloudSession = createUnknownCloudSession();
    this.globalData = this.store.readState();
    this.anniversaryService = createAnniversaryService(this, wx);
    this.notificationService = createNotificationService(this, wx);
    this.spaceService = createSpaceService(this);
    this.timelineService = createTimelineService(this);
    this.todayService = createTodayService(this, wx);
    this.wishService = createWishService(this);
  },

  readCloudSession() {
    return this.cloudSession || createUnknownCloudSession();
  },

  setCloudSession(session) {
    this.cloudSession = normalizeCloudSession(session);
    return this.cloudSession;
  },

  readState() {
    this.globalData = this.store.readState();
    return this.globalData;
  },

  patchState(patch) {
    this.globalData = this.store.patchState(patch);
    return this.globalData;
  },

  addTimelineRecord(record) {
    this.globalData = this.store.addTimelineRecord(record);
    return this.globalData;
  },

  updateTimelineRecord(recordId, updater) {
    this.globalData = this.store.updateTimelineRecord(recordId, updater);
    return this.globalData;
  },

  resetState() {
    this.globalData = this.store.resetState();
    return this.globalData;
  },

  updateReminderSettings(settings) {
    this.globalData = this.store.updateReminderSettings(settings);
    return this.globalData;
  },

  updateWishStatus(wishId, status, extra) {
    this.globalData = this.store.updateWishStatus(wishId, status, extra);
    return this.globalData;
  },

  upsertImportantDay(day) {
    this.globalData = this.store.upsertImportantDay(day);
    return this.globalData;
  },

  upsertWish(wish) {
    this.globalData = this.store.upsertWish(wish);
    return this.globalData;
  },
});
