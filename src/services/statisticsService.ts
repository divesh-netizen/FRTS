import db from '../config/firebase';
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  Timestamp
} from 'firebase/firestore';

const DEFAULT_STATS_COLLECTION =
  import.meta.env.VITE_FIREBASE_STATS_COLLECTION || 'live_detections_stats';

class StatisticsService {
  constructor(collectionName = DEFAULT_STATS_COLLECTION) {
    this.collectionName = collectionName;
    this.selectedDate = null;
    this.selectedStoreAreaId = null;
    this.timeline = new Map();
    this.minEpoch = null;
    this.maxEpoch = null;
    this.loading = false;
    this.cachedSeries = null;
    this.cacheDirty = true;
  }

  async loadDate(dateString, storeAreaId) {
    if (!dateString) return;

    if (
      this.selectedDate === dateString &&
      this.selectedStoreAreaId === storeAreaId &&
      this.timeline.size > 0 &&
      !this.cacheDirty
    ) {
      return;
    }

    this.clear();
    this.selectedDate = dateString;
    this.selectedStoreAreaId = storeAreaId;
    this.loading = true;

    try {
      const { dayStart, dayEnd } = this._getDayBounds(dateString);

      const dataQuery = query(
        collection(db, this.collectionName),
        where('store_area_id', '==', String(storeAreaId)),
        where('timestamp', '>=', dayStart),
        where('timestamp', '<=', dayEnd),
        orderBy('timestamp', 'asc')
      );

      const snapshot = await getDocs(dataQuery);
      const docs = snapshot.docs;

      if (docs.length === 0) {
        return;
      }

      const batchSize = 200;
      let localMin = null;
      let localMax = null;

      for (let i = 0; i < docs.length; i += batchSize) {
        const batch = docs.slice(i, i + batchSize);

        for (const doc of batch) {
          const data = doc.data();
          if (!data?.timestamp) continue;

          const epochSecond = this._normalizeTimestamp(data.timestamp);

          if (localMin === null || epochSecond < localMin) {
            localMin = epochSecond;
          }
          if (localMax === null || epochSecond > localMax) {
            localMax = epochSecond;
          }

          this.timeline.set(epochSecond, {
            epochSecond,
            totalDetections: data.total_detections ?? 0,
            camerasFramesStatus: Array.isArray(data.cameras_frames_status)
              ? data.cameras_frames_status
              : []
          });
        }

        if (i + batchSize < docs.length) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      this.minEpoch = localMin;
      this.maxEpoch = localMax;
      this.cacheDirty = true;
    } catch (e) {
      console.error('[StatisticsService]', e);
      throw new Error('Failed to load statistics');
    } finally {
      this.loading = false;
    }
  }

  hasDataForDate(dateString) {
    return this.selectedDate === dateString && this.timeline.size > 0;
  }

  getSeries() {
    if (!this.cacheDirty && this.cachedSeries) {
      return this.cachedSeries;
    }

    const series = Array.from(this.timeline.values()).map((p) => ({
      time: p.epochSecond,
      count: p.totalDetections
    }));

    this.cachedSeries = series;
    this.cacheDirty = false;
    return series;
  }

  getPersonCountAt(epochSecond) {
    return this.timeline.get(epochSecond)?.totalDetections ?? 0;
  }

  getCameraStatsAt(epochSecond) {
    return this.timeline.get(epochSecond)?.camerasFramesStatus ?? [];
  }

  getMinTime() {
    return this.minEpoch;
  }

  getMaxTime() {
    return this.maxEpoch;
  }

  isLoading() {
    return this.loading;
  }

  clear() {
    this.selectedDate = null;
    this.selectedStoreAreaId = null;
    this.timeline.clear();
    this.cachedSeries = null;
    this.cacheDirty = true;
    this.loading = false;
    this.minEpoch = null;
    this.maxEpoch = null;
  }

  _getDayBounds(dateString) {
    const start = new Date(`${dateString}T00:00:00`);
    const end = new Date(`${dateString}T23:59:59.999`);

    return {
      dayStart: Timestamp.fromDate(start),
      dayEnd: Timestamp.fromDate(end)
    };
  }

  _normalizeTimestamp(ts) {
    if (typeof ts.toDate === 'function') {
      return Math.floor(ts.toDate().getTime() / 1000);
    }
    if (ts.seconds !== undefined) {
      return ts.seconds;
    }
    return Math.floor(new Date(ts).getTime() / 1000);
  }
}

export default StatisticsService;