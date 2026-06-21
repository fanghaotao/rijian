const CLOUD_ERROR_MESSAGES = {
  UNKNOWN_ACTION: '云函数版本较旧，请重新部署 api 后再试',
};

function createCloudError(error) {
  const code = (error && error.code) || 'CLOUD_FUNCTION_FAILED';
  const nextError = new Error(
    CLOUD_ERROR_MESSAGES[code] || (error && error.message) || 'Cloud function failed',
  );
  nextError.code = code;
  return nextError;
}

function assertCloudReady(wxApi) {
  if (!wxApi || !wxApi.cloud || typeof wxApi.cloud.callFunction !== 'function') {
    throw createCloudError({
      code: 'CLOUD_NOT_READY',
      message: 'wx.cloud is not ready',
    });
  }
}

function initCloud(wxApi, options) {
  if (!wxApi || !wxApi.cloud || typeof wxApi.cloud.init !== 'function') {
    return false;
  }

  const initOptions = {
    traceUser: true,
  };
  if (options && options.env) {
    initOptions.env = options.env;
  }
  wxApi.cloud.init(initOptions);
  return true;
}

function createCloudApi(wxApi, options) {
  const functionName = (options && options.functionName) || 'api';

  return {
    async call(action, payload) {
      assertCloudReady(wxApi);

      const result = await wxApi.cloud.callFunction({
        data: {
          action,
          payload: payload || {},
        },
        name: functionName,
      });
      const response = result && result.result;
      if (!response || response.ok !== true) {
        throw createCloudError(response && response.error);
      }

      return response.data;
    },
  };
}

module.exports = {
  createCloudApi,
  initCloud,
};
