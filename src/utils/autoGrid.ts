import { doPolygonsOverlap } from './geometry';

// Extract bounding box from a polygon
const getBoundsFromPolygon = (polygon) => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const [x, y] of polygon) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  return { minX, minY, maxX, maxY };
};

// Round polygon coordinates at persistence boundary
const roundPolygon = (polygon) =>
  polygon.map(([x, y]) => [Math.round(x), Math.round(y)]);

/**
 * Generate grid-based zone polygons inside a selected area.
 *
 * @param {number[][]} areaPolygon
 * @param {Array<{ id: number, geometry: number[][] }>} existingZones
 * @param {{ zone_ft_to_px: number, zone_grid_lines_ft: number, grid_gap_px: number }} gridSettings
 *
 * @returns {{ zones: number[][][], skipped: number }}
 */
export const generateAutoGridZones = (
  areaPolygon,
  existingZones = [],
  gridSettings
) => {
  if (
    !Array.isArray(areaPolygon) ||
    areaPolygon.length < 3 ||
    !gridSettings
  ) {
    return { zones: [], skipped: 0 };
  }

  const {
    zone_ft_to_px,
    zone_grid_lines_ft,
    grid_gap_px
  } = gridSettings;

  const gridSizePx = zone_ft_to_px * zone_grid_lines_ft;

  if (!gridSizePx || gridSizePx <= 0) {
    return { zones: [], skipped: 0 };
  }

  const { minX, minY, maxX, maxY } =
    getBoundsFromPolygon(areaPolygon);

  const startX = Math.ceil(minX / gridSizePx) * gridSizePx;
  const startY = Math.ceil(minY / gridSizePx) * gridSizePx;
  const endX = Math.floor(maxX / gridSizePx) * gridSizePx;
  const endY = Math.floor(maxY / gridSizePx) * gridSizePx;

  const usableWidth = endX - startX;
  const usableHeight = endY - startY;

  if (usableWidth <= 0 || usableHeight <= 0) {
    return { zones: [], skipped: 0 };
  }

  const cols = Math.floor(usableWidth / gridSizePx);
  const rows = Math.floor(usableHeight / gridSizePx);

  const zones = [];
  let skipped = 0;

  const zoneSize = gridSizePx - grid_gap_px;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = startX + col * gridSizePx;
      const y = startY + row * gridSizePx;

      const rawPolygon = [
        [x, y],
        [x + zoneSize, y],
        [x + zoneSize, y + zoneSize],
        [x, y + zoneSize]
      ];

      const polygon = roundPolygon(rawPolygon);

      // Check overlap with existing zones
      let hasOverlap = false;
      for (const zone of existingZones) {
        if (!zone.geometry || zone.geometry.length < 3) continue;
        if (doPolygonsOverlap(polygon, zone.geometry)) {
          hasOverlap = true;
          break;
        }
      }

      // Check overlap with already generated zones in this batch
      if (!hasOverlap) {
        for (const existingPolygon of zones) {
          if (doPolygonsOverlap(polygon, existingPolygon)) {
            hasOverlap = true;
            break;
          }
        }
      }

      if (hasOverlap) {
        skipped += 1;
      } else {
        zones.push(polygon);
      }
    }
  }

  return { zones, skipped };
};
