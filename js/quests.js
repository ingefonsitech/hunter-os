/* HUNTER-OS Quest System
 * Quest classification, generation, and random event logic
 */

import { AudioSystem } from './audio-notify.js';

/**
 * Quest configuration and category mapping
 */
const QUEST_CONFIG = {
  // Stat-to-category mapping
  categoryMap: {
    STR: {
      id: 'STR',
      name: 'Fuerza',
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
      xpMultiplier: 5,
      mandatorySubStats: ['pushups', 'physicalFitness']
    },
    VIT: {
      id: 'VIT',
      name: 'Vitalidad',
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
      xpMultiplier: 2,
      mandatorySubStats: ['hydration', 'sleep']
    },
    INT: {
      id: 'INT',
      name: 'Inteligencia',
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6C7.8 12.16 7 10.63 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z"/></svg>',
      xpMultiplier: 5,
      mandatorySubStats: ['reading', 'englishPractice']
    },
    DIS: {
      id: 'DIS',
      name: 'Disciplina',
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>',
      xpMultiplier: 3,
      mandatorySubStats: ['deepWork', 'readingJournal']
    },
    CHA: {
      id: 'CHA',
      name: 'Carisma',
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>',
      xpMultiplier: 6,
      mandatorySubStats: ['familyTime', 'social']
    }
  },

  // Random event definitions
  randomEvents: {
    emergencyDungeon: {
      title: '¡BOSQUE TÓXICO - EMERGENCIA!',
      description: 'Un accidente de armadura oscura está ocurriendo en la zona norte. ¡Tu misión ahora es encontrar una pocion antes de que pierdas 10 puntos de vida!',
      type: 'emergency',
      xpReward: 50,
      rarity: 'rare',
      duration: 300, // 5 minutes (simulated)
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L1 21h22L12 2zm0 3.99L19.53 19H4.47L12 5.99zM11 16h2v2h-2zm0-6h2v4h-2z"/></svg>'
    },
    treasureChest: {
      title: '¡Cofre de Tesoros Encontrado!',
      description: 'Has encontrado un cofre antiguo en tu camino. Al abrirllo, recibes una recompensa sorpresa de experiencia.',
      type: 'bonus',
      xpReward: 25,
      rarity: 'common',
      duration: 0,
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 22c4.97 0 9-4.03 9-9-4.97 0-9-4.03-9-9-4.97 0-9 4.03-9 9 0 4.97 4.03 9 9 9zm0-16c3.87 0 7 3.13 7 7h-14c0-3.87 3.13-7 7-7zm0 14c-3.87 0-7-3.13-7-7h14c0 3.87-3.13 7-7 7z"/></svg>'
    },
    mysteryCompass: {
      title: '¡COMPAS MÍSTICO!',
      description: 'Un compas antiguo te ha guiado a un lugar secreto. Has descubierto un raro consegimiento oculto.',
      type: 'rare',
      xpReward: 40,
      rarity: 'epic',
      duration: 0,
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/></svg>'
    }
  }
};

/**
 * Generate XP value based on quest type and stat
 * @param {string} statId - Stat identifier (STR, VIT, INT, DIS, CHA)
 * @param {boolean} isMandatory - If true, XP depends on stat multiplier; if false, always base value
 * @returns {number} XP value
 */
export function calculateQuestXP(statId, isMandatory = true) {
  const config = QUEST_CONFIG.categoryMap[statId];
  if (!config) return 0;

  if (isMandatory) {
    return config.xpMultiplier * 2;
  }
  return config.xpMultiplier;
}

/**
 * Generate mission random event chance calculation
 * @param {object} userProfile - User's profile data
 * @returns {number} Cumulative chance percentage (0–2%)
 */
export function calculateRandomEventChance(userProfile) {
  const baseChance = 0.005; // 0.5% per day
  const streakBonus = userProfile.streakDays || 0;
  const bonus = streakBonus * 0.0005; // up to 2.5%

  return Math.min(baseChance + bonus, 0.02); // Max 2% per day
}

/**
 * Generate random event
 * @param {number} chance - Probability of event occurring
 * @returns {object|null} Random event object or null if no event
 */
export function generateRandomEvent(chance) {
  if (Math.random() < chance) {
    const events = Object.values(QUEST_CONFIG.randomEvents);
    const event = events[Math.floor(Math.random() * events.length)];
    return {
      ...event,
      triggeredAt: new Date().toISOString(),
      isCompleted: false,
      xpEarned: 0
    };
  }
  return null;
}

/**
 * Process completed quest (track XP)
 * @param {object} quest - Quest object
 * @param {object} userProfile - User's profile data
 * @returns {object} Updated profile data
 */
