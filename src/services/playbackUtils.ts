export const extractPersonHash = (docId = '') => {
  const parts = docId.split('_');
  return parts[parts.length - 1] || docId;
};

export const toEpochSeconds = (timestampMs) => {
  if (timestampMs === null || timestampMs === undefined || isNaN(timestampMs)) {
    return null;
  }
  return Math.floor(timestampMs / 1000);
};

export const getStartOfDay = (epochSeconds) => {
  const date = new Date(epochSeconds * 1000);
  const istDateString = date.toLocaleDateString('en-IN', { 
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const [day, month, year] = istDateString.split('/');
  
  const startOfDayIST = new Date(`${year}-${month}-${day}T00:00:00+05:30`);
  
  return toEpochSeconds(startOfDayIST.getTime());
};

export const getEndOfDay = (epochSeconds) => {
  const date = new Date(epochSeconds * 1000);
  const istDateString = date.toLocaleDateString('en-IN', { 
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const [day, month, year] = istDateString.split('/');
  
  const endOfDayIST = new Date(`${year}-${month}-${day}T23:59:59+05:30`);
  
  return toEpochSeconds(endOfDayIST.getTime());
};

export const formatTime = (epochSeconds) => {
  if (epochSeconds === null || epochSeconds === undefined || isNaN(epochSeconds)) {
    return '--:--:--';
  }
  const date = new Date(epochSeconds * 1000);
  return date.toLocaleTimeString('en-IN', { 
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
};

export const formatDate = (epochSeconds) => {
  if (epochSeconds === null || epochSeconds === undefined || isNaN(epochSeconds)) {
    return 'No data';
  }
  const date = new Date(epochSeconds * 1000);
  return date.toLocaleDateString('en-IN', { 
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short', 
    year: 'numeric' 
  });
};

export const formatDateTime = (epochSeconds) => {
  if (epochSeconds === null || epochSeconds === undefined || isNaN(epochSeconds)) {
    return 'No data';
  }
  const date = new Date(epochSeconds * 1000);
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata'
  });
};

export const parseTimestamp = (ts) => {
  try {
    if (!ts) return null;
    
    if (typeof ts.toDate === 'function') {
      return ts.toDate().getTime();
    }
    
    if (ts.seconds !== undefined) {
      return ts.seconds * 1000 + (ts.nanoseconds || 0) / 1e6;
    }
    
    const date = new Date(ts);
    if (!isNaN(date.getTime())) {
      return date.getTime();
    }
    
    return null;
  } catch (e) {
    console.warn('Failed to parse timestamp:', ts, e);
    return null;
  }
};

export const parseCoordinates = (mapCoords) => {
  try {
    let coords = mapCoords;
    
    if (typeof mapCoords === 'string') {
      coords = JSON.parse(mapCoords);
    }
    
    if (!Array.isArray(coords) || coords.length < 2) {
      return null;
    }
    
    const x = Number(coords[0]);
    const y = Number(coords[1]);
    
    if (isNaN(x) || isNaN(y)) {
      return null;
    }
    
    return [x, y];
  } catch (e) {
    console.warn('Failed to parse coordinates:', mapCoords, e);
    return null;
  }
};

export const parseAttributes = (raw) => {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  return null;
};
