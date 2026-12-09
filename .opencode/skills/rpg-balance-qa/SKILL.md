# Skill: RPG Balance QA

## Purpose

Verify XP/level-up math, HTML5 Canvas radar rendering, simulated midnight date-rollover penalties, random event triggers, and localStorage resilience under partial write conditions. Ensures game balance, data integrity, and edge case handling.

## Scope

- Overwritten XP formulas (edge cases, corner values)
- Sub-chart radar rendering (coordinate mapping, hit detection)
- Midnight rollover logic (missed tasks, stat points floored at 0)
- Random event logic (probability, rewards, achievement unlocks)
- localStorage resilience (corruption, partial writes, auto-recovery)
- XSS and security vulnerability scanning
- UI/UX accessibility and responsive design checks

## Methodology

### Test Environments

#### Execution Sandbox (`execute()` tool)
Run JavaScript tests in Code Mode runtime to verify math and logic without persistent state:

```javascript
// Test XP rounding
function testXPMath() {
  const results = [];
  for (let i = 0; i <= 100; i += 10) {
    const xp = Math.floor(i * 2.5);
    const rounded = Math.round(xp + Number.EPSILON);
    results.push({ input: i, xp, rounded: rounded !== xp });
  }
  return results;
}
```

#### Unit Tests Frameworks (Future Integrations)
- **Mocha/Chai**: Test utility functions (XP calculation, level thresholds)
- **Jest**: Mock `localStorage` for isolated testing
- **jsdom**: Test DOM manipulation functions (CRITICAL: Need `Object.defineProperty(window, 'localStorage', ...)`)

#### Regression Tests
Verify that existing features still work correctly after new changes:

```javascript
// Regression test pattern
function testMidnightRolloverRegression() {
  const today = new Date('2026-12-08').toISOString().split('T')[0];

  // Simulate yesterday's completed quests
  hunterOsState.userProfile.stats[0].subStats[0].tasks[0].completed = true;

  // Simulate yesterday's incomplete quests (mandatory)
  hunterOsState.userProfile.stats[1].subStats[0].tasks[0].completed = false;

  // Trigger midnight rollover
  const deltaXP = calculatePenaltyXP(hunterOsState);

  // Verify penalties applied correctly
  assert.strictEqual(deltaXP, -10, 'Expected -10 XP penalty');
  assert.strictEqual(hunterOsState.userProfile.stats[1].value, 0, 'Expected stat value floored at 0');
}
```

### Test Categories

#### 1. XP Math & Balancing

**Test Cases**:
- **XP Threshold Calculation**: Verify XP thresholds for 1–9, 10–19, etc. levels
- **Rank Multiplier Application**: Test multiplier cascading (E → D → C → B → A → S)
- **Rounding Precision**: Ensure floats round consistently (no floating point drift)
- **Penalty Caps**: Verify XP penalty floor at 0, sub-stat penalty floor at 0

**Test Conditions**:
```javascript
function testXPThresholdMath() {
  const thresholds = {
    Level1_4: 10,
    Level5_9: 15,
    Level10_plus: 20
  };

  const testCases = [
    { level: 2, xpNeeded: thresholds.Level1_4 },
    { level: 6, xpNeeded: thresholds.Level5_9 },
    { level: 12, xpNeeded: thresholds.Level10_plus }
  ];

  const results = testCases.map(tc => ({
    ...tc,
    isValid: (tc.level >= calculateLevelRange(tc.xpNeeded).start &&
              tc.level <= calculateLevelRange(tc.xpNeeded).end)
  }));

  assert.every(results, r => r.isValid, 'All XP calculations must match their level ranges');
}

function testRankMultiplierCascading() {
  const ranks = ['E', 'D', 'C', 'B', 'A', 'S'];
  const multipliers = [1.0, 1.1, 1.2, 1.3, 1.5, 1.8];

  for (let i = 0; i < ranks.length; i++) {
    const result = getRankMultiplier(ranks[i]);
    assert.strictEqual(result, multipliers[i],
      `${ranks[i]} rank must have ${multipliers[i]}x multiplier`);
  }
}
```

#### 2. Radar Chart Rendering Tests

