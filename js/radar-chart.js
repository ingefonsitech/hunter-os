/* HUNTER-OS Radar Chart Engine
 * Native HTML5 Canvas 2D spider chart for 5-axis stats
 */

export class RadarChart {
  constructor(canvasId, canvasSize = 1000) {
    this.canvasId = canvasId;
    this.canvasSize = canvasSize;
    this.canvas = null;
    this.ctx = null;
    this.axes = [];
    this.dataPoints = [];
    this.subChartData = null;
    this.hoveredAxis = -1;
    this.isSubChart = false;
    this.clickCallback = null;
  }

  /**
   * Initialize the radar chart
   */
  init() {
    this.canvas = document.getElementById(this.canvasId);
    if (!this.canvas) {
      throw new Error(`Canvas element '${this.canvasId}' not found`);
    }

    this.ctx = this.canvas.getContext('2d');
    this.canvas.width = this.canvasSize;
    this.canvas.height = this.canvasSize;

    // Set responsive size
    this.updateResponsiveSize();

    // Add click listener for hit detection
    this.canvas.addEventListener('click', (e) => this.handleClick(e));
    this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
  }

  /**
   * Update canvas responsive size
   */
  updateResponsiveSize() {
    if (!this.canvas) return;

    const container = this.canvas.parentElement;
    const size = Math.min(container.clientWidth, 600);
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;
  }

  /**
   * Set radar chart data
   * @param {object} data - Radar chart data
   */
  setData(data) {
    this.dataPoints = data.map(value => {
      return Math.min(100, Math.max(0, value)); // Clamp to 0-100
    });

    if (this.isSubChart && this.dataPoints.length > 4) {
      this.dataPoints = this.dataPoints.slice(0, 4);
    }

    this.draw();
  }

  /**
   * Set sub-chart data
   * @param {object} subStatData - Sub-stat category data
   */
  setSubChartData(subStatData) {
    this.subChartData = subStatData;
    this.isSubChart = true;
    this.draw();
  }

  /**
   * Get data point at canvas coordinates
   * @param {number} x - Mouse X coordinate
   * @param {number} y - Mouse Y coordinate
   * @returns {number} Axis index or -1 if no hit
   */
  getAxisAtPosition(x, y) {
    const centerX = this.canvasSize / 2;
    const centerY = this.canvasSize / 2;
    const radius = this.isSubChart ? this.canvasSize * 0.15 : this.canvasSize * 0.35;

    const dx = x - centerX;
    const dy = y - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > radius + 20) return -1; // Too far from center

    const angle = Math.atan2(dy, dx);
    const normalizedAngle = angle < 0 ? angle + 2 * Math.PI : angle;
    const axisCount = this.dataPoints.length;
    const axisAngle = (2 * Math.PI) / axisCount;

    /* Axes are drawn starting at -90° (top): angle(i) = i * axisAngle - PI/2.
     * Shift the mouse angle by +PI/2 to match the drawing orientation,
     * then round (not floor) so the click maps to the NEAREST axis. */
    const shiftedAngle = (normalizedAngle + Math.PI / 2) % (2 * Math.PI);
    const axisIndex = Math.round(shiftedAngle / axisAngle) % axisCount;

