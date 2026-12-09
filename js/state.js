/* HUNTER-OS State Management
 * Reactive state with localStorage persistence and auto-save
 */

/* Local map of mandatory sub-stats per main stat.
 * Kept here (instead of importing quests.js) to avoid a module cycle
 * and keep state.js as the lowest-level dependency.
 */
const MANDATORY_SUBSTATS = {
  STR: ['pushups', 'physicalFitness'],
  VIT: ['hydration', 'sleep'],
  INT: ['reading', 'englishPractice'],
  DIS: ['deepWork', 'readingJournal'],
  CHA: ['familyTime', 'social']
};

class StateManager {
  constructor() {
    this.state = this.getDefaultState();
    this.listeners = new Set();
    this.saveInterval = null;
    this.saveEnabled = true;
    this.autoSaveInterval = 30000; // 30 seconds
    this.lastSavedDate = null;
  }

  /**
   * Get default application state
   * @returns {object} Default state structure
   */
  getDefaultState() {
    return {
      lastSavedDate: new Date().toISOString().split('T')[0],
      userProfile: {
        level: 1,
        rank: 'E',
        xp: 0,
        stats: [
          {
            id: 'STR',
            name: 'fuerza',
            category: 'fisica',
            value: 1,
            xp: 0,
            subStats: []
          },
          {
            id: 'VIT',
            name: 'vitalidad',
            category: 'salud',
            value: 1,
            xp: 0,
            subStats: []
          },
          {
            id: 'INT',
            name: 'inteligencia',
            category: 'mental',
            value: 1,
            xp: 0,
            subStats: []
          },
          {
            id: 'DIS',
            name: 'disciplina',
            category: 'productividad',
            value: 1,
            xp: 0,
            subStats: []
          },
          {
            id: 'CHA',
            name: 'carisma',
            category: 'social',
            value: 1,
            xp: 0,
            subStats: []
          }
        ]
      },
      quests: [],
      history: {},
      achievements: []
    };
  }

  /**
   * Initialize state from localStorage
   */
  load() {
    try {
      const stored = localStorage.getItem('hunter-os');
      if (stored) {
        const parsed = JSON.parse(stored);
        this.state = { ...this.getDefaultState(), ...parsed };

        // Check midnight rollover
        this.checkMidnightRollover(this.state.lastSavedDate);

        this.lastSavedDate = this.state.lastSavedDate;
      }
    } catch (error) {
      console.error('Failed to load state from localStorage:', error);
    }
  }

  /**
   * Save state to localStorage
   * @returns {boolean} Success status
   */
  save() {
    if (!this.saveEnabled) return false;

    try {
      this.state.lastSavedDate = new Date().toISOString().split('T')[0];
      localStorage.setItem('hunter-os', JSON.stringify(this.state));
      this.lastSavedDate = this.state.lastSavedDate;
      return true;
    } catch (error) {
      console.error('Failed to save state to localStorage:', error);
      return false;
    }
  }

  /**
   * Set state value with reactive update
   * @param {string} key - Path to state value (dot notation supported)
   * @param {any} value - New value
   */
  set(key, value) {
    const keys = key.split('.');
    let target = this.state;

    for (let i = 0; i < keys.length - 1; i++) {
      if (target[keys[i]] === undefined) {
        target[keys[i]] = {};
      }
      target = target[keys[i]];
    }

    const lastKey = keys[keys.length - 1];

    if (target[lastKey] !== value) {
      target[lastKey] = value;

      // Save and notify listeners
      this.save();

      // Dispatch change event
      this.dispatchEvent({
        type: 'stateChange',
        key: key,
        value: value,
        state: this.state
      });
    }
  }

  /**
   * Get state value
   * @param {string} key - Path to state value (dot notation supported)
   * @param {any} defaultValue - Default value if key not found
   * @returns {any} State value
   */
  get(key, defaultValue = null) {
    const keys = key.split('.');
    let target = this.state;

    for (const key of keys) {
      if (target === undefined || target === null) {
        return defaultValue;
      }
      target = target[key];
    }

    return target !== undefined ? target : defaultValue;
  }

