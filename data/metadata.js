/* HUNTER-OS Metadata
 * Level/Rank formulas, XP curves, and system configurations
 */

/**
 * Level threshold configuration
 */
export const LEVEL_THRESHOLDS = {
  level1_4: 10,    // Level 1–4: 10 tasks
  level5_9: 15,    // Level 5–9: 15 tasks
  level10_plus: 20 // Level 10+: 20 tasks
};

/**
 * Sub-stat level thresholds (for XP gain)
 */
export const SUB_LEVEL_THRESHOLDS = {
  level1_4: 10,
  level5_9: 15,
  level10_plus: 20
};

/**
 * Rank thresholds
 */
export const RANK_THRESHOLDS = {
  'E': { minLevel: 1, maxLevel: 8, label: 'Novato' },
  'D': { minLevel: 9, maxLevel: 16, label: 'Caminante' },
  'C': { minLevel: 17, maxLevel: 24, label: 'Explorador' },
  'B': { minLevel: 25, maxLevel: 32, label: 'Aventurero' },
  'A': { minLevel: 33, maxLevel: 41, label: 'Maestro' },
  'S': { minLevel: 42, maxLevel: Infinity, label: 'Legendaria' }
};

/**
 * Rank XP multipliers
 * - S ranks multiply XP significantly higher
 * - Lower ranks have lower multipliers
 */
export const RANK_XP_MULTIPLIERS = {
  'E': 1.0,
  'D': 1.1,
  'C': 1.2,
  'B': 1.3,
  'A': 1.5,
  'S': 1.8
};

/**
 * Sub-stat XP gain per task (configurable)
 * - Higher importance stats give more XP
 * - INT/VIT: Moderate base
 * - STR/DIS/CHA: Higher base
 */
export const SUB_STAT_XP_GAIN = {
  'STR': { base: 5, bonus: 2 },    // Physical strength
  'VIT': { base: 2, bonus: 1 },    // Vitality/health
  'INT': { base: 5, bonus: 2 },    // Intelligence/learning
  'DIS': { base: 3, bonus: 1 },    // Discipline/focus
  'CHA': { base: 6, bonus: 2 }     // Charisma/social
};

/**
 * Sub-stat categories and their names
 */
export const SUB_STAT_CATEGORIES = {
  'STR-physicalFitness': { name: 'Fitness Físico', icon: '💪' },
  'STR-pushups': { name: 'Ejercicios De Fuerza', icon: '🏋️' },
  'VIT-hydration': { name: 'Hidratación', icon: '💧' },
  'VIT-sleep': { name: 'Sueño', icon: '😴' },
  'INT-reading': { name: 'Lectura', icon: '📚' },
  'INT-englishPractice': { name: 'Práctica de Inglés', icon: '🔤' },
  'DIS-deepWork': { name: 'Profundidad de Trabajo', icon: '🧠' },
  'DIS-readingJournal': { name: 'Diario de Reflexión', icon: '📝' },
  'CHA-familyTime': { name: 'Tiempo de Calidad', icon: '👨‍👩‍👧' },
  'CHA-social': { name: 'Interacción Social', icon: '🤝' }
};

/**
 * Achievement definitions
 */
export const ACHIEVEMENTS = [
  {
    id: 'first-level',
    title: '¡Primer Nivel!',
    description: 'Alcanza tu primer nivel en cualquiera de tus estadísticas',
    unlocked: false,
    rarity: 'common',
    icon: '🧭'
  },
  {
    id: 'emergency-dungeon-1',
    title: 'Despertador de Combate',
    description: 'Completa una "Misión de Emergencia" en el Almacén',
    unlocked: false,
    rarity: 'common',
    icon: '⚔️'
  },
  {
    id: 'seven-day-streak',
    title: 'Sesión de 7 Días',
    description: 'Completa al menos una misión cada día durante 7 días',
    unlocked: false,
    rarity: 'rare',
    icon: '🔥'
  },
  {
    id: 'full-stats',
    title: 'Explorador Total',
    description: 'Completa todas las estadísticas obligatorias para el día',
    unlocked: false,
    rarity: 'rare',
    icon: '⭐'
  },
  {
    id: 'gold-rank',
    title: 'Guerrero Dorado',
    description: 'Llega al rango S',
    unlocked: false,
    rarity: 'legendary',
    icon: '👑'
  }
];

/**
 * Calculate sub-stat XP gain
 * @param {string} statId - Stat identifier
 * @param {number} baseXP - Base XP value
 * @returns {number} Final XP gain
 */
export function calculateSubStatXPGain(statId, baseXP) {
  const config = SUB_STAT_XP_GAIN[statId];
  if (!config) return 3; // Fallback

  return baseXP + (config.bonus * baseXP);
}

