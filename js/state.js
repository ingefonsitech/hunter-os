/* HUNTER-OS State Management
 * Reactive state with localStorage persistence, 30-second auto-save,
 * and midnight rollover (daily reset + penalties for missed mandatory quests).
 */

const STORAGE_KEY = 'hunter-os';
const BACKUP_KEY = 'hunter-os-backup-v1';
const AUTO_SAVE_INTERVAL_MS = 30 * 1000;
const PENDING_EVENT_LIMIT = 20;

/* Events emitted before any subscriber is registered (e.g. the midnight
 * rollover that happens while the module boots) are queued so the UI can still
 * react to them once it subscribes.
 */
const QUEUED_EVENT_TYPES = new Set([
  'midnightRollover',
  'stateCorrupted',
  'stateRecovered',
  'stateRestored',
  'stateReset',
  'stateClear',
  'stateBackup'
]);

/* Canonical stat seeds: the radar chart, quests and rollover all rely on
 * exactly these five ids, so unknown ids are dropped during normalization.
 */
const DEFAULT_STAT_SEEDS = [
  { id: 'STR', name: 'fuerza', category: 'fisica' },
  { id: 'VIT', name: 'vitalidad', category: 'salud' },
  { id: 'INT', name: 'inteligencia', category: 'mental' },
  { id: 'DIS', name: 'disciplina', category: 'productividad' },
  { id: 'CHA', name: 'carisma', category: 'social' }
];

/**
 * Resolve the browser localStorage, tolerating private mode / disabled storage
 * @returns {Storage|null} localStorage when available
 */
function resolveDefaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch (error) {
    console.error('HUNTER-OS: localStorage is not accessible:', error);
    return null;
  }
}

/**
 * Format a calendar day as "YYYY-MM-DD"
 * @param {number} year - Full year
 * @param {number} month - 1-based month
 * @param {number} day - Day of month
 * @returns {string} Day key
 */
