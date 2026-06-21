const { collections } = require('./collections');
const { fail, ok } = require('./response');
const { requireActiveMember } = require('./space-guards');
const { formatChinaDateTime, getBusinessDateText, now } = require('./time');
const { safeEnqueueNotification } = require('./notifications');
const { getOccurrenceDateText } = require('./anniversary-rules');

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function getTodayStateId(spaceId, date) {
  return `${spaceId}_${date}`;
}

function getDateText(payload) {
  if (payload.date) {
    return payload.date;
  }
  return getBusinessDateText();
}

function createDailyActionFromWish(wish) {
  return {
    anniversaryId: wish.anniversaryId || '',
    anniversaryYear: wish.anniversaryYear || '',
    id: `wish-action-${wish._id}`,
    hint: wish.description || '',
    source: 'wish_pool',
    tags: ['来自愿望池', wish.category || '想一起做'],
    title: wish.title,
    wishId: wish._id,
  };
}

function createDailyActionFromAnniversary(anniversary, date, anniversaryYear) {
  const targetYear = String(anniversaryYear || date || '').slice(0, 4);
  const currentYear = String(date || '').slice(0, 4);
  const isHistorical = targetYear !== currentYear;
  return {
    anniversaryId: anniversary._id,
    anniversaryYear: targetYear,
    category: anniversary.category || 'relationship',
    hint: isHistorical
      ? `回到 ${targetYear} 年，为「${anniversary.title}」补上一张照片或一句话。`
      : `不用准备得很盛大，为「${anniversary.title}」留下一张照片或一句话就好。`,
    id: `anniversary-action-${anniversary._id}-${targetYear}`,
    memoryDate: getOccurrenceDateText(anniversary.dateText, Number(targetYear)),
    source: 'anniversary',
    tags: ['来自纪念日', anniversary.title],
    title: isHistorical
      ? `补上「${anniversary.title}」${targetYear} 年的纪念`
      : `为「${anniversary.title}」留下今年的纪念`,
  };
}

function canReplaceTodayState(todayState) {
  return !todayState || todayState.status === 'idle' || todayState.status === 'accepted';
}

function canStartWishTodayState(todayState) {
  return !todayState || todayState.status === 'idle';
}

function isWishActionable(wish) {
  return !wish.status || wish.status === 'active' || wish.status === 'continued';
}

function normalizeMedia(media, openid) {
  const timestamp = now();
  return (media || []).map((item, index) => ({
    createdAt: item.createdAt || timestamp,
    createdBy: item.createdBy || openid,
    fileID: item.fileID,
    id: item.id || item.fileID || `media-${Date.now()}-${index}`,
    type: item.type || 'image',
  }));
}

function createTrace(openid, text, type) {
  return {
    createdAt: now(),
    id: createId('trace'),
    text,
    type: type || 'text',
    userId: openid,
  };
}

function normalizeMoods(record) {
  if (Array.isArray(record.moods)) {
    return record.moods;
  }
  if (!record.mood) {
    return [];
  }
  return [
    {
      createdAt: record.respondedAt || record.createdAt || now(),
      id: `legacy-mood-${record._id}`,
      userId: record.respondedBy || record.createdBy,
      value: record.mood,
    },
  ];
}

function upsertMood(record, openid, value, timestamp) {
  const moods = normalizeMoods(record).filter((mood) => mood.userId !== openid);
  if (value) {
    moods.push({
      createdAt: timestamp,
      id: `mood-${openid}`,
      userId: openid,
      value,
    });
  }
  return moods;
}

function getLegacyContentId(prefix, index) {
  return `${prefix}-${index}`;
}

function getContentIndex(items, contentId, prefix) {
  return (items || []).findIndex(
    (item, index) =>
      item.id === contentId ||
      item.fileID === contentId ||
      getLegacyContentId(prefix, index) === contentId,
  );
}

function getLatestMood(moods) {
  const visible = (moods || []).filter((mood) => !mood.removed && mood.value);
  return visible.length ? visible[visible.length - 1].value : '';
}

