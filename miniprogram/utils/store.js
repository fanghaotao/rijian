const STORAGE_KEY = 'couple_space_state_v1';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function mergeState(seedState, savedState) {
  return {
    ...clone(seedState),
    ...(savedState || {}),
    reminderSettings: {
      ...(seedState.reminderSettings || {}),
      ...((savedState && savedState.reminderSettings) || {}),
    },
    space: {
      ...(seedState.space || {}),
      ...((savedState && savedState.space) || {}),
    },
  };
}

function createMemoryStorage(initialData) {
  const data = { ...(initialData || {}) };

  return {
    getStorageSync(key) {
      return data[key] || '';
    },
    removeStorageSync(key) {
      delete data[key];
    },
    setStorageSync(key, value) {
      data[key] = value;
    },
  };
}

function createWxStorage(wxApi) {
  return {
    getStorageSync(key) {
      return wxApi.getStorageSync(key);
    },
    removeStorageSync(key) {
      wxApi.removeStorageSync(key);
    },
    setStorageSync(key, value) {
      wxApi.setStorageSync(key, value);
    },
  };
}

function readSavedState(storage) {
  const raw = storage.getStorageSync(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  if (typeof raw === 'string') {
    return JSON.parse(raw);
  }

  return raw;
}

function createStateStore(storage, seedState) {
  let state = mergeState(seedState, readSavedState(storage));

  function persist(nextState) {
    state = clone(nextState);
    storage.setStorageSync(STORAGE_KEY, JSON.stringify(state));
    return readState();
  }

  function readState() {
    return clone(state);
  }

  function patchState(patch) {
    return persist(mergeState(state, patch));
  }

  function upsertWish(wish) {
    const existing = state.wishes || [];
    const nextWishes = [wish, ...existing.filter((item) => item.id !== wish.id)];
    return patchState({
      wishes: nextWishes,
    });
  }

  function addTimelineRecord(record) {
    return patchState({
      timelineRecords: [record, ...(state.timelineRecords || [])],
    });
  }

  function updateTimelineRecord(recordId, updater) {
    const nextRecords = (state.timelineRecords || []).map((record) => {
      if (record.id !== recordId) {
        return record;
      }

      return updater(clone(record));
    });

    return patchState({
      timelineRecords: nextRecords,
    });
  }

  function updateWishStatus(wishId, status, extra) {
    const nextWishes = (state.wishes || []).map((wish) => {
      if (wish.id !== wishId) {
        return wish;
      }

      return {
        ...wish,
        ...(extra || {}),
        status,
      };
    });

    return patchState({
      wishes: nextWishes,
    });
  }

  function upsertImportantDay(day) {
    const existing = state.importantDays || [];
    const nextDays = [day, ...existing.filter((item) => item.id !== day.id)];
    return patchState({
      importantDays: nextDays,
    });
  }

  function updateReminderSettings(settings) {
    return patchState({
      reminderSettings: {
        ...(state.reminderSettings || {}),
        ...settings,
      },
    });
  }

  function resetState() {
    storage.removeStorageSync(STORAGE_KEY);
    state = clone(seedState);
    return readState();
  }

  return {
    addTimelineRecord,
    patchState,
    readState,
    resetState,
    updateTimelineRecord,
    updateReminderSettings,
    updateWishStatus,
    upsertImportantDay,
    upsertWish,
  };
}

module.exports = {
  STORAGE_KEY,
  createMemoryStorage,
  createStateStore,
  createWxStorage,
};
