const { collections } = require('./collections');
const { fail, ok } = require('./response');
const { safeEnqueueNotification } = require('./notifications');
const { addDays, formatChinaDateTime, now } = require('./time');

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function createInviteCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function cleanName(value) {
  return String(value || '').trim();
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

async function ensureUser(context) {
  const existing = await context.db.get(collections.users, context.openid);
  const timestamp = now();

  if (existing) {
    const next = await context.db.update(collections.users, context.openid, {
      avatarUrl: context.payload.avatarUrl || existing.avatarUrl || '',
      nickName: context.payload.nickName || existing.nickName || '',
      updatedAt: timestamp,
    });
    return ok({ user: next });
  }

  const user = await context.db.set(collections.users, context.openid, {
    avatarUrl: context.payload.avatarUrl || '',
    createdAt: timestamp,
    nickName: context.payload.nickName || '',
    openid: context.openid,
    updatedAt: timestamp,
  });

  return ok({ user });
}

async function findCurrentMembership(db, openid) {
  const memberships = await db.where(collections.spaceMembers, {
    openid,
    status: 'active',
  });
  const matches = [];

  for (const membership of memberships) {
    const space = await db.get(collections.spaces, membership.spaceId);
    if (space && (space.status === 'active' || space.status === 'pending' || space.status === 'closed')) {
      matches.push({
        membership,
        space,
      });
    }
  }

  const priority = {
    active: 3,
    pending: 2,
    closed: 1,
  };
  matches.sort((left, right) => {
    const statusCompare = priority[right.space.status] - priority[left.space.status];
    if (statusCompare !== 0) {
      return statusCompare;
    }
    return String(right.space.updatedAt || '').localeCompare(String(left.space.updatedAt || ''));
  });
  return matches[0] || null;
}

async function bootstrap(context) {
  const ensured = await ensureUser(context);
  const current = await findCurrentMembership(context.db, context.openid);

  if (!current) {
    return ok({
      openid: context.openid,
      space: null,
      status: 'unbound',
      user: ensured.data.user,
    });
  }

  return ok({
    member: current.membership,
    openid: context.openid,
    space: current.space,
    status: current.space.status === 'closed' ? 'closed' : 'bound',
    user: ensured.data.user,
  });
}

async function createSpace(context) {
  const requestedMyName = cleanName(context.payload.myName);
  const requestedPartnerName = cleanName(context.payload.partnerName);
  const ensured = await ensureUser({
    ...context,
    payload: {
      ...context.payload,
      nickName: requestedMyName || context.payload.nickName,
    },
  });
  const myName = requestedMyName || cleanName(ensured.data.user.nickName) || '我';
  const partnerName = requestedPartnerName || 'TA';
  const timestamp = now();
  const spaceId = createId('space');
  const space = await context.db.set(collections.spaces, spaceId, {
    closedAt: null,
    createdAt: timestamp,
    createdBy: context.openid,
    memberNames: {
      [context.openid]: myName,
    },
    members: [context.openid],
    mode: context.payload.mode || '同城但忙碌',
    names: context.payload.names || `${myName} 和 ${partnerName}`,
    note: context.payload.note || '这是只属于你们两个人的小空间。',
    openedAt: null,
    pendingPartnerName: partnerName,
    status: 'pending',
    updatedAt: timestamp,
  });

  await context.db.set(collections.spaceMembers, `${spaceId}_${context.openid}`, {
    joinedAt: timestamp,
    openid: context.openid,
    role: 'owner',
    spaceId,
    status: 'active',
  });

  return ok({ space, user: ensured.data.user });
}

async function createInvitation(context) {
  const space = await context.db.get(collections.spaces, context.payload.spaceId);
  if (!space) {
    return fail('SPACE_NOT_FOUND', '小空间不存在');
  }
  if (space.createdBy !== context.openid) {
    return fail('NOT_SPACE_OWNER', '只有创建者可以生成邀请');
  }
  if (space.status !== 'pending') {
    return fail('SPACE_NOT_PENDING', '这个小空间已经不能生成邀请');
  }

  const timestamp = now();
  const invitation = await context.db.set(collections.invitations, createId('invite'), {
    acceptedAt: null,
    acceptedBy: '',
    code: createInviteCode(),
    createdAt: timestamp,
    createdBy: context.openid,
    expiresAt: addDays(timestamp, 7),
    spaceId: space._id,
    status: 'pending',
  });

  return ok({ invitation });
}

async function acceptInvitation(context) {
  const ensured = await ensureUser(context);
  const matches = await context.db.where(collections.invitations, {
    code: context.payload.code,
  });
  const invitation = matches[0];
  if (!invitation) {
    return fail('INVITE_NOT_FOUND', '邀请不存在');
  }
  if (invitation.status !== 'pending') {
    return fail('INVITE_NOT_PENDING', '邀请已经不可用');
  }
  if (invitation.createdBy === context.openid) {
    return fail('INVITE_CREATOR_CANNOT_ACCEPT', '不能接受自己发出的邀请');
  }

  const space = await context.db.get(collections.spaces, invitation.spaceId);
  if (!space || space.status !== 'pending') {
    return fail('SPACE_NOT_PENDING', '这个小空间已经不能加入');
  }

  const timestamp = now();
  const legacyNames = splitSpaceNames(space.names);
  const ownerName =
    (space.memberNames && space.memberNames[space.createdBy]) ||
    legacyNames.ownerName;
  const partnerName =
    cleanName(ensured.data.user.nickName) ||
    cleanName(space.pendingPartnerName) ||
    legacyNames.partnerName;
  const nextSpace = await context.db.update(collections.spaces, space._id, {
    memberNames: {
      ...(space.memberNames || {}),
      [space.createdBy]: ownerName,
      [context.openid]: partnerName,
    },
    members: Array.from(new Set([...(space.members || []), context.openid])),
    names: `${ownerName} 和 ${partnerName}`,
    openedAt: timestamp,
    status: 'active',
    updatedAt: timestamp,
  });
  await context.db.set(collections.spaceMembers, `${space._id}_${context.openid}`, {
    joinedAt: timestamp,
    openid: context.openid,
    role: 'partner',
    spaceId: space._id,
    status: 'active',
  });
  await context.db.update(collections.invitations, invitation._id, {
    acceptedAt: timestamp,
    acceptedBy: context.openid,
    status: 'accepted',
  });

  await safeEnqueueNotification(context, {
    dedupeKey: `partner-joined:${invitation._id}`,
    page: 'pages/today/index',
    recipientOpenid: invitation.createdBy,
    sourceId: invitation._id,
    spaceId: space._id,
    type: 'partner_joined',
    values: {
      name: partnerName,
      note: '你们的小空间已经正式打开。',
      time: formatChinaDateTime(timestamp),
      title: `${partnerName} 已加入`,
    },
  });

  return ok({ space: nextSpace, user: ensured.data.user });
}

async function closeSpace(context) {
  const space = await context.db.get(collections.spaces, context.payload.spaceId);
  if (!space) {
    return fail('SPACE_NOT_FOUND', '小空间不存在');
  }
  if (!(space.members || []).includes(context.openid)) {
    return fail('NOT_MEMBER', '你不在这个小空间里');
  }

  const timestamp = now();
  const nextSpace = await context.db.update(collections.spaces, space._id, {
    closedAt: timestamp,
    status: 'closed',
    updatedAt: timestamp,
  });
  const queuedNotifications = await context.db.where(
    collections.notificationDeliveries,
    {
      spaceId: space._id,
      status: 'queued',
    },
  );
  await Promise.all(
    queuedNotifications.map((delivery) =>
      context.db.update(collections.notificationDeliveries, delivery._id, {
        canceledAt: timestamp,
        cancelReason: 'space_closed',
        status: 'canceled',
        updatedAt: timestamp,
      }),
    ),
  );
  await context.db.add(collections.auditLogs, {
    action: 'space.close',
    createdAt: timestamp,
    openid: context.openid,
    spaceId: space._id,
    targetId: space._id,
  });

  return ok({ space: nextSpace });
}

module.exports = {
  acceptInvitation,
  bootstrap,
  closeSpace,
  createInvitation,
  createSpace,
  ensureUser,
};
