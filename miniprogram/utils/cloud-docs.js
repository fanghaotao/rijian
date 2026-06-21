function normalizeMedia(media) {
  return (media || []).map((item) => ({
    ...item,
    previewUrl: item.previewUrl || item.fileID || item.tempFilePath || '',
  }));
}

function normalizeDocument(document) {
  if (!document) {
    return null;
  }
  const next = {
    ...document,
    id: document.id || document._id || '',
  };
  if (Array.isArray(document.media)) {
    next.media = normalizeMedia(document.media);
  }
  return next;
}

function normalizeDocuments(documents) {
  return (documents || []).map(normalizeDocument);
}

function normalizeRecord(document, openid) {
  const record = normalizeDocument(document);
  if (!record) {
    return null;
  }
  const canRespond =
    record.createdBy !== openid &&
    (record.status === 'pending_partner' || record.status === 'archived');
  const traces = (record.traces || []).map((trace, index) => ({
    ...trace,
    id: trace.id || `legacy-trace-${index}`,
    userId: trace.userId === openid ? 'me' : 'partner',
  }));
  const media = (record.media || []).map((item, index) => ({
    ...item,
    id: item.id || item.fileID || `legacy-media-${index}`,
    owner: item.createdBy === openid ? 'me' : 'partner',
    previewUrl: item.previewUrl || item.fileID || item.tempFilePath || '',
  }));
  const sourceMoods = Array.isArray(record.moods)
    ? record.moods
    : record.mood
      ? [
          {
            id: `legacy-mood-${record.id}`,
            userId: record.respondedBy || record.createdBy,
            value: record.mood,
          },
        ]
      : [];
  const moods = sourceMoods.map((mood) => ({
    ...mood,
    owner: mood.userId === openid ? 'me' : 'partner',
  }));
  return {
    ...record,
    actionTitle: record.actionTitle || record.title || '',
    canRespond,
    cloudStatus: record.status,
    media,
    moods,
    myMood: moods.find((mood) => mood.owner === 'me') || null,
    partnerTrace: traces.find((trace) => trace.userId === 'partner') || null,
    partnerMood: moods.find((mood) => mood.owner === 'partner') || null,
    status:
      record.status === 'pending_partner' && record.createdBy !== openid
        ? 'pending_me'
        : record.status,
    traces,
  };
}

function normalizeRecords(documents, openid) {
  return (documents || []).map((document) => normalizeRecord(document, openid));
}

function requireCloudContext(app) {
  const session = app && typeof app.readCloudSession === 'function' ? app.readCloudSession() : null;
  const space = session && session.space;
  if (!app || !app.cloudStore || !space || !space._id) {
    const error = new Error('云端小空间还没有准备好');
    error.code = 'CLOUD_SPACE_NOT_READY';
    throw error;
  }
  return {
    openid: session.openid || '',
    space,
    spaceId: space._id,
    store: app.cloudStore,
  };
}

module.exports = {
  normalizeDocument,
  normalizeDocuments,
  normalizeMedia,
  normalizeRecord,
  normalizeRecords,
  requireCloudContext,
};
