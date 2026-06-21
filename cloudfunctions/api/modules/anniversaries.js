const { collections } = require('./collections');
const { fail, ok } = require('./response');
const { requireActiveMember } = require('./space-guards');
const { getCalendarDateText, now } = require('./time');
const {
  ANNIVERSARY_TYPES,
  decorateAnniversary,
  isDateText,
  selectHomeAnniversary,
  sortAnniversaries,
} = require('./anniversary-rules');

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function splitSpaceNames(names) {
  const parts = String(names || '')
    .split(' 和 ')
    .map((part) => part.trim())
    .filter(Boolean);
  return {
    ownerName: parts[0] || '我',
    partnerName: parts[1] || 'TA',
  };
}

async function resolveMemberName(context, space, openid) {
  const user = await context.db.get(collections.users, openid);
  if (user && String(user.nickName || '').trim()) {
    return String(user.nickName).trim();
  }
  if (space.memberNames && String(space.memberNames[openid] || '').trim()) {
    return String(space.memberNames[openid]).trim();
  }
  const legacyNames = splitSpaceNames(space.names);
  return openid === space.createdBy ? legacyNames.ownerName : legacyNames.partnerName;
}

async function getMemories(context, anniversaryId) {
  const records = await context.db.where(collections.timelineRecords, {
    anniversaryId,
    spaceId: context.payload.spaceId,
  });
  return records.filter((record) => !record.isArchived);
}

async function decorate(context, space, anniversary, todayText, includeDetails) {
  const memories = includeDetails ? await getMemories(context, anniversary._id) : [];
  const result = decorateAnniversary(anniversary, todayText, memories);
  return {
    ...result,
    coverPreviewUrl: result.coverFileID || '',
    createdByName: await resolveMemberName(context, space, result.createdBy),
  };
}

async function clearOtherFeatured(context, anniversaryId) {
  const anniversaries = await context.db.where(collections.importantDays, {
    spaceId: context.payload.spaceId,
  });
  for (const anniversary of anniversaries) {
    if (anniversary._id !== anniversaryId && anniversary.isFeatured) {
      await context.db.update(collections.importantDays, anniversary._id, {
        isFeatured: false,
        updatedAt: now(),
      });
    }
  }
}

async function upsertAnniversary(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const title = String(context.payload.title || '').trim();
  const dateText = String(context.payload.dateText || '').trim();
  const type = String(context.payload.type || 'annual');
  if (!title) {
    return fail('ANNIVERSARY_TITLE_REQUIRED', '先写下这个纪念日的名字');
  }
  if (!isDateText(dateText)) {
    return fail('ANNIVERSARY_DATE_INVALID', '请选择正确的纪念日期');
  }
  if (!ANNIVERSARY_TYPES.has(type)) {
    return fail('ANNIVERSARY_TYPE_INVALID', '请选择纪念日的计算方式');
  }

  const anniversaryId = context.payload.anniversaryId || createId('anniversary');
  const existing = await context.db.get(collections.importantDays, anniversaryId);
  if (existing && existing.spaceId !== context.payload.spaceId) {
    return fail('ANNIVERSARY_NOT_FOUND', '纪念日不存在');
  }
  if (context.payload.isFeatured) {
    await clearOtherFeatured(context, anniversaryId);
  }

  const timestamp = now();
  const hasCoverFileID = Object.prototype.hasOwnProperty.call(
    context.payload,
    'coverFileID',
  );
  const anniversary = await context.db.set(collections.importantDays, anniversaryId, {
    category: context.payload.category || (existing && existing.category) || 'relationship',
    coverFileID: hasCoverFileID
      ? context.payload.coverFileID || ''
      : (existing && existing.coverFileID) || '',
    createdAt: existing ? existing.createdAt : timestamp,
    createdBy: existing ? existing.createdBy : context.openid,
    dateText,
    isArchived: existing ? Boolean(existing.isArchived) : false,
    isFeatured: Boolean(context.payload.isFeatured),
    reminderEnabled: context.payload.reminderEnabled !== false,
    reminderLeadDays: [7, 1, 0],
    spaceId: context.payload.spaceId,
    story: String(context.payload.story || '').trim(),
    title,
    type,
    updatedAt: timestamp,
    updatedBy: context.openid,
  });
  const todayText = context.payload.today || getCalendarDateText();
  return ok({
    anniversary: await decorate(context, guard.space, anniversary, todayText, true),
  });
}

async function listAnniversaries(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }
  const todayText = context.payload.today || getCalendarDateText();
  const stored = await context.db.where(collections.importantDays, {
    spaceId: context.payload.spaceId,
  });
  const anniversaries = [];
  for (const anniversary of stored.filter((item) => !item.isArchived)) {
    anniversaries.push(await decorate(context, guard.space, anniversary, todayText, false));
  }
  const sorted = sortAnniversaries(anniversaries);
  return ok({
    anniversaries: sorted,
    homeAnniversary: selectHomeAnniversary(sorted),
  });
}

async function getAnniversary(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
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
  const wishes = await context.db.where(collections.wishes, {
    anniversaryId: anniversary._id,
    spaceId: context.payload.spaceId,
  });
  return ok({
    anniversary: await decorate(
      context,
      guard.space,
      anniversary,
      context.payload.today || getCalendarDateText(),
      true,
    ),
    plans: wishes.sort((left, right) =>
      String(right.createdAt || '').localeCompare(String(left.createdAt || '')),
    ),
  });
}

async function setFeaturedAnniversary(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }
  const anniversary = await context.db.get(
    collections.importantDays,
    context.payload.anniversaryId,
  );
  if (!anniversary || anniversary.spaceId !== context.payload.spaceId) {
    return fail('ANNIVERSARY_NOT_FOUND', '纪念日不存在');
  }
  const isFeatured = Boolean(context.payload.isFeatured);
  if (isFeatured) {
    await clearOtherFeatured(context, anniversary._id);
  }
  const next = await context.db.update(collections.importantDays, anniversary._id, {
    isFeatured,
    updatedAt: now(),
    updatedBy: context.openid,
  });
  return ok({
    anniversary: await decorate(
      context,
      guard.space,
      next,
      context.payload.today || getCalendarDateText(),
      true,
    ),
  });
}

async function archiveAnniversary(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }
  const anniversary = await context.db.get(
    collections.importantDays,
    context.payload.anniversaryId,
  );
  if (!anniversary || anniversary.spaceId !== context.payload.spaceId) {
    return fail('ANNIVERSARY_NOT_FOUND', '纪念日不存在');
  }
  const next = await context.db.update(collections.importantDays, anniversary._id, {
    archivedAt: now(),
    archivedBy: context.openid,
    isArchived: true,
    isFeatured: false,
    updatedAt: now(),
  });
  return ok({ anniversary: next });
}

module.exports = {
  archiveAnniversary,
  getAnniversary,
  listAnniversaries,
  setFeaturedAnniversary,
  upsertAnniversary,
};