function getSourceLabel(source) {
  if (source === 'wish_pool') {
    return '来自愿望池';
  }
  if (source === 'custom') {
    return '自定义';
  }
  if (source === 'anniversary') {
    return '来自纪念日';
  }
  return '今日小行动';
}

function getDefaultResponseText(responseType) {
  const texts = {
    completed: '我也完成了',
    later: '改天一起做',
    note: '我补上这一半',
    seen: '我看见了',
  };
  return texts[responseType] || texts.seen;
}

function validateDailyAction(dailyAction) {
  const title = String(dailyAction.title || '').trim();
  if (!title) {
    return fail('TODAY_ACTION_REQUIRED', '先选择一个今日小行动');
  }
  if (dailyAction.source === 'custom' && Array.from(title).length > 20) {
    return fail('CUSTOM_ACTION_TITLE_TOO_LONG', '自定义小行动标题最多 20 个字');
  }
  dailyAction.title = title;
  return null;
}

async function continueWishFromRecord(context, record, timestamp) {
  if (record.wishId) {
    return context.db.update(collections.wishes, record.wishId, {
      candidateAt: timestamp,
      completedBy: '',
      completedRecordId: '',
      completionType: '',
      continuedAt: timestamp,
      doneAt: null,
      isWeeklyCandidate: true,
      pausedAt: null,
      pickedAt: null,
      status: 'continued',
      updatedAt: timestamp,
    });
  }

  const wishId = record.continuedWishId || createId('wish');
  const existing = await context.db.get(collections.wishes, wishId);
  if (existing) {
    return existing;
  }

  return context.db.set(collections.wishes, wishId, {
    category: record.category || '想做',
    candidateAt: timestamp,
    continuedAt: timestamp,
    createdAt: timestamp,
    createdBy: context.openid,
    description: `从 ${record.date} 的小行动继续。`,
    doneAt: null,
    iconText: '续',
    isWeeklyCandidate: true,
    pausedAt: null,
    pickedAt: null,
    reactions: [],
    sourceRecordId: record._id,
    spaceId: context.payload.spaceId,
    status: 'continued',
    supplements: [],
    title: record.title,
    updatedAt: timestamp,
  });
}

function sortRecords(records) {
  return [...records].sort((left, right) => {
    const dateCompare = String(right.date || '').localeCompare(String(left.date || ''));
    if (dateCompare !== 0) {
      return dateCompare;
    }
    return String(right.createdAt || '').localeCompare(String(left.createdAt || ''));
  });
}

async function setAcceptedToday(context, dailyAction, date) {
  const timestamp = now();
  return context.db.set(collections.todayStates, getTodayStateId(context.payload.spaceId, date), {
    createdAt: timestamp,
    createdBy: context.openid,
    dailyAction,
    date,
    pendingRecordId: '',
    spaceId: context.payload.spaceId,
    status: 'accepted',
    updatedAt: timestamp,
    updatedBy: context.openid,
  });
}

async function setIdleToday(context, dailyAction, date) {
  const timestamp = now();
  return context.db.set(collections.todayStates, getTodayStateId(context.payload.spaceId, date), {
    createdAt: timestamp,
    createdBy: context.openid,
    dailyAction,
    date,
    pendingRecordId: '',
    spaceId: context.payload.spaceId,
    status: 'idle',
    updatedAt: timestamp,
    updatedBy: context.openid,
  });
}

async function getReplaceableTodayState(context, date) {
  const todayState = await context.db.get(collections.todayStates, getTodayStateId(context.payload.spaceId, date));
  if (!canReplaceTodayState(todayState)) {
    return {
      error: fail('TODAY_ALREADY_STARTED', '今天的小行动还没有完成，先不要替换它。'),
    };
  }

  return { todayState };
}

async function getWishStartableTodayState(context, date) {
  const todayState = await context.db.get(collections.todayStates, getTodayStateId(context.payload.spaceId, date));
  if (!canStartWishTodayState(todayState)) {
    return {
      error: fail('TODAY_ALREADY_STARTED', '今天的小行动还没有完成，先不要替换它。'),
    };
  }

  return { todayState };
}

