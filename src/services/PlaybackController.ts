import TimeWindowBuffer from './TimeWindowBuffer';
import {
  fetchTimeWindow,
  findNextDataTimestamp,
  getDateTimeRange
} from './playbackQueryService';

class PlaybackController {
  constructor(collectionName = 'live_detections') {
    this.collectionName = collectionName;

    this.currentTime = null;
    this.minTime = null;
    this.maxTime = null;

    this.isPlaying = false;
    this.playbackSpeed = 1;

    this.buffer = new TimeWindowBuffer();
    this.bufferLoading = false;

    this.onStateChange = null;
    this.onError = null;

    this.SEEK_WINDOW_MINUTES = 2;
    this.LIVE_WINDOW_MINUTES = 10;

    this.EXTEND_INTERVAL = 1500;
    this.lastExtendTime = 0;
    this.pendingExtend = false;

    this.seekDebounceTimer = null;

    this.lastFrameDetections = [];

    this.LIVE_POLL_INTERVAL = 3000;
    this.livePollTimer = null;

    this.userHasSeekedAfterLive = false;
    this.showSkipButton = false;
    this.selectedDate = null;
  }

  _getStoreAreaId() {
    return localStorage.getItem('active_store_id');
  }

  _toSeconds(ts) {
    return ts > 1e12 ? Math.floor(ts / 1000) : Math.floor(ts);
  }

  async initialize() {
    const today = new Date().toISOString().split('T')[0];
    await this.setDateRange(today);
    this._startLivePolling();
  }

  _startLivePolling() {
    if (this.livePollTimer) return;

    this.livePollTimer = setInterval(async () => {
      if (this.maxTime === null) return;

      const today = new Date().toISOString().split('T')[0];
      if (this.selectedDate !== today) return;

      try {
        const next = await findNextDataTimestamp(
          this.maxTime,
          this._getStoreAreaId(),
          this.collectionName
        );

        if (next !== null && next > this.maxTime) {
          this.maxTime = next;
          this._notifyStateChange();
        }
      } catch {}
    }, this.LIVE_POLL_INTERVAL);
  }

  async setDateRange(dateString) {
    try {
      this.bufferLoading = true;
      this._notifyStateChange();

      const { firstTime, lastTime } = await getDateTimeRange(
        dateString,
        this._getStoreAreaId(),
        this.collectionName
      );

      if (firstTime === null || lastTime === null) {
        this.bufferLoading = false;
        this._notifyError(`No recordings found for ${dateString}`);
        return;
      }

      // Store the selected date to control live polling
      this.selectedDate = dateString;

      this.minTime = firstTime;
      this.maxTime = lastTime;
      this.currentTime = firstTime;

      this.buffer.clear();

      const detections = await fetchTimeWindow(
        this.currentTime,
        this.SEEK_WINDOW_MINUTES,
        this._getStoreAreaId(),
        this.collectionName
      );

      this.buffer.addDetections(detections);
      this.lastFrameDetections =
        this.buffer.getDetectionsForSecond(this.currentTime);

      this.bufferLoading = false;
      this._notifyStateChange();
    } catch (e) {
      this.bufferLoading = false;
      this._notifyError(e.message || String(e));
    }
  }

  play() {
    if (this.isPlaying) return;

    const detections =
      this.buffer.getDetectionsForSecond(this.currentTime);

    this.showSkipButton = detections.length === 0;

    this.isPlaying = true;
    this._notifyStateChange();
  }

  pause() {
    this.isPlaying = false;
    this._notifyStateChange();
  }

  tick() {
    if (!this.isPlaying) return;

    this.currentTime += this.playbackSpeed;

    if (this.maxTime !== null && this.currentTime > this.maxTime) {
      this.currentTime = this.maxTime;
      return;
    }

    const stats = this.buffer.getStats();

    if (
      stats.endTime !== null &&
      this.currentTime >= stats.endTime - 5
    ) {
      this._extendForward();
    }

    this._notifyStateChange();
  }

