const { assert, run, test } = require('./_harness');
const {
  createCloudDataAdapter,
} = require('../cloudfunctions/api/modules/cloud-data-adapter');

function createFakeDatabase() {
  const collections = {};
  const createCalls = [];

  function missingCollectionError() {
    const error = new Error('collection not exists');
    error.errCode = 'DATABASE_COLLECTION_NOT_EXIST';
    return error;
  }

  return {
    collections,
    createCalls,
    async createCollection(name) {
      createCalls.push(name);
      collections[name] = collections[name] || {};
    },
    collection(name) {
      return {
        add: async ({ data }) => {
          if (!collections[name]) {
            throw missingCollectionError();
          }
          const id = `id-${Object.keys(collections[name]).length + 1}`;
          collections[name][id] = { ...data, _id: id };
          return { _id: id };
        },
        doc(id) {
          return {
            async get() {
              if (!collections[name]) {
                throw missingCollectionError();
              }
              return { data: collections[name][id] || null };
            },
            async set({ data }) {
              if (!collections[name]) {
                throw missingCollectionError();
              }
              collections[name][id] = { ...data, _id: id };
            },
            async update({ data }) {
              collections[name][id] = {
                ...collections[name][id],
                ...data,
              };
            },
          };
        },
        where(query) {
          return {
            async get() {
              if (!collections[name]) {
                throw missingCollectionError();
              }
              return {
                data: Object.values(collections[name]).filter((record) =>
                  Object.entries(query || {}).every(
                    ([key, value]) => record[key] === value,
                  ),
                ),
              };
            },
          };
        },
      };
    },
  };
}

test('cloud adapter creates a missing collection before the first write', async () => {
  const database = createFakeDatabase();
  const adapter = createCloudDataAdapter(database);

  const saved = await adapter.set('notification_subscriptions', 'openid-a_daily', {
    openid: 'openid-a',
    type: 'daily_action',
  });

  assert.equal(saved._id, 'openid-a_daily');
  assert.deepEqual(database.createCalls, ['notification_subscriptions']);
});

test('cloud adapter treats reads from missing collections as empty', async () => {
  const database = createFakeDatabase();
  const adapter = createCloudDataAdapter(database);

  assert.equal(await adapter.get('notification_deliveries', 'missing'), null);
  assert.deepEqual(await adapter.where('notification_deliveries', { status: 'queued' }), []);
  assert.deepEqual(database.createCalls, []);
});

run();