    return axisIndex >= 0 && axisIndex < axisCount ? axisIndex : -1;
  }

  /**
   * Handle mouse move for hover effects
   * @param {MouseEvent} e - Mouse event
   */
  handleMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const oldHovered = this.hoveredAxis;
    this.hoveredAxis = this.getAxisAtPosition(x, y);

    if (oldHovered !== this.hoveredAxis) {
      this.draw();

      if (this.clickCallback) {
        this.canvas.style.cursor = this.hoveredAxis >= 0 ? 'pointer' : 'default';
      }
    }
  }

  /**
   * Handle click for hit detection
   * @param {MouseEvent} e - Mouse event
   */
  handleClick(e) {
    if (this.hoveredAxis >= 0 && this.clickCallback) {
      const axisData = this.getAxisData(this.hoveredAxis);

      if (axisData) {
        this.clickCallback({
          axisIndex: this.hoveredAxis,
          ...axisData
        });
      }
    }
  }

  /**
   * Get data for a specific axis
   * @param {number} axisIndex - Axis index
   * @returns {object} Axis data
   */
  getAxisData(axisIndex) {
    if (this.dataPoints.length <= axisIndex) return null;

    const statId = this.statIds?.[axisIndex];
    const statValue = this.dataPoints[axisIndex];

    return {
      statId,
      statValue,
      name: this.axisNames?.[axisIndex] || 'Unknown'
    };
  }

  /**
   * Set stat IDs and names for context
   * @param {Array} statIds - Array of stat IDs
   * @param {Array} axisNames - Array of axis names
   */
  setAxisMetadata(statIds, axisNames) {
    this.statIds = statIds;
    this.axisNames = axisNames;
  }

  /**
   * Draw the complete radar chart
   */
  draw() {
    if (!this.ctx || this.canvasSize === 0) return;

    this.ctx.clearRect(0, 0, this.canvasSize, this.canvasSize);

    const centerX = this.canvasSize / 2;
    const centerY = this.canvasSize / 2;

    if (this.isSubChart) {
      // Sub-chart: Draw centered smaller chart
      this.drawMultiAxisRadar(centerX, centerY, this.canvasSize * 0.15, false);
    } else {
      // Main chart: Draw 5-axis radar
      this.drawFiveAxisRadar(centerX, centerY);
    }
  }

  /**
   * Draw 5-axis radar chart
   * @param {number} centerX - Center X coordinate
   * @param {number} centerY - Center Y coordinate
   */
  drawFiveAxisRadar(centerX, centerY) {
    const radius = this.canvasSize * 0.35;
    const axes = 5;

    // Draw concentric polygons (levels)
    for (let level = 1; level <= 5; level++) {
      const levelRadius = (radius / 5) * level;
      this.drawPolygon(centerX, centerY, axes, levelRadius, 0.1, false);
    }

    // Draw axis lines and labels
    for (let i = 0; i < axes; i++) {
      const angle = (i / axes) * 2 * Math.PI - Math.PI / 2;
      const endX = centerX + Math.cos(angle) * radius;
      const endY = centerY + Math.sin(angle) * radius;

      // Draw axis line
      this.ctx.beginPath();
      this.ctx.moveTo(centerX, centerY);
      this.ctx.lineTo(endX, endY);
      this.ctx.strokeStyle = 'rgba(0, 210, 255, 0.2)';
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      // Get stat name
      const statName = this.axisNames?.[i] || `Axis ${i + 1}`;

      // Draw label
      this.ctx.font = 'bold 24px Rajdhani';
      this.ctx.fillStyle = '#00d2ff';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';

      const labelRadius = radius + 50;
      const labelX = centerX + Math.cos(angle) * labelRadius;
      const labelY = centerY + Math.sin(angle) * labelRadius;

      this.ctx.fillText(statName, labelX, labelY);
    }

    // Draw data polygon (radius matches the axis length so 100% touches the outer ring)
    if (this.dataPoints.length > 0) {
      this.drawDataPolygon(centerX, centerY, 4, 100, 0, radius);
    }
  }

  /**
   * Draw adaptive multi-axis radar (for sub-charts)
   * @param {number} centerX - Center X coordinate
   * @param {number} centerY - Center Y coordinate
   * @param {number} radius - Chart radius
   * @param {boolean} drawLabels - Whether to draw axis labels
   */
  drawMultiAxisRadar(centerX, centerY, radius, drawLabels = true) {
    const axes = this.dataPoints.length;
    const maxRadius = radius;

    // Draw concentric polygons (levels) - only 1-5 if sub-chart
    if (axes <= 6) {
      for (let level = 1; level <= 5; level++) {
        const levelRadius = (maxRadius / 5) * level;
        this.drawPolygon(centerX, centerY, axes, levelRadius, 0.1, false);
      }
    }

    // Draw axis lines and labels
    for (let i = 0; i < axes; i++) {
      const angle = (i / axes) * 2 * Math.PI - Math.PI / 2;
      const endX = centerX + Math.cos(angle) * maxRadius;
      const endY = centerY + Math.sin(angle) * maxRadius;

      // Draw axis line
      this.ctx.beginPath();
      this.ctx.moveTo(centerX, centerY);
      this.ctx.lineTo(endX, endY);
      this.ctx.strokeStyle = 'rgba(0, 210, 255, 0.3)';
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      // Draw label if needed
      if (drawLabels) {
        this.ctx.font = 'bold 12px Rajdhani';
        this.ctx.fillStyle = '#e0e6ed';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'bottom';

        const labelRadius = maxRadius + 20;
        const labelX = centerX + Math.cos(angle) * labelRadius;
        const labelY = centerY + Math.sin(angle) * labelRadius;
        this.ctx.fillText(`Axis ${i + 1}`, labelX, labelY);
      }
    }

    // Draw data polygon
    if (this.dataPoints.length > 0) {
      this.drawDataPolygon(centerX, centerY, 3, 100, 0, maxRadius);
    }
  }

  /**
   * Draw a polygon at specific radius
   * @param {number} centerX - Center X coordinate
   * @param {number} centerY - Center Y coordinate
   * @param {number} axes - Number of axes
   * @param {number} radius - Polygon radius
   * @param {number} fillColorOpacity - Fill opacity (0–1)
   * @param {boolean} isHovered - Whether axis is currently hovered
   */
  drawPolygon(centerX, centerY, axes, radius, fillColorOpacity = 0.1, isHovered = false) {
    this.ctx.beginPath();

    for (let i = 0; i < axes; i++) {
      const angle = (i / axes) * 2 * Math.PI - Math.PI / 2;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;

      if (i === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    }

    this.ctx.closePath();

    // Fill with neon glow effect
    this.ctx.fillStyle = `rgba(0, 210, 255, ${fillColorOpacity})`;
    this.ctx.fill();

    // Stroke with neon color
    this.ctx.strokeStyle = '#00d2ff';
    this.ctx.lineWidth = 1;
    this.ctx.stroke();
  }

  /**
   * Draw data polygon (filled area)
   * @param {number} centerX - Center X coordinate
   * @param {number} centerY - Center Y coordinate
   * @param {number} atLevel - Level of polygon
   * @param {number} value - Data point value (0–100)
   * @param {number} padding - Padding radius
   */
  drawDataPolygon(centerX, centerY, atLevel, value, padding = 0, dataRadius = null) {
    this.ctx.beginPath();

    const maxRadius = dataRadius !== null ? dataRadius : (400 + padding);
    const pointCount = this.dataPoints.length;

    // Draw polygon edges
    for (let i = 0; i < pointCount; i++) {
      const pointValue = this.dataPoints[i];
      const axisAngle = (i / pointCount) * 2 * Math.PI - Math.PI / 2;
      const radius = maxRadius * (pointValue / 100);

      const x = centerX + Math.cos(axisAngle) * radius;
      const y = centerY + Math.sin(axisAngle) * radius;

      if (i === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    }

    this.ctx.closePath();

    // Fill (opacity scales with average value)
    const avgValue = pointCount > 0
      ? this.dataPoints.reduce((sum, v) => sum + v, 0) / pointCount
      : 0;
    const fillOpacity = 0.2 + (avgValue / 100) * 0.3;
    this.ctx.fillStyle = `rgba(0, 210, 255, ${fillOpacity})`;
    this.ctx.fill();

    // Stroke with neon glow
    this.ctx.strokeStyle = '#00d2ff';
    this.ctx.lineWidth = 3;
    this.ctx.shadowColor = '#00d2ff';
    this.ctx.shadowBlur = 10;
    this.ctx.stroke();
    this.ctx.shadowBlur = 0;

    // Draw dots at each vertex (with hover highlight)
    for (let i = 0; i < pointCount; i++) {
      const pointValue = this.dataPoints[i];
      const axisAngle = (i / pointCount) * 2 * Math.PI - Math.PI / 2;
      const radius = maxRadius * (pointValue / 100);

      const x = centerX + Math.cos(axisAngle) * radius;
      const y = centerY + Math.sin(axisAngle) * radius;

      this.ctx.beginPath();
      this.ctx.arc(x, y, 6, 0, 2 * Math.PI);
      this.ctx.fillStyle = '#00d2ff';
      this.ctx.fill();

      // Hover effect on vertex
      if (this.hoveredAxis === i) {
        this.ctx.lineWidth = 3;
        this.ctx.strokeStyle = '#ffd700';
        this.ctx.stroke();
        this.ctx.lineWidth = 1;
        this.ctx.strokeStyle = '#00d2ff';
      }
    }
  }

  /**
   * Register click callback for axis hit detection
   * @param {function} callback - Click callback function
   */
  setClickCallback(callback) {
    this.clickCallback = callback;
  }

  // Export
  static createFromElement(canvasId, size = 1000) {
    const radarChart = new RadarChart(canvasId, size);
    radarChart.init();
    return radarChart;
  }
}

// Export default
export default RadarChart;
