# Project Blueprint: HUNTER-OS (Real-Life RPG System)

## 1. Core Vision & Aesthetic

**Concept**
A Solo Leveling-inspired personal habit & productivity RPG system ("The System") built as a responsive, mobile-first local web app (designed to run 100% offline on PC, easily wrapped as a standalone mobile app later, with zero public deployment or login/session overhead).

**Visual Style (HUD Holographic Blue Neon)**
- **Background**: `#050a14` (deep dark blue-black)
- **Primary Accent**: `#00d2ff` (neon cyan) for borders, glows, active states
- **Penalty Alert**: `#ff3b5c` (red-pink) for missed tasks
- **Secondary Accent**: `#ffd700` (gold) for achievements/rank-ups
- **Typography**: Monospace for numbers (Roboto Mono), bold geometric for headers (e.g., Outfit, Rajdhani), consistent spacing
- **Effects**: Box-shadow glow `0 0 15px #00d2ff`, subtle animations, fade-in transitions

**Audio Experience**
- Default: Silent (no auto-play, user opt-in)
- Optional: Web Audio API synthesizer (oscillator-based) for "System Alert," "Daily Quest" chimes, achievement unlock sounds (no external audio files)
- Optional: Browser native notification API for daily hours reminders

---

## 2. Tech Stack & Strict Constraints

**Core Technologies (Phase 1 MVP)**
- **Languages**: HTML5, CSS3, Vanilla JavaScript (ES6+ modules)
- **Props & Component Abstraction**: No frameworks (React/Vue/Angular/etc.) → all UI built via direct DOM API (`document.createElement`, `innerHTML` with care)
- **2D Graphics**: Native `<canvas>` with `getContext('2d')` for radar/spider/chart rendering (1–6 axes support)
- **Audio**: Web Audio API generator (oscillators, gain nodes, biquad filters)
- **Persistence**: 100% offline-first via `localStorage` (auto-save at 30s intervals)
- **Security & XSS Prevention**: Render all user-entered text via `textContent`, use `createElement` for dynamic elements, never `innerHTML` except static configuration (strings in JS)
- **Error Handling**: Wrap `localStorage` practitioner in `try/catch`, fallback to empty state if corruption occurs

**Developer Constraints**
- Zero external libraries (no Chart.js, no d3.js, no jQuery)
- No web workers allowed (single-threaded, modular scripts)
- No image files (inline SVG only)
- No external audio files (all synthesized)
- ES6 modules: Prioritize `src="module"` for performance; allow `nomodule` fallback with inline polyfills if needed (keep comments in `/js/` files)
- Minimum supported: Chrome, Firefox, Safari (last two major versions), Android WebView (Redmi 12)

**Data Security**
- No network requests to untrusted origins (offline-first)
- `document.domain` restrictions: Avoid unless necessary, use `window.location.origin` for same-origin checks
- Deploy what you check: Avoid CORS blockers; subgraph (lean `/sub-stitle`) features remain stubs for Phase 1 (`pending-task.md` placeholders)

---

## 3. Core Game Mechanics (MVP & Phased Roadmap)

### 3.1. Five Primary Stats & Nested Sub-Stats (Radar Chart System)

**Structure**: Top-level radar (5 points) → Sub-chart detail (up to 4 points)

| **STAT** | **Sub-Category** | **Todo Example** | **XP Gain** | **Notes** |
|----------|-------------------|------------------|-------------|-----------|
| **STR** (Strength) | Upper body | Push-ups (10), Dips (10) | +5 per 10 reps | Progress bar by milestone |
| | Lower body | Squats (15 minutes), Lunges (12) | +3 per 5 reps | |
| | Core | Plank (3 minutes), Core exercises (8) | +2 per minute | |
| | Cardio | Cycling (20 min), Running (15 min) | +4 per 15 min | Distance tracking (optional) |
| **VIT** (Vitality) | Hydration | Water: Target per hour, e.g., 8 cups | +2 per full cup | Visual slider |
| | Nutrition | Zero added sugar for 1 meal | +5 per meal | Checkbox |
| | Recovery | Sleep 7–8 hours | +3 per night | Timer input |
| **INT** (Intelligence) | English (B1→B2) | Reading comprehension, Grammar exercises | +4 per session | Dates: Start date: 2026-12-08 (baseline) |
| | Technical Audit & Law (CGR prep) | Legal docs, audit tasks | +3 per 30 min | |
| | Software/AI Engineering | Programming, Learning | +5 per hour | Track hours or tasks |
| **DIS** (Discipline) | Daily Reading | 20 min reading (book/articles) | +4 per 20 min | Fidelity tracking |
| | Streak Consistency | Days in a row of hitting targets | +5 per streak day achieved | Multiplier on XP |
| | Deep Work Blocks | 90 min focus sessions | +6 per 1-hr block | Timer-based |
| **CHA** (Charisma) | Family Quality Time (Helen & Samu) | 1-on-1 time outdoors | +8 | Date stamp |
| | Positive Mindset Journal | Journaling problem-solution steps | +3 | Text area |

