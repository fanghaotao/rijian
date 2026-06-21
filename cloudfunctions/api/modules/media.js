const { collections } = require('./collections');
const { fail, ok } = require('./response');
const { requireActiveMember } = require('./space-guards');
const { now } = require('./time');

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function normalizeMediaPayload(payload) {
  if (Array.isArray(payload.media)) {
    return payload.media;
  }
  if (payload.fileID) {
    return [
      {
        fileID: payload.fileID,
        type: payload.type || 'image',
      },
    ];
  }
  return [];
}

async function registerMedia(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const media = normalizeMediaPayload(context.payload).filter((item) => item && item.fileID);
  if (!media.length) {
    return fail('MEDIA_FILE_REQUIRED', '先上传一张图片');
  }

  if (context.payload.recordId) {
    const record = await context.db.get(collections.timelineRecords, context.payload.recordId);
    if (!record || record.spaceId !== context.payload.spaceId) {
      return fail('RECORD_NOT_FOUND', '记录不存在');
    }
  }

  const timestamp = now();
  const assets = [];
  for (const item of media) {
    const asset = await context.db.set(collections.mediaAssets, createId('asset'), {
      createdAt: item.createdAt || timestamp,
      createdBy: context.openid,
      fileID: item.fileID,
      recordId: context.payload.recordId || item.recordId || '',
      spaceId: context.payload.spaceId,
      type: item.type || 'image',
    });
    assets.push(asset);
  }

  return ok({ assets });
}

module.exports = {
  registerMedia,
};
