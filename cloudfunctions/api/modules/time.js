function now() {
  return new Date().toISOString();
}

function getBusinessDateText(timestamp) {
  const value = timestamp || now();
  const date = new Date(value);
  const businessTime = new Date(date.getTime() + 4 * 60 * 60 * 1000);
  return businessTime.toISOString().slice(0, 10);
}

function getCalendarDateText(timestamp) {
  const value = timestamp || now();
  const date = new Date(value);
  const chinaTime = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return chinaTime.toISOString().slice(0, 10);
}

function formatChinaDateTime(timestamp) {
  const value = timestamp || now();
  const date = new Date(value);
  const chinaTime = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return chinaTime.toISOString().slice(0, 16).replace('T', ' ');
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString();
}

module.exports = {
  addDays,
  formatChinaDateTime,
  getBusinessDateText,
  getCalendarDateText,
  now,
};
