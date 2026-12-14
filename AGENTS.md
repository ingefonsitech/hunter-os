# AGENTS.md

## Language Policy

- **User Communications**: Spanish (all messages, questions, and instructions in Spanish)
- **Code**: English (all source code, variable names, functions, classes)
- **Comments & Documentation**: English (inline comments, code blocks, function descriptions)
- **Commit Messages**: English (Conventional Commit format)
- **Skills**: English (SKILL.md documentation in English)
- **UI Text & User Interface**: Spanish (all interface labels, buttons, tooltips, notifications)
- **Replies**: Spanish (user-facing responses in Spanish)

Clauses for all sessions:
- Prioritize Spanish for user-facing interactions
- Pre-translate UI text when assigning it to UI elements
- Keep technical documentation in English for consistency with code

## Tech Stack & Strict Constraints

### Core Technologies (Phase 1 MVP)
- **Languages**: HTML5, CSS3, Vanilla JavaScript (ES6+ modules)
- **UI Rendering**: Direct DOM API (`document.createElement`) - NO frameworks (React/Vue/Angular)
- **Graphics**: Native `<canvas>` with `getContext('2d')` for radar/spider/charts (1–6 axes support)
- **Audio**: Web Audio API generator (oscillators, gain nodes, biquad filters) - NO external audio files
- **Persistence**: 100% offline-first via `localStorage` with auto-save (30s intervals)
- **Security & XSS**: Render user text via `textContent` only; use `createElement` for dynamic elements; never `innerHTML` except static configuration (JS strings)

### Developer Constraints
- **0 External Libraries**: No Chart.js, no d3.js, no jQuery, no chart libraries
- **0 Web Workers**: Single-threaded modular scripts
- **0 Image Files**: Inline SVG only (no PNG/JPG/ICO)
- **0 External APIs**: No network calls to untrusted origins, fully offline-first
- **0 External Audio**: All audio synthesized (oscillator-based)
- **Module Management**: Prefer `src="type=module"` for performance; allow `nomodule` fallback if needed
- **Browser Support**: Chrome, Firefox, Safari (last two major versions), Android WebView (Redmi 12 minimum)

## Folder Structure

```
hunter-os/
├── index.html                            # Main entry point (PWA manifest stub)
├── manifest.json                         # Minimal offline PWA manifest (static assets only)
├── css/
│   ├── styles.css                       # Global styles, dark theme, neon glow
│   └── radar.css                        # Radar chart-specific styles, heatmaps
├── js/
│   ├── app.js                           # App bootstrap, state management, routing
│   ├── state.js                         # Reactive state, localStorage service
│   ├── day-key.js                       # Local calendar day helpers ("YYYY-MM-DD")
│   ├── history-manager.js               # Daily history, streaks, backup/restore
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
├── AGENTS.md                            # Project agent instructions (this document)
├── ARCHITECTURE.md                      # Detailed architecture, data flows
├── pending-task.md                      # Backlog organized by phases
├── README.md                            # Setup instructions, build guide
└── .gitignore                           # Ignored files
```

## Mandatory Workflow

Every session must follow this order:

1. **Create a new session** (`/new`)
2. **Run skill**: `ask-orchestrator` (if task is pending)
3. **Implementation**: Use `rpg-feature-build` skill for feature implementation
4. **QA Verification**: Use `qa-verify` for functional and integration tests
5. **Code Audit**: Run `code-audit` for security and quality checks
6. **Commit**: Generate Conventional Commit message via `git-ship` skill

Clauses:
- Never skip steps in the workflow
- `ask-orchestrator` only when `pending-task.md` has uncompleted tasks
- `qa-verify` runs after each feature implementation
- `code-audit` runs after each session for security validation

## Data Model