/**
 * Calculate level progress within segment
 * @param {number} level - Current level
 * @param {number} minSegmentLevel - Minimum level of current segment
 * @param {number} maxSegmentLevel - Maximum level of current segment
 * @returns {number} Progress as percentage (0.0-1.0)
 */
export function calculateLevelProgress(level, minSegmentLevel, maxSegmentLevel) {
  const achievement = maxSegmentLevel - minSegmentLevel;
  if (achievement === 0) return 1.0;

  const progress = (level - minSegmentLevel) / achievement;
  return Math.min(1.0, Math.max(0.0, progress));
}

/**
 * Calculate global level from main stats
 * @param {Array} stats - Array of stat objects
 * @returns {number} Highest level
 */
export function calculateGlobalLevel(stats) {
  const levels = stats.map(stat => stat.value || 1);
  return Math.max(...levels);
}

/**
 * Determine rank based on total level
 * @param {number} level - Current level
 * @returns {string} Rank letter (E, D, C, B, A, S)
 */
export function determineRank(level) {
  const sortedRanks = Object.keys(RANK_THRESHOLDS).sort((a, b) =>
    RANK_THRESHOLDS[b].minLevel - RANK_THRESHOLDS[a].minLevel
  );

  for (const rank of sortedRanks) {
    const thresholds = RANK_THRESHOLDS[rank];
    if (level >= thresholds.minLevel) {
      return rank;
    }
  }

  return 'E'; // Default fallback
}

/**
 * Calculate XP required for next level based on rank
 * @param {number} level - Current level
 * @param {string} rank - Current rank
 * @returns {number} XP required
 */
export function calculateXPForNextLevel(level, rank) {
  const rankMultiplier = RANK_XP_MULTIPLIERS[rank] || 1.0;
  const baseXP = Math.floor(100 * Math.pow(level, 0.3));
  return baseXP * rankMultiplier;
}

/**
 * Calculate total XP for level
 * @param {number} level - Target level
 * @param {string} rank - Current rank
 * @returns {number} Total XP needed
 */
export function calculateTotalXPForLevel(level, rank) {
  let totalXP = 0;

  for (let i = 1; i <= level; i++) {
    totalXP += calculateXPForNextLevel(i, rank);
  }

  return Math.floor(totalXP);
}

/**
 * Calculate sub-stat XP reward for completing a task
 * @param {string} statId - Stat identifier
 * @param {number} baseReward - Base reward for this quest type
 * @returns {object} XP reward breakdown
 */
export function calculateTaskXPReward(statId, baseReward) {
  const config = SUB_STAT_XP_GAIN[statId];
  const base = config ? config.base : 3;
  const bonus = config ? config.bonus : 1;

  return {
    baseXP: base * baseReward,
    bonusXP: bonus * baseReward,
    totalXP: (base + bonus) * baseReward
  };
}

/**
 * Check if user has reached level threshold
 * @param {number} currentLevel - Current level
 * @param {number} threshold - Level threshold
 * @returns {boolean} Has reached threshold
 */
export function hasReachedLevelThreshold(currentLevel, threshold) {
  return currentLevel >= threshold;
}

/**
 * Get level range name
 * @param {number} level - Level value
 * @returns {string} Level range label
 */
export function getLevelRangeName(level) {
  if (level >= 42) return 'S';
  if (level >= 33) return 'A';
  if (level >= 25) return 'B';
  if (level >= 17) return 'C';
  if (level >= 9) return 'D';
  return 'E';
}

/**
 * Format level with rank name
 * @param {number} level - Level value
 * @returns {string} Formatted level string
 */
export function formatLevelWithRank(level) {
  const rank = getLevelRangeName(level);
  return `Nivel ${level.toFixed(1)} (${rank})`;
}

/**
 * Calculate streak bonus for achievements
 * @param {number} streakDays - Current streak
 * @returns {number} Bonus multiplier
 */
export function calculateStreakBonus(streakDays) {
  const bonusSteps = [0, 0, 1, 1, 2, 2, 3, 3, 4, 5];
  const baseStreakDays = 7; // Starting from 7 days
  const bonusIndex = Math.min(Math.floor((streakDays - baseStreakDays) / 10), bonusSteps.length - 1);
  return 1 + (bonusSteps[bonusIndex] * 0.1); // Up to 1.5x bonus
}

/**
 * Get achievement rarity color
 * @param {string} rarity - Rarity ('common', 'rare', 'epic', 'legendary')
 * @returns {string} CSS color
 */
export function getAchievementRarityColor(rarity) {
  const colors = {
    common: '#b0b0b0',
    rare: '#00d2ff',
    epic: '#bf00ff',
    legendary: '#ffd700'
  };
  return colors[rarity] || colors.common;
}

