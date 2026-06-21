function ok(data) {
  return {
    data,
    error: null,
    ok: true,
  };
}

function fail(code, message) {
  return {
    data: null,
    error: {
      code,
      message,
    },
    ok: false,
  };
}

module.exports = {
  fail,
  ok,
};
