function createCloudDataAdapter(database) {
  function isMissingCollectionError(error) {
    const code = error && (error.errCode || error.code);
    const message = String((error && (error.errMsg || error.message)) || '');
    return (
      code === -1 ||
      code === 'DATABASE_COLLECTION_NOT_EXIST' ||
      message.includes('DATABASE_COLLECTION_NOT_EXIST') ||
      message.includes('collection not exists')
    );
  }

  async function ensureCollection(collectionName) {
    if (!database || typeof database.createCollection !== 'function') {
      return false;
    }
    try {
      await database.createCollection(collectionName);
      return true;
    } catch (error) {
      const message = String((error && (error.errMsg || error.message)) || '');
      if (
        message.includes('already exists') ||
        message.includes('COLLECTION_ALREADY_EXIST')
      ) {
        return true;
      }
      throw error;
    }
  }

  async function withCollection(collectionName, operation, fallback) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingCollectionError(error)) {
        throw error;
      }
      if (fallback !== undefined) {
        return fallback;
      }
      await ensureCollection(collectionName);
      return operation();
    }
  }

  return {
    async add(collectionName, record) {
      const data = { ...record };
      delete data._id;

      const result = await withCollection(
        collectionName,
        () =>
          database.collection(collectionName).add({
            data,
          }),
      );
      return {
        ...data,
        _id: result._id,
      };
    },

    async get(collectionName, id) {
      const result = await withCollection(
        collectionName,
        () => database.collection(collectionName).doc(id).get(),
        null,
      );
      return result && result.data ? result.data : null;
    },

    async set(collectionName, id, record) {
      const data = { ...record };
      delete data._id;

      await withCollection(
        collectionName,
        () =>
          database.collection(collectionName).doc(id).set({
            data,
          }),
      );
      return {
        ...data,
        _id: id,
      };
    },

    async update(collectionName, id, patch) {
      const existing = await this.get(collectionName, id);
      if (!existing) {
        return null;
      }

      await database.collection(collectionName).doc(id).update({
        data: patch,
      });
      return {
        ...existing,
        ...patch,
        _id: id,
      };
    },

    async where(collectionName, query) {
      const result = await withCollection(
        collectionName,
        () => database.collection(collectionName).where(query || {}).get(),
        { data: [] },
      );
      return result.data || [];
    },
  };
}

module.exports = {
  createCloudDataAdapter,
};