**Chart Interaction**:
- Fire: Tap stat shortcut or radar tip → Open sub-chart in modal/detail view
- Tam: Radar chart zoom, legends, legend toggle (all stats vs. current stat only)
- Endo: Since quick (5 min prototype) → open stubs/evidences `/evidence/`, placeholders in `/sub-stitle`

**Progress Visualization**:
- Primary stat overview: Circular or polygon progress on radar chart
- Sub-chart: Radial or progressive bar for each category
- Visual: Gauges or progress bars for XP by stat category

---

### 3.2. Leveling & Dynamic Scaling

**XP Curve**:
- Base XP per task: Varies by stat importance (e.g., INT = +5, VIT = +2)
- Level 1–4: 10 push-ups → Level 5–9: 15 push-ups → Level 10+: 20 push-ups
- Scaling formula: `target = base * (level^0.3)` for simplicity (comment in `/js/`) or use piecewise linear (see below)

**Level & Rank Progression**:
- `Level`: 1 → N (integer, continuous)
- `Rank`: E → D → C → B → A → S (tier thresholds based on level)
  - E: Level 1–8
  - D: Level 9–16
  - C: Level 17–24
  - B: Level 25–32
  - A: Level 33–41
  - S: Level 42–+

**Bonus Effects**:
- Higher rank = larger XP multiplier (e.g., E: 1x, D: 1.1x, C: 1.2x, B: 1.3x, A: 1.5x, S: 1.8x)

**Example Scaling Table**:
| **Level Range** | **Push-ups Base** | **XP Multiplier** |
|-----------------|-------------------|-------------------|
| 1–4 | 10 | 1.0x |
| 5–9 | 15 | 1.1x |
| 10+ | 20 | 1.2x |

---

### 3.3. Quest Structure & Mechanics

**Quest Types**:
1. **Mandatory Daily Quests** (ObiKinek):
   - Required to hit daily total
   - No "close day" button → instead, midnight rollover check at app launch
   - Missed mandatory quests from previous days penalized with XP penalty and -1 sub-stat point (floored at 0)
2. **Side Quests** (Optional repeatable):
   - Bonus XP only
3. **Random Special Quests** ("Emergency Dungeon" / "Sudden Quest"):
   - Trigger randomly (1–2 per day) with message
   - Award high XP and unlock achievements (e.g., "+50 XP", "Emergency Knight")

**Midnight Rollover Logic**:
- On app load, compare `currentDate` with `lastSavedDate` in `localStorage`
- If `currentDate > lastSavedDate`:
  - Identify all mandatory quests completed on `lastSavedDate`
  - If incomplete: Apply penalty
    - `userProfile.xp = Math.max(0, userProfile.xp - penaltyXP)`
    - For each missed stat: `stat.value = Math.max(0, stat.value - 1)`
  - Log missed task count in `history[lastSavedDate]`
  - Show notification (if enabled) with missed count
- Always update `lastSavedDate = currentDate`

---

### 3.4. Notifications & Achievements

**Browser Notification API**:
- Prompt user on first load (if not granted)
- Remind key daily habits (e.g., VIT hydration, STR cardio) at specific hours (e.g., 08:00, 12:00, 18:00, 22:00)
- No spam: Max 1 per 3 hours for non-urgent tasks

**Achievements** (V1):
1. First Level (Level 1 achieved)
2. First Emergency Dungeon (random event triggered)
3. 7-Day Streak (7 consecutive missed mandatory count = 0)
4. Full Primary Stats (all 5 stats at 10+ value)
5. Gold Rank Achiever (Reach rank A)

**Achievement Unlock Visuals**:
- Pop-up modal with animated badge
- Visual +5 XP bonus
- Achievement badge saved to `userProfile.achievements`
- Persistent in profile, unlock only once

---

### 3.5. Phased Backlog Structure (`pending-task.md`)

```markdown
# HUNTER-OS Backlog

## User Tasks

### Phase 1: MVP Core (Solo, 100% Offline)
Features:
- Step 1: Scaffold project (folders, AGENTS.md, ARCHITECTURE.md, pending-task.md, README.md, .gitignore)
- Step 2: Core state management (main.js with reactive state, localStorage, auto-save, midnight rollover)
- Step 3: Persistent data schema (defaults.js with MVP prototype tasks, history-manager for backup/restore)
- Step 4: Native Canvas radar chart engine (1-6 axes, mouse hit detection, sub-chart interactions)
- Step 5: XP system & leveling formulas (XP curve, Level 1→N, Rank thresholds E→S)
- Step 6: Task classification UI (mandatory vs. side, timestamps, category checkboxes)
- Step 7: Streak indicator (visual piston, animation activation/deactivation)
- Step 8: Web Audio API synthesizer (ambient, alert, quest-complete)
- Step 9: Browser notifications prompt & daily reminder (if enabled)
- Step 10: Visual polish (HUD dark theme, mobile-first, neon glow, responsive)
- Step 11: V1 achievements (First Level, Emergency Dungeon, 7-Day Streak, Full Stats, Gold Rank)
- Step 12: Random event logic (Emergency Dungeon trigger, rewards, achievements)

### Phase 2: AI Judge & External Challenges (Cloudflare Workers AI)
Features:
- AI-generated dynamic missions via Cloudflare Workers AI (optional)
- External challenge validation (online chess, reading summaries, English practice)
- Team mode (multi-instance sync)

### Phase 3: Cross-Device Sync & Mobile Packaging
Features:
- JSON export/import with backup
- PWA packaging for Android (Redmi 12)
- Cloud backup service (optional)
- Crash recovery over localStorage
```

