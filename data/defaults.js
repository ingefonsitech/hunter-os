/* HUNTER-OS Default Data
 * Seeds the canonical MVP profile: five stats, their sub-stat categories and the
 * prototype daily quests. Task definitions live in data/metadata.js and are
 * cloned here so every state instance owns independent task objects.
 */

import {
  ACHIEVEMENTS,
  DEFAULT_SUB_STAT_TASKS,
  SUB_STAT_CATEGORIES
} from './metadata.js';
import { toDayKey, isDayKey } from '../js/day-key.js';

/**
 * Canonical stat seeds. The radar chart, quests and rollover all rely on
 * exactly these five ids, so normalization drops unknown ids.
 */
export const STAT_SEEDS = [
  { id: 'STR', name: 'Fuerza', category: 'fisica', icon: '💪' },
  { id: 'VIT', name: 'Vitalidad', category: 'salud', icon: '❤️' },
  { id: 'INT', name: 'Inteligencia', category: 'mental', icon: '🧠' },
  { id: 'DIS', name: 'Disciplina', category: 'productividad', icon: '🎯' },
  { id: 'CHA', name: 'Carisma', category: 'social', icon: '✨' }
];

/** Starting level for every stat (AGENTS.md: 1 → N) */
export const DEFAULT_STAT_LEVEL = 1;

/**
 * Clone a prototype task so state instances never share references
 * @param {object} task - Prototype task from metadata.js
 * @returns {object} Independent task copy
 */
function cloneTask(task) {
  return {
    ...task,
    metadata: { ...(task.metadata || {}) }
  };
}

/**
 * Build the sub-stat categories of one stat from its prototype tasks.
 * Tasks are grouped by `metadata.category`, which keeps the sub-chart between
 * 1 and 4 axes (AGENTS.md) instead of one flat list.
 * @param {string} statId - Stat identifier (STR, VIT, INT, DIS, CHA)
 * @returns {Array} Sub-stat list (empty for an unknown stat)
 */
export function generateSubStats(statId) {
  const seed = STAT_SEEDS.find(item => item.id === statId);
  if (!seed) return [];

  const tasks = Array.isArray(DEFAULT_SUB_STAT_TASKS[statId]) ? DEFAULT_SUB_STAT_TASKS[statId] : [];
  const groups = new Map();

  tasks.forEach(task => {
    if (!task || typeof task.id !== 'string') return;

    const category = task.metadata && typeof task.metadata.category === 'string'
      ? task.metadata.category
      : 'general';

    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(cloneTask(task));
  });

  return Array.from(groups.entries()).slice(0, 4).map(([category, categoryTasks]) => {
    const categoryMeta = SUB_STAT_CATEGORIES[`${statId}-${category}`] || {};

    return {
      id: `${statId}-${category}`,
      name: categoryMeta.name || `${seed.name} · ${category}`,
      icon: categoryMeta.icon || seed.icon,
      value: 0,
      xp: 0,
      tasks: categoryTasks
    };
  });
}

/**
 * Build one stat with its default sub-stats
 * @param {string} statId - Stat identifier
 * @returns {object|null} Stat object, or null for an unknown id
 */
export function generateStat(statId) {
  const seed = STAT_SEEDS.find(item => item.id === statId);
  if (!seed) return null;

  return {
    id: seed.id,
    name: seed.name,
    category: seed.category,
    icon: seed.icon,
    value: DEFAULT_STAT_LEVEL,
    xp: 0,
    subStats: generateSubStats(seed.id)
  };
}

/**
 * Achievement seeds (locked) copied from metadata.js
 * @returns {Array} Achievement list
 */
export function getDefaultAchievements() {
  return ACHIEVEMENTS.map(achievement => ({
    id: achievement.id,
    title: achievement.title,
    description: achievement.description || '',
    icon: achievement.icon || '',
    unlocked: false,
    unlockedAt: null,
    rarity: achievement.rarity || 'common'
  }));
}

