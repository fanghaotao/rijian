const { collections } = require('./collections');
const { fail, ok } = require('./response');
const { requireActiveMember } = require('./space-guards');
const { getBusinessDateText, now } = require('./time');

const WISH_REACTIONS = new Set(['我也想去', '这个不错', '周末看看', '先放着']);
const WISH_SUPPLEMENT_KINDS = new Set(['reason', 'place', 'timing', 'budget', 'note']);

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function sortByCreatedAtDesc(items) {
  return [...items].sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')));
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

function isWishInteractive(wish) {
  return !wish.status || wish.status === 'active' || wish.status === 'continued';
}

async function decorateWish(context, space, wish, names) {
  const nameCache = names || new Map();
  async function getName(openid) {
    if (!nameCache.has(openid)) {
      nameCache.set(openid, await resolveMemberName(context, space, openid));
    }
    return nameCache.get(openid);
  }

  const reactions = [];
  for (const reaction of wish.reactions || []) {
    reactions.push({
      ...reaction,
      createdByName: await getName(reaction.createdBy),
    });
  }

  const supplements = [];
  for (const supplement of wish.supplements || []) {
    supplements.push({
      ...supplement,
      createdByName: await getName(supplement.createdBy),
    });
  }

  return {
    ...wish,
    createdByName: await getName(wish.createdBy),
    reactions,
    supplements,
  };
}

async function getWishForUpdate(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return { error: guard.error };
  }
  const wish = await context.db.get(collections.wishes, context.payload.wishId);
  if (!wish || wish.spaceId !== context.payload.spaceId) {
    return { error: fail('WISH_NOT_FOUND', '愿望不存在') };
  }
  return { guard, wish };
}

async function getOrCreateWishCompletionRecord(context, wish, timestamp) {
  const recordId = wish.completedRecordId || `wish-completion-${wish._id}`;
  const existing = await context.db.get(collections.timelineRecords, recordId);
  if (existing) {
    return existing;
  }
  return context.db.set(collections.timelineRecords, recordId, {
    anniversaryId: wish.anniversaryId || '',
    anniversaryYear: wish.anniversaryYear || '',
    category: wish.category || '',
    completedBy: context.openid,
    completionType: 'manual_wish',
    createdAt: timestamp,
    createdBy: context.openid,
    date: getBusinessDateText(timestamp),
    media: [],
    mood: '',
    moods: [],
    source: '来自愿望池',
    sourceType: 'wish_pool',
    spaceId: context.payload.spaceId,
    status: 'completed_together',
    title: wish.title,
    traces: [
      {
        createdAt: timestamp,
        id: createId('trace'),
        text: '这个愿望已经一起完成了。',
        type: 'completed',
        userId: context.openid,
      },
    ],
    updatedAt: timestamp,
    wishId: wish._id,
  });
}

async function createWish(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const title = String(context.payload.title || '').trim();
  if (!title) {
    return fail('WISH_TITLE_REQUIRED', '先写一个愿望');
  }

  const timestamp = now();
  const wish = await context.db.set(collections.wishes, createId('wish'), {
    category: context.payload.category || '想一起做',
    candidateAt: context.payload.isWeeklyCandidate ? timestamp : null,
    createdAt: timestamp,
    createdBy: context.openid,
    description: context.payload.description || '先放在这里，合适的时候再一起做。',
    doneAt: null,
    iconText: context.payload.iconText || '愿',
    anniversaryId: context.payload.anniversaryId || '',
    anniversaryYear: context.payload.anniversaryYear || '',
    isWeeklyCandidate: Boolean(context.payload.isWeeklyCandidate),
    pausedAt: null,
    pickedAt: null,
    reactions: [],
    spaceId: context.payload.spaceId,
    status: 'active',
    supplements: [],
    title,
    updatedAt: timestamp,
  });

  return ok({ wish: await decorateWish(context, guard.space, wish) });
}

async function listWishes(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const wishes = await context.db.where(collections.wishes, {
    spaceId: context.payload.spaceId,
  });
  const names = new Map();
  const namedWishes = [];
  for (const wish of sortByCreatedAtDesc(wishes)) {
    namedWishes.push(await decorateWish(context, guard.space, wish, names));
  }
  return ok({ wishes: namedWishes });
}

async function updateWishStatus(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const wish = await context.db.get(collections.wishes, context.payload.wishId);
  if (!wish || wish.spaceId !== context.payload.spaceId) {
    return fail('WISH_NOT_FOUND', '愿望不存在');
  }
  if (context.payload.status === 'done' && wish.status === 'picked_today') {
    return fail('WISH_IN_TODAY', '这个愿望已经在今天进行中，请从今日小行动完成');
  }
  if (context.payload.status === 'done' && wish.status === 'done' && wish.completedRecordId) {
    const record = await context.db.get(collections.timelineRecords, wish.completedRecordId);
    if (record) {
      return ok({
        record,
        wish: await decorateWish(context, guard.space, wish),
      });
    }
  }

  const timestamp = now();
  let record = null;
  const patch = {
    status: context.payload.status,
    updatedAt: timestamp,
  };
  if (context.payload.status === 'done') {
    record = await getOrCreateWishCompletionRecord(context, wish, timestamp);
    patch.completedBy = context.openid;
    patch.completedRecordId = record._id;
    patch.completionType = record.completionType || 'manual_wish';
    patch.doneAt = timestamp;
  }
  if (context.payload.status === 'paused') {
    patch.pausedAt = timestamp;
  }
  if (context.payload.status === 'picked_today') {
    patch.pickedAt = timestamp;
  }
  if (['done', 'paused', 'picked_today'].includes(context.payload.status)) {
    patch.candidateAt = null;
    patch.isWeeklyCandidate = false;
  }

  const nextWish = await context.db.update(collections.wishes, wish._id, patch);
  return ok({
    record,
    wish: await decorateWish(context, guard.space, nextWish),
  });
}

