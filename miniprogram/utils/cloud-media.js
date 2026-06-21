const { getRequestLoading } = require('./request-loading');

function createMediaError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function assertUploadReady(wxApi) {
  if (!wxApi || !wxApi.cloud || typeof wxApi.cloud.uploadFile !== 'function') {
    throw createMediaError('CLOUD_UPLOAD_NOT_READY', 'wx.cloud.uploadFile is not ready');
  }
}

function getDateText(options) {
  if (options && options.date) {
    return options.date;
  }
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getFileExtension(filePath) {
  const match = String(filePath || '').match(/\.([a-zA-Z0-9]+)(?:\?|#|$)/);
  if (!match) {
    return 'jpg';
  }
  return match[1].toLowerCase();
}

function createCloudPath(file, index, options) {
  const spaceId = options.spaceId;
  const recordId = options.recordId || 'draft';
  const timestamp = options.timestamp || Date.now();
  const date = getDateText(options);
  const extension = getFileExtension(file.tempFilePath);
  return `spaces/${spaceId}/records/${recordId}/${date}/${timestamp}-${index}.${extension}`;
}

async function uploadMediaFiles(wxApi, files, options) {
  assertUploadReady(wxApi);

  const uploadOptions = options || {};
  const mediaFiles = files || [];
  for (const file of mediaFiles) {
    if (!file || !file.tempFilePath) {
      throw createMediaError('MEDIA_TEMP_FILE_REQUIRED', 'media tempFilePath is required');
    }
  }
  if (!mediaFiles.length) {
    return [];
  }
  const endLoading = getRequestLoading(wxApi).start({ title: '上传中' });
  const uploaded = [];
  try {
    for (let index = 0; index < mediaFiles.length; index += 1) {
      const file = mediaFiles[index];
      const result = await wxApi.cloud.uploadFile({
        cloudPath: createCloudPath(file, index, uploadOptions),
        filePath: file.tempFilePath,
      });
      uploaded.push({
        fileID: result.fileID,
        type: file.type || 'image',
      });
    }
    return uploaded;
  } finally {
    endLoading();
  }
}

module.exports = {
  createCloudPath,
  uploadMediaFiles,
};
