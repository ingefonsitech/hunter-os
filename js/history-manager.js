/* HUNTER-OS History Manager
 * Owns the `history[dayKey]` block of the persisted state:
 *   - one validated entry per local calendar day
 *   - streak / recent-days / summary queries for the dashboard and achievements
 *   - JSON export/import plus a dedicated snapshot backup for the history block
 *
 * The module avoids browser globals (storage and day keys are injectable) so it
 * can be verified in Node. Queries default to the wall clock when the caller
 * does not pass an explicit `endDay`.
 */

import { addDays, isDayKey, toDayKey } from './day-key.js';

export const HISTORY_SCHEMA_VERSION = 1;
export const HISTORY_BACKUP_KEY = 'hunter-os-history-backup-v1';
export const DEFAULT_HISTORY_RETENTION_DAYS = 365;

/** Counters are clamped to keep hostile imports from overflowing totals */
const MAX_COUNTER = 1000000;
/** Titles are UI copy: bound the length and the number of entries per day */
const MAX_TITLE_LENGTH = 120;
const MAX_TITLES_PER_DAY = 50;
const MAX_EVENTS_PER_DAY = 20;
/** Import guards (synchronous JSON.parse on the main thread) */
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_IMPORT_ENTRIES = DEFAULT_HISTORY_RETENTION_DAYS * 4;

/**
 * Coerce a value into a finite, non-negative integer
 * @param {any} value - Candidate value
 * @param {number} [fallback] - Value used when coercion fails
 * @returns {number} Safe counter
 */
function toCount(value, fallback = 0) {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(MAX_COUNTER, Math.max(0, Math.floor(parsed)));
}

/**
 * Normalize a list of missed quest titles
 * @param {any} value - Candidate list
 * @returns {string[]} Clean titles
 */
function toTitleList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(item => typeof item === 'string')
    .map(item => item.replace(/[\u0000-\u001f\u007f]/g, '').trim())
    .filter(item => item.length > 0)
    .map(item => item.slice(0, MAX_TITLE_LENGTH))
    .slice(0, MAX_TITLES_PER_DAY);
}

/**
 * Normalize the random-event list stored for a day (whitelisted, copied fields)
 * @param {any} value - Candidate list
 * @returns {object[]} Clean event objects
 */
function toEventList(value) {
  if (!Array.isArray(value)) return [];

  return value
    .filter(event => event && typeof event === 'object' && !Array.isArray(event))
    .slice(0, MAX_EVENTS_PER_DAY)
    .map(event => {
      const copy = {
        id: typeof event.id === 'string' ? event.id.slice(0, MAX_TITLE_LENGTH) : null,
        uuid: typeof event.uuid === 'string' ? event.uuid.slice(0, MAX_TITLE_LENGTH) : null,
        title: typeof event.title === 'string' ? event.title.slice(0, MAX_TITLE_LENGTH) : '',
        type: typeof event.type === 'string' ? event.type.slice(0, 40) : '',
        rarity: typeof event.rarity === 'string' ? event.rarity.slice(0, 20) : 'common',
        xpReward: toCount(event.xpReward),
        xpEarned: toCount(event.xpEarned),
        triggeredAt: typeof event.triggeredAt === 'string' ? event.triggeredAt : null,
        isCompleted: event.isCompleted === true
      };

      return copy;
    });
}

/**
 * Validate an ISO timestamp, falling back to now
 * @param {any} value - Candidate timestamp
 * @returns {string} UTC ISO timestamp
 */
function toTimestamp(value) {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
    return value;
  }
  return new Date().toISOString();
}

/**
 * Read a number from the first source that owns the property
 * (an explicit `0` must win over a snapshot fallback)
 * @param {object[]} sources - Owners checked in order
 * @param {string} key - Property name
 * @param {number} [fallback] - Default value
 * @returns {number} Safe counter
 */
function pickCount(sources, key, fallback = 0) {
  for (const source of sources) {
    if (source && Object.prototype.hasOwnProperty.call(source, key)) {
      return toCount(source[key], fallback);
    }
  }
  return fallback;
}

/**
 * Build a validated daily history entry.
 *
 * `snapshot` is the shape produced by `StateManager.collectDailySnapshot()`
 * (`completedTasks`, `mandatoryTotal`, `missedTaskTitles`, …); individual
 * options always win, which lets callers preserve stored values.
 *
 * @param {object} [options] - Entry options
 * @param {string} [options.date] - Day key owned by the entry
 * @param {object} [options.snapshot] - Daily progress snapshot
 * @param {number} [options.completedTasks] - Completed quests (all types)
 * @param {number} [options.completedMandatory] - Completed mandatory quests
 * @param {number} [options.mandatoryTotal] - Mandatory quests available
 * @param {number} [options.missedTasks] - Missed mandatory quests count
 * @param {string[]} [options.missedMandatory] - Missed mandatory quest titles
 * @param {number} [options.penaltyXP] - XP removed at rollover
 * @param {number} [options.xpEarned] - XP earned that day
 * @param {object[]} [options.randomEvents] - Random events triggered that day
 * @param {string} [options.recordedAt] - UTC ISO timestamp
 * @param {boolean} [options.simulated] - Day replayed from a single snapshot
 * @returns {object} History entry
 */
