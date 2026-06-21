function createUnknownCloudSession() {
  return {
    openid: '',
    space: null,
    status: 'unknown',
  };
}

function normalizeCloudSession(input) {
  const session = input || {};
  const normalized = {
    openid: session.openid || '',
    space: session.space || null,
    status: session.status || 'unknown',
  };
  if (Object.prototype.hasOwnProperty.call(session, 'member')) {
    normalized.member = session.member || null;
  }
  if (Object.prototype.hasOwnProperty.call(session, 'user')) {
    normalized.user = session.user || null;
  }
  return normalized;
}

function getCloudSpaceRedirect(input) {
  const session = normalizeCloudSession(input);
  const space = session.space;

  if (session.status === 'unknown') {
    return null;
  }
  if (session.status === 'closed' || (space && space.status === 'closed')) {
    return '/pages/removed-space/index';
  }
  if (session.status === 'unbound' || !space) {
    return '/pages/welcome/index';
  }
  if (space.status === 'pending') {
    return `/pages/waiting/index?spaceId=${encodeURIComponent(space._id || '')}`;
  }
  return '';
}

module.exports = {
  createUnknownCloudSession,
  getCloudSpaceRedirect,
  normalizeCloudSession,
};
