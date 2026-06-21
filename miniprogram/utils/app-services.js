const mock = require('../data/mock');
const { cloudConfig: defaultCloudConfig } = require('../config/cloud');
const { createCloudApi, initCloud } = require('./cloud-api');
const { createCloudStore } = require('./cloud-store');
const { createStateStore, createWxStorage } = require('./store');

function canUseCloud(config) {
  return Boolean(config && config.enabled && config.env);
}

function createAppServices(wxApi, options) {
  const serviceOptions = options || {};
  const config = serviceOptions.cloudConfig || defaultCloudConfig;
  const store = createStateStore(
    serviceOptions.storage || createWxStorage(wxApi),
    serviceOptions.seedState || mock.initialState,
  );

  if (!canUseCloud(config)) {
    return {
      cloudEnabled: false,
      cloudStore: null,
      store,
    };
  }

  initCloud(wxApi, {
    env: config.env,
  });

  return {
    cloudEnabled: true,
    cloudStore: createCloudStore(createCloudApi(wxApi)),
    store,
  };
}

module.exports = {
  createAppServices,
};