---

## 4. Folder Structure

```
hunter-os/
├── index.html                            # Main entry point (PWA manifest stub)
├── css/
│   ├── styles.css                       # Global styles, dark theme, neon glow
│   └── radar.css                        # Radar chart-specific styles, heatmaps
├── js/
│   ├── app.js                           # App bootstrap, state management, routing
│   ├── state.js                         # Reactive state, localStorage service
│   ├── quests.js                        # Mandatory, side, and random event engine
│   ├── radar-chart.js                   # Native HTML5 Canvas 2D spider chart engine
│   └── audio-notify.js                  # Web Audio API synth + Browser Notifications
├── data/
│   ├── defaults.js                      # Default tasks per stat category (MVP prototypes)
│   └── metadata.js                      # Level/Rank formulas, XP curves
├── audio/
│   └── system-sounds.js                # Synthesized sounds (or inline functions)
├── assets/
│   └── icons/                           # Inline SVG icons (no external images)
├── AGENTS.md                            # Project agent instructions (this document/template)
├── ARCHITECTURE.md                      # Detailed architecture, data flows
├── pending-task.md                      # Backlog organized by phases
├── README.md                            # Setup instructions, build guide
└── .gitignore                           # Ignored files (node_modules, compiled, etc.)
```

---

## 5. Project-Specific Skills (`.opencode/skills/`)

### Skill 1: `rpg-feature-build`
**Purpose**: Implement core features following AGENTS.md and ARCHITECTURE.md, preserving game balance formulas, `<canvas>` rendering, and phased roadmap tags in `pending-task.md`.

**Scope**:
- Phase 1 MVP (all tasks in Phase 1 backlog)
- Phase 2–3 implementation (customizable per release)
- Phase 2 AI Judge integration (Cloudflare Workers AI, optional)
- Phase 3 sync & packaging (PWA packaging, backup)

**Constraint**: Strict Vanilla JS, no external libraries, canvas 2D radar rendering, audio synthesis via Web Audio API.

### Skill 2: `rpg-balance-qa`
**Purpose**: Verify XP/level-up math, sub-chart radar rendering, simulated midnight date-rollover penalties, random event triggers, and localStorage resilience under partial write conditions.

**Scope**:
- Overwritten XP formulas (edge cases, corner values)
- Sub-chart math (coordinate mapping, hit detection)
- Midnight rollover logic (missed tasks, stat points floored at 0)
- Random event logic (probability, rewards)
- localStorage resilience (corruption, partial writes, auto-recovery)

**Method**:
- Execution sandbox (`execute()` tool)
- Unit tests (mock localStorage, simulated data)
- Regression checks (after each feature release)

### Skill 3: `project-factory` (Global)
**Purpose**: Auto-create project scaffolding (AGENTS.md, ARCHITECTURE.md, pending-task.md, README.md, .gitignore).

**Trigger**: Handoff user request after completing discovery session.

---

## 6. Action Items

1. **User Action**:
   - Start a new session (`/new`)
   - Run skill: `project-factory`
   - This will scaffold the complete project directory structure, AGENTS.md (copying `@plan-interviewer` instructions + whitebox definitions), ARCHITECTURE.md, pending-task.md, README.md, and .gitignore in the `hunter-os/` folder.

2. **Team Action**:
   - Use `rpg-feature-build` skills for feature implementation.
   - Use `rpg-balance-qa` for verification and regression tests.
   - Follow AGENTS.md (confinement: `No-Backends-Allowed`, `No-Known-Corrupt-Specs`).

3. **Final Check**:
   - Verify pending-task.md explicitly tags Phase 1 tasks in a Markdown ToC (### Phase 1: MVP Core).
   - Generate project-factory-skill project skills inside `.opencode/skills/rpg-feature-build` and `.opencode/skills/rpg-balance-qa`.

---

## 附录 (Appendix)

### Language Policy
- Build code, comments, commit messages, docs, and skills: English
- User comms and UI text: Spanish (as specified by user, translate within `textContent` only)

---

**Last Updated**: 2026-12-08
