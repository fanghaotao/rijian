const { assert, run, test } = require('./_harness');

function createWxApi() {
  const uploads = [];
  return {
    cloud: {
      uploadFile(options) {
        uploads.push(options);
        return Promise.resolve({
          fileID: `cloud://${options.cloudPath}`,
        });
      },
    },
    uploads,
  };
}

test('uploadMediaFiles uploads temp files to a stable cloud storage path', async () => {
  const wxApi = createWxApi();
  const { uploadMediaFiles } = require('../miniprogram/utils/cloud-media');

  const media = await uploadMediaFiles(wxApi, [
    { tempFilePath: '/tmp/one.jpg', type: 'image' },
    { tempFilePath: '/tmp/two.png' },
  ], {
    date: '2026-06-17',
    recordId: 'record-1',
    spaceId: 'space-1',
    timestamp: 1780000000000,
  });

  assert.deepEqual(
    wxApi.uploads.map((upload) => upload.cloudPath),
    [
      'spaces/space-1/records/record-1/2026-06-17/1780000000000-0.jpg',
      'spaces/space-1/records/record-1/2026-06-17/1780000000000-1.png',
    ],
  );
  assert.deepEqual(media, [
    {
      fileID: 'cloud://spaces/space-1/records/record-1/2026-06-17/1780000000000-0.jpg',
      type: 'image',
    },
    {
      fileID: 'cloud://spaces/space-1/records/record-1/2026-06-17/1780000000000-1.png',
      type: 'image',
    },
  ]);
});

test('uploadMediaFiles uses a draft record folder before the backend record exists', async () => {
  const wxApi = createWxApi();
  const { uploadMediaFiles } = require('../miniprogram/utils/cloud-media');

  await uploadMediaFiles(wxApi, [
    { tempFilePath: 'wxfile://camera/no-extension', type: 'image' },
  ], {
    date: '2026-06-17',
    spaceId: 'space-1',
    timestamp: 1780000000000,
  });

  assert.equal(
    wxApi.uploads[0].cloudPath,
    'spaces/space-1/records/draft/2026-06-17/1780000000000-0.jpg',
  );
});

test('uploadMediaFiles shows one loading state for a slow multi-file upload', async () => {
  const uploads = [];
  const loadingEvents = [];
  const wxApi = {
    cloud: {
      uploadFile(options) {
        uploads.push(options);
        return new Promise((resolve) => {
          setTimeout(() => resolve({ fileID: `cloud://${options.cloudPath}` }), 190);
        });
      },
    },
    hideLoading() {
      loadingEvents.push('hide');
    },
    showLoading(options) {
      loadingEvents.push(options.title);
    },
  };
  const { uploadMediaFiles } = require('../miniprogram/utils/cloud-media');

  await uploadMediaFiles(
    wxApi,
    [
      { tempFilePath: '/tmp/one.jpg' },
      { tempFilePath: '/tmp/two.jpg' },
    ],
    {
      date: '2026-06-21',
      recordId: 'record-1',
      spaceId: 'space-1',
      timestamp: 1780000000000,
    },
  );
  await new Promise((resolve) => setTimeout(resolve, 290));

  assert.equal(uploads.length, 2);
  assert.deepEqual(loadingEvents, ['上传中', 'hide']);
});

test('uploadMediaFiles requires wx.cloud.uploadFile and a temp file path', async () => {
  const { uploadMediaFiles } = require('../miniprogram/utils/cloud-media');

  let cloudError = null;
  try {
    await uploadMediaFiles({}, [{ tempFilePath: '/tmp/one.jpg' }], { spaceId: 'space-1' });
  } catch (error) {
    cloudError = error;
  }

  let fileError = null;
  try {
    await uploadMediaFiles(createWxApi(), [{ type: 'image' }], { spaceId: 'space-1' });
  } catch (error) {
    fileError = error;
  }

  assert.equal(cloudError.code, 'CLOUD_UPLOAD_NOT_READY');
  assert.equal(fileError.code, 'MEDIA_TEMP_FILE_REQUIRED');
});

run();
