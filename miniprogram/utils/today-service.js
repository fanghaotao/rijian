const {
  getNextRecommendation,
  selectDailyRecommendation,
} = require('./action-recommender');
const { normalizeDocument, normalizeRecord, normalizeRecords, requireCloudContext } = require('./cloud-docs');
const { uploadMediaFiles } = require('./cloud-media');

function requireRecommendation(action) {
  if (action) {
    return action;
  }
  const error = new Error('今天暂时没有合适的小行动');
  error.code = 'NO_DAILY_ACTION_AVAILABLE';
  throw error;
}

async function registerMediaSafely(context, recordId, media) {
  if (!media.length) {
    return true;
  }
  try {
    await context.store.registerMedia({
      media,
      recordId,
      spaceId: context.spaceId,
    });
    return true;
  } catch (error) {
    return false;
  }
}

function createTodayService(app, wxApi) {
  async function upload(media, recordId) {
    if (!(media || []).length) {
      return [];
    }
    const context = requireCloudContext(app);
    return uploadMediaFiles(wxApi, media, {
      recordId,
      spaceId: context.spaceId,
    });
  }

  return {
    async accept(dailyAction) {
      const context = requireCloudContext(app);
      const result = await context.store.acceptToday({
        dailyAction,
        spaceId: context.spaceId,
      });
      return normalizeDocument(result.todayState);
    },

    async append(recordId, payload) {
      const context = requireCloudContext(app);
      const media = await upload(payload.media, recordId);
      const result = await context.store.appendToday({
        media,
        mood: payload.mood,
        note: payload.note,
        recordId,
        spaceId: context.spaceId,
      });
      const record = normalizeRecord(result.record, context.openid);
      const mediaRegistered = await registerMediaSafely(context, record.id, media);
      return { mediaRegistered, record };
    },

    async change(currentAction) {
      const context = requireCloudContext(app);
      const dailyAction = requireRecommendation(
        getNextRecommendation(currentAction && currentAction.id, {
          currentAction,
          mode: context.space.mode,
        }),
      );
      const result = await context.store.changeToday({
        dailyAction,
        spaceId: context.spaceId,
      });
      return normalizeDocument(result.todayState);
    },

    async getRecord(recordId) {
      const context = requireCloudContext(app);
      const result = await context.store.getRecord({
        recordId,
        spaceId: context.spaceId,
      });
      return normalizeRecord(result.record, context.openid);
    },

    async load() {
      const context = requireCloudContext(app);
      const [todayResult, recordsResult] = await Promise.all([
        context.store.getToday({ spaceId: context.spaceId }),
        context.store.listRecords({ spaceId: context.spaceId }),
      ]);
      const state = normalizeDocument(todayResult.todayState);
      const records = normalizeRecords(recordsResult.records, context.openid);
      const dailyAction = requireRecommendation(
        state.dailyAction ||
          selectDailyRecommendation({
            date: state.date,
            mode: context.space.mode,
          }),
      );
      return {
        dailyAction,
        pendingRecord:
          records.find(
            (record) => record.cloudStatus === 'pending_partner' && record.createdBy !== context.openid,
          ) || null,
        recentRecord: records[0] || null,
        records,
        todayDocument: state,
        todayState: state.status || 'idle',
        waitingRecord:
          records.find(
            (record) => record.cloudStatus === 'pending_partner' && record.createdBy === context.openid,
          ) || null,
      };
    },

    async respond(recordId, payload) {
      const context = requireCloudContext(app);
      const media = await upload(payload.media, recordId);
      const result = await context.store.respondToday({
        media,
        mood: payload.mood,
        recordId,
        responseText: payload.responseText,
        responseType: payload.responseType,
        spaceId: context.spaceId,
      });
      const record = normalizeRecord(result.record, context.openid);
      const mediaRegistered = await registerMediaSafely(context, record.id, media);
      return {
        continuedWish: normalizeDocument(result.continuedWish),
        mediaRegistered,
        record,
        todayState: normalizeDocument(result.todayState),
      };
    },

    async startFromAnniversary(anniversaryId, options) {
      const context = requireCloudContext(app);
      const result = await context.store.startTodayFromAnniversary({
        anniversaryId,
        ...(options || {}),
        spaceId: context.spaceId,
      });
      return {
        anniversary: normalizeDocument(result.anniversary),
        todayState: normalizeDocument(result.todayState),
      };
    },

    async submit(payload) {
      const context = requireCloudContext(app);
      const media = await upload(payload.media, 'draft');
      const result = await context.store.submitToday({
        dailyAction: payload.dailyAction,
        media,
        mood: payload.mood,
        note: payload.note,
        spaceId: context.spaceId,
      });
      const record = normalizeRecord(result.record, context.openid);
      const mediaRegistered = await registerMediaSafely(context, record.id, media);
      return {
        mediaRegistered,
        record,
        todayState: normalizeDocument(result.todayState),
      };
    },
  };
}

module.exports = {
  createTodayService,
  getNextRecommendation,
};
