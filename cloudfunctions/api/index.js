const cloud = require('wx-server-sdk');
const { requireOpenid } = require('./modules/auth-context');
const { createCloudDataAdapter } = require('./modules/cloud-data-adapter');
const { fail } = require('./modules/response');
const { handlers } = require('./modules/handlers');
const { runScheduledNotifications } = require('./modules/notification-scheduler');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

exports.main = async (event) => {
  const { action, payload } = event || {};
  const db = createCloudDataAdapter(cloud.database());
  if (event && (event.TriggerName || event.triggerName)) {
    return runScheduledNotifications(
      {
        cloud,
        db,
      },
      event.Time || event.time,
    );
  }
  const wxContext = cloud.getWXContext();
  const handler = handlers[action];

  if (!handler) {
    return fail('UNKNOWN_ACTION', '未知的云函数操作');
  }

  const auth = requireOpenid(wxContext);
  if (auth.response) {
    return auth.response;
  }

  return handler({
    cloud,
    db,
    openid: auth.openid,
    payload: payload || {},
    wxContext,
  });
};
