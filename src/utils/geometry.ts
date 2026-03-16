export const calculatePolygonArea = (coordinates) => {
  if (!coordinates || coordinates.length < 3) return 0;
  let area = 0;
  const n = coordinates.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += coordinates[i][0] * coordinates[j][1];
    area -= coordinates[j][0] * coordinates[i][1];
  }
  return Math.abs(area) / 2;
};

export const calculatePolygonPerimeter = (coordinates) => {
  if (!coordinates || coordinates.length < 2) return 0;
  let perimeter = 0;
  const n = coordinates.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = coordinates[j][0] - coordinates[i][0];
    const dy = coordinates[j][1] - coordinates[i][1];
    perimeter += Math.sqrt(dx * dx + dy * dy);
  }
  return perimeter;
};

export const isPointInPolygon = (point, polygon) => {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
};

// Check if two line segments intersect
const doSegmentsIntersect = (p1, p2, p3, p4) => {
  const ccw = (A, B, C) => {
    return (C[1] - A[1]) * (B[0] - A[0]) > (B[1] - A[1]) * (C[0] - A[0]);
  };
  return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
};

export const doPolygonsOverlap = (poly1, poly2) => {
  if (!poly1 || !poly2) return false;
  
  // Check if any vertex of poly1 is inside poly2
  for (const p of poly1) if (isPointInPolygon(p, poly2)) return true;
  
  // Check if any vertex of poly2 is inside poly1
  for (const p of poly2) if (isPointInPolygon(p, poly1)) return true;
  
  // Check if any edges intersect
  for (let i = 0; i < poly1.length; i++) {
    const p1 = poly1[i];
    const p2 = poly1[(i + 1) % poly1.length];
    
    for (let j = 0; j < poly2.length; j++) {
      const p3 = poly2[j];
      const p4 = poly2[(j + 1) % poly2.length];
      
      if (doSegmentsIntersect(p1, p2, p3, p4)) return true;
    }
  }
  
  return false;
};