/**
 * Normalize a persisted achievements list against the canonical seed
 * Unknown ids are dropped and the Spanish copy always comes from metadata.js.
 * @param {any} raw - Persisted achievements
 * @returns {Array} Normalized achievements (always all canonical seeds)
 */
export function normalizeAchievements(raw) {
  const source = Array.isArray(raw) ? raw : [];

  return ACHIEVEMENTS.map(seed => {
    const incoming = source.find(item => item && item.id === seed.id) || {};
    const unlocked = incoming.unlocked === true;

    return {
      id: seed.id,
      title: seed.title,
      description: seed.description || '',
      icon: seed.icon || '',
      unlocked,
      unlockedAt: unlocked && typeof incoming.unlockedAt === 'string' ? incoming.unlockedAt : null,
      rarity: seed.rarity || 'common'
    };
  });
}

/**
 * Create a complete default state
 * @param {object} [options] - Options
 * @param {string} [options.dayKey] - Day key to track (defaults to local today)
 * @returns {object} Fresh state object (no shared references)
 */
export function createDefaultState(options = {}) {
  const dayKey = isDayKey(options.dayKey) ? options.dayKey : toDayKey();

  return {
    lastSavedDate: dayKey,
    userProfile: {
      level: DEFAULT_STAT_LEVEL,
      rank: 'E',
      xp: 0,
      stats: STAT_SEEDS.map(seed => generateStat(seed.id))
    },
    quests: [],
    history: {},
    achievements: getDefaultAchievements()
  };
}

/**
 * Generate the MVP default state (kept for backwards compatibility)
 * @returns {object} Full default state
 */
export function getMVPDefaultState() {
  return createDefaultState();
}

/**
 * Collect every task of a list of stats together with its owners
 * @param {Array} stats - Stat list
 * @returns {Array<{stat: object, subStat: object, task: object}>} Task entries
 */
export function iterateStateTasks(stats = []) {
  const entries = [];

  (Array.isArray(stats) ? stats : []).forEach(stat => {
    (stat.subStats || []).forEach(subStat => {
      (subStat.tasks || []).forEach(task => {
        entries.push({ stat, subStat, task });
      });
    });
  });

  return entries;
}

// Statistic icons mapping
const STAT_ICONS = STAT_SEEDS.reduce((icons, seed) => {
  icons[seed.id] = seed.icon;
  return icons;
}, {});

/**
 * Get icon for stat
 * @param {string} statId - Stat identifier
 * @returns {string} Emoji icon
 */
export function getStatIcon(statId) {
  return STAT_ICONS[statId] || '⚡';
}

/**
 * Count quests of the current profile
 * @param {Array} stats - Stat list from `userProfile.stats`
 * @returns {object} Quest counts and mandatory progress
 */
export function countTotalQuests(stats = []) {
  let mandatory = 0;
  let side = 0;
  let completed = 0;

  iterateStateTasks(stats).forEach(({ task }) => {
    if (task.type === 'mandatory') {
      mandatory++;
      if (task.completed) completed++;
    } else {
      side++;
    }
  });

  return {
    mandatory,
    side,
    completed,
    progress: mandatory > 0 ? completed / mandatory : 0
  };
}

/**
 * Calculate daily XP progress from the profile
 * @param {Array} stats - Stat list from `userProfile.stats`
 * @returns {object} XP progress breakdown
 */
export function calculateDailyXPProgress(stats = []) {
  let totalXP = 0;
  let potentialXP = 0;
  let completedMandatory = 0;
  let totalMandatory = 0;

  iterateStateTasks(stats).forEach(({ task }) => {
    const xp = Number.isFinite(task.xp) ? task.xp : 0;

    if (task.completed) {
      totalXP += xp;
    }

    if (task.type === 'mandatory') {
      totalMandatory++;
      potentialXP += xp;
      if (task.completed) completedMandatory++;
    }
  });

  return {
    totalXP,
    potentialXP,
    completedMandatory,
    totalMandatory,
    ratio: totalMandatory > 0 ? completedMandatory / totalMandatory : 0
  };
}

