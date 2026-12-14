/* HUNTER-OS Day Keys
 * Shared local-calendar day helpers ("YYYY-MM-DD").
 *
 * A habit tracker must roll over at LOCAL midnight, so every day key is derived
 * from local calendar components. Timestamps (completedAt, recordedAt) stay in
 * UTC ISO format. Kept free of browser APIs so it can be imported by Node tests,
 * the state manager, the history manager and the default data seeds.
 */

/**
 * Format a calendar day as "YYYY-MM-DD"
 * @param {number} year - Full year
 * @param {number} month - 1-based month
 * @param {number} day - Day of month
 * @returns {string} Day key
 */
export function formatDayKey(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Convert a date into a local day key ("YYYY-MM-DD")
 * Date-only strings are calendar days already: parsing them as instants would
 * shift them one day in negative UTC offsets, so they are validated as-is.
 * @param {Date|string|number} [date] - Source date (defaults to now)
 * @returns {string|null} Day key or null when the date is invalid
 */
export function toDayKey(date = new Date()) {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return isDayKey(date) ? date : null;
  }

  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return null;
  return formatDayKey(value.getFullYear(), value.getMonth() + 1, value.getDate());
}

/**
 * Validate an ISO day key
 * @param {any} value - Candidate value
 * @returns {boolean} True when value is a real calendar day
 */
export function isDayKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));

  return probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day;
}

/**
 * Shift an ISO day key by a number of days (DST-safe: pure calendar math)
 * @param {string} dayKey - Source day key
 * @param {number} amount - Days to add (can be negative)
 * @returns {string|null} Shifted day key
 */
export function addDays(dayKey, amount) {
  if (!isDayKey(dayKey)) return null;
  if (!Number.isFinite(amount)) return null;

  const [year, month, day] = dayKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + Math.trunc(amount));

  return formatDayKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export default {
  formatDayKey,
  toDayKey,
  isDayKey,
  addDays
};
