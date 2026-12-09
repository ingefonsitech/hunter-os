# HUNTER-OS Backlog

## Technical Debt & Bugs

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

### Open items

Logged by code-audit (2026-12-08):

**Medium priority**
- [ ] **M-1 Formula duplication**: `js/app.js` re-implements `calculateRankMultiplier()` / `calculateXpForNextLevel()` locally instead of importing `RANK_XP_MULTIPLIERS` / `calculateXPForNextLevel` from `data/metadata.js` — risk of formula drift. *Fix: import from metadata.js and delete local copies.*
- [ ] **M-2 XSS hardening**: `renderQuests()` / `renderSubChartModal()` interpolate `task.title` / `stat.name` into `innerHTML` template literals. Data is currently static (defaults.js), but must be escaped or rendered via `textContent`/`createElement` before custom task creation ships (Step 6). *Fix: add `escapeHtml()` helper or refactor to createElement.*

**Low priority**
- [ ] **L-1 Notification guard**: `js/audio-notify.js` (lines 132, 134, 202) accesses `Notification.permission` without an `'Notification' in window` guard — ReferenceError on unsupported browsers. *Fix: early return when API absent.*
- [ ] **L-2 Broken options object**: `audio/system-sounds.js:180` spreads the Notification class (`{ ...Notification }`) as notification options and passes `icon` as a 4th argument `sendBrowserNotification()` does not accept. *Fix: pass plain options object; move icon path into sendBrowserNotification.*
- [ ] **L-3 PWA manifest stub missing**: `index.html` lacks `<link rel="manifest">` required by the AGENTS.md folder spec ("PWA manifest stub"). *Fix: add stub in Step 2.*
- [ ] **L-4 Keyboard modal dismissal**: modals close only via close button / overlay click — no Escape key listener. *Fix: global keydown handler calling closeModal().*

**A11y observations (accepted for MVP)**
- Canvas `#radarChart` has no `aria-label`; quest items lack `role="button"`/`tabindex` (no click handlers yet). Address alongside Step 10 (Visual polish).

---

## User Tasks

### Phase 1: MVP Core (Solo, 100% Offline)

**Features:**
- [x] Step 1: Scaffold project (folders, AGENTS.md, ARCHITECTURE.md, pending-task.md, README.md, .gitignore) ✅ *December 8, 2026 - Files created successfully*
- [ ] Step 2: Core state management (main.js with reactive state, localStorage, auto-save, midnight rollover)
- [ ] Step 3: Persistent data schema (defaults.js with MVP prototype tasks, history-manager for backup/restore)
- [ ] Step 4: Native Canvas radar chart engine (1-6 axes, mouse hit detection, sub-chart interactions)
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
