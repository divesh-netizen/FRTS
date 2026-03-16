import { useMemo } from 'react';
import { useGridSettings } from '../../services/gridSettings';

const DEFAULTS = {
  zone_ft_to_px: 20,
  zone_grid_lines_ft: 2,
  grid_gap_px: 1
};

const safeNum = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && !Number.isNaN(n) ? n : fallback;
};

const AutoGridPopup = ({
  isOpen,
  onClose,
  onConfirm,
  autoGridArea,
  estimatedCount = 0,
  skippedCount = 0
}) => {
  // Get dynamic settings via hook (reactive to preference updates)
  const settings = useGridSettings?.() || {};

  const zone_ft_to_px = useMemo(
    () => safeNum(settings.zone_ft_to_px, DEFAULTS.zone_ft_to_px),
    [settings.zone_ft_to_px]
  );

  const zone_grid_lines_ft = useMemo(
    () => safeNum(settings.zone_grid_lines_ft, DEFAULTS.zone_grid_lines_ft),
    [settings.zone_grid_lines_ft]
  );

  const grid_gap_px = useMemo(
    () => safeNum(settings.grid_gap_px ?? settings.UI_AUTO_ZONE_GRID_GAP_PX, DEFAULTS.grid_gap_px),
    [settings.grid_gap_px, settings.UI_AUTO_ZONE_GRID_GAP_PX]
  );

  // hook may optionally expose precomputed GRID_SIZE_PX; prefer it when present
  const GRID_SIZE_PX = useMemo(
    () => (settings.GRID_SIZE_PX ? safeNum(settings.GRID_SIZE_PX, zone_ft_to_px * zone_grid_lines_ft) : zone_ft_to_px * zone_grid_lines_ft),
    [settings.GRID_SIZE_PX, zone_ft_to_px, zone_grid_lines_ft]
  );

  const gridSizePx = useMemo(() => Math.max(1, Math.round(GRID_SIZE_PX)), [GRID_SIZE_PX]);

  // compute inner cell (usable) size after applying gap
  const cellInnerPx = useMemo(() => Math.max(0, gridSizePx - Math.round(grid_gap_px)), [gridSizePx, grid_gap_px]);

  const areaInfo = useMemo(() => {
    if (!autoGridArea || autoGridArea.length < 3) return null;

    // Calculate bounding box
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of autoGridArea) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }

    // Protect against degenerate area
    if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) return null;

    const widthPx = Math.max(0, maxX - minX);
    const heightPx = Math.max(0, maxY - minY);
    const areaPx = widthPx * heightPx;

    // Convert to feet using scale (zone_ft_to_px px per 1 ft)
    const widthFt = Math.round((widthPx / zone_ft_to_px) * 10) / 10;
    const heightFt = Math.round((heightPx / zone_ft_to_px) * 10) / 10;
    const areaFt = Math.round((areaPx / (zone_ft_to_px * zone_ft_to_px)) * 10) / 10;

    return {
      widthPx: Math.round(widthPx),
      heightPx: Math.round(heightPx),
      areaPx: Math.round(areaPx),
      widthFt,
      heightFt,
      areaFt
    };
  }, [autoGridArea, zone_ft_to_px]);

  const gridInfo = useMemo(() => {
    if (!areaInfo) return null;

    const cellsX = Math.floor(areaInfo.widthPx / gridSizePx);
    const cellsY = Math.floor(areaInfo.heightPx / gridSizePx);
    const totalCells = Math.max(0, cellsX * cellsY);
    const usableCells = Number.isFinite(estimatedCount) ? Math.max(0, Math.floor(estimatedCount)) : 0;
    const skippedCells = Number.isFinite(skippedCount) ? Math.max(0, Math.floor(skippedCount)) : 0;
    const efficiency = totalCells > 0 ? Math.round((usableCells / totalCells) * 100) : 0;

    return {
      cellsX,
      cellsY,
      totalCells,
      usableCells,
      skippedCells,
      efficiency
    };
  }, [areaInfo, gridSizePx, estimatedCount, skippedCount]);

  if (!isOpen) return null;

  return (
    <div className="autogrid-popup-overlay" role="dialog" aria-modal="true">
      <div className="autogrid-popup">
        <div className="autogrid-popup-header">
          <div className="autogrid-header-content">
            <div className="autogrid-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="3" width="7" height="7" stroke="currentColor" strokeWidth="2" rx="1"/>
                <rect x="14" y="3" width="7" height="7" stroke="currentColor" strokeWidth="2" rx="1"/>
                <rect x="3" y="14" width="7" height="7" stroke="currentColor" strokeWidth="2" rx="1"/>
                <rect x="14" y="14" width="7" height="7" stroke="currentColor" strokeWidth="2" rx="1"/>
              </svg>
            </div>
            <div className="autogrid-header-text">
              <h3>AutoGrid Zone Creation</h3>
              <p>Automatically generate zones using grid pattern</p>
            </div>
          </div>
          <button
            className="autogrid-close-btn"
            onClick={onClose}
            aria-label="Close auto grid popup"
            type="button"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        <div className="autogrid-popup-content">
          {/* Grid Settings Section */}
          <div className="autogrid-section">
            <div className="autogrid-section-header">
              <div className="autogrid-section-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h4>Grid Configuration</h4>
            </div>
            <div className="autogrid-settings-grid">
              <div className="autogrid-setting-item">
                <span className="autogrid-setting-label">Cell Size</span>
                <span className="autogrid-setting-value">
                  {zone_grid_lines_ft} ft × {zone_grid_lines_ft} ft
                </span>
              </div>
              <div className="autogrid-setting-item">
                <span className="autogrid-setting-label">Scale</span>
                <span className="autogrid-setting-value">
                  {zone_ft_to_px} px = 1 ft
                </span>
              </div>
              <div className="autogrid-setting-item">
                <span className="autogrid-setting-label">Cell Size (px)</span>
                <span className="autogrid-setting-value">
                  {cellInnerPx} × {cellInnerPx} px (gap {Math.round(grid_gap_px)} px)
                </span>
              </div>
            </div>
          </div>

          {/* Selected Area Section */}
          {areaInfo && (
            <div className="autogrid-section">
              <div className="autogrid-section-header">
                <div className="autogrid-section-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="3" width="18" height="18" stroke="currentColor" strokeWidth="2" rx="2"/>
                    <path d="M9 9H15V15H9V9Z" stroke="currentColor" strokeWidth="2"/>
                  </svg>
                </div>
                <h4>Selected Area</h4>
              </div>
              <div className="autogrid-area-stats">
                <div className="autogrid-stat-row">
                  <div className="autogrid-stat">
                    <span className="autogrid-stat-label">Width</span>
                    <span className="autogrid-stat-value">
                      {areaInfo.widthFt} ft ({areaInfo.widthPx} px)
                    </span>
                  </div>
                  <div className="autogrid-stat">
                    <span className="autogrid-stat-label">Height</span>
                    <span className="autogrid-stat-value">
                      {areaInfo.heightFt} ft ({areaInfo.heightPx} px)
                    </span>
                  </div>
                </div>
                <div className="autogrid-stat-row">
                  <div className="autogrid-stat autogrid-stat-full">
                    <span className="autogrid-stat-label">Total Area</span>
                    <span className="autogrid-stat-value">
                      {areaInfo.areaFt} ft² ({areaInfo.areaPx.toLocaleString()} px²)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Grid Analysis Section */}
          {gridInfo && (
            <div className="autogrid-section">
              <div className="autogrid-section-header">
                <div className="autogrid-section-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M9 11H15V17H9V11Z" stroke="currentColor" strokeWidth="2"/>
                    <path d="M4 4H20V20H4V4Z" stroke="currentColor" strokeWidth="2"/>
                    <path d="M4 9H20M4 15H20M9 4V20M15 4V20" stroke="currentColor" strokeWidth="1"/>
                  </svg>
                </div>
                <h4>Grid Analysis</h4>
              </div>
              <div className="autogrid-analysis">
                <div className="autogrid-analysis-row">
                  <div className="autogrid-analysis-item">
                    <span className="autogrid-analysis-label">Grid Dimensions</span>
                    <span className="autogrid-analysis-value">
                      {gridInfo.cellsX} × {gridInfo.cellsY} cells
                    </span>
                  </div>
                  <div className="autogrid-analysis-item">
                    <span className="autogrid-analysis-label">Total Cells</span>
                    <span className="autogrid-analysis-value">
                      {gridInfo.totalCells}
                    </span>
                  </div>
                </div>
                <div className="autogrid-analysis-row">
                  <div className="autogrid-analysis-item">
                    <span className="autogrid-analysis-label">Usable Cells</span>
                    <span className="autogrid-analysis-value autogrid-highlight">
                      {gridInfo.usableCells}
                    </span>
                  </div>
                  <div className="autogrid-analysis-item">
                    <span className="autogrid-analysis-label">Overlapping Cells</span>
                    <span className="autogrid-analysis-value autogrid-warning">
                      {gridInfo.skippedCells}
                    </span>
                  </div>
                </div>
                <div className="autogrid-analysis-row">
                  <div className="autogrid-analysis-item">
                    <span className="autogrid-analysis-label">Efficiency</span>
                    <span className={`autogrid-analysis-value ${gridInfo.efficiency >= 80 ? 'autogrid-success' : gridInfo.efficiency >= 60 ? 'autogrid-warning' : 'autogrid-error'}`}>
                      {gridInfo.efficiency}%
                    </span>
                  </div>
                </div>
                {skippedCount > 0 && (
                  <div className="autogrid-warning" role="status" aria-live="polite">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M10.29 3.86L1.82 18A2 2 0 0 0 3.24 21H20.76A2 2 0 0 0 22.18 18L13.71 3.86A2 2 0 0 0 10.29 3.86Z" stroke="currentColor" strokeWidth="2"/>
                      <line x1="12" y1="9" x2="12" y2="13" stroke="currentColor" strokeWidth="2"/>
                      <circle cx="12" cy="17" r="1" fill="currentColor"/>
                    </svg>
                    <span>{skippedCount} {skippedCount === 1 ? 'cell' : 'cells'} skipped due to overlapping zones</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Summary Section */}
          <div className="autogrid-section autogrid-summary">
            <div className="autogrid-summary-content">
              <div className="autogrid-summary-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M9 12L11 14L15 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                </svg>
              </div>
              <div className="autogrid-summary-text">
                <h4>Ready to Create</h4>
                <p>
                  {estimatedCount > 0 
                    ? `${estimatedCount} zones will be created automatically`
                    : 'No zones can be created in the selected area'
                  }
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="autogrid-popup-footer">
          <button 
            className="autogrid-btn autogrid-btn-cancel"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button 
            className="autogrid-btn autogrid-btn-confirm"
            onClick={onConfirm}
            disabled={!gridInfo || gridInfo.usableCells === 0}
            type="button"
          >
            {gridInfo && gridInfo.usableCells > 0 
              ? `Create ${gridInfo.usableCells} Zones`
              : 'No Zones Available'
            }
          </button>
        </div>
      </div>
    </div>
  );
};

export default AutoGridPopup;
