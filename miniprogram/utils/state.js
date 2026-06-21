function resolveTodayViewModel(input) {
  const dailyAction = input.dailyAction || {};

  if (input.pendingRecord) {
    return {
      kind: 'pending_me',
      title: 'TA 给今天留了一半',
      subtitle: input.pendingRecord.actionTitle || dailyAction.title || '',
      hint: '一句回应也可以。',
      primaryText: '我看见了',
      secondaryText: '补上我这一半',
      record: input.pendingRecord,
    };
  }

  if (input.todayState === 'accepted') {
    return {
      kind: 'accepted',
      title: '你已经接下今天的小事',
      subtitle: dailyAction.title,
      hint: '先留下你这一半就好。',
      primaryText: '去完成',
      secondaryText: '先这样放着',
      tags: dailyAction.tags || [],
      action: dailyAction,
    };
  }

  if (input.todayState === 'waiting_partner') {
    return {
      kind: 'waiting_partner',
      title: '你给今天留了一半',
      subtitle: dailyAction.title,
      hint: '先这样留下也很好，对方可以之后再回应。',
      primaryText: '再补一句',
      secondaryText: '看看今天',
      tags: ['已留下'],
      action: dailyAction,
    };
  }

  if (input.todayState === 'saved') {
    return {
      kind: 'saved',
      title: '今天已经被你们留住了',
      subtitle: dailyAction.title,
      hint: '这些小事会慢慢变成你们的回忆。',
      primaryText: '看看今天',
      secondaryText: '添加一个愿望',
      tags: ['已回应'],
      action: dailyAction,
    };
  }

  return {
    kind: 'recommendation',
    title: dailyAction.title,
    subtitle: '今日小行动',
    hint: dailyAction.hint || '今天也可以只留下一点点。',
    primaryText: '接受',
    secondaryText: '换一个',
    extraText: '从愿望池抽一个',
    customText: '自定义',
    tags: dailyAction.tags || [],
    action: dailyAction,
  };
}

function normalizeMediaFile(file) {
  return {
    tempFilePath: file.tempFilePath,
    type: file.type || 'image',
  };
}

function appendSelectedMedia(currentMedia, selectedFiles, limit) {
  const maxCount = limit || 3;
  const existing = currentMedia || [];
  const remainingBefore = Math.max(maxCount - existing.length, 0);
  const selected = (selectedFiles || []).slice(0, remainingBefore).map(normalizeMediaFile);
  const media = [...existing, ...selected];

  return {
    addedCount: selected.length,
    media,
    remaining: Math.max(maxCount - media.length, 0),
  };
}

function pickWishCandidate(wishes) {
  const activeWishes = (wishes || []).filter(isWishActionable);
  return (
    activeWishes.find((wish) => wish.isWeeklyCandidate) ||
    activeWishes.find((wish) => wish.status === 'active') ||
    activeWishes[0] ||
    null
  );
}

function getWeeklyCandidates(wishes, limit) {
  const maxCount = limit || 3;
  return (wishes || [])
    .filter((wish) => isWishActionable(wish) && wish.isWeeklyCandidate)
    .slice(0, maxCount);
}

function isWishActionable(wish) {
  return !wish.status || wish.status === 'active' || wish.status === 'continued';
}

function createDailyActionFromWish(wish) {
  return {
    id: `wish-action-${wish.id}`,
    hint: wish.description,
    source: 'wish_pool',
    tags: ['来自愿望池', wish.category],
    title: wish.title,
    wishId: wish.id,
  };
}

function canStartTodayAction(todayState) {
  return todayState === 'idle';
}

function getPrivateSpaceRedirect(state) {
  const space = (state && state.space) || {};
  if (space.isClosed) {
    return '/pages/removed-space/index';
  }
  if (!space.isBound) {
    return '/pages/welcome/index';
  }
  return '';
}

function groupTimelineRecords(records) {
  const map = new Map();

  for (const record of records || []) {
    if (!map.has(record.date)) {
      map.set(record.date, []);
    }
    map.get(record.date).push(record);
  }

  return Array.from(map.entries())
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, groupRecords]) => ({
      date,
      records: groupRecords,
    }));
}

function applyRecordResponse(record, response) {
  return {
    ...record,
    status: 'responded',
    traces: [...(record.traces || []), response],
  };
}

module.exports = {
  applyRecordResponse,
  appendSelectedMedia,
  canStartTodayAction,
  createDailyActionFromWish,
  getPrivateSpaceRedirect,
  getWeeklyCandidates,
  groupTimelineRecords,
  isWishActionable,
  pickWishCandidate,
  resolveTodayViewModel,
};
