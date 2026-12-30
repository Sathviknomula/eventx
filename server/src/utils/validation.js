const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return EMAIL_REGEX.test(normalizeEmail(email));
}

function cleanString(value, maxLength = 500) {
  return String(value || '').trim().slice(0, maxLength);
}

function normalizeTeamCode(code) {
  return String(code || '').trim().toUpperCase();
}

module.exports = {
  normalizeEmail,
  isValidEmail,
  cleanString,
  normalizeTeamCode,
};