/**
 * Streak definition for milestones
 */
export const STREAK_MILESTONES = {
  'general': { days: 1, displayName: 'Primer paso', badge: '🥉' },
  'week': { days: 7, displayName: 'Semanal', badge: '🥈' },
  'month': { days: 30, displayName: 'Mensual', badge: '🥇' },
  'quarter': { days: 90, displayName: 'Trimestral', badge: '🏆' },
  'year': { days: 365, displayName: 'Anual', badge: '🎖️' }
};

/**
 * Get the highest streak milestone reached
 * @param {number} streakDays - Current streak
 * @returns {object|null} Milestone data or null when below the first milestone
 */
export function getStreakMilestone(streakDays) {
  const days = Number(streakDays);
  if (!Number.isFinite(days) || days < 1) return null;

  const byThreshold = Object.entries(STREAK_MILESTONES)
    .sort((a, b) => b[1].days - a[1].days);

  for (const [key, milestone] of byThreshold) {
    if (days >= milestone.days) {
      return {
        ...milestone,
        key,
        remainingDays: days - milestone.days
      };
    }
  }

  return null;
}

/**
 * Build a task summary card as a DOM node (textContent only — no innerHTML)
 * @param {object} stat - Stat object
 * @returns {Element} Card element
 */
export function createTaskSummaryCard(stat) {
  if (typeof document === 'undefined') {
    throw new Error('createTaskSummaryCard() requires a browser document');
  }

  if (!stat || typeof stat !== 'object' || typeof stat.id !== 'string') {
    throw new Error('createTaskSummaryCard() requires a stat object');
  }

  const tasks = iterateStateTasks([stat]).map(entry => entry.task);
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(task => task.completed).length;
  const progressPercent = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
  const levelValue = Number(stat.value) || 0;
  const xpValue = Number(stat.xp) || 0;

  const card = document.createElement('div');
  card.className = 'task-summary-card';

  const header = document.createElement('div');
  header.className = 'stat-header';

  const icon = document.createElement('span');
  icon.className = 'stat-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = getStatIcon(stat.id);

  const name = document.createElement('span');
  name.className = 'stat-name';
  name.textContent = String(stat.name || stat.id);

  header.append(icon, name);

  const progressContainer = document.createElement('div');
  progressContainer.className = 'progress-bar-container';
  progressContainer.setAttribute('role', 'progressbar');
  progressContainer.setAttribute('aria-valuemin', '0');
  progressContainer.setAttribute('aria-valuemax', String(totalTasks));
  progressContainer.setAttribute('aria-valuenow', String(completedTasks));
  progressContainer.setAttribute(
    'aria-label',
    `${completedTasks} de ${totalTasks} tareas completadas`
  );

  const progressFill = document.createElement('div');
  progressFill.className = 'progress-bar-fill';
  progressFill.style.width = `${progressPercent}%`;
  progressFill.setAttribute('aria-hidden', 'true');
  progressContainer.appendChild(progressFill);

  const progressLabel = document.createElement('div');
  progressLabel.className = 'progress-label';
  progressLabel.textContent = `${completedTasks}/${totalTasks} tareas completadas`;

  const level = document.createElement('div');
  level.className = 'stat-level';
  level.textContent = `Nivel ${levelValue.toFixed(1)}`;

  const xp = document.createElement('div');
  xp.className = 'stat-xp';
  xp.textContent = `${Math.floor(xpValue)} XP acumulado`;

  card.append(header, progressContainer, progressLabel, level, xp);
  return card;
}

// Export
export default {
  STAT_SEEDS,
  DEFAULT_STAT_LEVEL,
  generateSubStats,
  generateStat,
  getDefaultAchievements,
  normalizeAchievements,
  createDefaultState,
  getMVPDefaultState,
  iterateStateTasks,
  getStatIcon,
  countTotalQuests,
  calculateDailyXPProgress,
  STREAK_MILESTONES,
  getStreakMilestone,
  createTaskSummaryCard
};
