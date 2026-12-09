/* HUNTER-OS Audio Notification System
 * Web Audio API synthesizer + Browser Notifications
 */

export const AudioSystem = {
  audioContext: null,

  /**
   * Initialize Web Audio Context (must be called on user interaction)
   */
  initAudioContext() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
    return this.audioContext;
  },

  /**
   * Play a synthesized notification sound
   * @param {number} frequency - Sound frequency in Hz
   * @param {number} duration - Duration in seconds
   * @param {string} type - Oscillator type ('sine', 'square', 'sawtooth', 'triangle')
   */
  playNotificationSound(frequency, duration = 0.3, type = 'sine') {
    try {
      if (!this.audioContext) {
        this.initAudioContext();
      }

      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();

      oscillator.type = type;
      oscillator.frequency.value = frequency;

      oscillator.connect(gainNode);
      gainNode.connect(this.audioContext.destination);

      // Fade out
      const currentTime = this.audioContext.currentTime;
      gainNode.gain.setValueAtTime(0.5, currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.00001,
        currentTime + duration
      );

      oscillator.start(currentTime);
      oscillator.stop(currentTime + duration);
    } catch (error) {
      console.error('Audio playback failed:', error);
    }
  },

  /**
   * Achievement unlock sound (chime)
   */
  achievementUnlock() {
    this.playNotificationSound(523.25, 0.4, 'sine');      // C5
    setTimeout(() => this.playNotificationSound(659.25, 0.4, 'sine'), 150); // E5
    setTimeout(() => this.playNotificationSound(783.99, 0.6, 'sine'), 300); // G5
  },

  /**
   * Quest complete sound (positive tone)
   */
  questComplete() {
    this.playNotificationSound(880, 0.3, 'sine'); // A5
    setTimeout(() => this.playNotificationSound(1108.73, 0.3, 'sine'), 150); // C#6
    setTimeout(() => this.playNotificationSound(1318.51, 0.5, 'sine'), 300); // E6
  },

  /**
   * Level up sound (ascending scale)
   */
  levelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((freq, index) => {
      setTimeout(() => {
        this.playNotificationSound(freq, 0.3, 'sine');
        this.playNotificationSound(freq * 1.5, 0.2, 'square');
      }, index * 120);
    });
  },

  /**
   * Rank up sound (grandiose flourish)
   */
  rankUp() {
    // Fanfare pattern
    [0, 0.2, 0.4].forEach((delay, index) => {
      setTimeout(() => this.playNotificationSound(440 + (index * 220), 0.5, 'sine'), delay * 1000);
    });
    setTimeout(() => {
      this.playNotificationSound(659.25, 0.4, 'sine');
      this.playNotificationSound(783.99, 0.4, 'sine');
      this.playNotificationSound(1046.50, 0.6, 'sine');
    }, 600);
  },

  /**
   * Alert sound (distinctive tone)
   */
  alert() {
    this.playNotificationSound(200, 0.15, 'square');
    setTimeout(() => this.playNotificationSound(200, 0.15, 'square'), 200);
    setTimeout(() => this.playNotificationSound(220, 0.3, 'square'), 400);
  },

  /**
   * UI click sound
   */
  uiClick() {
    this.playNotificationSound(600, 0.08, 'sine');
  },

  /**
   * Token sounds
   */
  coinSound() {
    this.playNotificationSound(987.77, 0.1, 'sine'); // B5
    setTimeout(() => this.playNotificationSound(1174.66, 0.1, 'sine'), 50); // D6
  },

  /**
   * Notification permission request
   */
  requestNotificationPermission() {
    if ('Notification' in window) {
      const permission = Notification.permission;
      if (permission === 'default') {
        Notification.requestPermission()
          .then(permission => {
            return permission;
          })
          .catch(error => {
            console.error('Notification permission request failed:', error);
            return null;
          });
        return 'default';
      } else {
        return permission;
      }
    }
    return null;
  },

  /**
   * Send browser notification
   * @param {string} title - Notification title
   * @param {string} body - Notification body text
   * @param {object} options - Additional notification options
   */
  sendBrowserNotification(title, body, options = {}) {
    if ('Notification' in window && Notification.permission === 'granted') {
      const notification = new Notification(title, {
        body,
        icon: '/assets/icons/launcher-icon.svg',
        badge: '/assets/icons/badge-icon.svg',
        tag: 'hunter-os-notification',
        requireInteraction: false,
        ...options
      });

      notification.addEventListener('click', () => {
        window.focus();
        notification.close();
      });

      return notification;
    }
    return null;
  },

  /**
   * Send achievement unlock notification
   */
  achievementNotification(achievementTitle, achievementIcon) {
    const notification = this.sendBrowserNotification(
      achievementTitle,
      achievementIcon ? '¡Logro desbloqueado!' : '¡Desbloqueaste un logro nuevo!'
    );
    if (notification) {
      this.achievementUnlock();
    }
  },

  /**
   * Send daily reminder notification
   * @param {string} message - Reminder message
   * @param {boolean} requireAudio - Should audio play
   */
  sendDailyReminder(message, requireAudio = true) {
    const notification = this.sendBrowserNotification(
      'HUNTER-OS - Recordatorio Diario',
      message,
      { requireInteraction: false }
    );

    if (requireAudio && Notification.permission === 'granted') {
      this.playNotificationSound(880, 0.3, 'sine');
    }

    return notification;
  },

  /**
   * Symbol dispatch (play sound based on string)
   * @param {string} symbol - Sound trigger symbol
   */
  symbolDispatch(symbol) {
    switch (symbol) {
      case 'achievement':
        this.achievementUnlock();
        break;
      case 'questComplete':
        this.questComplete();
        break;
      case 'levelUp':
        this.levelUp();
        break;
      case 'rankUp':
        this.rankUp();
        break;
      case 'alert':
        this.alert();
        break;
      case 'click':
        this.uiClick();
        break;
      case 'coin':
        this.coinSound();
        break;
      default:
        console.warn('Unknown sound symbol:', symbol);
    }
  }
};

// Export
export default AudioSystem;