/**
 * Sub-stat default tasks for MVP
 */
export const DEFAULT_SUB_STAT_TASKS = {
  'STR': [
    {
      id: 'STR-pushups-1',
      title: 'Series de Flexiones Patriotas',
      description: 'Completa una serie de 3 flexiones',
      type: 'mandatory',
      xp: 5,
      required: true,
      completed: false,
      completedAt: null,
      metadata: { statId: 'STR', category: 'physicalFitness' }
    },
    {
      id: 'STR-dips-1',
      title: 'Sentadillas', // Placeholder
      description: 'Completa 5 sentadillas',
      type: 'side',
      xp: 5,
      required: false,
      completed: false,
      completedAt: null,
      metadata: { statId: 'STR', category: 'strength' }
    }
  ],
  'VIT': [
    {
      id: 'VIT-hydration-1',
      title: '1 Ltr de Agua', // Placeholder
      description: 'Bebe primero 1 litro de agua',
      type: 'mandatory',
      xp: 2,
      required: true,
      completed: false,
      completedAt: null,
      metadata: { statId: 'VIT', category: 'hydration' }
    },
    {
      id: 'VIT-sleep-1',
      title: 'Horario de Sueño',
      description: 'Dormir 8 horas antes de las 11 PM',
      type: 'mandatory',
      xp: 2,
      required: true,
      completed: false,
      completedAt: null,
      metadata: { statId: 'VIT', category: 'sleep' }
    }
  ],
  'INT': [
    {
      id: 'INT-reading-1',
      title: '20 Minutos de Lectura',
      description: 'Lee por 20 minutos cualquier tema',
      type: 'side',
      xp: 5,
      required: false,
      completed: false,
      completedAt: null,
      metadata: { statId: 'INT', category: 'reading' }
    },
    {
      id: 'INT-englishPractice-1',
      title: 'Práctica de Inglés',
      description: 'Lee 5 líneas de contenido en inglés',
      type: 'mandatory',
      xp: 5,
      required: true,
      completed: false,
      completedAt: null,
      metadata: { statId: 'INT', category: 'englishPractice' }
    }
  ],
  'DIS': [
    {
      id: 'DIS-deepWork-1',
      title: 'Bloque de Trabajo Profundo',
      description: 'Foco total en una tarea por 30 minutos',
      type: 'mandatory',
      xp: 3,
      required: true,
      completed: false,
      completedAt: null,
      metadata: { statId: 'DIS', category: 'deepWork' }
    },
    {
      id: 'DIS-readingJournal-1',
      title: 'Diario Personal',
      description: 'Escribe reflección de 5 minutos',
      type: 'side',
      xp: 3,
      required: false,
      completed: false,
      completedAt: null,
      metadata: { statId: 'DIS', category: 'readingJournal' }
    }
  ],
  'CHA': [
    {
      id: 'CHA-familyTime-1',
      title: 'Tiempo de Calidad con Familia',
      description: '10 minutos de conexión con la tribu',
      type: 'mandatory',
      xp: 6,
      required: true,
      completed: false,
      completedAt: null,
      metadata: { statId: 'CHA', category: 'familyTime' }
    },
    {
      id: 'CHA-social-1',
      title: 'Interacción Social',
      description: '5 minutos de conversación con alguien',
      type: 'side',
      xp: 2,
      required: false,
      completed: false,
      completedAt: null,
      metadata: { statId: 'CHA', category: 'social' }
    }
  ]
};

/**
 * Task validation helper
 * @param {object} task - Task object
 * @returns {boolean} Valid task
 */
export function validateTask(task) {
  return task &&
    typeof task.id === 'string' &&
    typeof task.title === 'string' &&
    ['mandatory', 'side'].includes(task.type) &&
    typeof task.xp === 'number' &&
    typeof task.completed === 'boolean';
}

// Export
export default {
  LEVEL_THRESHOLDS,
  SUB_LEVEL_THRESHOLDS,
  RANK_THRESHOLDS,
  RANK_XP_MULTIPLIERS,
  SUB_STAT_XP_GAIN,
  SUB_STAT_CATEGORIES,
  ACHIEVEMENTS,
  calculateSubStatXPGain,
  calculateLevelProgress,
  calculateGlobalLevel,
  determineRank,
  calculateXPForNextLevel,
  calculateTotalXPForLevel,
  calculateTaskXPReward,
  hasReachedLevelThreshold,
  getLevelRangeName,
  formatLevelWithRank,
  calculateStreakBonus,
  getAchievementRarityColor,
  DEFAULT_SUB_STAT_TASKS,
  validateTask
};
