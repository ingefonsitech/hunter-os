# Skill: RPG Feature Build

## Purpose

Implement core features following AGENTS.md and ARCHITECTURE.md, preserving game balance formulas, HTML5 Canvas radar rendering, and phased roadmap tags in `pending-task.md`.

## Scope

- Phase 1 MVP implementation (all tasks in Phase 1 backlog)
- Phase 2–3 custom implementation (customizable per release)
- Phase 2 AI Judge integration (Cloudflare Workers AI, optional)
- Phase 3 synchronization and packaging (PWA packaging, manual backup)

## Constraints

- **Language Rule**: Strictly English for all code, comments, commit messages, and documentation
- **UI Text**: Spanish (translate during code generation)
- **Tech Stack**: HTML5, CSS3, Vanilla JavaScript (ES6+ modules) - NO frameworks
- **No External Libraries**: No Chart.js, d3.js, jQuery, or other chart libraries
- **Canvas API**: Native HTML5 Canvas with `getContext('2d')` for radar rendering
- **Audio**: Web Audio API with oscillator-based synthesis
- **Persistence**: localStorage with auto-save and midnight rollover logic
- **Security**: XSS prevention via `textContent` and safe DOM construction

## Implementation Workflow

### Step 1: Task Identification
1. Load `pending-task.md` to identify current task(s)
2. Extract phase tag (e.g., "### Phase 1: MVP Core")
3. Read BLUEPRINT.md to understand feature specifications
4. Review ARCHITECTURE.md for data flow and architecture details

### Step 2: Code Generation
Create files incrementally following Blueprints:

**JavaScript Architecture**:
```javascript
// filenames: js/featureName.js
// Module structure:
export const FEATURE_NAME = {
  init: () => { /* initialization code */ },
  render: (hunterOsState) => { /* rendering logic */ },
  update: (hunterOsState) => { /* state synchronization */ }
};
```

**CSS Services**:
```css
/* filenames: css/featureName.css */
/* Follow BEM naming convention */
.feature-name__element { }
.feature-name__element--modifier { }
```

**HTML Structure**:
```html
<!-- filenames: index.html or modals/*.html -->
<section class="feature-name">
  <!-- HTML content with semantic tags -->
</section>
```

### Step 3: Integration

Mount feature into `app.js`:
```javascript
import { FeatureName } from './js/feature-name.js';

// In app.js or on app init:
FeatureName.init();
FeatureName.render(hunterOsState);
```

### Step 4: State Synchronization

Implement reactive updates:
```javascript
function updateFeatureUI() {
  const featureState = state.get('featureName');
  const element = document.getElementById('feature-name-container');

  if (element) {
    element.innerHTML = renderFeatureHTML(featureState);
  }

  // Subscribe for future updates
  state.subscribe('featureName', (newValue) => {
    updateFeatureUI();
  });
}
```

### Step 5: Testing & Verification

Use `qa-verify` skill after implementation:
```bash
qa-verify --feature featureName
```

Manual verification checklist:
- [ ] English code and comments present
- [ ] Spanish UI text present
- [ ] XSS safety verified (no `innerHTML` with user content)
- [ ] localStorage persistence verified
- [ ] Midnight rollover logic correct
- [ ] Canvas radar rendering correct (if applicable)
- [ ] Mobile responsiveness verified
- [ ] Unit tests passed (if tests written)

## Known Patterns

### Radar Chart Rendering Pattern
```javascript
// chart.js radar pattern
const canvas = document.getElementById('chart-canvas');
const ctx = canvas.getContext('2d');

function drawRadarChart(state) {
  const { width, height } = canvas;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) / 2 - 20;

  // Clear canvas
  ctx.clearRect(0, 0, width, height);

  // Draw axes lines
  state.stats.forEach((stat, index) => {
    const angle = (index / state.stats.length) * 2 * Math.PI - Math.PI / 2;
    // ... rendering logic
  });
}
```

### Quest Generation Pattern
```javascript
// quests.js pattern
function generateMandatoryQuests(settings) {
  const totalXP = settings.progressPoints * settings.xpMultiplier;
  const questCount = Math.ceil(totalXP / settings.qpPerQuest);

  return Array.from({ length: questCount }, (_, i) => ({
    id: `QUEST-${Date.now()}-${i}`,
    title: `Quest ${i + 1}: ${settings.title}`,
    type: 'mandatory',
    xp: settings.xpMultiplier,
    required: true
  }));
}
```

### State Subscription Pattern
```javascript
// state.js pattern
let listeners = [];

function subscribe(listener) {
  listeners.push(listener);
}

function notify(key, value) {
  listeners.forEach(listener => listener(key, value));
}

// Usage
state.subscribe((key, value) => {
  if (key === 'userProfile.level') {
    onLevelUp(value);
  }
});
```

