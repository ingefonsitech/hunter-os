# ARCHITECTURE.md

## Overview

HUNTER-OS is a 100% offline-first RPG productivity system built with vanilla HTML5/CSS3/JavaScript. The architecture follows a modular, component-based pattern using reactive state management and native browser APIs (Canvas, Web Audio API, localStorage).

## Technology Constraints

- **Language Stack**: HTML5, CSS3, Vanilla JavaScript (ES6+ modules)
- **No Frameworks**: React/Vue/Angular/jQuery - direct DOM API only
- **No Web Workers**: Single-threaded execution
- **No External APIs**: 100% offline-first, no network calls
- **CSS Grid/Flexbox Only**: Modern layout system, no frameworks
- **Canvas 2D**: Native rendering for radar/spider charts

## Data Flow Architecture

### State Hierarchy

```
hunterOsState (localStorage root)
  ├── lastSavedDate: string (YYYY-MM-DD)
  ├── userProfile: userProfile
  │   ├── level: number (1→N float)
  │   ├── rank: string (E/D/C/B/A/S)
  │   ├── xp: number
  │   └── stats: stats[]
  │       ├── stats[] (5 primary stats)
  │       │   ├── id, name, category
  │       │   ├── value: number (0–100)
  │       │   ├── xp: number (current session/day)
  │       │   └── subStats: subStats[]
  │       │       ├── subStats[] (1–4 categories per stat)
  │       │       │   └── subStats[]
  │       │       │       └── tasks: task[] (1–12 tasks per sub-category)
  │       │       ├── tasks[]
  │       │       │   └── tasks[]
  │       │       │       └── tasks[]
  │       │       │           └── id, title, type, xp, required, completed, completedAt, metadata
  │       │
  ├── quests: quests (derived from userProfile.stats.tasks)
  ├── history: history (map[date]: dailyProgress)
  └── achievements: achievements[]
```

### Reactive State Management

#### Core Services

**state.js** - Central state management:
- `set(key, value)`: Set a state key (reactive trigger) and persist immediately
- `get(key, defaultValue)`: Get a state key (supports dot paths)
- `subscribe(listener)`: Register a state change listener; events emitted before the UI subscribes (e.g. the boot rollover) are queued and flushed on the first subscription
- `load()`: Load and normalize state from localStorage, recover from corruption and apply pending rollovers
- `save()`: Persist full state (settles the day boundary first), refresh today's history and refresh the snapshot backup on its cadence
- `broadcast(type, payload)`: Dispatch a custom event to listeners and `window` (`hunter-os:<type>`)
- `setAutoSave(enabled)`: Start/stop the 30 s auto-save timer and install `pagehide` / `visibilitychange` flushes
- `checkMidnightRollover(lastSavedDate)`: Apply the rollover if a new day started
- `backup()` / `restoreBackup()`: Explicit snapshot write/restore
- Optional `now()` and `storage` injection in the constructor make the manager testable without a browser

**localStorage Wrapper**: every storage access is wrapped and degrades to
in-memory state on failure (private mode, quota, disabled storage):
```javascript
try {
  const raw = this.storage.getItem('hunter-os');
  // ...
} catch (error) {
  console.error('HUNTER-OS: localStorage read failed:', error);
}
```

**Storage keys**:
- `hunter-os`: primary state
- `hunter-os-backup-v1`: snapshot backup
- `hunter-os-history-backup-v1`: history-only snapshot (`StateManager.backupHistory()`)

**History manager (js/history-manager.js)** - owns the `history[YYYY-MM-DD]` block:
- `createDayEntry()` builds the schema (`completedTasks`, `completedMandatory`, `mandatoryTotal`, `missedTasks`, `missedMandatory`, `penaltyXP`, `xpEarned`, `randomEvents`, `recordedAt`, `simulated`)
- `normalizeHistory()` validates day keys (local calendar) and drops garbage entries on load and import
- `getDay()` / `getRecentDays()` / `summarize()` / `calculateStreak()` are read-only queries (streak = consecutive days with at least one completed quest; an unfinished current day does not break it)
- `pruneHistory()` keeps the history bounded (365-day retention applied at rollover)
- `exportHistoryJSON()` / `importHistoryJSON()` / `backupHistory()` / `restoreHistory()` provide a validated, versioned (`schemaVersion: 1`) backup/restore path

