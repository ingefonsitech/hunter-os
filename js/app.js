/* HUNTER-OS Application Bootstrap
 * Main entry point, routing, and app initialization
 */

import { state } from './state.js';
import { AudioSystem } from './audio-notify.js';
import { RadarChart } from './radar-chart.js';
import { generateSubStats } from '../data/defaults.js';
import { calculateLevelProgress } from '../data/metadata.js';

(function() {
  'use strict';

  // Application state
  const appState = {
    currentView: 'dashboard',
    isModalOpen: false,
    initialized: false
  };

  /**
   * Initialize the application
   */
  function initApp() {
    try {
      console.log('HUNTER-OS initializing...');

      // Set up audio context on first user interaction
      setupAudioOnInteraction();

      // Initialize state
      if (!state.getState().initialized) {
        initializeDefaultState();
      }

      // Adjust state if no sub-stats exist
      ensureSubStatsExist();

      // Setup routing
      setupRouting();

      // Initialize default browser notifications
      setupNotifications();

      // Render initial view
      renderDashboard();

      // Enable auto-save
      state.setAutoSave(true);

      // Subscribe to state changes
      setupStateListeners();

      console.log('HUNTER-OS initialized successfully');
      appState.initialized = true;
    } catch (error) {
      console.error('Failed to initialize HUNTER-OS:', error);
      showErrorNotification('Initialization Error: ' + error.message);
    }
  }

  /**
   * Initialize default state
   */
  function initializeDefaultState() {
    const currentState = state.getState();
    const userProfile = currentState.userProfile;

    // Generate default tasks for each stat
    userProfile.stats.forEach(stat => {
      if (stat.subStats.length === 0) {
        stat.subStats = generateSubStats(stat.id);
      }
    });

    state.save();
  }

  /**
   * Ensure sub-stats exist for all stats
   */
  function ensureSubStatsExist() {
    const currentState = state.getState();

    currentState.userProfile.stats.forEach(stat => {
      if (!stat.subStats || stat.subStats.length === 0) {
        stat.subStats = generateSubStats(stat.id);
      }
    });

    state.save();
  }

  /**
   * Set up audio context on first user interaction
   */
  function setupAudioOnInteraction() {
    const setupAudio = () => {
      AudioSystem.initAudioContext();
      document.removeEventListener('click', setupAudio, true);
      document.removeEventListener('keydown', setupAudio, true);
    };

    document.addEventListener('click', setupAudio, true);
    document.addEventListener('keydown', setupAudio, true);
  }

  /**
   * Setup browser notifications
   */
  function setupNotifications() {
    const permission = AudioSystem.requestNotificationPermission();

    if (permission === 'default') {
      console.log('Notification permission requested');
    } else if (permission === 'granted') {
      console.log('Notification permission granted');
    }
  }

  /**
   * Setup routing for hash-based navigation
   */
  function setupRouting() {
    window.addEventListener('hashchange', handleRouteChange);
    handleRouteChange(); // Initial route
  }

  /**
   * Handle route changes
   */
  function handleRouteChange() {
    const hash = window.location.hash || '';

    switch (hash) {
      case '':
      case '#dashboard':
        renderDashboard();
        break;
      case '#achievements':
        renderAchievements();
        break;
      case '#settings':
        renderSettings();
        break;
      default:
        renderDashboard();
    }
  }

  /**
   * Setup state listeners for real-time updates
   */
  function setupStateListeners() {
    state.subscribe((event) => {
      switch (event.type) {
        case 'stateChange':
          // Update reactive UI elements
          updateTrackedElements();
          break;
        case 'midnightRollover':
          // Refresh the stale view and report the missed tasks
          if (appState.currentView === 'dashboard') {
            renderDashboard();
          } else {
            updateTrackedElements();
          }
          showMidnightRolloverNotification(event.payload);
          break;
        case 'stateClear':
        case 'stateRestored':
        case 'stateReset':
          // The profile changed underneath the UI: re-render from scratch
          if (event.type === 'stateRestored') {
            console.warn('HUNTER-OS: state restored from backup', event.payload);
          }
          renderDashboard();
          break;
        case 'stateCorrupted':
          // Stored data could not be read and no backup was available
          showErrorNotification('Los datos guardados estaban dañados. Se ha iniciado un perfil nuevo.');
          break;
        case 'stateRecovered':
          // Stored data was rebuilt from the snapshot backup
          console.warn('HUNTER-OS: state recovered from snapshot backup', event.payload);
          break;
      }
    });
  }

  /**
   * Update tracked DOM elements without full re-render
   */
  function updateTrackedElements() {
    const currentState = state.getState();

    // Update level and rank display
    const levelLevel = document.getElementById('levelLevel');
    const levelXp = document.getElementById('levelXp');
    const rankBadge = document.getElementById('rankBadge');

    if (levelLevel) {
      levelLevel.textContent = currentState.userProfile.level.toFixed(1);
    }
    if (levelXp) {
      levelXp.textContent = Math.floor(currentState.userProfile.xp);
    }
    if (rankBadge) {
      rankBadge.textContent = currentState.userProfile.rank;
    }

    // Update XP progress bar
    updateXPProgress(currentState);
  }

  /**
   * Update overall XP progress bar
   * @param {object} currentState - Current state
   */
  function updateXPProgress(currentState) {
    const rankMultiplier = calculateRankMultiplier(currentState.userProfile.rank);
    const xpForNextRank = calculateXpForNextLevel(currentState.userProfile.level, rankMultiplier);
    const xpInCurrentRank = (currentState.userProfile.xp % xpForNextRank) / xpForNextRank;

    const progressBar = document.getElementById('xpProgress');
    if (progressBar) {
      progressBar.style.width = `${xpInCurrentRank * 100}%`;
    }
  }

  /**
   * Calculate rank multiplier
   * @param {string} rank - Rank letter
   * @returns {number} Rank multiplier
   */
  function calculateRankMultiplier(rank) {
    const multipliers = {
      'E': 1.0,
      'D': 1.1,
      'C': 1.2,
      'B': 1.3,
      'A': 1.5,
      'S': 1.8
    };
    return multipliers[rank] || 1.0;
  }

  /**
   * Calculate XP needed for next level
   * @param {number} level - Current level
   * @param {number} multiplier - Rank multiplier
   * @returns {number} XP needed
   */
  function calculateXpForNextLevel(level, multiplier) {
    return Math.floor(100 * Math.pow(level, 0.3) * multiplier);
  }

  /**
   * Render dashboard view
   */
  function renderDashboard() {
    appState.currentView = 'dashboard';
    appState.isModalOpen = false;

    const app = document.getElementById('app');
    if (!app) return;

    const currentState = state.getState();
    const str = getStatValue(currentState, 'STR');
    const vit = getStatValue(currentState, 'VIT');
    const int = getStatValue(currentState, 'INT');
    const dis = getStatValue(currentState, 'DIS');
    const cha = getStatValue(currentState, 'CHA');

    app.innerHTML = `
      <header class="app-header">
        <div class="level-display">
          <div>
            <h1>HUNTER<span style="color: var(--accent-gold)">-OS</span></h1>
            <p class="level-badge">Nivel <span id="levelLevel">${currentState.userProfile.level.toFixed(1)}</span></p>
          </div>
          <div class="stat-icon">
            <span style="font-size: 2rem; color: var(--neon-blue);">⚔️</span>
          </div>
        </div>

        <div class="rank-display" id="rankBadge">${currentState.userProfile.rank}</div>
      </header>

      <section class="stats-grid main-radar-section">
        <div class="radar-container">
          <div class="radar-canvas-wrapper">
            <canvas id="radarChart" width="1000" height="1000"></canvas>
          </div>
        </div>
      </section>

      <section class="quests-section">
        <h2>Misiones del Día</h2>
        <div class="quest-list">
          ${renderQuests(currentState)}
        </div>
      </section>
    `;

    // Initialize radar chart with sub-chart modal click handler
    const radarChart = new RadarChart('radarChart', 1000);
    radarChart.init(); // Creates the 2D context (required before any draw)

    radarChart.setAxisMetadata(
      currentState.userProfile.stats.map(s => s.id),
      currentState.userProfile.stats.map(s => s.name)
    );

    radarChart.setData([
      str.value,
      vit.value,
      int.value,
      dis.value,
      cha.value
    ]);

    radarChart.setClickCallback(handleRadarClick);

    window.currentRadarChart = radarChart;
    window.addEventListener('resize', () => {
      radarChart.updateResponsiveSize();
      radarChart.draw();
    });

    // Ensure sub-chart modal handlers are attached
    attachSubChartModalHandlers();
  }

  /**
   * Get specific stat value
   * @param {object} state - State object
   * @param {string} statId - Stat ID
   * @returns {object} Stat object with value
   */
  function getStatValue(state, statId) {
    const stat = state.userProfile.stats.find(s => s.id === statId);
    return stat || { value: 0 };
  }

  /**
   * Handle radar chart click
   * @param {object} data - Click data
   */
  function handleRadarClick(data) {
    if (!data || !data.statId) return;

    const currentState = state.getState();
    const stat = currentState.userProfile.stats.find(s => s.id === data.statId);

    if (!stat) return;

    renderSubChartModal(stat, data.axisIndex);
  }

  /**
   * Render sub-chart modal
   * @param {object} stat - Sub-chart stat data
   * @param {number} axisIndex - Axis index
   */
  function renderSubChartModal(stat, axisIndex) {
    appState.isModalOpen = true;

    const app = document.getElementById('app');
    const subChartData = stat.subStats.map((subStat, index) => ({
      id: subStat.id,
      name: subStat.name,
      value: subStat.value,
      xp: subStat.xp,
      tasks: subStat.tasks.map(t => ({
        ...t,
        completedAt: t.completedAt || null
      }))
    }));

    app.innerHTML = `
      <div class="modal-overlay active">
        <div class="modal-content sub-chart-container">
          <div class="sub-chart-header">
            <div class="sub-chart-title">${stat.name} - ${getAxisName(axisIndex)}</div>
            <button class="modal-close" aria-label="Close modal">&times;</button>
          </div>

          <div class="stat-info-card">
            <div class="stat-icon">
              ${stat.icon || getStatIcon(stat.id)}
            </div>
            <div class="stat-details">
              <h3>${stat.name}</h3>
              <p class="current-level">Nivel ${stat.value.toFixed(1)}</p>
              <div class="xp-summary">
                <div class="xp-stat">
                  <span class="xp-stat-value">${Math.floor(stat.xp)}</span>
                  <span class="xp-stat-label">XP esta sesión</span>
                </div>
              </div>
              ${renderLevelProgress(stat.value)}
            </div>
          </div>

          <div class="radar-canvas-wrapper sub-chart-canvas">
            <canvas id="subRadar"></canvas>
          </div>

          ${renderSubChartCategories(subChartData)}
        </div>
      </div>
    `;

    // Set sub-chart data
    const subChart = new RadarChart('subRadar', 400);
    subChart.init(); // Creates the 2D context (required before any draw)
    subChart.setData(subChartData.map(c => c.value));
    subChart.setAxisMetadata(
      subChartData.map(c => c.id),
      subChartData.map(c => c.name)
    );
    subChart.setClickCallback(handleSubChartClick);

    window.currentRadarChart = subChart;

    // Attach close modal handler
    const closeBtn = document.querySelector('.modal-close');
    closeBtn.addEventListener('click', closeModal);
    document.querySelector('.modal-overlay').addEventListener('click', handleOverlayClick);
  }

  /**
   * Get axis name
   * @param {number} index - Axis index
   * @returns {string} Axis name
   */
  function getAxisName(index) {
    const stats = state.getState().userProfile.stats;
    return stats[index]?.name || `Sub-stat ${index + 1}`;
  }

  /**
   * Get stat icon inline SVG
   * @param {string} statId - Stat ID
   * @returns {string} SVG icon
   */
  function getStatIcon(statId) {
    const icons = {
      STR: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
      VIT: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
      INT: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6C7.8 12.16 7 10.63 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z"/></svg>',
      DIS: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>',
      CHA: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 22C17.52 22 22 17.52 22 12S17.52 2 12 2 2 6.48 2 12s4.48 10 10 10zm0-18c4.41 0 8 3.59 8 8h-16c0-4.41 3.59-8 8-8zm0 14c-3.87 0-7-3.13-7-7h14c0 3.87-3.13 7-7 7z"/></svg>'
    };
    return icons[statId] || icons.STR;
  }

  /**
   * Render level progress bar
   * @param {number} level - Level value
   * @returns {string} HTML for progress bar
   */
  function renderLevelProgress(level) {
    const maxLevel = 100;
    const progress = (level / maxLevel) * 100;
    const currentSegment = Math.floor(level / 10) + 1;
    const segmentProgress = ((level % 10) / 10) * 100;

    return `
      <div class="level-progress-container">
        <div class="level-progress-label">
          <span>Nivel ${level.toFixed(1)} / ${maxLevel}</span>
          <span>${currentSegment}/10 segmentos</span>
        </div>
        <div class="level-progress-bar">
          <div class="level-progress-fill" style="width: ${progress}%">
            <div class="level-progress-fill" style="width: ${segmentProgress}%"></div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render sub-chart categories
   * @param {Array} subChartData - Sub-chart data
   * @returns {string} HTML for categories
   */
  function renderSubChartCategories(subChartData) {
    return `
      <div class="sub-chart-categories">
        ${subChartData.map((category, index) => `
          <div class="sub-chart-card">
            <h3 class="card-title" style="font-size: 1.2rem; padding: 0.5rem 0;">
              ${category.name}
            </h3>
            <div class="level-display" style="justify-content: flex-start; gap: 1rem;">
              <div>
                <span class="stat-value">${category.value < 100 ? category.value.toFixed(1) : 100}</span>
                <span style="font-size: 0.85rem; color: var(--text-muted); margin-left: 0.5rem;">/ 100</span>
              </div>
            </div>
            <div class="progress-bar">
              <div class="progress-bar-fill" style="width: ${category.value}%"></div>
            </div>
            <p class="level-label" style="margin-top: 0.5rem; font-size: 0.85rem;">
              ${Math.floor(category.xp)} XP esta sesión
            </p>
          </div>
        `).join('')}
      </div>
    `;
  }

  /**
   * Render quests for daily view
   * @param {object} state - Current state
   * @returns {string} HTML for quest list
   */
  function renderQuests(state) {
    let questsHTML = '';

    state.userProfile.stats.forEach(stat => {
      stat.subStats.forEach(subStat => {
        subStat.tasks.forEach(task => {
          questsHTML += `
            <div class="quest-item completed" data-quest-id="${task.id}" data-stats-id="${stat.id}" data-completed="${task.completed}" data-type="${task.type}">
              <div class="quest-title">${task.title}</div>
              <p class="task-description">${task.description || 'Completa esta tarea diariamente'}</p>
              <div class="quest-meta">
                <span class="badge ${task.type === 'mandatory' ? 'badge-mandatory' : 'badge-side'}">
                  ${task.type === 'mandatory' ? 'Misión Obligatoria' : 'Misión Secundaria'}
                </span>
                <span class="xp-badge" style="color: var(--accent-gold);">
                  +${task.xp} XP
                </span>
              </div>
            </div>
          `;
        });
      });
    });

    return questsHTML || '<p style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay tareas configuradas. Agrega tareas en la configuración del sistema.</p>';
  }

  /**
   * Handle sub-chart click
   * @param {object} data - Click data
   */
  function handleSubChartClick(data) {
    // For now, just show all tasks
    const currentState = state.getState();
    const statId = data.statId;
    const stat = currentState.userProfile.stats.find(s => s.id === statId);

    if (!stat) return;

    // For sub-stats inside modal, show individual tasks
    if (appState.isModalOpen) {
      renderTaskModal(stat);
    }
  }

  /**
   * Render task detail modal
   * @param {object} stat - Stat object
   */
  function renderTaskModal(stat) {
    const app = document.getElementById('app');

    app.innerHTML = `
      <div class="modal-overlay active">
        <div class="modal-content">
          <div class="modal-header">
            <h3 style="color: var(--neon-blue);">Detalles: ${stat.name}</h3>
            <button class="modal-close" aria-label="Close modal">&times;</button>
          </div>

          <div style="max-height: 60vh; overflow-y: auto;">
            ${renderDetailedTaskList(stat)}
          </div>
        </div>
      </div>
    `;

    // Attach close modal handler
    document.querySelector('.modal-close').addEventListener('click', closeModal);
  }

  /**
   * Render detailed task list
   * @param {object} stat - Stat object
   * @returns {string} HTML for detailed task list
   */
  function renderDetailedTaskList(stat) {
    let tasksHTML = '';

    stat.subStats.forEach(subStat => {
      tasksHTML += `
        <div style="margin-bottom: 1.5rem;">
          <h4 style="color: var(--text-primary); margin-bottom: 1rem; padding: 0.5rem; background: var(--bg-secondary); border-radius: 8px;">
            ${subStat.name}
          </h4>
          ${subStat.tasks.map(task => `
            <div class="quest-item ${task.completed ? 'completed' : ''}" data-quest-id="${task.id}">
              <div class="quest-title" style="color: ${task.completed ? 'var(--text-muted)' : 'var(--text-primary)'};">
                ${task.completed ? '✓ ' : ''}${task.title}
              </div>
              <div class="task-meta">
                <span class="badge ${task.type === 'mandatory' ? 'badge-mandatory' : 'badge-side'}">
                  ${task.type === 'mandatory' ? 'Misión Obligatoria' : 'Misión Secundaria'}
                </span>
                <span class="xp-badge">${task.xp} XP</span>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    });

    return tasksHTML;
  }

  /**
   * Attach modal close handlers
   */
  function attachSubChartModalHandlers() {
    // Handlers are attached inline in renderSubChartModal
  }

  /**
   * Close modal
   */
  function closeModal() {
    appState.isModalOpen = false;
    renderDashboard();
  }

  /**
   * Handle overlay click
   * @param {MouseEvent} e - Click event
   */
  function handleOverlayClick(e) {
    if (e.target.classList.contains('modal-overlay')) {
      closeModal();
    }
  }

  /**
   * Show midnight rollover notification
   * @param {object} payload - Rollover report from state.js
   */
  function showMidnightRolloverNotification(payload) {
    const report = payload || {};
    const missedCount = Array.isArray(report.missedMandatory) ? report.missedMandatory.length : 0;
    const penaltyXP = Math.round(Number(report.penaltyXP) || 0);
    const dayCount = Array.isArray(report.days) ? report.days.length : 1;

    // Nothing was missed: no need to interrupt the hunter
    if (missedCount === 0 && penaltyXP === 0) {
      console.log('HUNTER-OS: new day started with no missed mandatory quests');
      return;
    }

    const dayLabel = dayCount > 1 ? ` en ${dayCount} días` : '';
    const body = `Nuevo día: ${missedCount} misión(es) obligatoria(s) sin completar${dayLabel} · -${penaltyXP} XP. ¡Continúa, cazador!`;

    const notification = AudioSystem.sendBrowserNotification(
      'HUNTER-OS - Nuevo Día',
      body,
      { requireInteraction: false }
    );

    if (notification) {
      AudioSystem.alert();
    }
  }

  /**
   * Show error notification
   * @param {string} message - Error message
   */
  function showErrorNotification(message) {
    const toast = document.createElement('div');
    toast.className = 'toast notification error';
    toast.textContent = message;
    toast.style.position = 'fixed';
    toast.style.top = '1rem';
    toast.style.right = '1rem';
    toast.style.zIndex = '9999';
    toast.style.background = 'linear-gradient(135deg, #cc2a4a, #ff3b5c)';
    toast.style.color = '#ffffff';
    toast.style.padding = '1rem 1.5rem';
    toast.style.borderRadius = '8px';
    toast.style.boxShadow = '0 4px 12px rgba(255, 59, 92, 0.4)';
    toast.style.border = '1px solid rgba(255, 59, 92, 0.5)';

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('show');
    }, 100);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 5000);
  }

  // Start the app when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