## Task Submission Rules

1. **File Naming**: camelCase for JS files, kebab-case for CSS files, clear descriptive names
2. **Comments**: English explanatory comments for complex logic
3. **UI Text**: Spanish (translate UI strings immediately before assignment)
4. **State Management**: Use `state.js` pattern for reactive state updates
5. **Auto-Save**: Ensure new fields are saved to `hunterOsState` before rendering
6. **Error Handling**: Wrap all localStorage operations in try/catch
7. **Commit Message**: Conventional Commit format (e.g., `feat(radar): add radar chart sub-chart hit detection`)

## Edge Cases to Handle

1. **localStorage Corruption**: Fallback to empty state with warning
2. **Nil Pruning**: Ensure all state fields are initialized
3. **Floating Point Precision**: Round numbers to 2 decimal places
4. **String Normalization**: Use `textContent` (not `innerHTML`) for all user input

## Quality Gate Criteria

Before marking task as complete:
- [ ] QA report passed via `qa-verify` skill
- [ ] Commit message generated via `git-ship` skill
- [ ] Code audit passed via `code-audit` skill
- [ ] pending-task.md updated with completion timestamp
- [ ] No console warnings or errors

## Integration with OpenCode Workflow

1. **Initial Phase**: Start method `feature-implement` skill
2. **Task Execution**: Complete implementation following this skill's guidelines
3. **Post-Implementation**: Run `qa-verify` skill for validation
4. **Finalize**: Run `git-ship` skill for commit message and staging
5. **Documentation**: Update AGENTS.md if architectural decisions change

## Example Feature Implementation

### Example Radar Chart Feature (Step 4)

**Source Task**: "Step 4: Native Canvas radar chart engine (1-6 axes, mouse hit detection, sub-chart interactions)"

**Implementation**:
```javascript
// js/radar-chart.js
export const RadarChart = {
  createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    return canvas;
  },

  render(stats, subChartData = null) {
    const canvas = this.createCanvas(1000, 1000);
    const ctx = canvas.getContext('2d');

    // Clear canvas
    ctx.clearRect(0, 0, 1000, 1000);

    // Draw background
    this.drawBackground(ctx, stats.length);

    // Draw axes
    this.drawAxes(ctx, stats);

    // Draw data polygon
    this.drawDataPolygon(ctx, stats);

    return canvas;
  },

  drawAxes(ctx, stats) {
    const centerX = 500;
    const centerY = 500;
    const radius = 400;

    stats.forEach((stat, index) => {
      const angle = (index / stats.length) * 2 * Math.PI - Math.PI / 2;
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);

      // Axis line
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(x, y);
      ctx.strokeStyle = '#00d2ff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label
      const labelDistance = 430;
      const labelX = centerX + labelDistance * Math.cos(angle);
      const labelY = centerY + labelDistance * Math.sin(angle);

      ctx.fillStyle = '#00d2ff';
      ctx.font = 'bold 24px Roboto Mono';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stat.name, labelX, labelY);
    });
  },

  drawDataPolygon(ctx, stats) {
    ctx.beginPath();

    const centerX = 500;
    const centerY = 500;
    const radius = 400;

    stats.forEach((stat, index) => {
      const angle = (index / stats.length) * 2 * Math.PI - Math.PI / 2;
      const distance = (stat.value / 100) * radius;
      const x = centerX + distance * Math.cos(angle);
      const y = centerY + distance * Math.sin(angle);

      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 210, 255, 0.2)';
    ctx.fill();
    ctx.strokeStyle = '#00d2ff';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
};
```

**CSS**:
```css
/* css/radar.css */
.radar-chart {
  position: relative;
  width: 100%;
  height: 500px;
  background-color: #050a14;
  border: 2px solid #00d2ff;
  border-radius: 10px;
  box-shadow: 0 0 15px rgba(0, 210, 255, 0.5);
}

.radar-chart canvas {
  display: block;
  margin: 0 auto;
}
```

**Integration in app.js**:
```javascript
import { RadarChart } from './js/radar-chart.js';

function mountRadarChart() {
  const container = document.getElementById('radar-chart-container');
  const canvas = RadarChart.render(hunterOsState.userProfile.stats);
  container.appendChild(canvas);

  // Add click event listener for sub-chart interaction
  canvas.addEventListener('click', (e) => {
    const axisIndex = this.getAxisAtPosition(e);
    openSubChart(hunterOsState.userProfile.stats[axisIndex]);
  });
}
```

## Additional Resources

- **Blueprints**: Refer to `BLUEPRINT.md` for high-level design
- **Architecture**: Refer to `ARCHITECTURE.md` for detailed data flow and component structure
- **Agent Rules**: Refer to `AGENTS.md` for language and coding standards
- **Backlog**: Refer to `pending-task.md` for task queue and acceptance criteria
