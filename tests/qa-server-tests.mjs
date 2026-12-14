#!/usr/bin/env node
/* HUNTER-OS Server-side QA Test Suite
 *
 * Self-contained verification suite (no external dependencies):
 *   1. HTTP availability  - serves the project and checks every required file
 *   2. Module syntax      - dynamic-imports each ES module; SyntaxError = FAIL,
 *                           browser-only ReferenceError (document/localStorage) = WARN
 *   3. Data integrity     - validates formulas, ranks, and default task structure
 *   4. Static security    - scans JS for eval(), external URLs, document.write
 *
 * Usage:
 *   node tests/qa-server-tests.mjs
 *
 * Exit codes: 0 = all critical tests passed, 1 = at least one FAIL
 */

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}`;

// ===== Test result tracking =====
const results = [];
let passCount = 0;
let failCount = 0;
let warnCount = 0;

/**
 * Record a test result
 * @param {'pass'|'fail'|'warn'} status - result status
 * @param {string} label - test label
 * @param {string} [detail] - extra detail
 * @param {string} [errorText] - error message if any
 */
function record(status, label, detail = '', errorText = '') {
  results.push({ status, label, detail, errorText });
  if (status === 'pass') passCount++;
  else if (status === 'fail') failCount++;
  else warnCount++;
}

// ===== Minimal static file server =====
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, BASE);
        let filePath = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));

        // Path traversal guard
        if (!filePath.startsWith(ROOT)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        const content = await readFile(filePath);
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream'
        });
        res.end(req.method === 'HEAD' ? undefined : content);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });

    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

// ===== 1. HTTP availability tests =====
const REQUIRED_FILES = [
  'index.html',
  'manifest.json',
  'css/styles.css',
  'css/radar.css',
  'js/app.js',
  'js/state.js',
  'js/quests.js',
  'js/radar-chart.js',
  'js/audio-notify.js',
  'data/defaults.js',
  'data/metadata.js',
  'audio/system-sounds.js',
  'assets/icons/launcher-icon.svg',
  'assets/icons/badge-icon.svg'
];

async function testHttpAvailability() {
  for (const file of REQUIRED_FILES) {
    try {
      const response = await fetch(`${BASE}/${file}`, { method: 'HEAD' });
      if (response.ok) {
        record('pass', `[HTTP] ${file}`, `200 OK`);
      } else {
        record('fail', `[HTTP] ${file}`, `unexpected status ${response.status}`);
      }
    } catch (error) {
      record('fail', `[HTTP] ${file}`, 'request failed', error.message);
    }
  }
}

// ===== 2. Module syntax tests =====
const JS_MODULES = [
  { file: 'data/metadata.js', browserOnly: false },
  { file: 'data/defaults.js', browserOnly: false },
  { file: 'js/audio-notify.js', browserOnly: false },
  { file: 'js/quests.js', browserOnly: false },
  { file: 'js/radar-chart.js', browserOnly: false },
  { file: 'audio/system-sounds.js', browserOnly: false },
  { file: 'js/state.js', browserOnly: true },   // touches localStorage at module level
  { file: 'js/app.js', browserOnly: true }      // touches document at module level
];

async function testModuleSyntax() {
  for (const mod of JS_MODULES) {
    const moduleUrl = pathToFileURL(path.join(ROOT, mod.file)).href;
    try {
      await import(moduleUrl);
      record('pass', `[MODULE] ${mod.file}`, 'loads without errors');
    } catch (error) {
      const isBrowserOnlyError =
        error instanceof ReferenceError &&
        /document|localStorage|window|Notification/i.test(error.message);

      if (mod.browserOnly && isBrowserOnlyError) {
        record('warn', `[MODULE] ${mod.file}`, 'syntax OK; requires browser APIs (expected)');
      } else if (error instanceof SyntaxError) {
        record('fail', `[MODULE] ${mod.file}`, 'syntax error', error.message);
      } else {
        record('fail', `[MODULE] ${mod.file}`, 'load error', error.message);
      }
    }
  }
}

// ===== 3. Data integrity tests =====
async function testDataIntegrity() {
  // --- metadata.js ---
  try {
    const metadata = await import(pathToFileURL(path.join(ROOT, 'data/metadata.js')).href);

    // Rank thresholds must cover E through S in order
    const expectedRanks = ['E', 'D', 'C', 'B', 'A', 'S'];
    const hasAllRanks = expectedRanks.every(r => r in metadata.RANK_THRESHOLDS);
    hasAllRanks
      ? record('pass', '[DATA] RANK_THRESHOLDS', 'contains E, D, C, B, A, S')
      : record('fail', '[DATA] RANK_THRESHOLDS', 'missing ranks');

    // Rank multipliers must be ascending
    const multipliers = expectedRanks.map(r => metadata.RANK_XP_MULTIPLIERS[r]);
    const ascending = multipliers.every((m, i) => i === 0 || m > multipliers[i - 1]);
    ascending
      ? record('pass', '[DATA] RANK_XP_MULTIPLIERS', `E→S: ${multipliers.join(', ')}`)
      : record('fail', '[DATA] RANK_XP_MULTIPLIERS', 'not ascending');

    // determineRank boundary checks
    const rankChecks = [
      { level: 1, expected: 'E' },
      { level: 9, expected: 'D' },
      { level: 42, expected: 'S' }
    ];
    const rankResults = rankChecks.map(c => metadata.determineRank(c.level) === c.expected);
    rankResults.every(Boolean)
      ? record('pass', '[DATA] determineRank()', 'boundaries 1→E, 9→D, 42→S OK')
      : record('fail', '[DATA] determineRank()', 'boundary mismatch', JSON.stringify(rankChecks));

    // XP formula sanity
    const xpForLevel1 = metadata.calculateTotalXPForLevel(1, 'E');
    const xpForLevel10 = metadata.calculateTotalXPForLevel(10, 'E');
    (xpForLevel1 > 0 && xpForLevel10 > xpForLevel1)
      ? record('pass', '[DATA] XP curve', `L1=${xpForLevel1}, L10=${xpForLevel10} (monotonic)`)
      : record('fail', '[DATA] XP curve', `L1=${xpForLevel1}, L10=${xpForLevel10}`);

    // Default tasks must define all five stats
    const statIds = ['STR', 'VIT', 'INT', 'DIS', 'CHA'];
    const allStatsDefined = statIds.every(s => Array.isArray(metadata.DEFAULT_SUB_STAT_TASKS[s]));
    allStatsDefined
      ? record('pass', '[DATA] DEFAULT_SUB_STAT_TASKS', 'all 5 stats have task lists')
      : record('fail', '[DATA] DEFAULT_SUB_STAT_TASKS', 'missing stat tasks');
  } catch (error) {
    record('fail', '[DATA] metadata.js', 'could not import', error.message);
  }

  // --- defaults.js ---
  try {
    const defaults = await import(pathToFileURL(path.join(ROOT, 'data/defaults.js')).href);

    // generateSubStats must return a sub-stat with tasks for each stat
    const statIds = ['STR', 'VIT', 'INT', 'DIS', 'CHA'];
    const generated = statIds.map(id => {
      const subs = defaults.generateSubStats(id);
      return subs.length > 0 && subs[0].tasks.length > 0;
    });
    generated.every(Boolean)
      ? record('pass', '[DATA] generateSubStats()', 'produces tasks for all 5 stats')
      : record('fail', '[DATA] generateSubStats()', 'empty tasks for some stat', JSON.stringify(generated));

    // MVP default state shape
    const mvp = defaults.getMVPDefaultState();
    const shapeOk =
      mvp.userProfile &&
      Array.isArray(mvp.userProfile.stats) &&
      mvp.userProfile.stats.length === 5 &&
      typeof mvp.lastSavedDate === 'string' &&
      Array.isArray(mvp.achievements);
    shapeOk
      ? record('pass', '[DATA] getMVPDefaultState()', '5 stats + date + achievements present')
      : record('fail', '[DATA] getMVPDefaultState()', 'invalid shape');
  } catch (error) {
    record('fail', '[DATA] defaults.js', 'could not import', error.message);
  }
}

// ===== 4. Static security scans =====
const SECURITY_SCAN_FILES = [
  'js/app.js',
  'js/state.js',
  'js/quests.js',
  'js/radar-chart.js',
  'js/audio-notify.js',
  'data/defaults.js',
  'data/metadata.js',
  'audio/system-sounds.js'
];

async function testSecurity() {
  for (const file of SECURITY_SCAN_FILES) {
    let content;
    try {
      content = await readFile(path.join(ROOT, file), 'utf-8');
    } catch (error) {
      record('fail', `[SECURITY] ${file}`, 'unreadable', error.message);
      continue;
    }

    // eval() is forbidden by AGENTS.md
    if (/\beval\s*\(/.test(content)) {
      record('fail', `[SECURITY] ${file}`, 'uses eval() — forbidden by AGENTS.md');
    }

    // document.write is forbidden (innerHTML-class risk)
    if (/document\.write\s*\(/.test(content)) {
      record('fail', `[SECURITY] ${file}`, 'uses document.write() — forbidden');
    }

    // External network references violate offline-first (http/https in code)
    const externalRefs = content.match(/https?:\/\/(?!www\.w3\.org)[^\s'"`)]+/g) || [];
    if (externalRefs.length > 0) {
      record('fail', `[SECURITY] ${file}`, 'external URLs found', externalRefs.join(', '));
    } else {
      record('pass', `[SECURITY] ${file}`, 'no eval / document.write / external URLs');
    }
  }
}

