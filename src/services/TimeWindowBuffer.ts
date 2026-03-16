import { extractPersonHash, toEpochSeconds, parseTimestamp, parseCoordinates, parseAttributes } from './playbackUtils';

class TimeWindowBuffer {
  constructor() {
    this.startTime = null;
    this.endTime = null;
    this.timeline = new Map();
    this.cachedStats = null;
    this.statsDirty = true;
  }

  addDetections(rawDetections) {
    if (!Array.isArray(rawDetections) || rawDetections.length === 0) {
      return;
    }

    let minEpoch = Infinity;
    let maxEpoch = -Infinity;

    for (const raw of rawDetections) {
      const result = this._processDetection(raw);
      if (result) {
        const { epochSecond, detection } = result;
        
        if (!this.timeline.has(epochSecond)) {
          this.timeline.set(epochSecond, new Map());
        }
        
        const secondBucket = this.timeline.get(epochSecond);
        const existing = secondBucket.get(detection.personHash);
        
        if (!existing || detection.timestamp > existing.timestamp) {
          secondBucket.set(detection.personHash, detection);
        }
        
        minEpoch = Math.min(minEpoch, epochSecond);
        maxEpoch = Math.max(maxEpoch, epochSecond);
      }
    }

    if (minEpoch !== Infinity) {
      this.startTime = this.startTime === null ? minEpoch : Math.min(this.startTime, minEpoch);
      this.endTime = this.endTime === null ? maxEpoch : Math.max(this.endTime, maxEpoch);
      this.statsDirty = true;
    }
  }

  _processDetection(raw) {
    if (!raw.docId && !raw.id) return null;

    const timestampMs = parseTimestamp(raw.timestamp);
    if (timestampMs === null) return null;

    const coords = parseCoordinates(raw.map_coords);
    if (coords === null) return null;

    const docId = raw.docId || raw.id;
    const personHash = extractPersonHash(docId);
    if (!personHash) return null;

    const epochSecond = toEpochSeconds(timestampMs);

    return {
      epochSecond,
      detection: {
        docId,
        personHash,
        x: coords[0],
        y: coords[1],
        timestamp: timestampMs,
        epochSecond,
        cameraId: raw.camera_id,
        attributes: parseAttributes(raw.attributes),
        clientId: raw.client_id,
        name: raw.client_id || `Person-${personHash.slice(-6)}`
      }
    };
  }

  getDetectionsForSecond(epochSecond) {
    const secondBucket = this.timeline.get(epochSecond);
    return secondBucket ? Array.from(secondBucket.values()) : [];
  }

  isInRange(epochSecond) {
    return this.startTime !== null && this.endTime !== null && 
           epochSecond >= this.startTime && epochSecond <= this.endTime;
  }

  clear() {
    this.timeline.clear();
    this.startTime = null;
    this.endTime = null;
    this.cachedStats = null;
    this.statsDirty = true;
  }

  getStats() {
    if (!this.statsDirty && this.cachedStats) {
      return this.cachedStats;
    }

    let totalDetections = 0;
    const totalSeconds = this.timeline.size;

    for (const secondBucket of this.timeline.values()) {
      totalDetections += secondBucket.size;
    }

    this.cachedStats = {
      startTime: this.startTime,
      endTime: this.endTime,
      totalSeconds,
      totalDetections,
      isEmpty: totalDetections === 0,
      timeline: this.timeline
    };

    this.statsDirty = false;
    return this.cachedStats;
  }
}

export default TimeWindowBuffer;
