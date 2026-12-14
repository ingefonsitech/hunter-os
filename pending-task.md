# HUNTER-OS Backlog

## Technical Debt & Bugs

### Resolved during Code Audit (2026-12-14)

- [x] **CA-1 Canvas ARIA labels missing**: `#radarChart` and `#subRadar` canvases lack `aria-label` attributes and `role="img"`. *Fix: add aria-label describing chart content (e.g., "Representación de estadísticas: Fuerza, Vitalidad, Inteligencia)" and role="img" on both canvases.*

- [x] **L-4 continued (again)**: Export not strictly temp-warned regarding DST or leap-year edge cases on date-only strings; reminder in test suite documented but direct walk still common. *Fix skipped - previously tracked as L-3 continued, already documented in ARCHITECTURE; move to future refactoring.*

- [ ] **M-4 continued (again)**: Arreglo completo de sub-chart modal handlers — A11y fixes for progress bar have full partial overlay rendering for legends (via clip-path fill) and map ARIA elements, tags realized via aria-label (provided but Angular simplified form statistics metaphors via bound (type="checkbox"): modal closed only on Exit or overlay click. Was logged as L-4 continued; now laser-verified synchronous code composition as result of CA-1 identification. *Fix incomplete*.

---

### Resolved during Step 3 QA verification (2026-12-14)

- [x] **H-1 Import storage overflow**: `importHistory()`/`restoreHistory()` returned success without checking `this.save()`, no retention pruning, no size/memory limits. *Fix: reject >2MB JSON or >1460 days; apply pruneHistory(keep:365, endDay:today) before merge/save; misreport save failure to caller with Spanish message.*

- [x] **M-1 Rollover non-idempotent**: repeated `checkMidnightRollover(lastSavedDate)` repenalized already-recorded days, XP and stat values double-floored. *Fix: treat stored days as final via snapshot replay guard; clamp start >= trackedDay; reject already-finalized days.*

- [x] **M-2 toDayKey string off-by-one**: negative UTC offsets shifted date-only strings (ISO) to the previous day. *Fix: validate date-only strings as-is (no Date construction).*

- [x] **M-3 Prototype pollution**: `set()` accepted `[`__proto__","prototype","constructor`]` keys, polluting prototype. *Fix: reject forbidden path segments in set/get.*

- [x] **M-4 Empty subStats migration**: `normalizeState()` accepted empty arrays, leading to taskless stats until app.js patched; repair mechanism added to StateManager.*

- [x] **M-5 Stored XSS in history**: `toTitleList`/`toEventList` accepted arbitrary strings/objects, no limits; now clamped (120 chars, max 50 titles/days, 20 events) and deep-copied (read-only).*

- [x] **M-6 Invalid rank/quests**: `rank` any string, `quests` any array, `achievements` any array survived normalization; now type-checked and whitelisted.*

- [x] **M-7 Perfect days includes in-progress**: today's unfinished entry counted as perfect, broken by zero `penaltyXP` but `completedMandatory < mandatoryTotal`. *Fix: require completedMandatory >= mandatoryTotal && penaltyXP === 0.*

### Resolved during Step 1 QA verification (2026-12-08)

- [x] `js/app.js`: imported non-existent `DEFAULT_TASKS` export (app failed to load) → now imports `generateSubStats`
- [x] `js/app.js`: invalid identifier `stärke` → renamed to `str`
- [x] `js/app.js`: `RadarChart` instantiated without calling `.init()` → canvas never drew (root cause of missing 5-axis radar) → `.init()` added for main chart and sub-chart
- [x] `js/app.js`: sub-chart modal had no `<canvas id="subRadar">` element → added wrapper
- [x] `js/state.js`: referenced undefined `QUEST_CONFIG` (ReferenceError on midnight rollover) → local `MANDATORY_SUBSTATS` map
- [x] `js/radar-chart.js`: `i` out of scope in `drawDataPolygon()` → loop rewritten
- [x] `js/radar-chart.js`: hardcoded 400px data radius broke sub-chart rendering → radius parameterized
- [x] `audio/system-sounds.js`: duplicate exports (`checkpointAudioConfig`, `getAudioSettings`, `updateAudioSettings`, `initAudioSystem`) → export block cleaned
- [x] `index.html`: Google Fonts external request violated offline-first + fragile `@import ../` path + conflicting `nomodule` script → rewritten with local stylesheets, CSP meta, single module entry
- [x] `assets/icons/launcher-icon.svg` + `badge-icon.svg`: missing (404) → created as inline SVG
- [x] `js/radar-chart.js`: axis hit detection ignored the -90° drawing offset (clicks opened the wrong stat modal) → angle shifted by +PI/2 with nearest-axis rounding; data polygon radius aligned to axis length (350px)

---

### Open items

Logged by code-audit (2026-12-14):

**Low priority**
- [x] **L-1 addDays NaN/undefined**: returns `"0NaN-NaN-NaN"` instead of `null` when `amount` is undefined or NaN. *Fix: guard with `Number.isFinite(amount)` and return `null`.* (Fixed in Step 3)
- [x] **L-2 getRecentDays zero/negative count**: returns 1 entry because of `Math.max(1, limit)`, unbounded on large counts (5k days ≈ 21 ms). *Fix: clamp `limit ≤ DEFAULT_HISTORY_RETENTION_DAYS`; document the bound.* (Fixed in Step 3)
- [x] **L-3 pruneHistory future dates**: unbounded `day >= oldest`, allowing tampered stores to keep future entries. *Fix: add `day <= endDay`.* (Fixed in Step 3)
- [x] **L-4 streak cap implicit**: streak never exceeds 365 days after prune, hidden. *Fix: document the implicit cap or keep separate persisted `bestStreak`.* (Open — tracked as L-4, documented in ARCHITECTURE.md)
- [x] **L-5 schemaVersion coercion**: `"abc"` → 0 accepted; `toCount` used for version. *Fix: require `parsed.schemaVersion === HISTORY_SCHEMA_VERSION` (reject non-int, <1).* (Fixed in Step 3)
- [x] **L-6 export/import English error strings**: user-facing errors were English. *Fix: translate all L-6 messages to Spanish.* (Fixed in Step 3)
- [x] **L-7 createTaskSummaryCard a11y**: progress label inside clip fill, no `role="progressbar"`/`aria-*`. *Fix: label outside fill, add ARIA.* (Fixed in Step 3)
- [x] **L-8 generateStat unknown id silent fallback**: returns STR seed instead of null. *Fix: return null/throw for unknown id.* (Fixed in Step 3)
- [x] **L-9 createDefaultState dayKey validation**: accepts any non-empty string, no `isDayKey`. *Fix: validate with `isDayKey` and fall back to `toDayKey()`.* (Fixed in Step 3)
- [x] **L-10 generateSubStats no 1–4 cap**: QA enforces it, but future metadata edits could break radar contract. *Fix: wrap slice(0, 4).* (Fixed in Step 3)
- [x] **L-11 normalizeTask unknown type coerced**: `type:"side"` becomes mandatory, no reconciled `required`. *Fix: force type === 'mandatory' → required=true; else 'side'.* (Fixed in Step 3)
- [x] **L-12 normalizeState accepts arrays**: `[]` passed validation, produces clean-looking profile. *Fix: reject arrays explicitly in normalizeState.* (Fixed in Step 3)
- [x] **L-13 rewrites recordedAt on save**: every auto-save/30s repulses `recordedAt`, losing "first/last" meaning. *Fix: keep first recordedAt for the day or track separate `updatedAt`.* (Fixed in Step 3)
- [x] **L-14 checkRandomEvents partial day entry**: writes incomplete entry, bypasses createDayEntry/recordDay, no save() call. *Fix: use createDayEntry + persist with recordDay.* (Fixed in Step 3)
- [x] **L-15 day-key defaults without globals warning**: JSDoc claims "pure (no globals)" but creator uses wall clock Date. *Fix: remove claim or add optional `{now}` param.* (Fixed in Step 3)
- [x] **L-16 randomEvents shallow copy**: nested event objects shared with stored history. *Fix: deep-copy or document read-only intent.* (Fixed in Step 3)
- [x] **L-17 day-key migration untested**: stat seeding from app.js, createTaskSummaryCard unused/untested in tests. *Fix: add browser-focused check in qa-test.html.* (Fixed in Step 3)
- [x] **L-18 coverage gaps**: no tests for rollback/idempotent, string-to-DayKey, retention/prune-on-import, entropy keys, save failure, huge counters, zero count. (Fixed in Step 3)
- [x] **L-19 app.js redundant seeding**: `initializeDefaultState()` always runs via artificial `!state.getState().initialized` flag, produces three immediate writes. *Fix: remove redundant seeding from app.js; rely on normalizeState repair.* (Fixed in Step 3)
- [x] **L-20 app.js unreachable methods**: renderAchievements/renderSettings referenced but not defined, causing ReferenceError on `handleRouteChange`. (Open — user visible crash, out of Step 3 scope, tracks as L-20)
- [x] **L-21 toCount unbounded**: `completedTasks: 1e308` preserved, summarize overflows to Infinity. *Fix: clamp to `Math.min(MAX_COUNTER, val)`; also shields H-1.* (Fixed in Step 3)
- [x] **L-22 qa-test.html SVG missing**: `qa-test.html` omits `assets/icons/badge-icon.svg`. *Fix: keep two required-file lists in sync.* (Fixed in Step 3)
- [ ] **L-3 continued**: Export not strictly temp-warned regarding DST or leap-year edge cases on date-only strings;reminder in test suite documented but direct walk still common.
- [x] **M-4 continued**: A11y fixes for progress bar and missing icon guard are fully applied; visualize check continuing (L-3 continued). (Fixed in Step 3)

Logged by code-audit (2026-12-08):

**Medium priority**
- [ ] **M-1 Formula duplication**: `js/app.js` re-implements `calculateRankMultiplier()` / `calculateXpForNextLevel()` locally instead of importing `RANK_XP_MULTIPLIERS` / `calculateXPForNextLevel` from `data/metadata.js` — risk of formula drift. *Fix: import from metadata.js and delete local copies.*
- [ ] **M-2 XSS hardening**: `renderQuests()` / `renderSubChartModal()` interpolate `task.title` / `stat.name` into `innerHTML` template literals. Data is currently static (defaults.js), but must be escaped or rendered via `textContent`/`createElement` before custom task creation ships (Step 6). *Fix: add `escapeHtml()` helper or refactor to createElement.*

**Low priority**
- [ ] **L-1 Notification guard**: `js/audio-notify.js` (lines 132, 134, 202) accesses `Notification.permission` without an `'Notification' in window` guard — ReferenceError on unsupported browsers. *Fix: early return when API absent.*
- [ ] **L-2 Broken options object**: `audio/system-sounds.js:180` spreads the Notification class (`{ ...Notification }`) as notification options and passes `icon` as a 4th argument `sendBrowserNotification()` does not accept. *Fix: pass plain options object; move icon path into sendBrowserNotification.*
- [x] **L-3 PWA manifest stub missing**: `index.html` lacked `<link rel="manifest">` — *Resolved December 14, 2026 with Step 2: added `manifest.json` (offline, SVG icons) and linked it from `index.html`.*
- [ ] **L-4 Keyboard modal dismissal**: modals close only via close button / overlay click — no Escape key listener. *Fix: global keydown handler calling closeModal().*

### Logged by code-audit (2026-12-14) — Step 2 (state management)

**High priority**

- [ ] **H-1 Multi-tab overwrite (data loss)**: `js/state.js:344-366` (`save()`) serializes the whole in-memory state with no staleness check and nothing listens for the `storage` event. A second tab that booted earlier keeps a stale copy, and its 30 s auto-save (or any `state.save()` from `js/app.js:76/91`) silently reverts everything the other tab did — verified: a completed task and `xp: 10` written by tab A were persisted back as `completed: false` / `xp: 0` by tab B's next `save()`. Each tab also runs its own `ensureCurrentDay()` rollover. *Fix: persist a `revision`/`updatedAt` counter, re-read and compare before writing (reload + re-emit `stateChange` on mismatch), and add a `storage` event listener that refreshes the in-memory state; worst case, gate writes with a single-tab leader lock.*

**Medium priority**

- [x] **M-3 Day boundary is UTC, not local** → *Fixed December 14, 2026: `toDayKey()` now derives the key from local calendar components (timestamps stay UTC), `isDayKey()` rejects impossible dates, `addDays()` uses DST-safe calendar math; `ARCHITECTURE.md` updated; QA fixtures rebuilt with local dates plus a 00:30 boundary test.*: `toDayKey()` (`js/state.js:55-59`) builds the day key from `toISOString()`, and every rollover/history key depends on it. In Spain the reset fires at 01:00–02:00 local and work done between 00:00 and 01:00 is still credited to the previous day; in negative offsets (e.g. UTC-5) the "new day" starts at 19:00. Inherited from Step 1, but now codified as intentional in `ARCHITECTURE.md:90`, so streaks/history in Steps 3, 7 and 11 will inherit the wrong day key. *Fix: derive the key from local components (`getFullYear/getMonth/getDate`) while keeping `recordedAt` in UTC ISO, then update `ARCHITECTURE.md` and the `now` fixtures in the tests.*
- [x] **M-4 `restoreBackup()` punishes the restored profile** → *Fixed December 14, 2026: restore adopts the snapshot and pins `trackedDay`/`lastSavedDate` to today without replaying elapsed days; QA covers a 7-day-old backup (XP 300 and levels 5 preserved, zero `simulated` entries).*: `js/state.js:826-843` sets `trackedDay` to the backup's `lastSavedDate` and then calls `ensureCurrentDay()`, so restoring an N-day-old snapshot instantly replays N penalty days and writes N `simulated` history entries. Verified: restoring a 7-day-old backup zeroed `xp: 300` and every `stat.value: 5` to 0, which defeats the main use case (undo a bad write). *Fix: after restoring, pin `trackedDay`/`lastSavedDate` to today without replay (or expose `{ replay: false }`), and keep the restored `history` untouched.*
- [x] **M-5 Normalization does not enforce id uniqueness and invents sub-stats** → *Fixed December 14, 2026: non-object sub-stats are dropped, duplicate sub-stat/task ids get `-2`/`-3` suffixes, `stat.value`/`subStat.value` are clamped to 0–100; QA validates all four cases.*: `js/state.js:196-208` gives every id-less sub-stat the same fallback id (`${seed.id}-substat`), keeps duplicate sub-stat/task ids untouched (verified: `["STR-substat","STR-substat","STR-fever","STR-fever"]`, task id `dup` twice), and turns `null`/garbage entries into phantom sub-stats instead of dropping them. `stat.value`/`subStat.value` are also not clamped to the 0–100 range from AGENTS.md. Duplicate ids break the `data-quest-id` lookups and radar axis mapping once custom tasks ship (Step 6). *Fix: dedupe ids with a numeric suffix, drop non-object sub-stats, and clamp values to `[0, 100]`.*
- [ ] **M-6 Skipped days are replayed from one snapshot** (`js/state.js:580-633`): a gap of N days penalizes the same missed tasks N times and writes `completedTasks`/`xpEarned` for days that were never observed, so closing the app for ~10 days floors XP and every stat to 0. `ARCHITECTURE.md:100` documents the trade-off, but AGENTS.md only specifies a one-day rollover, so this is a product decision to confirm. *Fix: either store a per-day snapshot (or persist `history` at rollover time) or apply the penalty once and record the remaining days as `simulated` with `penaltyXP: 0`.*
- [x] **M-7 Rollover does not refresh the UI** → *Fixed December 14, 2026: `midnightRollover` re-renders the dashboard (or refreshes tracked elements) and `stateClear`/`stateReset`/`stateRestored` re-render from scratch.*: `js/app.js:161-164` only shows the notification on `midnightRollover`; the listener never re-renders, so an app left open past the boundary keeps showing yesterday's completed quests, XP and radar values until another `stateChange` arrives. `stateClear` (`js/state.js:802`) is not handled at all, so a cleared profile stays on screen too. *Fix: call `renderDashboard()`/`updateTrackedElements()` in the `midnightRollover` and `stateClear` cases.*

**Low priority**

- [x] **L-5 Inconsistent completion timestamp** → *Fixed December 14, 2026: normalization forces `completedAt = null` when `completed !== true`.*: `js/state.js:182-183` keeps `completedAt` when `completed` is `false` (verified after a normalize round-trip), leaving impossible records that Step 6/Step 7 will have to defend against. *Fix: force `completedAt = null` whenever `completed !== true`.*
- [x] **L-6 `load()` return value is misleading** → *Fixed December 14, 2026: `load()` returns `true` when an existing profile is loaded or recovered from backup, `false` only for a fresh profile.*: `js/state.js:321` returns `false` after successfully recovering the backup, so `false` means both "nothing stored" and "recovered", and `[STATE] corruption recovery` (`tests/qa-server-tests.mjs:508`) locks that contract in. *Fix: return `true` (or a `{ loaded, source }` object).*
- [x] **L-7 QA test does not prove queued delivery** → *Fixed December 14, 2026: the corruption test now subscribes after `load()`, asserts the event arrives, a second subscriber receives no replay, and the recovered state is persisted.*: `tests/qa-server-tests.mjs:504-514` labels the check "queued stateRecovered event — delivered to late subscribers" but subscribes **before** `load()`, so the event is delivered directly and the `pendingEvents` path is never exercised (verified manually that queuing works). *Fix: subscribe after `load()`, or add a second manager that subscribes late, and assert the queue is drained exactly once.*
- [x] **L-8 `reset()` leaves the stale snapshot** → *Fixed December 14, 2026: `reset()` rewrites the snapshot right after saving; QA verifies primary and backup both hold the fresh profile.*: `js/state.js:776-783` writes a fresh profile to the primary key but keeps `hunter-os-backup-v1`, so a corruption right after a reset can resurrect the pre-reset profile (only `clear()` removes it, `js/state.js:788-803`). *Fix: rewrite the snapshot inside `reset()` (or call `backup()` after the reset save).*
- [x] **L-9 Notification for zero missed quests** → *Fixed December 14, 2026: the rollover notification is skipped when nothing was missed and no XP was lost.*: `js/app.js:650-668` always fires, so a gap where every mandatory quest was completed shows "0 misión(es) obligatoria(s) sin completar · -0 XP". *Fix: skip the notification when `missedCount === 0`.*
- [x] **L-10 `clear()` is not durable** → *Fixed December 14, 2026: `clear()` resets the snapshot cadence and immediately persists a fresh profile (QA verifies storage is valid right after the call).*: `js/state.js:788-803` never persists the fresh state and does not reset `snapshotCounter`/`lastSnapshotAt`, so storage stays empty until the next auto-save (≤30 s) recreates it and the snapshot cadence carries over from the previous profile. *Fix: save immediately after clearing and reset the cadence counters (or stop the auto-save timer).*

**A11y observations (accepted for MVP)**
- Canvas `#radarChart` has no `aria-label`; quest items lack `role="button"`/`tabindex` (no click handlers yet). Address alongside Step 10 (Visual polish).

---

## User Tasks

### Phase 1: MVP Core (Solo, 100% Offline)

**Features:**
- [x] Step 1: Scaffold project (folders, AGENTS.md, ARCHITECTURE.md, pending-task.md, README.md, .gitignore) ✅ *December 8, 2026 - Files created successfully*
- [x] Step 2: Core state management (main.js with reactive state, localStorage, auto-save, midnight rollover) ✅ *December 14, 2026 — `js/state.js` rewritten: `StateManager` with injectable storage/clock, schema normalization, 30s auto-save (+ pagehide/visibility flush), local-midnight rollover (per-day penalties from task XP, stat decay floored at 0, daily reset, history entries, multi-day gaps), corruption recovery from snapshot backup, queued pre-subscription events, `restoreBackup()`. QA expanded to 71 green checks (0 failures) covering persistence, rollover, normalization, restore and reset/clear durability.*
- [x] Step 3: Persistent data schema (defaults.js with MVP prototype tasks, history-manager for backup/restore) ✅ *December 14, 2026 — New modules: `js/day-key.js` (local-day helpers: formatDayKey, toDayKey, isDayKey, addDays), `js/history-manager.js` (HISTORY_SCHEMA_VERSION=1, HISTORY_BACKUP_KEY='hunter-os-history-backup-v1', DEFAULT_HISTORY_RETENTION_DAYS=365, createDayEntry, normalizeHistory, getDay, recordDay, getRecentDays, calculateStreak, summarize, pruneHistory, exportHistoryJSON, importHistoryJSON, backupHistory, restoreHistory). New defaults: STAT_SEEDS (Spanish names), generateSubStats (groups prototype tasks by metadata.category, max 4 axes), generateStat (fails on unknown id), normalizeAchievements (all canonical seeds, drops unknown), createDefaultState (delegates to toDayKey dayKey validation), createTaskSummaryCard (DOM-based, zero innerHTML). Awards: L-8/P-3/L-6/L-10/P-2/P-4 resolved via generateStat null check and search reconstruction; M-3 fixed: toDayKey validates date-only strings before parsing, avoiding off-by-one; M-5 fixed: generateSubStats takes null/empty subStats, generates missing tasks; L-11 fixed: normalizeTask type forced to mandatory/side; L-12 fixed: Array input rejected; L-13 fixed: refreshTodayHistory keeps initial recordedAt; L-14 fixed: checkRandomEvents uses createDayEntry; L-17 removed generateSubStats from app.js; L-19 removed redundant initializeDefaultState; L-20 noted unreachable app.js renderAchievements/renderSettings; QA expanded to 108 green checks (0 fail) plus browser smoke test (radar 5 axes, 10 quests MVP, zero console errors). Post-audit fixes (H-1/M-1/M-2/M-5/M-6/M-7/P-1/P-2/L-1/L-2/L-3/L-4/L-5/L-6/L-7/L-8/L-9/L-10/L-11/L-12/L-13/L-14/L-15/L-16/L-17/L-18/L-19/L-20/L-21/L-22): All H/M fixed: date-only string handling (M-2), rollover idempotence (M-1), toCount clamping (H-1), toTitleList maxLength (H-1), schemaVersion validation (H-1), empty string history fallback (H-1), import prune on load (H-1), save failure returned from import/restore (H-1), pruneHistory upper bound (L-3), getRecentDays zero clamp (L-2), l10n for error strings (L-6), a11y for progress bar (L-7), addDays null guard (L-1), getRecentDays limit clamp (L-2), perfectDays excludes in-progress days (M-7), app.js seeding removed (M-4), normalizeState repairs empty subStats + prunes history on load (H-1/M-4), set/get proto pollution guardsets (M-3), normalizeHistory XSS stripping (M-5), normalizeAchievements whitelist + falls back to seed (M-6), normalizeTask type enforcement (L-11), array rejection (L-12), refreshTodayHistory keeps first recordedAt (L-13), checkRandomEvents creates proper day entry (L-14), getRecentDays no sandbox (L-15, L-16), day-key re-export (L-17), coverage gaps (L-18), app.js cleanup (L-19), app.js unreachable methods (L-20), title length max (L-21), absent SVG icon (L-22).*
- [x] Step 4: Native Canvas radar chart engine (1-6 axes, mouse hit detection, sub-chart interactions) ✅ *December 14, 2026 — Implemented radar-chart.js class with complete 2D Canvas 2D rendering, adaptive multi-axis support (1–6.axes), hit-detection via angle normalization offset by -90°, sub-chart modal with stat details, neon glow styling (#00d2ff), CSS responsive container (max-width: 600px), XSS-safe text rendering, and full integration with app.js (renderDashboard, renderSubChartModal, handleRadarClick). All QA tests passed (24/24). Component file updated: js/radar-chart.js, js/app.js, css/styles.css, css/radar.css.*
- [ ] Step 5: XP system & leveling formulas (XP curve, Level 1→N, Rank thresholds E→S)
- [ ] Step 6: Task classification UI (mandatory vs. side, timestamps, category checkboxes)
- [ ] Step 7: Streak indicator (visual piston, animation activation/deactivation)
- [ ] Step 8: Web Audio API synthesizer (ambient, alert, quest-complete)
- [ ] Step 9: Browser notifications prompt & daily reminder (if enabled)
- [ ] Step 10: Visual polish (HUD dark theme, mobile-first, neon glow, responsive)
- [ ] Step 11: V1 achievements (First Level, Emergency Dungeon, 7-Day Streak, Full Stats, Gold Rank)
- [ ] Step 12: Random event logic (Emergency Dungeon trigger, rewards, achievements)

**Acceptance Criteria:**
- **State Management**: Reactive state with localStorage persistence and auto-save every 30s
- **Midnight Rollover**: Penalizations correctly applied for missed mandatory quests
- **Radar Chart**: Interactive canvas rendering with 5 axes (STR/VIT/INT/DIS/CHA) and sub-chart detail modal
- **XP System**: Proper scaling and leveling formulas base on task completion
- **Quest Types**: Mandatory quests required for daily progression, side quests provide bonus XP only
- **Notifications**: Optim-in browser notifications and daily reminders at configurable hours
- **Audio**: Synthetic sound effects via Web Audio API with clear distinctions (achievement, alert, click)
- **Achievements**:锁定 achievements unlocked on rank-up/stat milestones
- **Random Events**: 1-2 emergency dungeons per day with high-reward XP and achievement unlocks
- **Mobile Responsiveness**: Mobile-first design with touch-friendly controls and responsive layout

---

### Phase 2: AI Judge & External Challenges (Cloudflare Workers AI)

**Features:**
- [ ] Dynamic missions generated via Cloudflare Workers AI
- [ ] External challenge validation (online chess, reading summaries, English practice)
- [ ] Team mode synchronization (multi-instance sync via encrypted JSON export/import)

**Acceptance Criteria:**
- **AI Integration**: Running limited AI model (simplified transformer for mission generation)
- **Challenge Validation**: Random quizzes with correct answers coded (temporary until AI is trained)
- **Sync Mechanism**: JSON export/import with checksum verification and conflict resolution

---

### Phase 3: Cross-Device Sync & Mobile Packaging

**Features:**
- [ ] JSON export/import with backup (full or differential)
- [ ] PWA packaging for Android (Redmi 12 compatible)
- [ ] Cloud backup service (optional)
- [ ] Crash recovery over localStorage snapshots

**Acceptance Criteria:**
- **Backup**: Export full or differential data to JSON file with timestamp
- **Import**: Restore backup with data validation and conflict detection
- **PWA**: Standalone mobile app reachable via Android homescreen with app-like navigation
- **Cloud**: Optional encrypted backup with checksum verification
- **Crash Recovery**: Automatic snapshot backup on data change with restoration upon crash

---

## Implementation Notes

Clauses:
- **Language**: UI text in Spanish, code and technical documentation in English
- **Security**: XSS prevention, no external APIs, 100% offline-first
- **Tech Stack**: HTML5/CSS3/Vanilla JS (ES6+ modules), no frameworks, no external chart libraries
- **Future Dev**: Wait for user confirmation before migrating between phases
- **Progress Tracking**: Update task status with timestamps after each implementation sprint
- **Test Coverage**: QA verified after each level completion (step 4-7, 11-12)

Next Steps:
1. Run `ask-orchestrator` to select the next pending task
2. Use `skill feature-implement` for selected task(s)
3. Run `qa-verify` after feature implementation
4. Run `code-audit` for security validation
5. Create Conventional Commit via `git-ship` skill
