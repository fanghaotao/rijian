function createCloudStore(api) {
  function call(action, payload) {
    return api.call(action, payload || {});
  }

  return {
    acceptInvitation(payload) {
      return call('invitation.accept', payload);
    },

    acceptToday(payload) {
      return call('today.accept', payload);
    },

    appendToday(payload) {
      return call('today.append', payload);
    },

    archiveAnniversary(payload) {
      return call('anniversary.archive', payload);
    },

    bootstrap(payload) {
      return call('user.bootstrap', payload);
    },

    changeToday(payload) {
      return call('today.change', payload);
    },

    closeSpace(payload) {
      return call('space.close', payload);
    },

    createInvitation(payload) {
      return call('invitation.create', payload);
    },

    createSpace(payload) {
      return call('space.create', payload);
    },

    createWish(payload) {
      return call('wish.create', payload);
    },

    addWishSupplement(payload) {
      return call('wish.addSupplement', payload);
    },

    getRecord(payload) {
      return call('record.get', payload);
    },

    getAnniversary(payload) {
      return call('anniversary.get', payload);
    },

    getNotificationStatus(payload) {
      return call('notification.status', payload);
    },

    getPublicNotificationTemplateKeywords(payload) {
      return call('notification.publicTemplateKeywords', payload);
    },

    listPublicNotificationTemplates(payload) {
      return call('notification.publicTemplates', payload);
    },

    listPlatformNotificationTemplates(payload) {
      return call('notification.platformTemplates', payload);
    },

    getReminderSettings(payload) {
      return call('reminder.get', payload);
    },

    getToday(payload) {
      return call('today.get', payload);
    },

    listImportantDays(payload) {
      return call('importantDay.list', payload);
    },

    listAnniversaries(payload) {
      return call('anniversary.list', payload);
    },

    listRecords(payload) {
      return call('record.list', payload);
    },

    manageRecordOwnContent(payload) {
      return call('record.manageOwnContent', payload);
    },

    listWishes(payload) {
      return call('wish.list', payload);
    },

    registerMedia(payload) {
      return call('media.register', payload);
    },

    reactToWish(payload) {
      return call('wish.react', payload);
    },

    recordNotificationSubscription(payload) {
      return call('notification.recordSubscription', payload);
    },

    respondToday(payload) {
      return call('today.respond', payload);
    },

    startTodayFromWish(payload) {
      return call('today.startFromWish', payload);
    },

    startTodayFromAnniversary(payload) {
      return call('today.startFromAnniversary', payload);
    },

    submitToday(payload) {
      return call('today.submit', payload);
    },

    setWishWeeklyCandidate(payload) {
      return call('wish.setWeeklyCandidate', payload);
    },

    setFeaturedAnniversary(payload) {
      return call('anniversary.setFeatured', payload);
    },

    updateReminderSettings(payload) {
      return call('reminder.update', payload);
    },

    updateWishStatus(payload) {
      return call('wish.updateStatus', payload);
    },

    upsertImportantDay(payload) {
      return call('importantDay.upsert', payload);
    },

    upsertAnniversary(payload) {
      return call('anniversary.upsert', payload);
    },
  };
}

module.exports = {
  createCloudStore,
};