**Test Cases**:
- **Axis Drawing**: Verify 5 axes rendered at correct angles (0°, 90°, 180°, 270°, plus 2 extra as needed)
- **Hit Detection**: Verify mouse tap velocity maps to correct axis index
- **Sub-Chart Modal**: Verify modal redirects to correct sub-chart by stat ID
- **Canvas Resolution**: Verify 1000×1000 logical canvas scales correctly on mobile

**Test Conditions**:
```javascript
function testAxisDrawing() {
  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  const stats = ['STR', 'VIT', 'INT', 'DIS', 'CHA'];

  RadarChart.drawAxes(ctx, stats, 1000, 1000);

  const endpoints = [];
  stats.forEach((stat, index) => {
    const angle = (index / stats.length) * 2 * Math.PI - Math.PI / 2;
    const x = 500 + 400 * Math.cos(angle);
    const y = 500 + 400 * Math.sin(angle);
    endpoints.push({ stat, x, y });
  });

  assert.strictEqual(endpoints.length, 5, 'Must have 5 axes');
  assert.strictEqual(endpoints[1].x, 500, 'VIT axis must be at right');
  assert.strictEqual(endpoints[3].x, 500, 'DIS axis must be at left');
}

function testHitDetection() {
  // Test click at STR axis (top)
  const clickPosition = { x: 500, y: 100 };
  const axisIndex = getAxisAtPosition(clickPosition, 5);

  assert.strictEqual(axisIndex, 0, 'Click at top axis should return index 0');

  // Test click at VIT axis (right-top)
  const vClick = { x: 850, y: 300 };
  const vIndex = getAxisAtPosition(vClick, 5);

  assert.strictEqual(vIndex, 1, 'Click at right-top axis should return index 1');
}
```

#### 3. Midnight Rollover Logic

**Test Cases**:
- **Complete Daily Quests**: No penalty when all mandatory quests completed
- **Missed Mundane Quests**: XP penalty + stat point reduction applied
- **Multiple Stat Misses**: All missed stats penalized correctly
- **Zero XP Floor**: Verify XP penalty doesn't go negative
- **Zero Stat Floor**: Verify stat points don't go below 0

**Test Conditions**:
```javascript
function testCompleteDailyQuests() {
  // Simulate daily rollover
  hunterOsState.lastSavedDate = '2026-12-08';
  hunterOsState.currentDate = '2026-12-09';

  // Mark all mandatory quests as completed
  hunterOsState.userProfile.stats.forEach(stat => {
    stat.subStats.forEach(sub => {
      sub.tasks.forEach(task => {
        if (task.required) {
          task.completed = true;
        }
      });
    });
  });

  const deltaXP = calculatePenaltyXP(hunterOsState);

  assert.strictEqual(deltaXP, 0, 'No penalty when all mandatory quests completed');
}

function testMissedMundaneQuests() {
  // Simulate yesterday's incomplete mandatory quests
  hunterOsState.lastSavedDate = '2026-12-08';
  hunterOsState.currentDate = '2026-12-09';

  hunterOsState.userProfile.stats[1].subStats[0].tasks[0].completed = false;
  hunterOsState.userProfile.stats[2].subStats[0].tasks[0].completed = false;

  const deltaXP = calculatePenaltyXP(hunterOsState);

  assert.strictEqual(deltaXP, -70, 'Expected 70 XP penalty (2 mandatory quests missed)');
  assert.strictEqual(hunterOsState.userProfile.stats[1].value, 0, 'VIT stat must be floored at 0');
  assert.strictEqual(hunterOsState.userProfile.stats[2].value, 0, 'INT stat must be floored at 0');
}

function testZeroXPFloor() {
  hunterOsState.userProfile.xp = 50;

  hunterOsState.lastSavedDate = '2026-12-08';
  hunterOsState.currentDate = '2026-12-09';

  const penalizedXP = hunterOsState.userProfile.xp - 100;

  assert.strictEqual(penalizedXP, 0, 'XP penalty must not go below 0');
}
```

#### 4. Random Event Engine

