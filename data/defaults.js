/* HUNTER-OS Default Tasks
 * MVP prototype tasks and sub-stat categories
 */

import {
  DEFAULT_SUB_STAT_TASKS,
  SUB_STAT_CATEGORIES
} from './metadata.js';

/**
 * Task generator for sub-stats
 * @param {string} statId - Stat identifier (STR, VIT, INT, DIS, CHA)
 * @returns {Array} Array of task objects
 */
export function generateSubStats(statId) {
  const tasks = DEFAULT_SUB_STAT_TASKS[statId] || [];
  const category = SUB_STAT_CATEGORIES[`${statId}-physicalFitness`] || {
    name: statId,
    icon: '📊'
  };

  return [
    {
      id: `default-${statId}-substat`,
      name: category.name,
      value: 0,
      xp: 0,
      tasks: tasks
    }
  ];
}

/**
 * Generate MVP default state structure
 * @returns {object} Full default state
 */
export function getMVPDefaultState() {
  return {
    lastSavedDate: new Date().toISOString().split('T')[0],
    userProfile: {
      level: 1,
      rank: 'E',
      xp: 0,
      stats: [
        generateSubStats('STR')[0],
        generateSubStats('VIT')[0],
        generateSubStats('INT')[0],
        generateSubStats('DIS')[0],
        generateSubStats('CHA')[0]
      ]
    },
    quests: [],
    history: {},
    achievements: []
  };
}

// Statistics icons mapping
const STAT_ICONS = {
  STR: '💪',
  VIT: '❤️',
  INT: '🧠',
  DIS: '🎯',
  CHA: '✨'
};

/**
 * Get icon for stat
 * @param {string} statId - Stat identifier
 * @returns {string} Emoji icon
 */
export function getStatIcon(statId) {
  return STAT_ICONS[statId] || '⚡';
}

/**
 * Count total quests
 * @returns {object} Quest counts
 */
export function countTotalQuests() {
  let mandatory = 0;
  let side = 0;
  let completed = 0;

  Default_SUB_STAT_TASKS.forEach(stat => {
    stat.tasks.forEach(task => {
      if (task.type === 'mandatory') {
        mandatory++;
        if (task.completed) completed++;
      } else {
        side++;
      }
    });
  });

  return { mandatory, side, progress: mandatory > 0 ? completed / mandatory : 0 };
}

/**
 * Calculate daily XP progress
 * @returns {object} XP progress breakdown
 */
