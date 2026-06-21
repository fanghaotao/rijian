const { createUnknownCloudSession } = require('./cloud-session');
const { normalizeDocument, normalizeDocuments, requireCloudContext } = require('./cloud-docs');

function createSpaceService(app) {
  return {
    async close() {
      const context = requireCloudContext(app);
      const result = await context.store.closeSpace({
        spaceId: context.spaceId,
      });
      const space = normalizeDocument(result.space);
      app.setCloudSession({
        openid: context.openid,
        space: result.space,
        status: 'closed',
      });
      return space;
    },

    clearSession() {
      app.setCloudSession(createUnknownCloudSession());
    },

    async getReminderSettings() {
      const context = requireCloudContext(app);
      const result = await context.store.getReminderSettings({
        spaceId: context.spaceId,
      });
      return normalizeDocument(result.settings);
    },

    async listImportantDays() {
      const context = requireCloudContext(app);
      const result = await context.store.listImportantDays({
        spaceId: context.spaceId,
      });
      return normalizeDocuments(result.importantDays);
    },

    readSpace() {
      const context = requireCloudContext(app);
      return normalizeDocument(context.space);
    },

    async updateReminderSettings(payload) {
      const context = requireCloudContext(app);
      const result = await context.store.updateReminderSettings({
        ...payload,
        spaceId: context.spaceId,
      });
      return normalizeDocument(result.settings);
    },

    async upsertImportantDay(payload) {
      const context = requireCloudContext(app);
      const result = await context.store.upsertImportantDay({
        ...payload,
        spaceId: context.spaceId,
      });
      return normalizeDocument(result.day);
    },
  };
}

module.exports = {
  createSpaceService,
};