**Test Cases**:
- **Event Trigger Probability**: Verify random events don't trigger too often or too rarely
- **Random Name Generation**: Verify event names are unique and appropriately themed
- **Reward Application**: Verify correct XP rewards applied after event completion
- **Achievement Unlock**: Verify achievement saved after event completion

**Test Conditions**:
```javascript
function testRandomEventProbability() {
  const iterations = 1000;
  const actualTriggers = [];

  for (let i = 0; i < iterations; i++) {
    const willTrigger = checkRandomEvent();
    if (willTrigger) {
      actualTriggers.push(i);
    }
  }

  const rate = actualTriggers.length / iterations;
  assert(rate >= 0.003 && rate <= 0.006, `Event rate (${rate}) outside target range (0.003-0.006)`);
}

function testEventRewardLogic() {
  hunterOsState.currentDate = '2026-12-08';
  const event = generateRandomEvent();

  hunterOsState.userProfile.xp += event.xpReward;

  assert.strictEqual(hunterOsState.userProfile.xp, event.xpReward,
    'XP reward must be applied correctly');
}
```

#### 5. localStorage Resilience

**Test Cases**:
- **Corruption Recovery**: Verify app doesn't crash when localStorage data is corrupted
- **Partial Write Handling**: Verify app recovers when only some storage keys are valid
- **Auto-Save Interval**: Verify data integrity after 30s periodic saves
- **Quote Exceeded Error**: Verify graceful degradation when storage is full
- **Crash Recovery**: Verify localStorage snapshot prevents data loss

**Test Conditions**:
```javascript
function testlocalStorageCorruption() {
  // Corrupt localStorage data
  try {
    localStorage.setItem('hunter-os-backup-v1', '{"invalid": json}');
  } catch (e) {
    // Expected: SyntaxError
  }

  // Load app state
  const savedState = loadHunterOsState();

  // Should fallback to empty state (not crash)
  assert(savedState !== null, 'App must recover from corrupted localStorage');
}

function testPartialWriteRecovery() {
  // Reset to known state
  const initial = deepClone(DEFAULT_STATE);

  // Simulate partial write (only userProfile saved)
  window.saveState = () => {
    const userProfileKey = 'hunter-os-userProfile';
    // Only save user profile
    localStorage.setItem(userProfileKey, JSON.stringify(initial.userProfile));
    // Ignoring other keys
  };

  window.loadState = () => {
    return {
      userProfile: JSON.parse(localStorage.getItem('hunter-os-userProfile') || 'null'),
      lastSavedDate: initial.lastSavedDate,
      quests: initial.quests,
      history: initial.history
    };
  };

  const loaded = loadState();
  assert.notEqual(loaded.userProfile, null, 'User profile must be loaded');

  // Cleanup
  localStorage.clear();
}

function testQuoteExceededError() {
  // Fill localStorage to capacity with garbage data
  localStorage.clear();
  for (let i = 0; i < 1000; i++) {
    localStorage.setItem(`garbage-${i}`, 'X'.repeat((5 * 1024) - 10));
  }

  // Attempt to save app state (should trigger error)
  try {
    saveHunterOsState(hunterOsState);
    assert(false, 'Should have thrown QuotaExceededError');
  } catch (e) {
    assert(e.name === 'QuotaExceededError', 'Must catch QuotaExceededError');
  }

  // Cleanup
  localStorage.clear();
}

function testCrashRecovery() {
  // Simulate application crash (manual process)
  hunterOsState.backupSnapshot = JSON.stringify(hunterOsState);

  // Clear localStorage (simulate crash)
  localStorage.clear();

  // App loads
  const recoveredState = loadHunterOsState();

  // Verify recovery
  assert.notEqual(recoveredState, null, 'Crash recovery must restore last saved state');
  assert.strictEqual(recoveredState.lastSavedDate, hunterOsState.lastSavedDate,
    'Recovery must capture last saved date');
}
```

#### 6. Security & XSS Testing

**Test Cases**:
- **User Input Rendering**: Verify `textContent` prevents XSS with malicious script tags
- **innerHTML Usage**: Scan codebase for `innerHTML` usage (only static config allowed)
- **Script Execution**: Verify URLs are sanitized (no executable JavaScript)
- **Source Access**: Verify no query string exploits