// ===== 5. State management (injected storage + clock) =====
function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
    key(index) {
      return Array.from(data.keys())[index] ?? null;
    },
    get length() {
      return data.size;
    }
  };
}

/**
 * Build a Date from local calendar parts (day keys are local-based)
 * @returns {Date} Local date
 */
function localDate(year, month, day, hour = 12, minute = 0) {
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

function seedDailyState(manager, day, { xp = 100, allCompleted = false, completedStats = [] } = {}) {
  const fixture = manager.getDefaultState();
  fixture.lastSavedDate = day;
  fixture.userProfile.xp = xp;

  fixture.userProfile.stats.forEach(stat => {
    const done = allCompleted || completedStats.includes(stat.id);
    stat.value = 1;
    stat.subStats = [
      {
        id: `${stat.id}-substat`,
        name: stat.name,
        value: 0,
        xp: 0,
        tasks: [
          {
            id: `${stat.id}-mandatory`,
            title: `Mandatory ${stat.id}`,
            description: '',
            type: 'mandatory',
            xp: 5,
            required: true,
            completed: done,
            completedAt: done ? `${day}T10:00:00.000Z` : null,
            metadata: { statId: stat.id }
          },
          {
            id: `${stat.id}-side`,
            title: `Side ${stat.id}`,
            description: '',
            type: 'side',
            xp: 2,
            required: false,
            completed: false,
            completedAt: null,
            metadata: { statId: stat.id }
          }
        ]
      }
    ];
  });

  return fixture;
}

async function testStateManagement() {
  let module;
  try {
    module = await import(pathToFileURL(path.join(ROOT, 'js/state.js')).href);
  } catch (error) {
    record('fail', '[STATE] module', 'could not import', error.message);
    return;
  }

  const { StateManager } = module;

  // --- T1: single-day rollover penalizes missed mandatory quests ---
  try {
    const storage = createMemoryStorage();
    const day = '2026-12-09';
    const today = '2026-12-10';
    const seeder = new StateManager({ storage, now: () => localDate(2026, 12, 9, 20) });
    storage.setItem('hunter-os', JSON.stringify(seedDailyState(seeder, day, { completedStats: ['CHA'] })));

    const manager = new StateManager({ storage, now: () => localDate(2026, 12, 10, 8) });
    const loaded = manager.load();
    const snapshot = manager.getState();
    const stat = id => snapshot.userProfile.stats.find(item => item.id === id);
    const yesterday = snapshot.history[day] || {};
    const todayEntry = snapshot.history[today] || {};
    const persisted = JSON.parse(storage.getItem('hunter-os'));
    const tasksReset = snapshot.userProfile.stats.every(item =>
      item.subStats.every(sub => sub.tasks.every(task => task.completed === false && task.completedAt === null))
    );

    loaded
      ? record('pass', '[STATE] load() reads persisted state')
      : record('fail', '[STATE] load() reads persisted state', 'returned false');

    snapshot.userProfile.xp === 80
      ? record('pass', '[STATE] rollover XP penalty', '100 → 80 (4 missed × 5 XP)')
      : record('fail', '[STATE] rollover XP penalty', `expected 80, got ${snapshot.userProfile.xp}`);

    stat('STR').value === 0 && stat('VIT').value === 0 && stat('INT').value === 0 && stat('DIS').value === 0
      ? record('pass', '[STATE] rollover stat decrement', 'missed stats 1 → 0')
      : record('fail', '[STATE] rollover stat decrement', snapshot.userProfile.stats.map(s => `${s.id}:${s.value}`).join(', '));

    stat('CHA').value === 1
      ? record('pass', '[STATE] rollover spares completed stat', 'CHA stays at 1')
      : record('fail', '[STATE] rollover spares completed stat', `CHA=${stat('CHA').value}`);

    yesterday.missedTasks === 4 && yesterday.penaltyXP === 20
      ? record('pass', '[STATE] history entry for missed day', 'missedTasks=4, penaltyXP=20')
      : record('fail', '[STATE] history entry for missed day', JSON.stringify({ missedTasks: yesterday.missedTasks, penaltyXP: yesterday.penaltyXP }));

    Boolean(todayEntry.date === today) && todayEntry.missedTasks === 5
      ? record('pass', '[STATE] history entry for new day', 'all 5 mandatory quests pending again')
      : record('fail', '[STATE] history entry for new day', JSON.stringify(todayEntry));

    tasksReset
      ? record('pass', '[STATE] daily reset', 'completion flags cleared after rollover')
      : record('fail', '[STATE] daily reset', 'tasks still flagged as completed');

    persisted && persisted.lastSavedDate === today
      ? record('pass', '[STATE] rollover persisted', `lastSavedDate=${persisted.lastSavedDate}`)
      : record('fail', '[STATE] rollover persisted', `lastSavedDate=${persisted && persisted.lastSavedDate}`);

    Boolean(storage.getItem('hunter-os-backup-v1'))
      ? record('pass', '[STATE] snapshot backup written')
      : record('fail', '[STATE] snapshot backup written', 'backup key missing');
  } catch (error) {
    record('fail', '[STATE] single-day rollover', 'unexpected error', error.message);
  }

  // --- T2: fully completed day -> no penalty across a 3-day gap ---
  try {
    const storage = createMemoryStorage();
    const seeder = new StateManager({ storage, now: () => localDate(2026, 12, 9, 9) });
    storage.setItem('hunter-os', JSON.stringify(seedDailyState(seeder, '2026-12-09', { allCompleted: true })));

    const manager = new StateManager({ storage, now: () => localDate(2026, 12, 12, 9) });
    manager.load();
    const snapshot = manager.getState();
    const days = ['2026-12-09', '2026-12-10', '2026-12-11'];
    const entries = days.map(day => snapshot.history[day]);
    const noPenalty = entries.every(entry => entry && entry.penaltyXP === 0 && entry.missedTasks === 0);

    noPenalty && snapshot.userProfile.xp === 100
      ? record('pass', '[STATE] completed day → no penalty', '3-day gap, XP untouched')
      : record('fail', '[STATE] completed day → no penalty', JSON.stringify({ xp: snapshot.userProfile.xp, entries }));

    snapshot.userProfile.stats.every(item => item.value === 1)
      ? record('pass', '[STATE] completed day → levels intact')
      : record('fail', '[STATE] completed day → levels intact', snapshot.userProfile.stats.map(s => `${s.id}:${s.value}`).join(', '));

    entries[1] && entries[2] && entries[1].simulated === true && entries[2].simulated === true
      ? record('pass', '[STATE] gap days flagged as simulated')
      : record('fail', '[STATE] gap days flagged as simulated', JSON.stringify(entries.map(e => e && e.simulated)));
  } catch (error) {
    record('fail', '[STATE] multi-day gap (completed)', 'unexpected error', error.message);
  }

  // --- T3: multi-day gap applies one penalty per elapsed day ---
  try {
    const storage = createMemoryStorage();
    const seeder = new StateManager({ storage, now: () => localDate(2026, 12, 9, 9) });
    storage.setItem('hunter-os', JSON.stringify(seedDailyState(seeder, '2026-12-09')));

    const manager = new StateManager({ storage, now: () => localDate(2026, 12, 11, 9) });
    manager.load();
    const snapshot = manager.getState();
    const first = snapshot.history['2026-12-09'] || {};
    const second = snapshot.history['2026-12-10'] || {};
    const floored = snapshot.userProfile.stats.every(item => item.value === 0);
    const reportDays = Array.isArray(first.missedMandatory) && first.missedMandatory.length === 5;

    snapshot.userProfile.xp === 50
      ? record('pass', '[STATE] multi-day penalty', '100 → 50 over 2 missed days')
      : record('fail', '[STATE] multi-day penalty', `xp=${snapshot.userProfile.xp}`);

    first.penaltyXP === 25 && second.penaltyXP === 25
      ? record('pass', '[STATE] per-day penalty recorded', '25 XP each day')
      : record('fail', '[STATE] per-day penalty recorded', JSON.stringify({ first: first.penaltyXP, second: second.penaltyXP }));

    floored
      ? record('pass', '[STATE] stat values floored at 0')
      : record('fail', '[STATE] stat values floored at 0', snapshot.userProfile.stats.map(s => `${s.id}:${s.value}`).join(', '));

    reportDays
      ? record('pass', '[STATE] missed mandatory titles logged')
      : record('fail', '[STATE] missed mandatory titles logged', JSON.stringify(first.missedMandatory));
  } catch (error) {
    record('fail', '[STATE] multi-day gap (missed)', 'unexpected error', error.message);
  }

  // --- T4: persistence round-trip ---
  try {
    const storage = createMemoryStorage();
    const now = () => localDate(2026, 12, 10, 12);
    const first = new StateManager({ storage, now });
    first.load();
    first.set('userProfile.xp', 42);
    first.set('userProfile.rank', 'D');

    const second = new StateManager({ storage, now });
    const loaded = second.load();
    const restored = second.getState();

    loaded && restored.userProfile.xp === 42 && restored.userProfile.rank === 'D'
      ? record('pass', '[STATE] persistence round-trip', 'set() → save() → load()')
      : record('fail', '[STATE] persistence round-trip', JSON.stringify({ loaded, xp: restored.userProfile.xp, rank: restored.userProfile.rank }));
  } catch (error) {
    record('fail', '[STATE] persistence round-trip', 'unexpected error', error.message);
  }

  // --- T5: corruption recovery from snapshot backup ---
  try {
    const storage = createMemoryStorage();
    const day = '2026-12-10';
    const seeder = new StateManager({ storage, now: () => localDate(2026, 12, 10, 6) });
    const backupState = seedDailyState(seeder, day, { xp: 77 });

    storage.setItem('hunter-os', '{invalid-json!');
    storage.setItem('hunter-os-backup-v1', JSON.stringify(backupState));

    const manager = new StateManager({ storage, now: () => localDate(2026, 12, 10, 12) });
    const loaded = manager.load();

    // Subscribe *after* load(): the event must come from the pending queue.
    const events = [];
    manager.subscribe(event => events.push(event.type));
    const secondSubscriber = [];
    manager.subscribe(event => secondSubscriber.push(event.type));

    loaded === true && manager.getState().userProfile.xp === 77
      ? record('pass', '[STATE] corruption recovery', 'backup restored after invalid JSON')
      : record('fail', '[STATE] corruption recovery', JSON.stringify({ loaded, xp: manager.getState().userProfile.xp }));

    events.includes('stateRecovered')
      ? record('pass', '[STATE] queued stateRecovered event', 'delivered to late subscribers')
      : record('fail', '[STATE] queued stateRecovered event', events.join(', '));

    secondSubscriber.length === 0
      ? record('pass', '[STATE] pending queue drained once', 'second subscriber receives no replay')
      : record('fail', '[STATE] pending queue drained once', secondSubscriber.join(', '));

    JSON.parse(storage.getItem('hunter-os')).userProfile.xp === 77
      ? record('pass', '[STATE] recovered state persisted', 'corrupt primary replaced')
      : record('fail', '[STATE] recovered state persisted', 'primary key still corrupt');
  } catch (error) {
    record('fail', '[STATE] corruption recovery', 'unexpected error', error.message);
  }

  // --- T6: storage failures never throw ---
  try {
    const storage = createMemoryStorage();
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };

    const originalError = console.error;
    console.error = () => {};

    let saved;
    let threw = false;
    try {
      const manager = new StateManager({ storage, now: () => localDate(2026, 12, 10, 12) });
      manager.load();
      saved = manager.save();
    } catch (error) {
      threw = true;
    } finally {
      console.error = originalError;
    }

    !threw && saved === false
      ? record('pass', '[STATE] quota failure handled', 'save() returns false, no throw')
      : record('fail', '[STATE] quota failure handled', JSON.stringify({ threw, saved }));
  } catch (error) {
    record('fail', '[STATE] quota failure handled', 'unexpected error', error.message);
  }

  // --- T7: auto-save schedule ---
  try {
    const manager = new StateManager({ storage: createMemoryStorage(), now: () => localDate(2026, 12, 10, 12) });

    manager.autoSaveInterval === 30000
      ? record('pass', '[STATE] auto-save interval', '30000 ms (30 s)')
      : record('fail', '[STATE] auto-save interval', String(manager.autoSaveInterval));

    manager.setAutoSave(true);
    const scheduled = manager.saveInterval !== null && manager.saveInterval !== undefined;
    manager.setAutoSave(false);
    const cleared = manager.saveInterval === null;

    scheduled && cleared
      ? record('pass', '[STATE] auto-save lifecycle', 'timer created and cleared')
      : record('fail', '[STATE] auto-save lifecycle', JSON.stringify({ scheduled, cleared }));
  } catch (error) {
    record('fail', '[STATE] auto-save lifecycle', 'unexpected error', error.message);
  }

  // --- T8: normalization drops garbage, dedupes ids and clamps values ---
  try {
    const storage = createMemoryStorage();
    const raw = {
      lastSavedDate: '2026-12-10',
      userProfile: {
        xp: 10,
        stats: [
          {
            id: 'STR',
            value: 250,
            subStats: [
              { id: 'STR-fever', name: 'Fiebre', value: 12, tasks: [{ id: 'dup', title: 'A', type: 'mandatory', xp: 3, completed: true, completedAt: null }] },
              null,
              { name: 'Sin id', value: -5, tasks: [{ id: 'dup', title: 'B', type: 'side', xp: 1, completed: false, completedAt: '2026-01-01T00:00:00.000Z' }] },
              { name: 'Otra sin id', tasks: [{ id: 'dup', title: 'C', type: 'side', xp: 1, completed: true, completedAt: '2026-01-02T00:00:00.000Z' }] }
            ]
          }
        ]
      },
      history: {},
      achievements: []
    };
    storage.setItem('hunter-os', JSON.stringify(raw));

    const manager = new StateManager({ storage, now: () => localDate(2026, 12, 10, 12) });
    manager.load();
    const str = manager.getState().userProfile.stats.find(stat => stat.id === 'STR');
    const subIds = str.subStats.map(sub => sub.id);
    const taskIds = str.subStats.flatMap(sub => sub.tasks.map(task => task.id));
    const phantomDropped = str.subStats.length === 3;
    const idsUnique = new Set(subIds).size === subIds.length && new Set(taskIds).size === taskIds.length;

    str.value === 100
      ? record('pass', '[STATE] normalization clamps stat value', '250 → 100')
      : record('fail', '[STATE] normalization clamps stat value', `value=${str.value}`);

    phantomDropped && idsUnique
      ? record('pass', '[STATE] normalization dedupes ids', `${subIds.join(', ')} / ${taskIds.join(', ')}`)
      : record('fail', '[STATE] normalization dedupes ids', JSON.stringify({ subIds, taskIds, phantomDropped }));

    str.subStats.every(sub => sub.value >= 0 && sub.value <= 100)
      ? record('pass', '[STATE] normalization clamps sub-stat value', '-5 → 0')
      : record('fail', '[STATE] normalization clamps sub-stat value', JSON.stringify(str.subStats.map(sub => sub.value)));

    str.subStats.find(sub => sub.name === 'Sin id').tasks[0].completedAt === null
      ? record('pass', '[STATE] normalization drops orphan completedAt', 'completed=false → completedAt=null')
      : record('fail', '[STATE] normalization drops orphan completedAt', 'timestamp kept');
  } catch (error) {
    record('fail', '[STATE] normalization hardening', 'unexpected error', error.message);
  }

  // --- T9: restoring an old backup must not replay missed days ---
  try {
    const storage = createMemoryStorage();
    const oldBackup = seedDailyState(new StateManager({ storage: null }), '2026-12-03', { xp: 300 });
    oldBackup.userProfile.stats.forEach(stat => {
      stat.value = 5;
    });

    storage.setItem('hunter-os-backup-v1', JSON.stringify(oldBackup));

    const manager = new StateManager({ storage, now: () => localDate(2026, 12, 10, 12) });
    manager.load();
    manager.getState().userProfile.xp = 0; // simulate a bad write
    const restored = manager.restoreBackup();
    const snapshot = manager.getState();
    const simulatedDays = Object.values(snapshot.history).filter(entry => entry && entry.simulated).length;

    restored && snapshot.userProfile.xp === 300
      ? record('pass', '[STATE] restoreBackup() keeps XP', '7-day-old backup: 300 XP preserved')
      : record('fail', '[STATE] restoreBackup() keeps XP', JSON.stringify({ restored, xp: snapshot.userProfile.xp }));

    snapshot.userProfile.stats.every(stat => stat.value === 5)
      ? record('pass', '[STATE] restoreBackup() keeps stat levels', 'no penalty replay')
      : record('fail', '[STATE] restoreBackup() keeps stat levels', snapshot.userProfile.stats.map(s => `${s.id}:${s.value}`).join(', '));

    simulatedDays === 0
      ? record('pass', '[STATE] restoreBackup() writes no simulated days')
      : record('fail', '[STATE] restoreBackup() writes no simulated days', String(simulatedDays));

    snapshot.lastSavedDate === '2026-12-10'
      ? record('pass', '[STATE] restoreBackup() pins today', 'tracked day = today')
      : record('fail', '[STATE] restoreBackup() pins today', snapshot.lastSavedDate);
  } catch (error) {
    record('fail', '[STATE] restoreBackup() safety', 'unexpected error', error.message);
  }

  // --- T10: rollover uses the local calendar day ---
  try {
    const storage = createMemoryStorage();
    storage.setItem('hunter-os', JSON.stringify(seedDailyState(new StateManager({ storage: null }), '2026-12-10')));

    const manager = new StateManager({ storage, now: () => localDate(2026, 12, 11, 0, 30) });
    manager.load();
    const snapshot = manager.getState();

    snapshot.lastSavedDate === '2026-12-11' && snapshot.history['2026-12-10']
      ? record('pass', '[STATE] local midnight boundary', '00:30 local belongs to the new day')
      : record('fail', '[STATE] local midnight boundary', JSON.stringify({ lastSavedDate: snapshot.lastSavedDate }));
  } catch (error) {
    record('fail', '[STATE] local midnight boundary', 'unexpected error', error.message);
  }

  // --- T11: reset()/clear() stay durable and refresh the snapshot ---
  try {
    const storage = createMemoryStorage();
    const manager = new StateManager({ storage, now: () => localDate(2026, 12, 10, 12) });
    manager.load();
    manager.set('userProfile.xp', 99);
    manager.backup();
    manager.reset();

    const primaryAfterReset = JSON.parse(storage.getItem('hunter-os')).userProfile.xp;
    const backupAfterReset = JSON.parse(storage.getItem('hunter-os-backup-v1')).userProfile.xp;

    primaryAfterReset === 0 && backupAfterReset === 0
      ? record('pass', '[STATE] reset() refreshes snapshot', 'primary and backup reset')
      : record('fail', '[STATE] reset() refreshes snapshot', JSON.stringify({ primaryAfterReset, backupAfterReset }));

    manager.set('userProfile.xp', 50);
    manager.clear();

    const afterClear = JSON.parse(storage.getItem('hunter-os'));
    const freshHistory = afterClear.history[afterClear.lastSavedDate];

    afterClear.userProfile.xp === 0 && freshHistory && manager.snapshotCounter > 0
      ? record('pass', '[STATE] clear() is durable', 'fresh profile persisted immediately')
      : record('fail', '[STATE] clear() is durable', JSON.stringify({ xp: afterClear.userProfile.xp, counter: manager.snapshotCounter }));
  } catch (error) {
    record('fail', '[STATE] reset()/clear() durability', 'unexpected error', error.message);
  }
}

