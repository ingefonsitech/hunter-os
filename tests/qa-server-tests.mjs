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
