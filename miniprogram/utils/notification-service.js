const { requireCloudContext } = require('./cloud-docs');

function requestSubscribeMessage(wxApi, tmplIds) {
  return new Promise((resolve, reject) => {
    wxApi.requestSubscribeMessage({
      fail: reject,
      success: resolve,
      tmplIds,
    });
  });
}

function createNotificationService(app, wxApi) {
  let cachedSpaceId = '';
  let cachedStatus = null;

  async function getStatus() {
    const context = requireCloudContext(app);
    cachedStatus = await context.store.getNotificationStatus({
      spaceId: context.spaceId,
    });
    cachedSpaceId = context.spaceId;
    return cachedStatus;
  }

  return {
    getStatus,

    async listPlatformTemplates() {
      const context = requireCloudContext(app);
      const result = await context.store.listPlatformNotificationTemplates({
        spaceId: context.spaceId,
      });
      return result.templates || [];
    },

    async request(types) {
      const requestedTypes = Array.from(new Set(types || []));
      if (
        !requestedTypes.length ||
        !wxApi ||
        typeof wxApi.requestSubscribeMessage !== 'function'
      ) {
        return {
          acceptedTypes: [],
          available: false,
          configured: false,
          decisions: {},
        };
      }

      const context = requireCloudContext(app);
      const status =
        cachedStatus && cachedSpaceId === context.spaceId
          ? cachedStatus
          : null;
      if (!status) {
        return {
          acceptedTypes: [],
          available: true,
          configured: false,
          decisions: {},
          prepared: false,
        };
      }
      const templates = (status.templates || []).filter(
        (template) =>
          template.configured &&
          requestedTypes.includes(template.type),
      );
      if (!templates.length) {
        return {
          acceptedTypes: [],
          available: true,
          configured: false,
          decisions: {},
          prepared: true,
        };
      }

      const result = await requestSubscribeMessage(
        wxApi,
        Array.from(new Set(templates.map((template) => template.id))).slice(0, 5),
      );
      const decisions = Array.from(new Set(templates.map((template) => template.id))).reduce((next, templateId) => {
        next[templateId] = result[templateId] || 'reject';
        return next;
      }, {});
      await context.store.recordNotificationSubscription({
        decisions,
        spaceId: context.spaceId,
      });
      cachedStatus = null;
      cachedSpaceId = '';
      return {
        acceptedTypes: templates
          .filter((template) => decisions[template.id] === 'accept')
          .map((template) => template.type),
        available: true,
        configured: true,
        decisions,
        prepared: true,
      };
    },
  };
}

module.exports = {
  createNotificationService,
};