export function processCompletedQuest(quest, userProfile) {
  // Calculate XP based on quest type
  const config = QUEST_CONFIG.categoryMap[quest.metadata?.statId];
  const isMandatory = quest.type === 'mandatory';

  let xpGain = 0;
  if (isMandatory && config) {
    xpGain = config.xpMultiplier * 2;
  } else if (!isMandatory && config) {
    xpGain = config.xpMultiplier;
  } else {
    xpGain = 3; // Default unused stat
  }

  // Track XP in stat
  const statIndex = userProfile.stats.findIndex(s => s.id === quest.metadata?.statId);
  if (statIndex >= 0 && userProfile.stats[statIndex].xp !== undefined) {
    userProfile.stats[statIndex].xp = userProfile.stats[statIndex].xp + xpGain;
  }

  // Update user total XP
  userProfile.xp = userProfile.xp + xpGain;

  return { userProfile, xpEarned: xpGain };
}

/**
 * Calculate daily streak
 * @param {object} history - Daily progress history
 * @returns {number} Current streak days count
 */
export function calculateStreak(history) {
  const dates = Object.keys(history).sort().reverse();
  if (dates.length === 0) return 0;

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let currentDate = new Date(today);
  currentDate.setDate(currentDate.getDate() - 1);

  for (const dateStr of dates) {
    const date = new Date(dateStr);
    date.setHours(0, 0, 0, 0);

    const prevDate = new Date(currentDate);
    prevDate.setDate(prevDate.getDate() - 1);

    const areDaysApart = Math.abs(date.getTime() - currentDate.getTime()) === (24 * 60 * 60 * 1000);

    // Check if we have at least mandatory progress
    const hasProgress = history[dateStr].missedTasks < (Object.keys(QUEST_CONFIG.categoryMap).length - 2);

    if (areDaysApart || prevDate.getTime() !== date.getTime()) {
      if (hasProgress) {
        streak++;
      } else {
        // Day without progress breaks streak
        break;
      }
    }

    currentDate = new Date(date);
  }

  return streak;
}

/**
 * Check for random events (for midnight rollover)
 * @param {object} userProfile - User's profile data
 * @param {object} history - Daily progress history
 * @returns {object} New random events and related data
 */
export function checkRandomEvents(userProfile, history) {
  const chance = calculateRandomEventChance(userProfile);
  const currentDate = new Date().toISOString().split('T')[0];

  // Prevent duplicate random events
  if (history[currentDate]?.randomEvents && history[currentDate].randomEvents.length > 0) {
    return { hasNewEvent: false, existingEvents: history[currentDate].randomEvents };
  }

  const event = generateRandomEvent(chance);

  if (event) {
    const todayKey = new Date().toISOString().split('T')[0];
    if (!history[todayKey]) {
      history[todayKey] = {
        date: todayKey,
        missedTasks: 0,
        randomEvents: []
      };
    }

    history[todayKey].randomEvents.push({
      uuid: `${todayKey}-${event.type}-${Date.now()}`,
      ...event,
      isCompleted: false
    });

    // Notify with sound
    AudioSystem.achievementUnlock();
    AudioSystem.uiClick();

    return {
      hasNewEvent: true,
      event: event,
      history: history
    };
  }

  return { hasNewEvent: false, history: history };
}

/**
 * Get quest list for display (all mandatory + side quests)
 * @param {object} userProfile - User's profile data
 * @returns {Array} List of all quests
 */
export function getAllQuests(userProfile) {
  const quests = [];

  userProfile.stats.forEach(stat => {
    const config = QUEST_CONFIG.categoryMap[stat.id];
    if (!config) return;

    // Mandatory quests
    config.mandatorySubStats.forEach(subStatId => {
      const subStat = stat.subStats.find(s => s.id === subStatId);
      if (subStat && subStat.tasks) {
        subStat.tasks.forEach(task => {
          quests.push({
            ...task,
            statId: stat.id,
            statName: config.name,
            isMandatory: true
          });
        });
      }
    });

    // Side quests from all sub-stats
    stat.subStats.forEach(subStat => {
      subStat.tasks.forEach(task => {
        quests.push({
          ...task,
          statId: stat.id,
          statName: config.name,
          isMandatory: false
        });
      });
    });
  });

  return quests;
}

/**
 * Check if quest is completed
 * @param {string} questId - Unique quest identifier
 * @returns {boolean} Completion status
 */
export function isQuestCompleted(questId) {
  // This would typically check state.storage
  // For now returning placeholder
  return false;
}

// Export
export default {
  QUEST_CONFIG,
  calculateQuestXP,
  calculateRandomEventChance,
  generateRandomEvent,
  processCompletedQuest,
  calculateStreak,
  checkRandomEvents,
  getAllQuests,
  isQuestCompleted
};