async function getToday(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const date = getDateText(context.payload);
  const todayState = await context.db.get(collections.todayStates, getTodayStateId(context.payload.spaceId, date));
  return ok({
    todayState: todayState || {
      date,
      dailyAction: null,
      pendingRecordId: '',
      spaceId: context.payload.spaceId,
      status: 'idle',
    },
  });
}

async function acceptToday(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const date = getDateText(context.payload);
  const replaceable = await getReplaceableTodayState(context, date);
  if (replaceable.error) {
    return replaceable.error;
  }

  const dailyAction = {
    ...(context.payload.dailyAction || {}),
    source: (context.payload.dailyAction && context.payload.dailyAction.source) || 'system',
  };
  const validationError = validateDailyAction(dailyAction);
  if (validationError) {
    return validationError;
  }

  const todayState = await setAcceptedToday(context, dailyAction, date);
  return ok({ todayState });
}

async function changeToday(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const date = getDateText(context.payload);
  const replaceable = await getReplaceableTodayState(context, date);
  if (replaceable.error) {
    return replaceable.error;
  }

  const dailyAction = {
    ...(context.payload.dailyAction || {}),
    source: (context.payload.dailyAction && context.payload.dailyAction.source) || 'system',
  };
  const validationError = validateDailyAction(dailyAction);
  if (validationError) {
    return validationError;
  }

  const todayState = await setIdleToday(context, dailyAction, date);
  return ok({ todayState });
}

async function startTodayFromWish(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const date = getDateText(context.payload);
  const startable = await getWishStartableTodayState(context, date);
  if (startable.error) {
    return startable.error;
  }

  const wish = await context.db.get(collections.wishes, context.payload.wishId);
  if (!wish || wish.spaceId !== context.payload.spaceId) {
    return fail('WISH_NOT_FOUND', '愿望不存在');
  }
  if (!isWishActionable(wish)) {
    return fail('WISH_NOT_ACTIONABLE', '这个愿望暂时不适合放到今天');
  }

  const timestamp = now();
  const dailyAction = createDailyActionFromWish(wish);
  const todayState = await setAcceptedToday(context, dailyAction, date);
  const nextWish = await context.db.update(collections.wishes, wish._id, {
    candidateAt: null,
    isWeeklyCandidate: false,
    pickedAt: timestamp,
    status: 'picked_today',
    updatedAt: timestamp,
  });

  return ok({ todayState, wish: nextWish });
}

async function startTodayFromAnniversary(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const date = getDateText(context.payload);
  const startable = await getWishStartableTodayState(context, date);
  if (startable.error) {
    return startable.error;
  }
  const anniversary = await context.db.get(
    collections.importantDays,
    context.payload.anniversaryId,
  );
  if (
    !anniversary ||
    anniversary.spaceId !== context.payload.spaceId ||
    anniversary.isArchived
  ) {
    return fail('ANNIVERSARY_NOT_FOUND', '纪念日不存在');
  }
  const requestedYear = String(context.payload.anniversaryYear || '').trim();
  const originYear = Number(String(anniversary.dateText || '').slice(0, 4));
  const currentYear = Number(String(date || '').slice(0, 4));
  if (
    requestedYear &&
    (!/^\d{4}$/.test(requestedYear) ||
      Number(requestedYear) < originYear ||
      Number(requestedYear) > currentYear)
  ) {
    return fail('ANNIVERSARY_YEAR_INVALID', '请选择正确的纪念年份');
  }
  const dailyAction = createDailyActionFromAnniversary(
    anniversary,
    date,
    requestedYear || currentYear,
  );
  const todayState = await setAcceptedToday(context, dailyAction, date);
  return ok({ anniversary, todayState });
}