**Day keys (js/day-key.js)** - `toDayKey()`, `isDayKey()`, `addDays()` and `formatDayKey()` are shared by state, history and defaults. Day keys use local calendar components; timestamps (`completedAt`, `recordedAt`) stay UTC. `js/state.js` re-exports them for backwards compatibility.

**Default data (data/defaults.js)**:
- `STAT_SEEDS` holds the five canonical stats (id, Spanish name, category, icon)
- `generateSubStats(statId)` groups the prototype tasks from `data/metadata.js` by `metadata.category`, producing 1–4 sub-stats per stat (radar sub-chart axes) with cloned task objects
- `createDefaultState({ dayKey })` returns a fresh profile (stats, sub-stats, tasks, locked achievements); `StateManager.getDefaultState()` delegates to it
- `js/quests.js` delegates `calculateStreak()` to the history manager so a single streak definition is shared

**Corruption recovery**:
1. Primary JSON invalid → try `hunter-os-backup-v1`
2. Backup also invalid → fresh default state
3. Emit `stateCorrupted` / `stateRecovered` (queued when no UI listener exists yet)

**Auto-Save Mechanism**:
- `setInterval` every 30 seconds
- Immediate save on every `set()` and on page hide
- Snapshot backup cadence: first save, every 10th save, or 5 minutes since the last snapshot (`backup()` always writes)

**Midnight Rollover Flow** (`ensureCurrentDay()`):
1. Compare the tracked day (`state.lastSavedDate`) with today, using a **local** calendar day key so the reset happens at local midnight (timestamps stay UTC)
2. For every elapsed day (multi-day gaps included):
   - Sum the XP of uncompleted mandatory quests → `history[day].penaltyXP`
   - `userProfile.xp = max(0, xp - penaltyXP)`
   - `stat.value = max(0, value - 1)` for each stat with a missed mandatory quest
   - Write a `dailyProgress` history entry (`missedTasks`, `missedMandatory`, `penaltyXP`, `xpEarned`)
3. Reset daily progress: tasks `completed = false`, `completedAt = null`, stat/sub-stat session XP = 0 (levels persist)
4. Set `lastSavedDate` to today, create today's history entry and emit `midnightRollover`
5. Persist immediately when the rollover happened during `load()`

Only one "yesterday" snapshot exists in memory; when several days were skipped it is replayed per day and marked `simulated: true` (product decision pending, backlog M-6).

**Normalization** (`normalizeState()`):
- Missing/garbage stats fall back to the five canonical seeds; non-object sub-stats and tasks are dropped
- Duplicate sub-stat/task ids are suffixed (`-2`, `-3`…) so `data-quest-id` and radar axes stay unique
- `stat.value` / `subStat.value` are clamped to 0–100; XP is floored at 0
- `completedAt` is forced to `null` whenever `completed !== true`
- `history` is rebuilt through `normalizeHistory()` so invalid day keys/entries never reach the UI

**Restore semantics** (`restoreBackup()`): the snapshot is an explicit undo point, so its progress is adopted **without** replaying the days elapsed since it was written; the tracked day is pinned to today. `reset()` rewrites the snapshot and `clear()` immediately persists a fresh profile (durable).

### Component Architecture

#### Application Entry Point (app.js)
```javascript
// Bootstrap sequence
1. Event listeners: global UI controls
2. Initialize state: load userProfile, stats
3. Router: route to appropriate view (dashboard, stat-detail, achievements)
4. Bootstrap sub-components: radar-chart.js, quests.js, audio-notify.js
```

#### View Router Pattern
```javascript
// Simple hash-based routing
// #: home (dashboard)
// #stat: STR/VIT/INT/DIS/CHA (stat detail)
// #achievements: achievements view
// #settings: settings (notifications, sound)
```

#### DOM Component Structure

**Component Pattern**:
```javascript
// Each JS module exports a render function
// render(hunterOsState) -> ElementNode
// Example: quests.js exports questsRender(state)
```

