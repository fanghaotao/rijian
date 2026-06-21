const { normalizeRecord, normalizeRecords, requireCloudContext } = require('./cloud-docs');

function createTimelineService(app) {
  return {
    async get(recordId) {
      const context = requireCloudContext(app);
      const result = await context.store.getRecord({
        recordId,
        spaceId: context.spaceId,
      });
      return normalizeRecord(result.record, context.openid);
    },

    async list() {
      const context = requireCloudContext(app);
      const result = await context.store.listRecords({
        spaceId: context.spaceId,
      });
      const records = normalizeRecords(result.records, context.openid);
      return {
        pendingRecord:
          records.find(
            (record) => record.cloudStatus === 'pending_partner' && record.createdBy !== context.openid,
          ) || null,
        records,
      };
    },

    async manageOwnContent(recordId, payload) {
      const context = requireCloudContext(app);
      const result = await context.store.manageRecordOwnContent({
        ...payload,
        recordId,
        spaceId: context.spaceId,
      });
      return normalizeRecord(result.record, context.openid);
    },
  };
}

module.exports = {
  createTimelineService,
};