**Test Conditions**:
```javascript
function testTextContentXSSPrevention() {
  const maliciousInput = '<script>alert("XSS")<\/script>Compete Quest';

  const div = document.createElement('div');
  const span = document.createElement('span');
  span.textContent = maliciousInput;
  div.appendChild(span);

  // Verify script tag escaped, not executed
  assert.strictEqual(div.innerHTML, '&lt;script&gt;alert("XSS")&lt;/script&gt;Compete Quest',
    'Malicious script tags must be escaped');

  // Verify content visible
  assert.strictEqual(div.textContent, 'Complete Quest',
    'Text content must be readable');
}
```

#### 7. UI/UX Accessibility Testing

**Test Cases**:
- **Color Contrast**: Verify neon colors meet WCAG AA (contrast ratio ≥ 7:1)
- **Keyboard Navigation**: Verify tab index on all interactive elements
- **Screen Reader Labels**: Verify ARIA attributes present for icons
- **Focus Management**: Verify focus visible states exist

**Manual Testing Checklist**:
- [ ] Navigate with `Tab` key (all interactive elements reachable)
- [ ] Activate with `Enter` or `Space` (buttons/checkboxes)
- [ ] Verify focus outline visible (neon glow)
- [ ] Test with screen reader (NVDA/JAWS)

## Patching & Fixing

### Issue Resolution Methodology

1. **Reproduce Bug**: Re-run failing test case in sandbox
2. **Isolate Cause**: Identify root cause (logic error, edge case, race condition)
3. **Code Fix**: Apply patch with intentional changes
4. **Re-Test**: Verify fix resolves issue
5. **Regression Test**: Run related test suite to prevent side effects

### Code Patch Format

```javascript
// Before (buggy)
if (stat.value > 90) {
  stat.value = 100 + 10;
}

// After (fixed)
if (stat.value >= 90) {
  stat.value = 100; // Cap at 255 (255-levels)
}
```

## Reporting

### QA Report Structure

```markdown
# QA Report: Feature Name

**Date**: 2026-12-08
**Tested By**: [Agent Name]
**Feature**: [Short description]

## Executive Summary
- **Status**: PASSED / FAILED
- **Total Tests**: 12
- **Passed**: 11
- **Failed**: 1
- **Critical Issues**: 0

## Detailed Test Results

### XP Math Tests
| Test Case | Expected | Actual | Result |
|-----------|----------|--------|--------|
| XP Threshold Level 2 | 10 | 10 | PASSED |
| XP Threshold Level 6 | 15 | 15 | PASSED |

### Radar Rendering Tests
- [PASSED] Axis Drawing
- [PASSED] Hit Detection
- [FAILED] Canvas Responsive Scaling on iPhone SE (300×500 px)

## Issues Found

### Issue #1
**Severity**: Medium
**Description**: Canvas doesn't scale to 300px width on mini mobile devices
**Test Case**: `testCanvasResponsiveness` failed at 300×500 px
**Root Cause**: Canvas scaling ratio logic doesn't account for 1:1 pixel density on devices with low DPI
**Proposed Fix**: Add devicePixelRatio scaling logic in radar-chart.js

## Recommendation

- [ ] Incremental update recommended (patches identified above)
- [ ] No breaking changes for existing users

## Screenshots

Insert screenshots here:
- [Radar chart rendering on desktop]
- [Hit detection working correctly]
```

## Tooling Recommendations (Future)

- **Cypress**: End-to-end integration testing framework
- **Puppeteer**: Headless browser automation for screenshots
- **Husky**: Git hooks for auto-running QA before commits
- **Coverage**: Test coverage reporting (Istanbul/Jest)

## Integration with OpenCode Workflow

1. **Post-Implementation**: Run `qa-verify` skill immediately after feature implementation
2. **Issue Reporting**: Publish QA report to `pending-task.md` with critical issues flagged
3. **Manual Testing**: Occurs via manual browser testing (mobile device access needed)
4. **Regression Testing**: Run full test suite before committing to git
5. **Fix Review**: Review QA report, apply patches, re-test until all tests pass