  setTime(timestamp) {
    this.userHasSeekedAfterLive = true;
    this.showSkipButton = false;

    const seconds = Math.max(
      this.minTime,
      Math.min(this._toSeconds(timestamp), this.maxTime ?? timestamp)
    );

    this.currentTime = seconds;
    this._notifyStateChange();

    if (this.seekDebounceTimer) clearTimeout(this.seekDebounceTimer);

    this.seekDebounceTimer = setTimeout(async () => {
      this.bufferLoading = true;
      this._notifyStateChange();

      this.buffer.clear();

      const detections = await fetchTimeWindow(
        seconds,
        this.SEEK_WINDOW_MINUTES,
        this._getStoreAreaId(),
        this.collectionName
      );

      this.buffer.addDetections(detections);
      this.lastFrameDetections =
        this.buffer.getDetectionsForSecond(this.currentTime);

      this.bufferLoading = false;
      this._notifyStateChange();
    }, 120);
  }

  async goLive() {
    if (this.maxTime === null) return;

    this.userHasSeekedAfterLive = false;
    this.showSkipButton = false;

    this.isPlaying = false;
    this.bufferLoading = true;
    this._notifyStateChange();

    this.buffer.clear();

    try {
      const today = new Date().toISOString().split('T')[0];

      if (this.selectedDate !== today) {
        await this.setDateRange(today);
        this.bufferLoading = true;
        this._notifyStateChange();
      }

      const detections = await fetchTimeWindow(
        this.maxTime,
        this.LIVE_WINDOW_MINUTES,
        this._getStoreAreaId(),
        this.collectionName
      );

      this.buffer.addDetections(detections);
      this.currentTime = this.maxTime - 1;

      this.lastFrameDetections =
        this.buffer.getDetectionsForSecond(this.currentTime);

      this.isPlaying = true;
    } catch (e) {
      this._notifyError(e.message || String(e));
    } finally {
      this.bufferLoading = false;
      this._notifyStateChange();
    }
  }

  async skipToNextData() {
    try {
      const next = await findNextDataTimestamp(
        this.currentTime,
        this._getStoreAreaId(),
        this.collectionName,
        this.maxTime
      );

      if (next === null) {
        this._notifyError('No further data found');
        return;
      }

      this.showSkipButton = false;
      this.setTime(next);
    } catch (e) {
      this._notifyError(e.message || String(e));
    }
  }

  async _extendForward() {
    if (this.pendingExtend) return;

    const now = Date.now();
    if (now - this.lastExtendTime < this.EXTEND_INTERVAL) return;

    const stats = this.buffer.getStats();
    if (!stats.endTime) return;

    this.pendingExtend = true;
    this.lastExtendTime = now;

    const nextCenter =
      stats.endTime + this.LIVE_WINDOW_MINUTES * 30;

    try {
      const detections = await fetchTimeWindow(
        nextCenter,
        this.LIVE_WINDOW_MINUTES,
        this._getStoreAreaId(),
        this.collectionName
      );

      this.buffer.addDetections(detections);
    } catch {} finally {
      this.pendingExtend = false;
    }
  }

  getDetectionsForSecond() {
    if (this.currentTime === null) return [];

    const d =
      this.buffer.getDetectionsForSecond(this.currentTime);

    if (d.length > 0) {
      this.lastFrameDetections = d;
      this.showSkipButton = false;
      return d;
    }

    return this.lastFrameDetections;
  }

  getState() {
    const stats = this.buffer.getStats();
    const detections = this.getDetectionsForSecond();

    return {
      currentTime: this.currentTime,
      minTime: this.minTime,
      maxTime: this.maxTime,
      isPlaying: this.isPlaying,

      bufferLoading: this.bufferLoading,
      bufferRange: {
        start: stats.startTime,
        end: stats.endTime
      },

      detections,
      detectionCount: detections.length,

      bufferStats: stats
    };
  }

  setOnStateChange(cb) {
    this.onStateChange = cb;
  }

  setOnError(cb) {
    this.onError = cb;
  }

  _notifyStateChange() {
    if (this.onStateChange)
      this.onStateChange(this.getState());
  }

  _notifyError(msg) {
    if (this.onError) this.onError(msg);
  }

  destroy() {
    this.pause();
    this.buffer.clear();

    if (this.seekDebounceTimer)
      clearTimeout(this.seekDebounceTimer);

    if (this.livePollTimer)
      clearInterval(this.livePollTimer);

    this.onStateChange = null;
    this.onError = null;
  }
}

export default PlaybackController;