  /**
   * Subscribe to state changes
   * @param {function} listener - Change listener callback function
   * @returns {function} Unsubscribe function
   */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Dispatch custom event to listeners
   * @param {object} event - Event object with type and payload
   */
  dispatchEvent(event) {
    this.listeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error('Error in state listener:', error);
      }
    });
  }

  /**
   * Broadcast custom event globally
   * @param {string} type - Event type
   * @param {object} payload - Event payload
   */
  broadcast(type, payload) {
    // Dispatch to state listeners
    this.dispatchEvent({
      type: type,
      payload: payload
    });

    // Dispatch window event for global handlers
    window.dispatchEvent(new CustomEvent(`hunter-os:${type}`, { detail: payload }));
  }

  /**
   * Enable or disable auto-save
   * @param {boolean} enabled - Auto-save state
   */
  setAutoSave(enabled) {
    this.saveEnabled = enabled;

    if (this.saveInterval) {
      clearInterval(this.saveInterval);
      this.saveInterval = null;
    }

    if (enabled) {
      const save = () => this.save();
      save(); // Immediate save
      this.saveInterval = setInterval(save, this.autoSaveInterval);
    }
  }

  /**
   * Toggle auto-save on/off
   */
  toggleAutoSave() {
    this.setAutoSave(!this.saveEnabled);
  }

  /**
   * Check for midnight rollover (new day)
   * @param {string} lastSavedDate - Last saved date string
   */
  checkMidnightRollover(lastSavedDate) {
    if (!lastSavedDate) return;

    const currentDate = new Date().toISOString().split('T')[0];
    const lastDateObj = new Date(lastSavedDate);
    const currentObj = new Date(currentDate);

    if (currentObj > lastDateObj) {
      this.applyMidnightRollover();
    }
  }

  /**
   * Apply XP penalties and level reductions for missed mandatory quests
   */
  applyMidnightRollover() {
    const todayKey = new Date().toISOString().split('T')[0];
    const lastKey = new Date(this.state.lastSavedDate).toISOString().split('T')[0];
    const missedMandatory = [];

    // Get mandatory quests from history
    const history = this.state.history;

    if (history[lastKey]) {
      history[lastKey].missedMandatory = [];

      // Calculate XP penalty (sum of all mandatory quest XP)
      const penaltyXP = this.calculateMandatoryXPPenalty();

      // Apply XP penalty
      if (penaltyXP > 0) {
        this.state.userProfile.xp = Math.max(0, this.state.userProfile.xp - penaltyXP);
        missedMandatory.push(`- ${penaltyXP} XP`);
      }

      // Reduce level for missed mandatory stats
      this.state.userProfile.stats.forEach(stat => {
        const mandatorySubStatIds = MANDATORY_SUBSTATS[stat.id];
        if (Array.isArray(mandatorySubStatIds)) {
          mandatorySubStatIds.forEach(subStatId => {
            // If sub-stat not started, reduce stat level by 1
            const subStat = stat.subStats.find(s => s.id === subStatId);
            if (subStat && subStat.tasks.length === 0) {
              stat.value = Math.max(0, stat.value - 1);
              missedMandatory.push(`${stat.name}`);
            }
          });
        }
      });

      // Log missed count
      history[lastKey].missedMandatory = missedMandatory;
      history[`missed_${lastKey}`] = { date: lastKey, count: missedMandatory.length };

      // Update history if it doesn't exist for today
      if (!history[todayKey]) {
        history[todayKey] = {
          date: todayKey,
          missedTasks: 0
        };
      }

      this.broadcast('midnightRollover', {
        missedMandatory: missedMandatory,
        penaltyXP: penaltyXP
      });

      // Save updated state
      this.save();
    }
  }

  /**
   * Calculate XP penalty for missed mandatory quests
   * @returns {number} Penalty XP
   */
  calculateMandatoryXPPenalty() {
    let penalty = 0;

    this.state.userProfile.stats.forEach(stat => {
      const mandatorySubStatIds = MANDATORY_SUBSTATS[stat.id];
      if (!Array.isArray(mandatorySubStatIds)) return;

      const statXPMultiplier = 5; // Default XP weight per mandatory sub-stat

      mandatorySubStatIds.forEach(subStatId => {
        // Check if any mandatory task is not completed
        const subStat = stat.subStats.find(s => s.id === subStatId);
        if (subStat && subStat.tasks) {
          const hasUncompletedMandatory = subStat.tasks.some(t =>
            t.type === 'mandatory' && !t.completed
          );

          if (hasUncompletedMandatory) {
            penalty += statXPMultiplier * 2;
          }
        }
      });
    });

    return penalty;
  }

  /**
   * Get complete state
   * @returns {object} Complete application state
   */
  getState() {
    return this.state;
  }

  /**
   * Reset state to default
   */
  reset() {
    this.state = this.getDefaultState();
    this.save();
    this.broadcast('stateReset', {});
  }

  /**
   * Clear all stored data
   */
  clear() {
    localStorage.removeItem('hunter-os');
    localStorage.removeItem('hunter-os-backup-v1');
    this.state = this.getDefaultState();
    this.broadcast('stateClear', {});
  }

  /**
   * Backup current state
   */
  backup() {
    try {
      const backupState = JSON.stringify(this.state);
      localStorage.setItem('hunter-os-backup-v1', backupState);

      this.broadcast('stateBackup', {
        timestamp: new Date().toISOString(),
        state: this.state
      });

      return true;
    } catch (error) {
      console.error('Backup failed:', error);
      return false;
    }
  }

  /**
   * Get last saved date
   * @returns {string} Formatted date string
   */
  getLastSavedDate() {
    if (!this.lastSavedDate) {
      this.lastSavedDate = new Date().toISOString().split('T')[0];
    }
    return this.lastSavedDate;
  }
}

// Create singleton instance
const state = new StateManager();

// Initialize from localStorage on module load
state.load();

// Export for use in other modules
export default state;
export { state };
