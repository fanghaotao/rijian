const {
  normalizeDocument,
  normalizeDocuments,
  normalizeRecords,
  requireCloudContext,
} = require('./cloud-docs');
const { uploadMediaFiles } = require('./cloud-media');

function normalizeAnniversary(document, openid) {
  const anniversary = normalizeDocument(document);
  if (!anniversary) {
    return null;
  }
  return {
    ...anniversary,
    coverPreviewUrl: anniversary.coverPreviewUrl || anniversary.coverFileID || '',
    createdDate: String(anniversary.createdAt || '').slice(0, 10),
    memories: normalizeRecords(anniversary.memories || [], openid).map((record) => ({
      ...record,
      displayYear: record.anniversaryYear || String(record.date || '').slice(0, 4),
    })),
  };
}

function findAnniversaryPlan(plans, year) {
  return (
    (plans || []).find(
      (plan) => String(plan.anniversaryYear || '') === String(year || ''),
    ) ||
    (plans || []).find((plan) => !plan.anniversaryYear) ||
    null
  );
}

function createAnniversaryService(app, wxApi) {
  return {
    async archive(anniversaryId) {
      const context = requireCloudContext(app);
      const result = await context.store.archiveAnniversary({
        anniversaryId,
        spaceId: context.spaceId,
      });
      return normalizeDocument(result.anniversary);
    },

    async get(anniversaryId) {
      const context = requireCloudContext(app);
      const result = await context.store.getAnniversary({
        anniversaryId,
        spaceId: context.spaceId,
      });
      return {
        anniversary: normalizeAnniversary(result.anniversary, context.openid),
        plans: normalizeDocuments(result.plans),
      };
    },

    async list() {
      const context = requireCloudContext(app);
      const result = await context.store.listAnniversaries({
        spaceId: context.spaceId,
      });
      return {
        anniversaries: (result.anniversaries || []).map((item) =>
          normalizeAnniversary(item, context.openid),
        ),
        homeAnniversary: normalizeAnniversary(result.homeAnniversary, context.openid),
      };
    },

    async setFeatured(anniversaryId, isFeatured) {
      const context = requireCloudContext(app);
      const result = await context.store.setFeaturedAnniversary({
        anniversaryId,
        isFeatured,
        spaceId: context.spaceId,
      });
      return normalizeAnniversary(result.anniversary, context.openid);
    },

    async uploadCover(file) {
      const context = requireCloudContext(app);
      const uploaded = await uploadMediaFiles(wxApi, [file], {
        recordId: 'anniversary-covers',
        spaceId: context.spaceId,
      });
      return uploaded[0] || null;
    },

    async upsert(payload) {
      const context = requireCloudContext(app);
      const result = await context.store.upsertAnniversary({
        ...payload,
        spaceId: context.spaceId,
      });
      return normalizeAnniversary(result.anniversary, context.openid);
    },
  };
}

module.exports = {
  createAnniversaryService,
  findAnniversaryPlan,
  normalizeAnniversary,
};