**Data Binding**:
```javascript
// Direct DOM manipulation
function updateQuestUI() {
  const questElements = document.querySelectorAll('.quest-item');
  questElements.forEach(element => {
    const questId = element.dataset.questId;
    const quest = state.quests.find(q => q.id === questId);

    // Update only changed fields
    if (quest.completed !== element.dataset.completed) {
      element.dataset.completed = quest.completed;
      element.classList.toggle('completed', quest.completed);
    }

    // Update all child elements
    const titleElement = element.querySelector('.quest-title');
    if (titleElement.textContent !== quest.title) {
      titleElement.textContent = quest.title; // Spanish translation
    }
  });
}
```

## Core Functional Systems

### Radar Chart Engine (radar-chart.js)

#### Canvas Rendering Architecture

**Coordinate System**:
```
Canvas width: 1000 × 1000
Center point: (500, 500)
Radius: 400 (outer) → 0 (center)

Radar Axes (5 values):
- Top (90°): STR
- Right-Top (135°): VIT
- Right-Bottom (225°): INT
- Left-Bottom (315°): DIS
- Left (0°): CHA

Sub-Charts:
- Modal/Overlay at 800 × 600 or full-screen slide-in
- 1–4 axes based on stat category
- 100 × 100 pixel offset from center when in modal

Radar Shapes:
- Polygon: connect points with lineTo()
- Fill: use fill() with rgba(0, 210, 255, 0.1)
- Stroke: use strokeStyle="#00d2ff" and lineWidth: 3
- Mouse tracking: capture touch/click, map to axis index

Axis Labels:
- Draw text at radius offset (e.g., 420px)
- Styled: same font as HUD neon glow
- Tooltip: display sub-chart detail on hover/click
```

#### Interaction Design
- **Root Radar**: Tap axis → open overlay with sub-chart for that stat
- **Sub-Chart**: Default view showing all sub-stat categories
- **Extra Details**: Show individual task progress bars under each sub-stat
- **Hit Detection**:
  - Canvas coordinate math: `axisAngle = (index / totalCount) * 2π`
  - Mouse distance check: `distance(x, y, center) < radius`

### Quest System (quests.js)

#### Quest Classification
```javascript
defineQuestTypes() {
  return {
    familyQualityTime: "CHA",  // Helen & Samu
    readingToB2: "INT",        // English practice
    deepWorkBlocks: "DIS",     // Focus sessions
    hydration: "VIT",          // Water intake
    physicalFitness: "STR",    // Push-ups/Dips
    readingJournal: "DIS"      // Reflection
  };
}

// Mandatory quests: required, unlock new sub-stats on completion
// Side quests: optional, bonus XP only
```

#### Random Event Logic
```javascript
calculateRandomEventChance() {
  const baseChance = 0.005; // 0.5% per day
  const streakBonus = userProfile.streakDays * 0.0005; // up to 2.5%
  return Math.min(baseChance + streakBonus, 0.02); // Max 2% per day
}

// Emergency Dungeon Checklist
1. Generate random event name (e.g., "Encontrar Compass en el bosque")
2. Award high XP (+50)
3. Unlock achievement: "Emergencia de Armadura Oscura"
4. Log event in history for next midnight rollover
```

### Audio System (audio-notify.js)

#### Web Audio API Synthesizer

**Oscillator Chain**:
```javascript
function playNotificationSound(frequency, duration, type = 'sine') {
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.type = type; // 'sine' | 'square' | 'sawtooth' | 'triangle'
  oscillator.frequency.value = frequency;
  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.start(audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(
    0.00001,
    audioCtx.currentTime + duration
  );
  oscillator.stop(audioCtx.currentTime + duration);
}
```

**Audio Types**:
- `playNotificationSound(880, 0.3, 'sine')` - Chime (achievement/unlock)
- `playNotificationSound(200, 0.2, 'square')` - Alert (completed task)
- `playNotificationSound(600, 0.1, 'sine')` - UI click
- `playTimerTick(880, 0.05, 'sine')` - Timer countdown (optional)

**Browser Notification API**:
```javascript
function requestNotificationPermission() {
  if ('Notification' in window) {
    Notification.requestPermission();
  }
}

function sendDailyReminder(hour, message, requiresAudio) {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('HUNTER-OS', { body: message, icon: '/assets/icons/launcher-icon.svg' });
  }
  if (requiresAudio) {
    playNotificationSound(880, 0.3, 'sine');
  }
}
```

### Persistence Layer (localStorage)

#### Storage Schema