export function createDayEntry(options = {}) {
  const snapshot = options.snapshot && typeof options.snapshot === 'object' ? options.snapshot : {};
  const date = isDayKey(options.date) ? options.date : toDayKey();

  const missedMandatory = Array.isArray(options.missedMandatory)
    ? toTitleList(options.missedMandatory)
    : toTitleList(snapshot.missedTaskTitles);

  const missedTasks = options.missedTasks === undefined || options.missedTasks === null
    ? missedMandatory.length
    : toCount(options.missedTasks, missedMandatory.length);

  return {
    date,
    completedTasks: pickCount([options, snapshot], 'completedTasks'),
    completedMandatory: pickCount([options, snapshot], 'completedMandatory'),
    mandatoryTotal: pickCount([options, snapshot], 'mandatoryTotal'),
    missedTasks,
    missedMandatory,
    penaltyXP: pickCount([options, snapshot], 'penaltyXP'),
    xpEarned: pickCount([options, snapshot], 'xpEarned'),
    randomEvents: toEventList(options.randomEvents || snapshot.randomEvents),
    recordedAt: toTimestamp(options.recordedAt),
    simulated: options.simulated === true
  };
}

/**
 * Normalize a persisted history map, dropping invalid keys and entries
 * @param {any} raw - Parsed history block
 * @returns {Object<string, object>} Safe history map
 */
export function normalizeHistory(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};

  const history = {};

  Object.keys(raw).forEach(day => {
    const entry = raw[day];
    if (!isDayKey(day) || !entry || typeof entry !== 'object' || Array.isArray(entry)) return;
    history[day] = createDayEntry({ ...entry, date: day });
  });

  return history;
}

/**
 * Read one day entry
 * @param {object} history - History map
 * @param {string} day - Day key
 * @returns {object|null} Normalized entry or null
 */
export function getDay(history, day) {
  if (!history || typeof history !== 'object' || !isDayKey(day)) return null;

  const entry = history[day];
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;

  return createDayEntry({ ...entry, date: day });
}

/**
 * Write one day entry (mutates the provided map)
 * @param {object} history - History map
 * @param {object} entry - Entry to store (its `date` is the key)
 * @returns {object|null} Stored entry or null when invalid
 */
export function recordDay(history, entry) {
  if (!history || typeof history !== 'object' || Array.isArray(history)) return null;
  if (!entry || !isDayKey(entry.date)) return null;

  history[entry.date] = createDayEntry(entry);
  return history[entry.date];
}

/**
 * List the most recent entries, newest first (missing days are skipped)
 * @param {object} history - History map
 * @param {number} [count] - Maximum number of days to walk back
 * @param {string} [endDay] - Newest day key (defaults to today)
 * @returns {object[]} Entries
 */
export function getRecentDays(history, count = 7, endDay = toDayKey()) {
  const entries = [];
  const requested = Number(count);
  const limit = Number.isFinite(requested)
    ? Math.min(toCount(requested), DEFAULT_HISTORY_RETENTION_DAYS)
    : 7;

  if (limit === 0) return entries;

  let cursor = isDayKey(endDay) ? endDay : toDayKey();

  for (let index = 0; index < limit && cursor; index++) {
    const entry = getDay(history, cursor);
    if (entry) entries.push(entry);
    cursor = addDays(cursor, -1);
  }

  return entries;
}

/**
 * Calculate the current streak: consecutive days with at least one completed
 * quest. The current day only breaks the streak once it has finished, so a
 * fresh morning keeps yesterday's streak visible.
 * @param {object} history - History map
 * @param {string} [endDay] - Day the streak ends at (defaults to today)
 * @returns {number} Consecutive days
 */
