/* HUNTER-OS System Sounds
 * Synthesized sound effects and audio presets
 */

import { AudioSystem } from '../js/audio-notify.js';

/**
 * System sound presets
 * Pre-configured audio sequences for various game events
 */
const SoundPresets = {
  achievementUnlock: {
    description: 'Achievement unlock sound',
    callback: () => AudioSystem.achievementUnlock(),
    volume: 1.0
  },

  questComplete: {
    description: 'Quest completion sound',
    callback: () => AudioSystem.questComplete(),
    volume: 1.0
  },

  levelUp: {
    description: 'Level up sound',
    callback: () => AudioSystem.levelUp(),
    volume: 1.0
  },

  rankUp: {
    description: 'Rank up sound',
    callback: () => AudioSystem.rankUp(),
    volume: 1.0
  },

  alert: {
    description: 'Alert/Warning sound',
    callback: () => AudioSystem.alert(),
    volume: 0.8
  },

  uiClick: {
    description: 'UI click sound',
    callback: () => AudioSystem.uiClick(),
    volume: 0.6
  },

  notification: {
    description: 'System notification sound',
    callback: () => AudioSystem.sendBrowserNotification(
      'HUNTER-OS - Notificación',
      'Un sonido de notificación está configurado en el sistema.',
      { requireInteraction: false }
    ),
    volume: 1.0
  },

  coinSound: {
    description: 'Coin collection sound',
    callback: () => AudioSystem.coinSound(),
    volume: 0.8
  },

  ambientBackground: {
    description: 'Ambient background music (placeholder)',
    callback: () => {
      console.warn('Ambient background not implemented for MVP');
      // Would include continuous oscillator simulation background
    },
    volume: 0.3,
    isContinuous: true
  },

  emergencyDungeonStart: {
    description: 'Emergency dungeon start sound',
    callback: () => {
      AudioSystem.playNotificationSound(200, 0.2, 'sawtooth');
      setTimeout(() => AudioSystem.playNotificationSound(150, 0.3, 'square'), 200);
    },
    volume: 0.9
  }
};

/**
 * Sound control interface
 */
const SoundControl = {
  /**
   * Play a specific sound preset
   * @param {string} presetName - Preset name (e.g., 'achievementUnlock')
   * @param {number} volume - Optional volume override (0.0-1.0)
   */
  playPreset(presetName, volume) {
    const preset = SoundPresets[presetName];
    if (!preset) {
      console.warn(`Sound preset '${presetName}' not found`);
      return;
    }

    // Initialize audio context if not already done
    AudioSystem.initAudioContext();

    if (preset.isContinuous) {
      console.warn(`Preset '${presetName}' is continuous and requires manual implementation`);
      return;
    }

    preset.callback();
  },

  /**
   * Play sound by symbol
   * @param {string} symbol - Sound symbol (e.g., 'achievement', 'click')
   */
  play(symbol) {
    AudioSystem.symbolDispatch(symbol);
  },

  /**
   * Set master volume
   * @param {number} volume - Volume level (0.0-1.0)
   */
  setMasterVolume(volume) {
    this.masterVolume = Math.max(0.0, Math.min(1.0, volume));
  },

  /**
   * Toggle mute state
   * @returns {boolean} New mute state
   */
  toggleMute() {
    this.muted = this.muted || false;
    this.muted = !this.muted;
    return this.muted;
  },

  /**
   * Set muted state
   * @param {boolean} muted - Mute state
   */
  setMuted(muted) {
    this.muted = muted;
  },

  /**
   * Get current mute state
   * @returns {boolean} Mute state
   */
  isMuted() {
    return this.muted || false;
  },

  /**
   * Get current master volume
   * @returns {number} Master volume
   */
  getMasterVolume() {
    return this.masterVolume || 1.0;
  },

  /**
   * Play generic notification sound
   * @param {string} title - Notification title
   * @param {string} body - Notification body
   * @param {string} soundType - Sound type (notification, achievement, quest)
   */
  playNotification(title, body, soundType = 'notification') {
    const icons = {
      achievement: '🏆',
      quest: '✅',
      warning: '⚠️',
      notification: '🔔'
    };

    const icon = icons[soundType] || icons.notification;

    AudioSystem.sendBrowserNotification(
      title,
      body,
      { ...Notification },
      icon
    );

    AudioSystem.uiClick();
  },

  /**
   * Emit sound event (global sound dispatch)
   * @param {string} eventName - Event name
   * @param {object} eventData - Event data
   */
  emit(eventName, eventData) {
    // Dispatch to window event system
    window.dispatchEvent(new CustomEvent('hunter-os:audio:play', {
      detail: {
        eventName,
        eventData
      }
    }));

    // Play corresponding sound preset
    const presets = {
      'achievement': 'achievementUnlock',
      'level-up': 'levelUp',
      'rank-up': 'rankUp',
      'quest-complete': 'questComplete',
      'alert': 'alert',
      'click': 'uiClick'
    };

    const preset = presets[eventName];
    if (preset) {
      this.playPreset(preset, eventData?.volume || 1.0);
    }
  }
};

/**
 * Audio configuration storage
 */
const AudioSettings = {
  masterVolume: 1.0,
  soundEffects: true,
  notifications: true,
  dialogSounds: true,
  ambience: false,
  lastVolumeChange: Date.now(),
  enabledPresetSymbols: ['achievement', 'level-up', 'rank-up', 'quest-complete', 'alert', 'click', 'coin']
};

/**
 * Save audio settings to localStorage
 */
function saveSettings() {
  try {
    localStorage.setItem('hunter-os-audio-settings', JSON.stringify(AudioSettings));
  } catch (error) {
    console.error('Failed to save audio settings:', error);
  }
}

/**
 * Load audio settings from localStorage
 */
function loadSettings() {
  try {
    const loaded = localStorage.getItem('hunter-os-audio-settings');
    if (loaded) {
      const parsed = JSON.parse(loaded);
      Object.assign(AudioSettings, parsed);
    }
  } catch (error) {
    console.error('Failed to load audio settings:', error);
  }
}

/**
 * Initialize audio system
 * Sets up default audio settings on app launch
 */
export function initAudioSystem() {
  loadSettings();
  AudioSystem.initAudioContext();
  SoundControl.setMasterVolume(AudioSettings.masterVolume);
  console.log('HUNTER-OS audio system initialized');
}

/**
 * Update audio settings
 * @param {object} updates - Settings updates
 */
export function updateAudioSettings(updates) {
  Object.assign(AudioSettings, updates);
  saveSettings();

  // Apply volume changes immediately
  if (updates.masterVolume !== undefined) {
    SoundControl.setMasterVolume(updates.masterVolume);
  }
}

/**
 * Get current audio settings
 * @returns {object} Current audio settings
 */
export function getAudioSettings() {
  return { ...AudioSettings };
}

/**
 * Daily audio configuration checkpoint
 * Called after each new day or at configured intervals
 */
export function checkpointAudioConfig() {
  const checkpoint = new Date().toISOString();
  localStorage.setItem('hunter-os-audio-checkpoint', checkpoint);
  return checkpoint;
}

// Export: only the const declarations here; functions are exported
// individually via `export function` above (avoids duplicate exports).
export {
  SoundPresets,
  SoundControl,
  AudioSettings
};

export default SoundControl;
