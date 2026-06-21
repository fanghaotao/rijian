const { fail } = require('./response');

function normalizeOpenid(openid) {
  if (typeof openid !== 'string' && typeof openid !== 'number') {
    return '';
  }
  return String(openid).trim();
}

function requireOpenid(wxContext) {
  const openid = normalizeOpenid(wxContext && wxContext.OPENID);
  if (!openid) {
    return {
      openid: '',
      response: fail('AUTH_REQUIRED', '未获取到微信用户身份，请从小程序端调用云函数'),
    };
  }

  return {
    openid,
    response: null,
  };
}

module.exports = {
  requireOpenid,
};
