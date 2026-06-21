const assert = require('node:assert/strict');

const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
}

function run() {
  (async () => {
    let failed = 0;

    for (const item of tests) {
      try {
        await item.fn();
        console.log(`ok - ${item.name}`);
      } catch (error) {
        failed += 1;
        console.error(`not ok - ${item.name}`);
        console.error(error && error.stack ? error.stack : error);
      }
    }

    if (failed > 0) {
      console.error(`${failed}/${tests.length} tests failed`);
      process.exitCode = 1;
      return;
    }

    console.log(`${tests.length}/${tests.length} tests passed`);
  })();
}

module.exports = {
  assert,
  run,
  test,
};
