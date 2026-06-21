const { fail, ok } = require('./response');
const {
  archiveAnniversary,
  getAnniversary,
  listAnniversaries,
  setFeaturedAnniversary,
  upsertAnniversary,
} = require('./anniversaries');
const {
  addWishSupplement,
  createWish,
  getReminderSettings,
  listImportantDays,
  listWishes,
  reactToWish,
  setWishWeeklyCandidate,
  updateReminderSettings,
  updateWishStatus,
  upsertImportantDay,
} = require('./content');
const { registerMedia } = require('./media');
const {
  getPublicNotificationTemplateKeywords,
  getNotificationStatus,
  listPublicNotificationTemplates,
  listPlatformNotificationTemplates,
  recordNotificationSubscription,
} = require('./notifications');
const {
  acceptInvitation,
  bootstrap,
  closeSpace,
  createInvitation,
  createSpace,
  ensureUser,
} = require('./spaces');
const {
  acceptToday,
  appendToday,
  changeToday,
  getRecord,
  getToday,
  listRecords,
  manageOwnRecordContent,
  respondToday,
  startTodayFromAnniversary,
  startTodayFromWish,
  submitToday,
} = require('./today-records');

function notImplemented(action) {
  return async () => fail('NOT_IMPLEMENTED', `${action} 尚未接入云端实现`);
}

const handlers = {
  'user.bootstrap': bootstrap,
  'user.ensure': ensureUser,
  'space.create': createSpace,
  'invitation.create': createInvitation,
  'invitation.accept': acceptInvitation,
  'space.close': closeSpace,
  'today.get': getToday,
  'today.accept': acceptToday,
  'today.change': changeToday,
  'today.startFromAnniversary': startTodayFromAnniversary,
  'today.startFromWish': startTodayFromWish,
  'today.submit': submitToday,
  'today.append': appendToday,
  'today.respond': respondToday,
  'wish.list': listWishes,
  'wish.create': createWish,
  'wish.addSupplement': addWishSupplement,
  'wish.react': reactToWish,
  'wish.setWeeklyCandidate': setWishWeeklyCandidate,
  'wish.updateStatus': updateWishStatus,
  'record.list': listRecords,
  'record.get': getRecord,
  'record.manageOwnContent': manageOwnRecordContent,
  'record.appendTrace': appendToday,
  'record.respond': respondToday,
  'importantDay.list': listImportantDays,
  'importantDay.upsert': upsertImportantDay,
  'anniversary.archive': archiveAnniversary,
  'anniversary.get': getAnniversary,
  'anniversary.list': listAnniversaries,
  'anniversary.setFeatured': setFeaturedAnniversary,
  'anniversary.upsert': upsertAnniversary,
  'reminder.get': getReminderSettings,
  'reminder.update': updateReminderSettings,
  'media.register': registerMedia,
  'notification.status': getNotificationStatus,
  'notification.publicTemplateKeywords': getPublicNotificationTemplateKeywords,
  'notification.publicTemplates': listPublicNotificationTemplates,
  'notification.platformTemplates': listPlatformNotificationTemplates,
  'notification.recordSubscription': recordNotificationSubscription,
};

module.exports = {
  handlers,
};
