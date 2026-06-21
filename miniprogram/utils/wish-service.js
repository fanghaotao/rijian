const {
  normalizeDocument,
  normalizeDocuments,
  normalizeRecord,
  requireCloudContext,
} = require('./cloud-docs');

function createWishService(app) {
  return {
    async addSupplement(wishId, payload) {
      const context = requireCloudContext(app);
      const result = await context.store.addWishSupplement({
        ...payload,
        spaceId: context.spaceId,
        wishId,
      });
      return normalizeDocument(result.wish);
    },

    async create(payload) {
      const context = requireCloudContext(app);
      const result = await context.store.createWish({
        ...payload,
        spaceId: context.spaceId,
      });
      return normalizeDocument(result.wish);
    },

    async complete(wishId) {
      const context = requireCloudContext(app);
      const result = await context.store.updateWishStatus({
        spaceId: context.spaceId,
        status: 'done',
        wishId,
      });
      return {
        record: normalizeRecord(result.record, context.openid),
        wish: normalizeDocument(result.wish),
      };
    },

    async list() {
      const context = requireCloudContext(app);
      const result = await context.store.listWishes({
        spaceId: context.spaceId,
      });
      return normalizeDocuments(result.wishes);
    },

    async react(wishId, reaction) {
      const context = requireCloudContext(app);
      const result = await context.store.reactToWish({
        reaction,
        spaceId: context.spaceId,
        wishId,
      });
      return normalizeDocument(result.wish);
    },

    async setWeeklyCandidate(wishId, isWeeklyCandidate) {
      const context = requireCloudContext(app);
      const result = await context.store.setWishWeeklyCandidate({
        isWeeklyCandidate,
        spaceId: context.spaceId,
        wishId,
      });
      return normalizeDocument(result.wish);
    },

    async startToday(wishId) {
      const context = requireCloudContext(app);
      const result = await context.store.startTodayFromWish({
        spaceId: context.spaceId,
        wishId,
      });
      return {
        todayState: normalizeDocument(result.todayState),
        wish: normalizeDocument(result.wish),
      };
    },

    async updateStatus(wishId, status) {
      const context = requireCloudContext(app);
      const result = await context.store.updateWishStatus({
        spaceId: context.spaceId,
        status,
        wishId,
      });
      return normalizeDocument(result.wish);
    },
  };
}

module.exports = {
  createWishService,
};