// ===== Summary =====
function printSummary() {
  const line = '='.repeat(64);
  console.log('\n' + line);
  console.log('HUNTER-OS — Server-side QA results');
  console.log(line);

  let currentSection = '';
  for (const r of results) {
    const section = r.label.split(']')[0] + ']';
    if (section !== currentSection) {
      currentSection = section;
      console.log(`\n${section}`);
    }
    const icon = r.status === 'pass' ? 'PASS' : r.status === 'fail' ? 'FAIL' : 'WARN';
    const detail = r.detail ? ` — ${r.detail}` : '';
    console.log(`  [${icon}] ${r.label.replace(/^\[[^\]]+\]\s*/, '')}${detail}`);
    if (r.errorText) console.log(`         ↳ ${r.errorText}`);
  }

  console.log('\n' + line);
  console.log(`Total: ${passCount} passed | ${failCount} failed | ${warnCount} warnings`);
  console.log(line);

  if (failCount > 0) {
    console.log('\n❌ QA FAILED: fix the FAIL items above and re-run.');
  } else {
    console.log('\n✅ QA PASSED: all critical checks green.');
    if (warnCount > 0) {
      console.log(`   (${warnCount} warnings are expected browser-only modules.)`);
    }
  }
}

// ===== Main =====
async function main() {
  console.log(`HUNTER-OS QA — serving ${ROOT} on ${BASE}`);

  const server = await startServer();

  try {
    await testHttpAvailability();
    await testModuleSyntax();
    await testDataIntegrity();
    await testSecurity();
    await testStateManagement();
  } finally {
    server.close();
  }

  printSummary();
  process.exitCode = failCount > 0 ? 1 : 0;
}

main().catch((error) => {
  console.error('QA suite crashed:', error);
  process.exitCode = 1;
});
