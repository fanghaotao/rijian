const { getCloudSpaceRedirect } = require('./cloud-session');
const { getPrivateSpaceRedirect } = require('./state');

function guardPrivateSpace() {
  const app = getApp();
  const cloudRedirect = getCloudSpaceRedirect(app.readCloudSession());
  const redirectUrl = cloudRedirect === null ? getPrivateSpaceRedirect(app.readState()) : cloudRedirect;
  if (!redirectUrl) {
    return false;
  }

  wx.reLaunch({
    url: redirectUrl,
  });
  return true;
}

module.exports = {
  guardPrivateSpace,
};