async function submitToday(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const timestamp = now();
  const date = getDateText(context.payload);
  const replaceable = await getReplaceableTodayState(context, date);
  if (replaceable.error) {
    return replaceable.error;
  }

  const dailyAction = context.payload.dailyAction || {};
  const recordDate =
    dailyAction.memoryDate && dailyAction.anniversaryId
      ? dailyAction.memoryDate
      : date;
  const validationError = validateDailyAction(dailyAction);
  if (validationError) {
    return validationError;
  }
  const record = await context.db.set(collections.timelineRecords, createId('record'), {
    anniversaryId: dailyAction.anniversaryId || '',
    anniversaryYear: dailyAction.anniversaryYear || '',
    activityDate: date,
    category: dailyAction.category || '',
    completionType: dailyAction.anniversaryId
      ? 'anniversary_memory'
      : dailyAction.wishId
        ? 'today_action'
        : '',
    createdAt: timestamp,
    createdBy: context.openid,
    date: recordDate,
    media: normalizeMedia(context.payload.media, context.openid),
    mood: context.payload.mood || '',
    moods: context.payload.mood
      ? upsertMood({}, context.openid, context.payload.mood, timestamp)
      : [],
    source: getSourceLabel(dailyAction.source),
    sourceType: dailyAction.source || 'system',
    spaceId: context.payload.spaceId,
    status: 'pending_partner',
    title: dailyAction.title,
    traces: [createTrace(context.openid, context.payload.note || '我把这一半先留下了。')],
    updatedAt: timestamp,
    wishId: dailyAction.wishId || '',
  });

  const todayState = await context.db.set(collections.todayStates, getTodayStateId(context.payload.spaceId, date), {
    createdAt: timestamp,
    createdBy: context.openid,
    dailyAction,
    date,
    pendingRecordId: record._id,
    spaceId: context.payload.spaceId,
    status: 'waiting_partner',
    updatedAt: timestamp,
    updatedBy: context.openid,
  });

  if (dailyAction.wishId) {
    await context.db.update(collections.wishes, dailyAction.wishId, {
      pickedAt: timestamp,
      status: 'picked_today',
      updatedAt: timestamp,
    });
  }

  return ok({ record, todayState });
}

async function appendToday(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const record = await context.db.get(collections.timelineRecords, context.payload.recordId);
  if (!record || record.spaceId !== context.payload.spaceId) {
    return fail('RECORD_NOT_FOUND', '记录不存在');
  }
  if (record.createdBy !== context.openid) {
    return fail('RECORD_APPEND_FORBIDDEN', '只能补充自己先留下的记录');
  }
  if (record.status !== 'pending_partner') {
    return fail('RECORD_ALREADY_RESPONDED', '这条记录已经收束，不能继续追加');
  }

  const nextRecord = await context.db.update(collections.timelineRecords, record._id, {
    media: [...(record.media || []), ...normalizeMedia(context.payload.media, context.openid)],
    mood: context.payload.mood || record.mood || '',
    moods: context.payload.mood
      ? upsertMood(record, context.openid, context.payload.mood, now())
      : normalizeMoods(record),
    traces: [...(record.traces || []), createTrace(context.openid, context.payload.note || '再补一句。')],
    updatedAt: now(),
  });

  return ok({ record: nextRecord });
}