function formatDayKey(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Convert a date into a local ISO day key ("YYYY-MM-DD")
 * A habit tracker must roll over at local midnight, so the key is derived from
 * local calendar components. Timestamps (`completedAt`, `recordedAt`) stay UTC.
 * @param {Date|string|number} [date] - Source date (defaults to now)
 * @returns {string|null} Day key or null when the date is invalid
 */
export function toDayKey(date = new Date()) {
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

  const [year, month, day] = dayKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + amount);

  return formatDayKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/**
 * Reactive state container.
 *
 * Storage and clock are injectable so the rollover/persistence logic can be
 * verified without a browser.
 */
export class StateManager {
  /**
   * @param {object} [options] - Manager options
   * @param {Storage|null} [options.storage] - Storage implementation
   * @param {function(): Date} [options.now] - Clock used for day boundaries
   */
  constructor(options = {}) {
    this.storage = Object.prototype.hasOwnProperty.call(options, 'storage')
      ? options.storage
      : resolveDefaultStorage();
    this.now = typeof options.now === 'function' ? options.now : () => new Date();

    this.state = this.getDefaultState();
    this.listeners = new Set();
    this.pendingEvents = [];

    this.saveInterval = null;
    this.saveEnabled = true;
    this.autoSaveInterval = AUTO_SAVE_INTERVAL_MS;
    this.lifecycleHooksInstalled = false;
    this.snapshotCounter = 0;
    this.lastSnapshotAt = 0;

    this.trackedDay = toDayKey(this.now());
    this.lastSavedDate = this.trackedDay;
  }

  /**
   * Whether a storage backend is available
   * @returns {boolean} True when persistence is possible
   */
  get hasStorage() {
    return Boolean(this.storage);
  }

  /**
   * Get default application state
   * @returns {object} Default state structure
   */
  getDefaultState() {
    return {
      lastSavedDate: toDayKey(this.now()),
      userProfile: {
        level: 1,
        rank: 'E',
        xp: 0,
        stats: DEFAULT_STAT_SEEDS.map(seed => ({
          id: seed.id,
          name: seed.name,
          category: seed.category,
          value: 1,
          xp: 0,
          subStats: []
        }))
      },
      quests: [],
      history: {},
      achievements: []
    };
  }

  /**
   * Coerce a value into a finite number
   * @param {any} value - Candidate value
   * @param {number} [fallback] - Value used when coercion fails
   * @returns {number} Finite number
   */
  toNumber(value, fallback = 0) {
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  /**
   * Clamp a value into a numeric range
   * @param {any} value - Candidate value
   * @param {number} min - Lower bound
   * @param {number} max - Upper bound
   * @param {number} [fallback] - Value used when coercion fails
   * @returns {number} Clamped number
   */
  clampNumber(value, min, max, fallback = min) {
    return Math.min(max, Math.max(min, this.toNumber(value, fallback)));
  }

  /**
   * Make an identifier unique within a scope, suffixing duplicates
   * @param {string} candidate - Preferred identifier
   * @param {Set<string>} used - Identifiers already taken
   * @returns {string} Unique identifier
   */
  uniqueId(candidate, used) {
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }

    let suffix = 2;
    while (used.has(`${candidate}-${suffix}`)) {
      suffix += 1;
    }

    const next = `${candidate}-${suffix}`;
    used.add(next);
    return next;
  }

  /**
   * Normalize a raw task, dropping entries that cannot be rendered
   * @param {object} task - Raw task
   * @param {object} seed - Stat seed owning the task
   * @param {Set<string>} usedTaskIds - Task ids already taken
   * @returns {object|null} Normalized task or null
   */
  normalizeTask(task, seed, usedTaskIds) {
    if (!task || typeof task !== 'object' || typeof task.id !== 'string' || !task.id) {
      return null;
    }

    const type = task.type === 'side' ? 'side' : 'mandatory';
    const completed = task.completed === true;

    return {
      id: this.uniqueId(task.id, usedTaskIds),
      title: typeof task.title === 'string' && task.title ? task.title : 'Misión sin título',
      description: typeof task.description === 'string' ? task.description : '',
      type,
      xp: Math.max(0, this.toNumber(task.xp, 0)),
      required: typeof task.required === 'boolean' ? task.required : type === 'mandatory',
      completed,
      // A completion timestamp without a completed flag is an impossible record.
      completedAt: completed && typeof task.completedAt === 'string' ? task.completedAt : null,
      metadata: task.metadata && typeof task.metadata === 'object'
        ? { ...task.metadata, statId: seed.id }
        : { statId: seed.id }
    };
  }

  /**
   * Normalize a raw sub-stat, dropping entries that cannot be rendered
   * @param {object} subStat - Raw sub-stat
   * @param {object} seed - Stat seed owning the sub-stat
   * @param {{subStatIds: Set<string>, taskIds: Set<string>}} context - Id scopes
   * @returns {object|null} Normalized sub-stat or null
   */
  normalizeSubStat(subStat, seed, context) {
    if (!subStat || typeof subStat !== 'object') return null;

    const fallbackId = `${seed.id}-substat`;
    const candidateId = typeof subStat.id === 'string' && subStat.id ? subStat.id : fallbackId;

    return {
      id: this.uniqueId(candidateId, context.subStatIds),
      name: typeof subStat.name === 'string' && subStat.name ? subStat.name : seed.name,
      value: this.clampNumber(subStat.value, 0, 100, 0),
      xp: Math.max(0, this.toNumber(subStat.xp, 0)),
      tasks: Array.isArray(subStat.tasks)
        ? subStat.tasks
          .map(task => this.normalizeTask(task, seed, context.taskIds))
          .filter(Boolean)
        : []
    };
  }

  /**
   * Normalize persisted state into the canonical schema
   * @param {object} raw - Parsed state from localStorage
   * @returns {object} Safe state object
   */
  normalizeState(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const profile = source.userProfile && typeof source.userProfile === 'object'
      ? source.userProfile
      : {};
    const incomingStats = Array.isArray(profile.stats) ? profile.stats : [];
    const context = { subStatIds: new Set(), taskIds: new Set() };

    return {
      lastSavedDate: isDayKey(source.lastSavedDate) ? source.lastSavedDate : toDayKey(this.now()),
      userProfile: {
        level: Math.max(1, this.toNumber(profile.level, 1)),
        rank: typeof profile.rank === 'string' && profile.rank ? profile.rank : 'E',
        xp: Math.max(0, this.toNumber(profile.xp, 0)),
        stats: DEFAULT_STAT_SEEDS.map(seed => {
          const incoming = incomingStats.find(stat => stat && stat.id === seed.id) || {};
          return {
            id: seed.id,
            name: typeof incoming.name === 'string' && incoming.name ? incoming.name : seed.name,
            category: typeof incoming.category === 'string' && incoming.category ? incoming.category : seed.category,
            value: this.clampNumber(incoming.value, 0, 100, 1),
            xp: Math.max(0, this.toNumber(incoming.xp, 0)),
            subStats: Array.isArray(incoming.subStats)
              ? incoming.subStats
                .map(subStat => this.normalizeSubStat(subStat, seed, context))
                .filter(Boolean)
              : []
          };
        })
      },
      quests: Array.isArray(source.quests) ? source.quests : [],
      history: source.history && typeof source.history === 'object' && !Array.isArray(source.history)
        ? source.history
        : {},
      achievements: Array.isArray(source.achievements) ? source.achievements : []
    };
  }

  /**
   * Read the last persisted snapshot
   * @returns {object|null} Parsed backup or null
   */
  readBackup() {
    if (!this.hasStorage) return null;

    try {
      const raw = this.storage.getItem(BACKUP_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (error) {
      console.error('HUNTER-OS: backup could not be read:', error);
      return null;
    }
  }

  /**
   * Initialize state from localStorage, recovering from corruption and
   * applying any pending midnight rollover.
   * @returns {boolean} True when an existing profile was loaded (or recovered)
   */
  load() {
    const today = toDayKey(this.now());
    let raw = null;

    if (this.hasStorage) {
      try {
        raw = this.storage.getItem(STORAGE_KEY);
      } catch (error) {
        console.error('HUNTER-OS: localStorage read failed:', error);
      }
    }

    if (!raw) {
      this.state = this.getDefaultState();
      this.trackedDay = today;
      this.lastSavedDate = today;
      this.refreshTodayHistory();
      return false;
    }

    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      console.error('HUNTER-OS: stored state is corrupted, trying snapshot backup:', error);
    }

    if (!parsed || typeof parsed !== 'object') {
      const backup = this.readBackup();

      if (!backup) {
        this.state = this.getDefaultState();
        this.trackedDay = today;
        this.lastSavedDate = today;
        this.broadcast('stateCorrupted', {
          message: 'Stored data was invalid and no backup snapshot was available'
        });
        this.refreshTodayHistory();
        // Replace the unreadable copy with a valid fresh profile.
        this.save();
        return false;
      }

      this.state = this.normalizeState(backup);
      this.trackedDay = isDayKey(this.state.lastSavedDate) ? this.state.lastSavedDate : today;
      this.lastSavedDate = this.trackedDay;
      this.ensureCurrentDay();
      this.refreshTodayHistory();
      this.broadcast('stateRecovered', { source: 'backup', date: this.trackedDay });
      // Persist the recovered state so the corrupt copy is replaced.
      this.save();
      return true;
    }

    this.state = this.normalizeState(parsed);
    this.trackedDay = isDayKey(this.state.lastSavedDate) ? this.state.lastSavedDate : today;
    this.lastSavedDate = this.trackedDay;

    const rollover = this.ensureCurrentDay();
    this.refreshTodayHistory();

    // Persist penalties immediately: a crash before the first auto-save must
    // not resurrect the missed day.
    if (rollover) {
      this.save();
    }

    return true;
  }

  /**
   * Persist state to localStorage (also keeps a snapshot backup)
   * @returns {boolean} Success status
   */
  save() {
    if (!this.saveEnabled) return false;

    // A save can happen right after midnight; settle the rollover first so the
    // previous day is penalized before its progress is rewritten.
    this.ensureCurrentDay();
    this.refreshTodayHistory();

    if (!this.hasStorage) return false;

    this.state.lastSavedDate = this.trackedDay;

    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (error) {
      console.error('HUNTER-OS: failed to save state to localStorage:', error);
      return false;
    }

    this.lastSavedDate = this.trackedDay;
    this.maybeSnapshotBackup();
    return true;
  }

  /**
   * Refresh the snapshot backup on a cadence instead of every save, so the
   * backup remains a usable restore point (an explicit backup() always writes).
   */
  maybeSnapshotBackup() {
    this.snapshotCounter += 1;

    const elapsed = this.now().getTime() - this.lastSnapshotAt;
    const dueByCount = this.snapshotCounter === 1 || this.snapshotCounter % 10 === 0;
    const dueByAge = elapsed >= 5 * 60 * 1000;

    if (dueByCount || dueByAge) {
      this.writeBackup();
    }
  }

  /**
   * Write a snapshot copy of the current state
   * @returns {boolean} Success status
   */
  writeBackup() {
    if (!this.hasStorage) return false;

    try {
      this.storage.setItem(BACKUP_KEY, JSON.stringify(this.state));
      this.lastSnapshotAt = this.now().getTime();
      return true;
    } catch (error) {
      // Non-fatal: the primary copy is already persisted.
      console.warn('HUNTER-OS: snapshot backup failed:', error);
      return false;
    }
  }

  /**
   * Set state value with reactive update
   * @param {string} key - Path to state value (dot notation supported)
   * @param {any} value - New value
   */
  set(key, value) {
    const keys = key.split('.');
    let target = this.state;

    for (let i = 0; i < keys.length - 1; i++) {
      if (target[keys[i]] === undefined || target[keys[i]] === null) {
        target[keys[i]] = {};
      }
      target = target[keys[i]];
    }

    const lastKey = keys[keys.length - 1];

    if (target[lastKey] !== value) {
      target[lastKey] = value;
      this.save();

      this.dispatchEvent({
        type: 'stateChange',
        key,
        value,
        state: this.state
      });
    }
  }

  /**
   * Get state value
   * @param {string} key - Path to state value (dot notation supported)
   * @param {any} [defaultValue] - Default value if key not found
   * @returns {any} State value
   */
  get(key, defaultValue = null) {
    let target = this.state;

    for (const part of key.split('.')) {
      if (target === undefined || target === null) {
        return defaultValue;
      }
      target = target[part];
    }

    return target !== undefined ? target : defaultValue;
  }

  /**
   * Subscribe to state changes
   * @param {function} listener - Change listener callback function
   * @returns {function} Unsubscribe function
   */
  subscribe(listener) {
    this.listeners.add(listener);

    // Deliver events that happened before the UI was ready (e.g. rollover).
    if (this.pendingEvents.length > 0) {
      const queued = this.pendingEvents.splice(0, this.pendingEvents.length);
      queued.forEach(event => {
        try {
          listener(event);
        } catch (error) {
          console.error('Error in state listener:', error);
        }
      });
    }

    return () => this.listeners.delete(listener);
  }

  /**
   * Dispatch custom event to listeners
   * @param {object} event - Event object with type and payload
   */
  dispatchEvent(event) {
    if (this.listeners.size === 0 && QUEUED_EVENT_TYPES.has(event.type)) {
      this.pendingEvents.push(event);
      if (this.pendingEvents.length > PENDING_EVENT_LIMIT) {
        this.pendingEvents.shift();
      }
    }

    this.listeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error('Error in state listener:', error);
      }
    });
  }

  /**
   * Broadcast custom event globally
   * @param {string} type - Event type
   * @param {object} payload - Event payload
   */
  broadcast(type, payload) {
    this.dispatchEvent({ type, payload });

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(`hunter-os:${type}`, { detail: payload }));
    }
  }

  /**
   * Enable or disable auto-save
   * @param {boolean} enabled - Auto-save state
   */
  setAutoSave(enabled) {
    this.saveEnabled = Boolean(enabled);

    if (this.saveInterval) {
      clearInterval(this.saveInterval);
      this.saveInterval = null;
    }

    if (!this.saveEnabled) return;

    this.save(); // Immediate save
    this.saveInterval = setInterval(() => this.save(), this.autoSaveInterval);
    this.installLifecycleHooks();
  }

  /**
   * Toggle auto-save on/off
   */
  toggleAutoSave() {
    this.setAutoSave(!this.saveEnabled);
  }

  /**
   * Flush state when the page is hidden or discarded
   */
  installLifecycleHooks() {
    if (this.lifecycleHooksInstalled) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const flush = () => {
      if (this.saveEnabled) this.save();
    };

    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });

    this.lifecycleHooksInstalled = true;
  }

  /**
   * Check for midnight rollover (new day)
   * @param {string} [lastSavedDate] - Last saved day key
   * @returns {object|null} Rollover report when a new day was applied
   */
  checkMidnightRollover(lastSavedDate) {
    const start = isDayKey(lastSavedDate) ? lastSavedDate : this.trackedDay;
    return this.ensureCurrentDay(start);
  }

  /**
   * Apply the rollover for every day elapsed since the tracked day:
   * penalties for missed mandatory quests, history entries and a daily reset.
   * @param {string} [fromDay] - Day currently represented by the state
   * @returns {object|null} Rollover report (null when still the same day)
   */
  ensureCurrentDay(fromDay = this.trackedDay) {
    const today = toDayKey(this.now());
    const start = isDayKey(fromDay) ? fromDay : today;

    if (start >= today) {
      // Same day (or the clock moved backwards): keep tracking today.
      this.trackedDay = today;
      return null;
    }

    /* Only one snapshot of "yesterday" is available in memory. When several
     * days were skipped it is replayed for each one, which keeps the penalty
     * deterministic until per-day snapshots exist.
     */
    const snapshot = this.collectDailySnapshot();
    const missedDays = [];
    let cursor = start;
    while (cursor < today) {
      missedDays.push(cursor);
      cursor = addDays(cursor, 1);
    }

    const days = [];
    const missedMandatory = [];
    let totalPenaltyXP = 0;

    missedDays.forEach((day, index) => {
      const statsToPenalize = new Set(snapshot.missedTasks.map(entry => entry.statId));

      this.state.userProfile.xp = Math.max(0, this.state.userProfile.xp - snapshot.penaltyXP);

      statsToPenalize.forEach(statId => {
        const stat = this.state.userProfile.stats.find(item => item.id === statId);
        if (stat) {
          stat.value = Math.max(0, this.toNumber(stat.value, 1) - 1);
        }
      });

      totalPenaltyXP += snapshot.penaltyXP;
      missedMandatory.push(...snapshot.missedTaskTitles);

      const previous = this.state.history[day] || {};

      this.state.history[day] = {
        date: day,
        completedTasks: snapshot.completedTasks,
        completedMandatory: snapshot.completedMandatory,
        mandatoryTotal: snapshot.mandatoryTotal,
        missedTasks: snapshot.missedTaskTitles.length,
        missedMandatory: [...snapshot.missedTaskTitles],
        penaltyXP: snapshot.penaltyXP,
        xpEarned: snapshot.xpEarned,
        randomEvents: Array.isArray(previous.randomEvents) ? previous.randomEvents : [],
        recordedAt: this.now().toISOString(),
        // Days after the first one have no stored progress and replay the same snapshot.
        simulated: index > 0
      };

      days.push({
        date: day,
        missedTasks: snapshot.missedTaskTitles.length,
        penaltyXP: snapshot.penaltyXP
      });
    });

    this.resetDailyProgress();
    this.trackedDay = today;
    this.state.lastSavedDate = today;
    this.refreshTodayHistory();

    const report = {
      days,
      missedMandatory,
      penaltyXP: totalPenaltyXP,
      totalPenaltyXP,
      appliedAt: this.now().toISOString()
    };

    this.broadcast('midnightRollover', report);
    return report;
  }

  /**
   * Clear per-day progress after a rollover (levels and cumulative XP stay)
   */
  resetDailyProgress() {
    this.state.userProfile.stats.forEach(stat => {
      stat.xp = 0;
      (stat.subStats || []).forEach(subStat => {
        subStat.xp = 0;
        (subStat.tasks || []).forEach(task => {
          task.completed = false;
          task.completedAt = null;
        });
      });
    });

    // Quest mirror is derived from the stats.
    this.state.quests = [];
  }

  /**
   * Iterate every task together with its owning stat and sub-stat
   * @returns {Array<{stat: object, subStat: object, task: object}>} Task entries
   */
  iterateTasks() {
    const entries = [];

    (this.state.userProfile.stats || []).forEach(stat => {
      (stat.subStats || []).forEach(subStat => {
        (subStat.tasks || []).forEach(task => {
          entries.push({ stat, subStat, task });
        });
      });
    });

    return entries;
  }

  /**
   * Summarize today's progress from the in-memory state
   * @returns {object} Daily snapshot used by rollover and history
   */
  collectDailySnapshot() {
    const snapshot = {
      completedTasks: 0,
      completedMandatory: 0,
      mandatoryTotal: 0,
      missedTasks: [],
      missedTaskTitles: [],
      penaltyXP: 0,
      xpEarned: 0
    };

    this.iterateTasks().forEach(({ stat, task }) => {
      const xp = this.toNumber(task.xp, 0);

      if (task.completed) {
        snapshot.completedTasks += 1;
        snapshot.xpEarned += xp;
      }

      if (task.type === 'mandatory') {
        snapshot.mandatoryTotal += 1;

        if (task.completed) {
          snapshot.completedMandatory += 1;
        } else {
          snapshot.missedTasks.push({ statId: stat.id, taskId: task.id, title: task.title });
          snapshot.missedTaskTitles.push(`${stat.name}: ${task.title}`);
          snapshot.penaltyXP += xp;
        }
      }
    });

    return snapshot;
  }

  /**
   * Calculate XP penalty for the current day's missed mandatory quests
   * @returns {number} Penalty XP
   */
  calculateMandatoryXPPenalty() {
    return this.collectDailySnapshot().penaltyXP;
  }

  /**
   * Keep today's history entry in sync with in-memory progress
   */
  refreshTodayHistory() {
    const today = toDayKey(this.now());
    const history = this.state.history;

    if (!history || typeof history !== 'object') {
      this.state.history = {};
      return;
    }

    const snapshot = this.collectDailySnapshot();
    const previous = history[today] || {};

    history[today] = {
      date: today,
      completedTasks: snapshot.completedTasks,
      completedMandatory: snapshot.completedMandatory,
      mandatoryTotal: snapshot.mandatoryTotal,
      missedTasks: snapshot.missedTaskTitles.length,
      missedMandatory: [...snapshot.missedTaskTitles],
      penaltyXP: this.toNumber(previous.penaltyXP, 0),
      xpEarned: snapshot.xpEarned,
      randomEvents: Array.isArray(previous.randomEvents) ? previous.randomEvents : [],
      recordedAt: this.now().toISOString()
    };
  }

  /**
   * Get complete state
   * @returns {object} Complete application state
   */
  getState() {
    return this.state;
  }

  /**
   * Reset state to default and persist it
   */
  reset() {
    this.state = this.getDefaultState();
    this.trackedDay = toDayKey(this.now());
    this.lastSavedDate = this.trackedDay;
    this.refreshTodayHistory();
    this.save();
    // The snapshot must not keep the pre-reset profile.
    this.writeBackup();
    this.broadcast('stateReset', {});
  }

  /**
   * Remove all stored data and persist a fresh profile
   */
  clear() {
    if (this.hasStorage) {
      try {
        this.storage.removeItem(STORAGE_KEY);
        this.storage.removeItem(BACKUP_KEY);
      } catch (error) {
        console.error('HUNTER-OS: could not clear stored data:', error);
      }
    }

    this.state = this.getDefaultState();
    this.trackedDay = toDayKey(this.now());
    this.lastSavedDate = this.trackedDay;
    this.snapshotCounter = 0;
    this.lastSnapshotAt = 0;
    this.refreshTodayHistory();
    // Persist immediately so an early close cannot resurrect the old profile.
    this.save();
    this.broadcast('stateClear', {});
  }

  /**
   * Create a manual snapshot backup
   * @returns {boolean} Success status
   */
  backup() {
    const saved = this.writeBackup();

    if (saved) {
      this.broadcast('stateBackup', {
        timestamp: this.now().toISOString(),
        state: this.state
      });
    }

    return saved;
  }

  /**
   * Restore the last snapshot backup (if any)
   * @returns {boolean} True when a backup was restored
   */
  restoreBackup() {
    const backup = this.readBackup();

    if (!backup) {
      console.warn('HUNTER-OS: no backup snapshot available to restore');
      return false;
    }

    this.state = this.normalizeState(backup);
    /* Restoring is a manual undo: adopt the snapshot's progress without
     * replaying the days that elapsed since it was written, otherwise the
     * restored profile would be immediately punished.
     */
    this.trackedDay = toDayKey(this.now());
    this.state.lastSavedDate = this.trackedDay;

    this.save();
    this.broadcast('stateRestored', { date: this.trackedDay });
    return true;
  }

  /**
   * Get last saved date
   * @returns {string} Formatted day key ("YYYY-MM-DD")
   */
  getLastSavedDate() {
    if (!isDayKey(this.lastSavedDate)) {
      this.lastSavedDate = this.trackedDay || toDayKey(this.now());
    }
    return this.lastSavedDate;
  }
}

// Create singleton instance (browser) and hydrate it from localStorage.
const state = new StateManager();

if (state.hasStorage) {
  state.load();
}

// Export for use in other modules
export default state;
export { state };
