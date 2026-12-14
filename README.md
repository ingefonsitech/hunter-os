# HUNTER-OS

**HUNTER-OS: Productivity RPG**

HUNTER-OS es un sistema de productividad 100% offline-first RPG (Role-Playing Game) que te ayuda a alcanzar tus objetivos personales a través de elementos gamificados de juego de rol. Traduce tus hábitos diarios en XP, niveles, y logros.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Just Vanilla JS](https://img.shields.io/badge/tech-stack-Just%20Vanilla%20JS-brightgreen.svg)](tech)
[![Offline-First](https://img.shields.io/badge/offline-first-100%25-darkblue.svg)](offline-first)

---

## 🎮 Características Principales

- **100% Offline-First**: Funciona sin conexión a internet, sin dependencias externas
- **Gamificación Nativa**: Radar charts, XP systems, niveles, rangos, logros
- **JavaScript Vanilla**: Sin frameworks (React, Vue, Angular, jQuery)
- **HTML5 Canvas**: Gráficos personalizados sin librerías externas
- **Web Audio API**: Efectos de sonido sintetizados en tiempo real
- **Browser Notifications**: Recordatorios en el navegador
- **localStorage Persistance**: Auto-guardado de datos con confirmación
- **Mobile-First**: Diseño responsive para dispositivos móviles
- **Seven Languages and Tech**: Spanish UI, English code, Spanish docs

---

## 📱 Tecnología

### Core Stack

- **HTML5**: Structure & semantics
- **CSS3**: Styling with flexbox & CSS Grid
- **Vanilla JavaScript (ES6+)**: No frameworks, modular ES6 modules
- **Canvas API (2D)**: Radar/spider charts and visualizations
- **Web Audio API**: Sound synthesis (no audio files)
- **localStorage API**: Offine data persistence
- **Notifications API**: Browser notifications

### Browser Support

- Chrome (last two major versions)
- Firefox (last two major versions)
- Safari (last two major versions)
- Android WebView (Redmi 12 minimum)
- Mobile browsers

---

## 📖 Instrucciones de Uso

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/tu-usuario/hunter-os.git
   cd hunter-os
   ```

2. **No build process required**: Open `index.html` directly in any modern browser

3. **First use**:
   - Complete primeras tareas obligatorias
   - Subir nivel en tus estadísticas
   - Desbloquear logros y llevar al nivel S

4. **Review app notifications**:
   - Acepta permisos de notificación
   - Configura horarios de recordatorio

### How to Use

1. **Dashboard**: Vista principal con radar chart de 5 estadísticas
   - STR: Fuerza (Physical strength)
   - VIT: Vitalidad (Health/energy)
   - INT: Inteligencia (Mental capability)
   - DIS: Disciplina (Focus/Work)
   - CHA: Carisma (Social interaction)

2. **Missions**: Completa tareas diarias
   - **Mandatory missions** (obligatorias): Requeridas para progreso diario
   - **Side missions** (secundarias): Bonus XP only

3. **Leveling**: Sube de nivel con XP ganado
   - Level 1 → 4: 10 tasks per level
   - Level 5 → 9: 15 tasks per level
   - Level 10+: 20 tasks per level
   - Rank thresholds: E → S

4. **Achievements**: Unlock milestones
   - First Level
   - Emergency Dungeon (1-2 per day with high-reward)
   - 7-Day Streak
   - Full Stats completion
   - Gold Rank (S Rank)

5. **Settings**: Configure preferences
   - Auto-save minutes (default: 30)
   - Notification preferences
   - Sound preferences

---

## 🏗️ Architecture

### File Structure

```
hunter-os/
├── index.html                            # Main entry point
├── css/
│   ├── styles.css                       # Global styles & dark theme
│   └── radar.css                        # Radar chart styles
├── js/
│   ├── app.js                           # App bootstrap & routing
│   ├── state.js                         # Reactive state manager
│   ├── day-key.js                       # Local calendar day helpers
│   ├── history-manager.js               # Daily history, streaks, backup/restore
│   ├── quests.js                        # Quest classification & generation
│   ├── radar-chart.js                   # Canvas 2D radar chart engine
│   └── audio-notify.js                  # Web Audio API synthesizer
├── data/
│   ├── defaults.js                      # Default state seeds (MVP tasks)
│   └── metadata.js                      # Level formulas, XP curves, prototype tasks
├── audio/
│   └── system-sounds.js                # Synthesized sounds
├── assets/
│   └── icons/                           # Inline SVG icons
├── AGENTS.md                            # Project agent instructions
├── ARCHITECTURE.md                      # Detailed architecture
├── pending-task.md                      # Backlog & progress tracking
└── README.md                            # This file
```

### Data Model

```javascript
hunterOsState {
  lastSavedDate: string,          // "YYYY-MM-DD"
  userProfile: userProfile,
  quests: quests,
  history: history,               // map[date]: dailyProgress
  achievements: achievements[]
}

userProfile {
  level: number,                  // 1 → N
  rank: string,                   // "E" | "D" | "C" | "B" | "A" | "S"
  xp: number,                     // Cumulative XP
  stats: stats[]                   // Five categories
}

stats {
  id: string,                     // "STR" | "VIT" | "INT" | "DIS" | "CHA"
  name: string,
  category: string,
  value: number,                  // 0–100
  xp: number,                     // Current session XP
  subStats: subStats[]            // Detailed categories
}
```

---

## 🎯 Contribute

### Development Workflow

1. Create new session: `/new`
2. Select task: Run `ask-orchestrator`
3. Implement: Use `feature-implement`
4. QA verify: Run `qa-verify`
5. Code audit: Run `code-audit`
6. Commit: Use `git-ship`

### Project Participation

See `AGENTS.md` for developer workflow.

---

## 🔮 Roadmap

### Phase 1: MVP (Current)
- ✅ Scaffold project structure
- ✅ Core state management (localStorage + reactive)
- ✅ Native Canvas radar chart (5-axis)
- ✅ XP system & leveling formulas
- ✅ Task classification UI (mandatory vs side)
- ✅ Streak indicator (visual piston)
- ✅ Web Audio API synthesizer
- ✅ Browser notifications & daily reminder
- ✅ Visual polish (dark theme, neon glow)

### Phase 2: AI Judge & External Challenges
- Dynamic missions generated via Cloudflare Workers AI
- External challenge validation (online chess, reading summaries)
- Team mode synchronization (multi-instance sync via JSON export/import)

### Phase 3: Cross-Device Sync & Mobile Packaging
- JSON export/import with backup
- PWA packaging for Android
- Cloud backup service (optional)
- Crash recovery over localStorage snapshots

---

## 📋 Acceptance Criteria

- **State Management**: Reactive state with localStorage persistence and auto-save every 30s
- **Midnight Rollover**: Proper penalties applied for missed mandatory quests
- **Radar Chart**: Interactive canvas rendering with 5 axes (STR/VIT/INT/DIS/CHA) and sub-chart detail modal
- **XP System**: Proper scaling and leveling formulas based on task completion
- **Quest Types**: Mandatory quests required for daily progression; side quests provide bonus XP only
- **Notifications**: Opt-in browser notifications and daily reminders at configurable hours
- **Audio**: Synthetic sound effects via Web Audio API with clear distinctions (achievement, alert, click)
- **Achievements**: Achievements unlocked on rank-up/stat milestones
- **Random Events**: 1-2 emergency dungeons per day with high-reward XP and achievement unlocks
- **Mobile Responsiveness**: Mobile-first design with touch-friendly controls and responsive layout

---

## 🛡️ Security & Privacy

- **XSS Prevention**: Render all user text via `textContent`; avoid `innerHTML` except static strings
- **Offline-First**: No network calls to untrusted origins
- **100% Private**: Data stored locally within your browser only
- **No Tracking**: Zero external data collection or analytics

---

## 📄 Licenses

This project is licensed under the MIT License.

---

## 🙏 Credits

HUNTER-OS is a renewed and simplified concept inspired by existing productivity RPG systems similar to "Productivity RPG" and "RPG Habit Tracker". It focuses on being:
- **Simpler**: Less complexity, more clarity
- **Offline-first**: No internet required
- **Vanilla JS**: No frameworks or dependencies

---

## 📮 Support & Feedback

- **Issues**: [Create GitHub Issue](https://github.com/tu-usuario/hunter-os/issues)
- **Pull Requests**: Open PRs to contribute
- **Discussions**: Discuss ideas on GitHub Discussions

---

## 🗂️ Project Files Summary

- **AGENTS.md**: Agent workflow & development rules
- **ARCHITECTURE.md**: Detailed architecture & design decisions
- **pending-task.md**: Backlog organized by phases
- **README.md**: This file (setup instructions, build guide)

---

## 🚀 Quick Start

```html
<!-- Open index.html in your browser -->
```

**No installation, no build process, no frameworks. Just Vanilla JS.**

---

*Built with ❤️ using pure JavaScript*
