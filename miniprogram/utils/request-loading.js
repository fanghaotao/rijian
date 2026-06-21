const DEFAULT_DELAY = 180;
const DEFAULT_MIN_VISIBLE = 280;

const loadingByWxApi = new WeakMap();

function createRequestLoading(wxApi, options) {
  const settings = options || {};
  const delay = Number.isFinite(settings.delay)
    ? Math.max(0, settings.delay)
    : DEFAULT_DELAY;
  const minVisible = Number.isFinite(settings.minVisible)
    ? Math.max(0, settings.minVisible)
    : DEFAULT_MIN_VISIBLE;
  let activeCount = 0;
  let hideTimer = null;
  let showTimer = null;
  let shownAt = 0;
  let visible = false;

  function clearTimer(timer) {
    if (timer) {
      clearTimeout(timer);
    }
  }

  function hide() {
    hideTimer = null;
    if (!visible || activeCount > 0) {
      return;
    }
    visible = false;
    shownAt = 0;
    if (wxApi && typeof wxApi.hideLoading === 'function') {
      wxApi.hideLoading();
    }
  }

  function scheduleHide() {
    clearTimer(showTimer);
    showTimer = null;
    if (!visible) {
      return;
    }
    const remaining = Math.max(minVisible - (Date.now() - shownAt), 0);
    if (remaining > 0) {
      clearTimer(hideTimer);
      hideTimer = setTimeout(hide, remaining);
      return;
    }
    hide();
  }

  function show(title) {
    showTimer = null;
    if (activeCount <= 0 || visible) {
      return;
    }
    visible = true;
    shownAt = Date.now();
    if (wxApi && typeof wxApi.showLoading === 'function') {
      wxApi.showLoading({
        mask: true,
        title: title || '加载中',
      });
    }
  }

  return {
    start(options) {
      const startOptions = options || {};
      let ended = false;
      activeCount += 1;
      clearTimer(hideTimer);
      hideTimer = null;
      if (!visible && !showTimer) {
        showTimer = setTimeout(() => show(startOptions.title), delay);
      }

      return function end() {
        if (ended) {
          return;
        }
        ended = true;
        activeCount = Math.max(activeCount - 1, 0);
        if (activeCount === 0) {
          scheduleHide();
        }
      };
    },
  };
}

function getRequestLoading(wxApi, options) {
  if (!wxApi || (typeof wxApi !== 'object' && typeof wxApi !== 'function')) {
    return createRequestLoading(wxApi, options);
  }
  if (!loadingByWxApi.has(wxApi)) {
    loadingByWxApi.set(wxApi, createRequestLoading(wxApi, options));
  }
  return loadingByWxApi.get(wxApi);
}

module.exports = {
  createRequestLoading,
  getRequestLoading,
};