async function respondToday(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const record = await context.db.get(collections.timelineRecords, context.payload.recordId);
  if (!record || record.spaceId !== context.payload.spaceId) {
    return fail('RECORD_NOT_FOUND', '记录不存在');
  }
  if (record.createdBy === context.openid) {
    return fail('RECORD_RESPONSE_FORBIDDEN', '只能由对方回应这条记录');
  }
  if (!['pending_partner', 'archived'].includes(record.status)) {
    return fail('RECORD_ALREADY_RESPONDED', '这条记录已经回应过了');
  }

  const responseType = context.payload.responseType || 'seen';
  if (!['seen', 'completed', 'later', 'note'].includes(responseType)) {
    return fail('RESPONSE_TYPE_INVALID', '回应方式不正确');
  }

  const timestamp = now();
  let continuedWish = null;
  if (responseType === 'later') {
    continuedWish = await continueWishFromRecord(context, record, timestamp);
  }

  const nextRecord = await context.db.update(collections.timelineRecords, record._id, {
    continuedWishId: continuedWish ? continuedWish._id : record.continuedWishId || '',
    media: [...(record.media || []), ...normalizeMedia(context.payload.media, context.openid)],
    mood: context.payload.mood || record.mood || '',
    moods: context.payload.mood
      ? upsertMood(record, context.openid, context.payload.mood, timestamp)
      : normalizeMoods(record),
    respondedAt: timestamp,
    respondedBy: context.openid,
    responseType,
    status: responseType === 'completed' ? 'completed_together' : 'responded',
    traces: [
      ...(record.traces || []),
      createTrace(
        context.openid,
        context.payload.responseText || getDefaultResponseText(responseType),
        responseType === 'note' ? 'text' : responseType,
      ),
    ],
    updatedAt: timestamp,
  });

  const activityDate = record.activityDate || record.date;
  const todayState = await context.db.set(collections.todayStates, getTodayStateId(context.payload.spaceId, activityDate), {
    createdAt: timestamp,
    createdBy: record.createdBy,
    dailyAction: {
      anniversaryId: record.anniversaryId || '',
      anniversaryYear: record.anniversaryYear || '',
      id: record.wishId ? `wish-action-${record.wishId}` : record._id,
      source: record.sourceType || (record.wishId ? 'wish_pool' : 'system'),
      title: record.title,
      wishId: record.wishId || '',
    },
    date: activityDate,
    pendingRecordId: '',
    spaceId: context.payload.spaceId,
    status: 'saved',
    updatedAt: timestamp,
    updatedBy: context.openid,
  });

  if (record.wishId && responseType !== 'later') {
    await context.db.update(collections.wishes, record.wishId, {
      completedBy: context.openid,
      completedRecordId: nextRecord._id,
      completionType: 'today_action',
      doneAt: timestamp,
      status: 'done',
      updatedAt: timestamp,
    });
  }

  await safeEnqueueNotification(context, {
    dedupeKey: `response-received:${nextRecord._id}`,
    page: `pages/timeline-detail/index?id=${nextRecord._id}`,
    recipientOpenid: record.createdBy,
    sourceId: nextRecord._id,
    spaceId: context.payload.spaceId,
    type: 'response_received',
    values: {
      note: '打开小空间，看看 TA 留下的这一半。',
      responder: 'TA',
      time: formatChinaDateTime(timestamp),
      title: nextRecord.title,
    },
  });

  return ok({ continuedWish, record: nextRecord, todayState });
}