### Top-Level Structure
```
hunterOsState {
  lastSavedDate: string,          // ISO date string "YYYY-MM-DD"
  userProfile: userProfile,
  quests: quests,
  history: history (map [date]: dailyProgress),
  achievements: achievements[]
}

userProfile {
  level: number,                  // 1 → N (float, cumulative)
  rank: string,                   // "E" | "D" | "C" | "B" | "A" | "S"
  xp: number,                     // Cumulative XP across all stats
  stats: stats[]                   // Four covering categories
}

stats {
  id: string,                     // "STR" | "VIT" | "INT" | "DIS" | "CHA"
  name: string,
  category: string,
  value: number,                  // 0–100 (current level within stat)
  xp: number,                     // XP accumulated under this stat this session/day
  subStats: subStats[]            // Detailed categories
}

subStats {
  id: string,                     // Unique per-stat category (e.g., "STR-fever", "STR-struggle")
  name: string,
  value: number,                  // 0–100 (sub-category progress)
  tasks: task[]                   // List of tasks for this sub-category
}

task {
  id: string,
  title: string,                  // Spanish UI text
  type: "mandatory" | "side",     // Quest classification
  xp: number,                     // XP rewarded for completion
  required: boolean,              // Is this mandatory?
  completed: boolean,             // Completion boolean
  completedAt: string | null,     // ISO timestamp or null
  metadata: object                // Dynamic fields for category-specific data
}

achievements {
  id: string,                     // Unique achievement identifier
  title: string,                  // English (e.g., "First Level")
  unlocked: boolean,              // Only unlock once
  unlockedAt: string,             // ISO timestamp when unlocked
  rarity: string                  // "common" | "rare" | "epic" | "legendary"
}
```

## Key System Behaviors

### Midnight Rollover Logic
On app launch at new day (current date > lastSavedDate):
1. Identify all mandatory quests from lastSavedDate
2. Calculate XP penalty: `userProfile.xp = userProfile.xp - penaltyXP` (floor at 0)
3. For each missed mandatory stat: `stat.value = max(0, stat.value - 1)` (floor at 0)
4. Log missed count in `history[lastSavedDate].missedTasks`
5. Show notification (if enabled) with missed count and penalty applied
6. Update `lastSavedDate = currentDate`

### XP & Leveling Formulas
- Sub-stat XP gain per task: varies by stat importance (e.g., INT = +5, VIT = +2)
- Level thresholds in sub-chart:
  - Level 1–4: 10 push-ups
  - Level 5–9: 15 push-ups
  - Level 10+: 20 push-ups
- Scaling formula: `target = base * (level^0.3)`
- Rank thresholds (based on total level):
  - E: Level 1–8
  - D: Level 9–16
  - C: Level 17–24
  - B: Level 25–32
  - A: Level 33–41
  - S: Level 42–+
- Rank multiplier: E = 1.0x, D = 1.1x, C = 1.2x, B = 1.3x, A = 1.5x, S = 1.8x

## Security Rules

- No `eval()` or `innerHTML` for user content (use `textContent` and `createElement`)
- All `localStorage` operations wrapped in try/catch with corruption recovery
- No network requests to untrusted origins (offline-first)
- Manifest file: only static resources, no CSP violations
- Bookmark preservation: plain text (no stored URLs)

## Error Handling

- Wrap all `localStorage` operations in try/catch
- Handle corruption gracefully: fallback to empty state, show warning
- Log console errors without exposing sensitive data
- Auto-save snapshot every 30 seconds to mitigate data loss on crash

## Communication Protocol

### User Messages
- All user messages in Spanish
- Preferences: e.g., "Me gustaría que el sistema tenga más colores neón" or "Prefiero que las notificaciones sean silenciosas"

### Skills Protocol

When invoking a skill:
1. First confirm with user in Spanish
2. Check if `pending-task.md` has active tasks from `ask-orchestrator`
3. Follow skill execution, updating task status in `pending-task.md`
4. Provide brief summary in Spanish when done

### Commit Messages

Use Conventional Commit format:
- Type: feat, fix, docs, style, refactor, test, chore
- Example: `feat(radar): add radar chart sub-chart hit detection`

### QA Verification

- Functional tests: Verify UI features work as specified (Spanish text, neon glow, radar rendering)
- Integration tests: Verify localStorage and midnight rollover logic
- Edge cases: Empty state, localStorage corruption, level-up boundaries
- Report results: Document passed/failed tests, screenshot backups saved to `/tests/screenshots/`

## Progress Tracking

All sessions must update `pending-task.md`:
- Mark tasks as "completed" with timestamp
- Add commentary in Spanish when task is rejected/invalidated
- Update completion percentage per phase

Clauses:
- Clear task cancellation policy: reason documented in pending-task.md
- Cherry-pick issues when migrating between sessions
- Ensure no data lost when redirecting to new session