**Root Keys**:
```javascript
hunter-os: {
  lastSavedDate: "2026-12-08",
  userProfile: "...",
  quests: "...",
  history: "...",
  achievements: "..."
}
```

**Backup Strategy**:
```javascript
function backupData() {
  try {
    const backup = JSON.stringify(hunterOsState);
    localStorage.setItem('hunter-os-backup-v1', backup);
  } catch (e) {
    console.error("Backup failed:", e);
  }
}

function restoreBackup() {
  try {
    const backup = localStorage.getItem('hunter-os-backup-v1');
    if (backup) {
      hunterOsState = JSON.parse(backup);
      save();
    }
  } catch (e) {
    console.error("Restore failed:", e);
  }
}
```

**History schema** (`history[YYYY-MM-DD]`):
```javascript
{
  date: "2026-12-10",
  completedTasks: 3,          // all completed quests
  completedMandatory: 2,      // completed mandatory quests
  mandatoryTotal: 5,
  missedTasks: 3,             // mandatory quests not completed
  missedMandatory: ["fuerza: Series de Flexiones"],
  penaltyXP: 12,              // XP removed at rollover
  xpEarned: 22,               // XP earned that day
  randomEvents: [],           // populated by the event engine
  recordedAt: "2026-12-10T23:59:30.000Z",
  simulated: false            // true for skipped days replayed from one snapshot
}
```

### Rating System (math.js)

#### XP Curve Formulas
```javascript
function calculateSubStatXP(subCategory, tasksCompleted) {
  const baseXP = subCategory.xpMultiplier * tasksCompleted;
  return baseXP;
}

function calculateLevelProgress(currentLevel, currentMin, currentMax) {
  const achievement = currentMax - currentMin;
  const progress = (currentLevel - currentMin) / achievement; // 0.0 → 1.0
  return progress;
}

function calculateGlobalLevel(subStatCategories) {
  const levels = subStatCategories.map(sub => sub.value);
  const maxLevel = Math.max(...levels); // Account for multiple sub-stat categories
  return maxLevel;
}

// Level threshold formula
function getLevelThresholds() {
  return {
    level1_4: 10,
    level5_9: 15,
    level10_plus: 20
  };
}

function calculateNewXP(currentXP, levelGain, rankMultiplier) {
  return currentXP + (levelGain * rankMultiplier);
}
```

## Component File Responsibilities

| File | Purpose | Key Methods/Exports |
|------|---------|---------------------|
| **index.html** | App bootstrap, meta tags, PWA stub | Main container, manifest link, CSP meta |
| **css/styles.css** | Global styles, dark theme, neon glow | Color variables, typography, global reset |
| **css/radar.css** | Radar chart styles, heatmaps | Modal container, chart overlay, sub-chart layout |
| **js/app.js** | App entry point, routing, init | `initApp()`, `handleRouting()`, `renderDashboard()` |
| **js/state.js** | Reactive state management | `StateManager`, `load()`, `save()`, `setAutoSave()`, `restoreBackup()`, `exportHistory()`, `importHistory()`, `backupHistory()`, `restoreHistory()`, localStorage wrapper, midnight rollover |
| **js/day-key.js** | Local calendar day helpers | `toDayKey()`, `isDayKey()`, `addDays()`, `formatDayKey()` |
| **js/history-manager.js** | Daily history block | `createDayEntry()`, `normalizeHistory()`, `calculateStreak()`, `summarize()`, `exportHistoryJSON()`, `importHistoryJSON()`, `backupHistory()`, `restoreHistory()` |
| **js/quests.js** | Quest generation, classification | `generateMandatoryQuests()`, `generateSideQuests()`, `checkRandomEvents()` |
| **js/radar-chart.js** | Radar visualizer | `drawRadarChart(canvasId)`, `handleInteraction()`, `renderSubChart()` |
| **js/audio-notify.js** | Audio synth + notifications | `playNotificationSound()`, `requestNotificationPermission()`, `sendDailyReminder()` |
| **data/defaults.js** | Default state seeds for the MVP | `STAT_SEEDS`, `generateSubStats()`, `createDefaultState()`, `getMVPDefaultState()` |
| **data/metadata.js** | Level/Rank formulas, prototype tasks | `LEVEL_THRESHOLDS`, `RANK_THRESHOLDS`, `RANK_XP_MULTIPLIERS`, `DEFAULT_SUB_STAT_TASKS` |
| **audio/system-sounds.js** | Synthesized sound presets | `sfx.achievementUnlock`, `sfx.questComplete`, `sfx.badgeEarned` |

