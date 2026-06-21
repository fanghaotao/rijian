const { collections } = require('./collections');
const { fail } = require('./response');

async function getSpace(db, spaceId) {
  return db.get(collections.spaces, spaceId);
}

async function getMembership(db, openid, spaceId) {
  const memberships = await db.where(collections.spaceMembers, {
    openid,
    spaceId,
    status: 'active',
  });
  return memberships[0] || null;
}

async function requireActiveMember(context) {
  const { db, openid, payload } = context;
  const spaceId = payload.spaceId;
  const space = await getSpace(db, spaceId);

  if (!space) {
    return {
      error: fail('SPACE_NOT_FOUND', '小空间不存在'),
    };
  }

  const membership = await getMembership(db, openid, spaceId);
  if (!membership) {
    return {
      error: fail('NOT_MEMBER', '你不在这个小空间里'),
    };
  }

  if (space.status === 'closed') {
    return {
      error: fail('SPACE_CLOSED', '这个小空间已经关闭'),
    };
  }

  return {
    membership,
    space,
  };
}

module.exports = {
  getMembership,
  getSpace,
  requireActiveMember,
};