export function calculateStreak(history, endDay = toDayKey()) {
  let cursor = isDayKey(endDay) ? endDay : toDayKey();
  if (!cursor) return 0;

  const current = getDay(history, cursor);
  if (!current || current.completedTasks <= 0) {
    cursor = addDays(cursor, -1);
  }

  let streak = 0;
  while (cursor) {
    const entry = getDay(history, cursor);
    if (!entry || entry.completedTasks <= 0) break;
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

/**
 * Aggregate the whole history block
 * @param {object} history - History map
 * @returns {object} Totals used by the dashboard and achievements
 */
export function summarize(history) {
  const days = Object.keys(normalizeHistory(history)).sort();
  const summary = {
    days: days.length,
    completedTasks: 0,
    completedMandatory: 0,
    mandatoryTotal: 0,
    missedTasks: 0,
    penaltyXP: 0,
    xpEarned: 0,
    perfectDays: 0,
    firstDay: days[0] || null,
    lastDay: days[days.length - 1] || null
  };

  days.forEach(day => {
    const entry = getDay(history, day);
    if (!entry) return;

    summary.completedTasks += entry.completedTasks;
    summary.completedMandatory += entry.completedMandatory;
    summary.mandatoryTotal += entry.mandatoryTotal;
    summary.missedTasks += entry.missedTasks;
    summary.penaltyXP += entry.penaltyXP;
    summary.xpEarned += entry.xpEarned;

    if (
      entry.mandatoryTotal > 0 &&
      entry.missedTasks === 0 &&
      entry.completedMandatory >= entry.mandatoryTotal &&
      entry.penaltyXP === 0
    ) {
      summary.perfectDays += 1;
    }
  });

  return summary;
}

/**
 * Drop entries older than the retention window
 * @param {object} history - History map
 * @param {object} [options] - Options
 * @param {number} [options.keep] - Days to keep
 * @param {string} [options.endDay] - Newest day key (defaults to today)
 * @returns {object} Pruned history map
 */
export function pruneHistory(history, options = {}) {
  const normalized = normalizeHistory(history);
  const keep = Math.max(1, toCount(options.keep, DEFAULT_HISTORY_RETENTION_DAYS));
  const endDay = isDayKey(options.endDay) ? options.endDay : toDayKey();
  const oldest = addDays(endDay, -(keep - 1));

  if (!oldest) return normalized;

  const pruned = {};
  Object.keys(normalized).forEach(day => {
    if (day >= oldest && day <= endDay) pruned[day] = normalized[day];
  });

  return pruned;
}

/**
 * Serialize the history block as a portable JSON document
 * @param {object} history - History map
 * @param {object} [options] - Options
 * @param {string} [options.exportedAt] - UTC ISO timestamp
 * @returns {string} JSON document
 */
export function exportHistoryJSON(history, options = {}) {
  return JSON.stringify({
    app: 'hunter-os',
    block: 'history',
    schemaVersion: HISTORY_SCHEMA_VERSION,
    exportedAt: typeof options.exportedAt === 'string' && options.exportedAt
      ? options.exportedAt
      : new Date().toISOString(),
    history: normalizeHistory(history)
  });
}

/**
 * Parse and validate a history JSON document
 * @param {string} json - JSON document
 * @returns {{ok: boolean, history: object, error: string|null}} Import result
 */
export function importHistoryJSON(json) {
  if (typeof json !== 'string' || !json.trim()) {
    return { ok: false, history: {}, error: 'El documento del historial está vacío' };
  }

  if (json.length > MAX_IMPORT_BYTES) {
    return { ok: false, history: {}, error: 'El documento del historial es demasiado grande' };
  }

  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    return { ok: false, history: {}, error: 'El documento del historial no es un JSON válido' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, history: {}, error: 'El documento del historial debe ser un objeto JSON' };
  }

  if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== HISTORY_SCHEMA_VERSION) {
    return { ok: false, history: {}, error: 'La versión del historial no es compatible' };
  }

  const source = parsed.history && typeof parsed.history === 'object' && !Array.isArray(parsed.history)
    ? parsed.history
    : parsed;

  if (Object.keys(source).length > MAX_IMPORT_ENTRIES) {
    return { ok: false, history: {}, error: 'El documento del historial contiene demasiados días' };
  }

  const history = normalizeHistory(source);

  if (Object.keys(history).length === 0) {
    return { ok: false, history: {}, error: 'El documento del historial no contiene días válidos' };
  }

  return { ok: true, history, error: null };
}

/**
 * Write a snapshot of the history block
 * @param {object} history - History map
 * @param {object} [options] - Options
 * @param {Storage|null} [options.storage] - Storage backend
 * @param {string} [options.key] - Storage key
 * @param {string} [options.exportedAt] - UTC ISO timestamp
 * @returns {boolean} True when the snapshot was written
 */
export function backupHistory(history, options = {}) {
  const storage = options.storage || null;
  if (!storage) return false;

  try {
    storage.setItem(
      options.key || HISTORY_BACKUP_KEY,
      exportHistoryJSON(history, { exportedAt: options.exportedAt })
    );
    return true;
  } catch (error) {
    console.warn('HUNTER-OS: history backup failed:', error);
    return false;
  }
}

/**
 * Read the history snapshot written by backupHistory()
 * @param {object} [options] - Options
 * @param {Storage|null} [options.storage] - Storage backend
 * @param {string} [options.key] - Storage key
 * @returns {{ok: boolean, history: object, error: string|null}} Restore result
 */
export function restoreHistory(options = {}) {
  const storage = options.storage || null;
  if (!storage) {
    return { ok: false, history: {}, error: 'No hay almacenamiento disponible' };
  }

  let raw = null;
  try {
    raw = storage.getItem(options.key || HISTORY_BACKUP_KEY);
  } catch (error) {
    return { ok: false, history: {}, error: 'No se pudo leer la copia del historial' };
  }

  if (!raw) {
    return { ok: false, history: {}, error: 'No hay copia de seguridad del historial' };
  }

  return importHistoryJSON(raw);
}

export default {
  HISTORY_SCHEMA_VERSION,
  HISTORY_BACKUP_KEY,
  DEFAULT_HISTORY_RETENTION_DAYS,
  createDayEntry,
  normalizeHistory,
  getDay,
  recordDay,
  getRecentDays,
  calculateStreak,
  summarize,
  pruneHistory,
  exportHistoryJSON,
  importHistoryJSON,
  backupHistory,
  restoreHistory
};
