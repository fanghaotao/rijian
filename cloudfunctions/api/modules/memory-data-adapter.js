function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function matches(record, query) {
  return Object.entries(query || {}).every(([key, value]) => record[key] === value);
}

function createMemoryDataAdapter(initialData) {
  const data = clone(initialData || {});
  let counter = 0;

  function ensureCollection(name) {
    if (!data[name]) {
      data[name] = {};
    }
    return data[name];
  }

  return {
    async add(collectionName, record) {
      const collection = ensureCollection(collectionName);
      const id = record._id || `${collectionName}-${Date.now()}-${counter}`;
      counter += 1;
      collection[id] = clone({
        ...record,
        _id: id,
      });
      return clone(collection[id]);
    },

    async get(collectionName, id) {
      const collection = ensureCollection(collectionName);
      return collection[id] ? clone(collection[id]) : null;
    },

    async set(collectionName, id, record) {
      const collection = ensureCollection(collectionName);
      collection[id] = clone({
        ...record,
        _id: id,
      });
      return clone(collection[id]);
    },

    async update(collectionName, id, patch) {
      const existing = await this.get(collectionName, id);
      if (!existing) {
        return null;
      }

      return this.set(collectionName, id, {
        ...existing,
        ...patch,
      });
    },

    async where(collectionName, query) {
      const collection = ensureCollection(collectionName);
      return Object.values(collection).filter((record) => matches(record, query)).map(clone);
    },
  };
}

module.exports = {
  createMemoryDataAdapter,
};