export function calculateDailyXPProgress() {
  let totalXP = 0;
  let completedMandatory = 0;
  let totalMandatory = 0;

  Default_SUB_STAT_TASKS.forEach(stat => {
    stat.tasks.forEach(task => {
      if (task.type === 'mandatory') {
        totalMandatory++;
        if (task.completed) {
          completedMandatory++;
          totalXP += task.xp;
        }
      }
    });
  });

  return {
    totalXP: totalXP,
    completedMandatory: completedMandatory,
    totalMandatory: totalMandatory,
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
 * Get streak badge for a given day count
 * @param {number} streakDays - Current streak
 * @returns {object|null} Milestone data or null
 */
export function getStreakMilestone(streakDays) {
  for (const [key, milestone] of Object.entries(STREAK_MILESTONES)) {
    if (streakDays >= milestone.days) {
      return {
        ...milestone,
        key: key,
        reachedDate: 'now', // Simplified - normally would track dates
        remainingDays: streakDays - milestone.days
      };
    }
  }
  return null;
}

/**
 * Generate task summary card HTML for dashboard
 * @param {object} stat - Stat object
 * @returns {string} HTML string
 */
export function generateTaskSummaryHTML(stat) {
  const totalTasks = stat.tasks.length;
  const completedTasks = stat.tasks.filter(t => t.completed).length;
  const progressPercent = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  return `
    <div class="task-summary-card">
      <div class="stat-header">
        <span class="stat-icon">${getStatIcon(stat.id)}</span>
        <span class="stat-name">${stat.name}</span>
      </div>
      <div class="progress-bar-container">
        <div class="progress-bar-fill" style="width: ${progressPercent}%">
          ${completedTasks}/${totalTasks} tareas completadas
        </div>
      </div>
      <div class="stat-level">
        Nivel ${stat.value.toFixed(1)}
      </div>
      <div class="stat-xp">
        ${Math.floor(stat.xp)} XP acumulado
      </div>
    </div>
  `;
}

// Export default structure
export const Default_SUB_STAT_TASKS = [
  {
    id: 'default-STR-substat',
    name: 'Fuerza Física',
    icon: '💪',
    value: 0,
    xp: 0,
    tasks: [
      {
        id: 'STR-pushups-mandatory',
        title: 'Series de Flexiones Patriotas',
        description: 'Completa una serie de 3 flexiones',
        type: 'mandatory',
        xp: 5,
        required: true,
        completed: false,
        completedAt: null,
        metadata: { statId: 'STR', xpMultiplier: 5 }
      },
      {
        id: 'STR-squats-side',
        title: 'Sentadillas',
        description: 'Completa 5 sentadillas',
        type: 'side',
        xp: 5,
        required: false,
        completed: false,
        completedAt: null,
        metadata: { statId: 'STR', xpMultiplier: 5 }
      }
    ]
  },
  {
    id: 'default-VIT-substat',
    name: 'Vitalidad',
    icon: '❤️',
    value: 0,
    xp: 0,
    tasks: [
      {
        id: 'VIT-hydration-mandatory',
        title: '1 Ltr de Agua',
        description: 'Bebe primero 1 litro de agua',
        type: 'mandatory',
        xp: 2,
        required: true,
        completed: false,
        completedAt: null,
        metadata: { statId: 'VIT', xpMultiplier: 2 }
      },
      {
        id: 'VIT-sleep-mandatory',
        title: 'Horario de Sueño',
        description: 'Dormir 8 horas antes de las 11 PM',
        type: 'mandatory',
        xp: 2,
        required: true,
        completed: false,
        completedAt: null,
        metadata: { statId: 'VIT', xpMultiplier: 2 }
      }
    ]
  },
  {
    id: 'default-INT-substat',
    name: 'Inteligencia',
    icon: '🧠',
    value: 0,
    xp: 0,
    tasks: [
      {
        id: 'INT-reading-side',
        title: '20 Minutos de Lectura',
        description: 'Lee por 20 minutos cualquier tema',
        type: 'side',
        xp: 5,
        required: false,
        completed: false,
        completedAt: null,
        metadata: { statId: 'INT', xpMultiplier: 5 }
      },
      {
        id: 'INT-englishPractice-mandatory',
        title: 'Práctica de Inglés',
        description: 'Lee 5 líneas de contenido en inglés',
        type: 'mandatory',
        xp: 5,
        required: true,
        completed: false,
        completedAt: null,
        metadata: { statId: 'INT', xpMultiplier: 5 }
      }
    ]
  },
  {
    id: 'default-DIS-substat',
    name: 'Disciplina',
    icon: '🎯',
    value: 0,
    xp: 0,
    tasks: [
      {
        id: 'DIS-deepWork-mandatory',
        title: 'Bloque de Trabajo Profundo',
        description: 'Foco total en una tarea por 30 minutos',
        type: 'mandatory',
        xp: 3,
        required: true,
        completed: false,
        completedAt: null,
        metadata: { statId: 'DIS', xpMultiplier: 3 }
      },
      {
        id: 'DIS-readingJournal-side',
        title: 'Diario Personal',
        description: 'Escribe reflección de 5 minutos',
        type: 'side',
        xp: 3,
        required: false,
        completed: false,
        completedAt: null,
        metadata: { statId: 'DIS', xpMultiplier: 3 }
      }
    ]
  },
  {
    id: 'default-CHA-substat',
    name: 'Carisma',
    icon: '✨',
    value: 0,
    xp: 0,
    tasks: [
      {
        id: 'CHA-familyTime-mandatory',
        title: 'Tiempo de Calidad con Familia',
        description: '10 minutos de conexión con la tribu',
        type: 'mandatory',
        xp: 6,
        required: true,
        completed: false,
        completedAt: null,
        metadata: { statId: 'CHA', xpMultiplier: 6 }
      },
      {
        id: 'CHA-social-side',
        title: 'Interacción Social',
        description: '5 minutos de conversación con alguien',
        type: 'side',
        xp: 2,
        required: false,
        completed: false,
        completedAt: null,
        metadata: { statId: 'CHA', xpMultiplier: 2 }
      }
    ]
  }
];

// Export
export default {
  generateSubStats,
  getMVPDefaultState,
  getStatIcon,
  countTotalQuests,
  calculateDailyXPProgress,
  getStreakMilestone,
  generateTaskSummaryHTML,
  Default_SUB_STAT_TASKS
};