async function setWishWeeklyCandidate(context) {
  const result = await getWishForUpdate(context);
  if (result.error) {
    return result.error;
  }
  const isWeeklyCandidate = Boolean(context.payload.isWeeklyCandidate);
  if (isWeeklyCandidate && !isWishInteractive(result.wish)) {
    return fail('WISH_NOT_ACTIONABLE', '这个愿望现在不能设为本周候选');
  }
  const timestamp = now();
  const wish = await context.db.update(collections.wishes, result.wish._id, {
    candidateAt: isWeeklyCandidate ? timestamp : null,
    isWeeklyCandidate,
    updatedAt: timestamp,
  });
  return ok({ wish: await decorateWish(context, result.guard.space, wish) });
}

async function reactToWish(context) {
  const result = await getWishForUpdate(context);
  if (result.error) {
    return result.error;
  }
  if (!isWishInteractive(result.wish)) {
    return fail('WISH_NOT_ACTIONABLE', '这个愿望现在不能继续回应');
  }
  const text = String(context.payload.reaction || '').trim();
  if (!WISH_REACTIONS.has(text)) {
    return fail('WISH_REACTION_INVALID', '请选择一个轻回应');
  }
  const timestamp = now();
  const reactions = (result.wish.reactions || []).filter(
    (reaction) => reaction.createdBy !== context.openid,
  );
  reactions.push({
    createdAt: timestamp,
    createdBy: context.openid,
    id: createId('wish-reaction'),
    text,
  });
  const wish = await context.db.update(collections.wishes, result.wish._id, {
    reactions,
    updatedAt: timestamp,
  });
  return ok({ wish: await decorateWish(context, result.guard.space, wish) });
}

async function addWishSupplement(context) {
  const result = await getWishForUpdate(context);
  if (result.error) {
    return result.error;
  }
  if (!isWishInteractive(result.wish)) {
    return fail('WISH_NOT_ACTIONABLE', '这个愿望现在不能继续补充');
  }
  const kind = String(context.payload.kind || '').trim();
  const value = String(context.payload.value || '').trim();
  if (!WISH_SUPPLEMENT_KINDS.has(kind)) {
    return fail('WISH_SUPPLEMENT_KIND_INVALID', '请选择补充信息的类型');
  }
  if (!value) {
    return fail('WISH_SUPPLEMENT_REQUIRED', '先写一点补充信息');
  }
  if (value.length > 80) {
    return fail('WISH_SUPPLEMENT_TOO_LONG', '补充信息不能超过 80 个字');
  }
  const timestamp = now();
  const supplements = [
    ...(result.wish.supplements || []),
    {
      createdAt: timestamp,
      createdBy: context.openid,
      id: createId('wish-supplement'),
      kind,
      value,
    },
  ];
  const wish = await context.db.update(collections.wishes, result.wish._id, {
    supplements,
    updatedAt: timestamp,
  });
  return ok({ wish: await decorateWish(context, result.guard.space, wish) });
}

async function upsertImportantDay(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const title = String(context.payload.title || '').trim();
  if (!title) {
    return fail('IMPORTANT_DAY_TITLE_REQUIRED', '先写下日子名称');
  }

  const timestamp = now();
  const dayId = context.payload.dayId || createId('day');
  const existing = await context.db.get(collections.importantDays, dayId);
  const day = await context.db.set(collections.importantDays, dayId, {
    createdAt: existing ? existing.createdAt : timestamp,
    createdBy: existing ? existing.createdBy : context.openid,
    dateText: context.payload.dateText,
    hint: context.payload.hint || '已记录',
    spaceId: context.payload.spaceId,
    title,
    updatedAt: timestamp,
  });

  return ok({ day });
}

async function listImportantDays(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const importantDays = await context.db.where(collections.importantDays, {
    spaceId: context.payload.spaceId,
  });
  return ok({ importantDays: sortByCreatedAtDesc(importantDays) });
}

function createDefaultReminderSettings(spaceId, openid) {
  return {
    _id: `${spaceId}_${openid}`,
    anniversaryReminderEnabled: true,
    openid,
    pendingReminderEnabled: true,
    reminderTime: '21:30',
    spaceId,
    todayReminderEnabled: true,
    updatedAt: now(),
  };
}

async function getReminderSettings(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const id = `${context.payload.spaceId}_${context.openid}`;
  const settings = await context.db.get(collections.reminderSettings, id);
  return ok({
    settings: settings || createDefaultReminderSettings(context.payload.spaceId, context.openid),
  });
}

async function updateReminderSettings(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }

  const id = `${context.payload.spaceId}_${context.openid}`;
  const existing = await context.db.get(collections.reminderSettings, id);
  const settings = await context.db.set(collections.reminderSettings, id, {
    ...(existing || createDefaultReminderSettings(context.payload.spaceId, context.openid)),
    anniversaryReminderEnabled: context.payload.anniversaryReminderEnabled !== false,
    pendingReminderEnabled: context.payload.pendingReminderEnabled,
    reminderTime: context.payload.reminderTime || '21:30',
    todayReminderEnabled: context.payload.todayReminderEnabled,
    updatedAt: now(),
  });

  return ok({ settings });
}

module.exports = {
  addWishSupplement,
  createWish,
  getReminderSettings,
  listImportantDays,
  listWishes,
  reactToWish,
  setWishWeeklyCandidate,
  updateReminderSettings,
  updateWishStatus,
  upsertImportantDay,
};