## Build & Deployment

### No Build Process
- **Zero Compilation**: Plain HTML/CSS/JS files
- **CDN-free**: No external CSS or JS loaded
- **COPPA/SOCCompliant**: One-page app, zero cross-origin data collection

### PWA Packaging (Phase 3)
```javascript
// In index.html, add:
<meta name="theme-color" content="#050a14">
<link rel="manifest" href="/manifest.json">
<script type="module">
  // Register Service Worker locally later
</script>
```

### Naming Conventions

**JavaScript**:
- camelCase for functions: `calculateXP()`, `drawRadarChart()`
- PascalCase for classes: class `RadarChart`
- camelCase for properties: `hunterOsState`, `userProfile`

**CSS**:
- kebab-case for classes: `.quest-item`, `.radar-overlay`
- Use BEM nesting: .radar-chart__axis, .radar-chart__axis--active

**HTML**:
- semantic tags: `<main>`, `<section>`, `<nav>`, `<dialog>`
- data-attributes for JS targeting: `<li data-quest-id="STR-pushups">`

**Icons**:
- Inline SVG with descriptive classes: `<svg class="icon icon-trophy"></svg>`

## Security Specifications

### XSS Prevention
```javascript
// BAD: dynamic HTML injection
element.innerHTML = `<div class="quest-title">${userInputTitle}</div>`;

// GOOD: text node + createElement pattern
const titleElement = document.createElement('span');
titleElement.className = 'quest-title';
titleElement.textContent = userInputTitle;
element.appendChild(titleElement);
```

### Content Security Policy (CSP)
```html
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self' 'unsafe-inline';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data:;
  font-src 'self';
">
```

## Testing Strategy

### Unit Test Frameworks (Future)
- **Mocha/Chai**: Test utility functions (Excel, XP calc, math)
- **jsdom**: Test DOM manipulation functions
- **Jest**: Mock localStorage for isolated testing

### Integration Tests
- **Midnight Rollover**: Verify date rollover logic on session load
- **Auto-Save**: Verify data integrity after 30s intervals
- **Quest Classification**: Verify mandatory vs side quest accuracy

### QA Coverage (qa-verify skill)
- **Functional**: Verify UI text in Spanish, neon glow styling, responsiveness
- **Integration**: Verify localStorage persistence, midnight rollover, sync
- **Edge Cases**: Empty state, localStorage corruption, level-up boundaries
- **Audio**: Verify oscillator types, volume, timing
- **Canvas**: Verify hit detection, radar color rendering, modal overlay

## Performance Optimization

### CSS Optimization
- Use CSS Variables for theming (reuse #00d2ff, #050a14)
- Group similar styles to reduce rule count (`.quest-item.completed`)

### JavaScript Optimization
- Event delegation: attach listeners to parent containers
- Throttle/debounce: auto-save with 30s debouncing
- Code splitting: ES6 module lazy loading

### Storage Optimization
- Compact JSON structure (minified keys)
- Session + daily diff updates (only save changes)

## Accessibility (WCAG 2.1 AA)

### Color Contrast
- Neon blue (#00d2ff) on dark blue (#050a14): Contrast ratio > 7:1
- Gold (#ffd700) on dark blue: Contrast ratio > 7:1
- Red-pink (#ff3b5c) for penalties: Ensure sufficient contrast

### Keyboard Navigation
- Tab indices on all interactive elements
- Enter/Space for checkboxes
- Focus visible states for neon glow
- ARIA labels for hidden icons

### Screen Reader Support
- `aria-label` for icon-only buttons
- `role="button"` for clickable elements
- Screen-reader only text for achievements

## Internationalization (Future)

**i18n Structure**:
```javascript
// UI text dictionary (Spanish)
const I18N = {
  quest: {
    title: "Título de la misión",
    completed: "Misión completada",
    mandatory: "Misión obligatoria"
  },
  achievement: {
    title: "Conseguimiento",
    unlock: "¡Desbloqueado!"
  }
};

// In render functions:
element.textContent = i18n.quest.title;
```
