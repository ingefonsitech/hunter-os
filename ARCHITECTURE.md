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
- `set(key, value)`: Set a state key (reactive trigger)
- `get(key)`: Get a state key (return null if missing)
- `subscribe(listener)`: Register a state change listener
- `load()`: Load full state from localStorage
- `save()`: Save full state to localStorage
- `broadcast(type, payload)`: Dispatch custom event

**localStorage Wrapper**:
```javascript
function safeLocalStorage(key, defaultValue) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : defaultValue;
  } catch (e) {
    console.error("localStorage access denied:", e);
    return defaultValue;
  }
}
```

**Auto-Save Mechanism**:
- `setInterval` every 30 seconds
- Debounce parameter: max 3 notifications per day
- Snapshot backup on successful save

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
| **index.html** | App bootstrap, meta tags, PWA stub | Main container, manifest placeholder |
| **css/styles.css** | Global styles, dark theme, neon glow | Color variables, typography, global reset |
| **css/radar.css** | Radar chart styles, heatmaps | Modal container, chart overlay, sub-chart layout |
| **js/app.js** | App entry point, routing, init | `initApp()`, `handleRouting()`, `renderDashboard()` |
| **js/state.js** | Reactive state management | `state.js`, subscription listeners, localStorage wrapper |
| **js/quests.js** | Quest generation, classification | `generateMandatoryQuests()`, `generateSideQuests()`, `checkRandomEvents()` |
| **js/radar-chart.js** | Radar visualizer | `drawRadarChart(canvasId)`, `handleInteraction()`, `renderSubChart()` |
| **js/audio-notify.js** | Audio synth + notifications | `playNotificationSound()`, `requestNotificationPermission()`, `sendDailyReminder()` |
| **data/defaults.js** | Prototype tasks for MVP | `getMVPDefaultTasks()` |
| **data/metadata.js** | Level/Rank formulas | `LEVEL_THRESHOLDS`, `RANK_THRESHOLDS`, `RANK_XP_MULTIPLIERS` |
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