async function manageOwnRecordContent(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const record = await context.db.get(collections.timelineRecords, context.payload.recordId);
  if (!record || record.spaceId !== context.payload.spaceId) {
    return fail('RECORD_NOT_FOUND', '记录不存在');
  }

  const contentType = context.payload.contentType;
  const operation = context.payload.operation;
  const timestamp = now();
  const patch = {
    updatedAt: timestamp,
  };

  if (contentType === 'trace') {
    const traces = [...(record.traces || [])];
    const index = getContentIndex(traces, context.payload.contentId, 'legacy-trace');
    if (index < 0) {
      return fail('RECORD_CONTENT_NOT_FOUND', '这段文字不存在');
    }
    if (traces[index].userId !== context.openid) {
      return fail('RECORD_CONTENT_FORBIDDEN', '只能管理自己留下的文字');
    }
    if (operation === 'update') {
      if (traces[index].removed) {
        return fail('RECORD_CONTENT_REMOVED', '这段文字已经移除');
      }
      const value = String(context.payload.value || '').trim();
      if (!value) {
        return fail('RECORD_CONTENT_REQUIRED', '先写一点内容');
      }
      if (Array.from(value).length > 200) {
        return fail('RECORD_CONTENT_TOO_LONG', '文字不能超过 200 个字');
      }
      traces[index] = {
        ...traces[index],
        editedAt: timestamp,
        id: traces[index].id || getLegacyContentId('legacy-trace', index),
        removed: false,
        removedAt: null,
        text: value,
      };
    } else if (operation === 'remove') {
      traces[index] = {
        ...traces[index],
        editedAt: timestamp,
        id: traces[index].id || getLegacyContentId('legacy-trace', index),
        removed: true,
        removedAt: timestamp,
        text: '',
      };
    } else {
      return fail('RECORD_CONTENT_OPERATION_INVALID', '文字操作不正确');
    }
    patch.traces = traces;
  } else if (contentType === 'media') {
    if (operation !== 'remove') {
      return fail('RECORD_CONTENT_OPERATION_INVALID', '图片只支持移除');
    }
    const media = [...(record.media || [])];
    const index = getContentIndex(media, context.payload.contentId, 'legacy-media');
    if (index < 0) {
      return fail('RECORD_CONTENT_NOT_FOUND', '图片不存在');
    }
    if (media[index].createdBy !== context.openid) {
      return fail('RECORD_CONTENT_FORBIDDEN', '只能移除自己上传的图片');
    }
    media[index] = {
      ...media[index],
      fileID: '',
      id: media[index].id || getLegacyContentId('legacy-media', index),
      removed: true,
      removedAt: timestamp,
      removedBy: context.openid,
    };
    patch.media = media;
  } else if (contentType === 'mood') {
    const moods = normalizeMoods(record);
    const index = moods.findIndex((mood) => mood.userId === context.openid);
    if (operation === 'update') {
      if (index < 0) {
        return fail('RECORD_CONTENT_NOT_FOUND', '你还没有留下心情');
      }
      if (moods[index].removed) {
        return fail('RECORD_CONTENT_REMOVED', '这个心情已经移除');
      }
      const value = String(context.payload.value || '').trim();
      if (!value) {
        return fail('RECORD_CONTENT_REQUIRED', '先选择一个心情');
      }
      if (Array.from(value).length > 12) {
        return fail('RECORD_CONTENT_TOO_LONG', '心情不能超过 12 个字');
      }
      const nextMood = {
        createdAt: moods[index].createdAt,
        editedAt: timestamp,
        id: moods[index].id,
        removed: false,
        removedAt: null,
        userId: context.openid,
        value,
      };
      moods[index] = nextMood;
    } else if (operation === 'remove') {
      if (index < 0) {
        return fail('RECORD_CONTENT_NOT_FOUND', '你还没有留下心情');
      }
      moods[index] = {
        ...moods[index],
        editedAt: timestamp,
        removed: true,
        removedAt: timestamp,
        value: '',
      };
    } else {
      return fail('RECORD_CONTENT_OPERATION_INVALID', '心情操作不正确');
    }
    patch.mood = getLatestMood(moods);
    patch.moods = moods;
  } else {
    return fail('RECORD_CONTENT_TYPE_INVALID', '内容类型不正确');
  }

  const nextRecord = await context.db.update(
    collections.timelineRecords,
    record._id,
    patch,
  );
  return ok({ record: nextRecord });
}

async function listRecords(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const currentDate = getDateText(context.payload);
  const records = await context.db.where(collections.timelineRecords, {
    spaceId: context.payload.spaceId,
  });
  const normalizedRecords = await Promise.all(
    records.map((record) => {
      const activityDate = record.activityDate || record.date;
      if (record.status === 'pending_partner' && String(activityDate || '') < currentDate) {
        return context.db.update(collections.timelineRecords, record._id, {
          archivedAt: now(),
          status: 'archived',
          updatedAt: now(),
        });
      }
      return record;
    }),
  );
  return ok({ records: sortRecords(normalizedRecords) });
}

async function getRecord(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const record = await context.db.get(collections.timelineRecords, context.payload.recordId);
  if (!record || record.spaceId !== context.payload.spaceId) {
    return fail('RECORD_NOT_FOUND', '记录不存在');
  }

  return ok({ record });
}

module.exports = {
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
};
