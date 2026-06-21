function createCloudNotReadyError() {
  const error = new Error('云服务尚未准备好');
  error.code = 'CLOUD_NOT_READY';
  return error;
}

function getCloudErrorMessage(error) {
  const messages = {
    CLOUD_NOT_READY: '云服务还没有准备好，请稍后重试',
    INVITE_NOT_FOUND: '这份邀请已经失效',
    INVITE_NOT_PENDING: '这份邀请已经被使用或失效',
    INVITE_CREATOR_CANNOT_ACCEPT: '不能接受自己发出的邀请',
    SPACE_NOT_PENDING: '这个小空间已经不能加入',
  };
  return messages[error && error.code] || (error && error.message) || '刚刚没有成功，请再试一次';
}

function createBindingService(app) {
  function requireCloudStore() {
    if (!app || !app.cloudStore) {
      throw createCloudNotReadyError();
    }
    return app.cloudStore;
  }

  function readSession() {
    if (!app || typeof app.readCloudSession !== 'function') {
      return {
        openid: '',
        space: null,
        status: 'unknown',
      };
    }
    return app.readCloudSession();
  }

  return {
    async acceptInvitation(code) {
      const result = await requireCloudStore().acceptInvitation({ code });
      const currentSession = readSession();
      app.setCloudSession({
        openid: currentSession.openid,
        space: result.space,
        status: 'bound',
        user: result.user || currentSession.user || null,
      });
      return result;
    },

    async bootstrap(payload) {
      const result = await requireCloudStore().bootstrap(payload);
      app.setCloudSession(result);
      return result;
    },

    async createSpaceInvitation(payload) {
      const { spaceId, ...spacePayload } = payload || {};
      const currentSession = readSession();
      const space =
        (spaceId && currentSession.space && currentSession.space._id === spaceId
          ? currentSession.space
          : null) ||
        (spaceId
          ? { _id: spaceId, status: 'pending' }
          : (await requireCloudStore().createSpace(spacePayload)).space);

      app.setCloudSession({
        openid: currentSession.openid,
        space,
        status: 'bound',
        user: currentSession.user || null,
      });

      try {
        const invitationResult = await requireCloudStore().createInvitation({
          spaceId: space._id,
        });
        return {
          invitation: invitationResult.invitation,
          space,
        };
      } catch (error) {
        error.spaceId = space._id;
        throw error;
      }
    },
  };
}

module.exports = {
  createBindingService,
  getCloudErrorMessage,
};
