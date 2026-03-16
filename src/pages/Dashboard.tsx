import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import FloorPlanMap from '../components/FloorPlanMap';
import TimelineSeekbar from '../components/TimelineSeekbar';
import HorizontalStatsChart from '../components/dashboard/HorizontalStatsChart';
import CameraStatusPanel from '../components/dashboard/CameraStatusPanel';

import { showError } from '../services/notificationService';
import PlaybackController from '../services/PlaybackController';
import StatisticsService from '../services/statisticsService';
import { usePreferences } from '../context/PreferencesContext';

const Dashboard = () => {
  const navigate = useNavigate();

  const [isFloorPlanFocus, setIsFloorPlanFocus] = useState(false);

  const { storeId } = usePreferences() || {};

  const [playbackState, setPlaybackState] = useState({
    currentTime: null,
    minTime: null,
    maxTime: null,
    isPlaying: false,
    bufferLoading: false,
    bufferRange: null,
    bufferStats: null,
    detections: [],
    detectionCount: 0
  });

  const controllerRef = useRef(null);
  const tickIntervalRef = useRef(null);

  const statsServiceRef = useRef(
    new StatisticsService(
      import.meta.env.VITE_FIREBASE_STATS_COLLECTION || 'live_detections_stats'
    )
  );

  const [statsSeries, setStatsSeries] = useState([]);
  const [statsLoading, setStatsLoading] = useState(false);

  const loadedDateRef = useRef(null);
  const statsLoadingRef = useRef(false);
  const statsLivePollRef = useRef(null);
  const isInitialStatsLoadRef = useRef(true);

  const isLive =
    playbackState.isPlaying &&
    playbackState.currentTime != null &&
    playbackState.maxTime != null &&
    playbackState.currentTime >= playbackState.maxTime - 1;

  useEffect(() => {
    if (!storeId) return;

    loadedDateRef.current = null;
    setStatsSeries([]);

    statsServiceRef.current = new StatisticsService(
      import.meta.env.VITE_FIREBASE_STATS_COLLECTION || 'live_detections_stats'
    );
  }, [storeId]);

  useEffect(() => {
    const collectionName =
      import.meta.env.VITE_FIREBASE_COORDINATES_COLLECTION || 'live_detections';

    const initializePlayback = async () => {
      try {
        const controller = new PlaybackController(collectionName);
        controllerRef.current = controller;
        controller.setOnStateChange(setPlaybackState);
        controller.setOnError(showError);
        await controller.initialize();
      } catch {
        showError('Failed to load recordings');
      }
    };

    initializePlayback();

    return () => {
      controllerRef.current?.destroy();
      clearInterval(tickIntervalRef.current);
      if (statsLivePollRef.current) clearInterval(statsLivePollRef.current);
    };
  }, []);

  useEffect(() => {
    if (!playbackState.isPlaying) {
      clearInterval(tickIntervalRef.current);
      return;
    }

    tickIntervalRef.current = setInterval(() => {
      controllerRef.current?.tick();
    }, 1000);

    return () => clearInterval(tickIntervalRef.current);
  }, [playbackState.isPlaying]);

  useEffect(() => {
    if (!playbackState.minTime || !storeId) return;

    const dateString = new Date(playbackState.minTime * 1000)
      .toISOString()
      .split('T')[0];

    if (loadedDateRef.current === dateString || statsLoadingRef.current) return;

    loadedDateRef.current = dateString;
    statsLoadingRef.current = true;
    setStatsLoading(true);
    isInitialStatsLoadRef.current = true;

    (async () => {
      try {
        await statsServiceRef.current.loadDate(dateString, storeId);
        setStatsSeries(statsServiceRef.current.getSeries());
        isInitialStatsLoadRef.current = false;
      } finally {
        setStatsLoading(false);
        statsLoadingRef.current = false;
      }
    })();
  }, [playbackState.minTime, storeId]);

  useEffect(() => {
    if (!isLive || !loadedDateRef.current || !storeId) {
      if (statsLivePollRef.current) {
        clearInterval(statsLivePollRef.current);
        statsLivePollRef.current = null;
      }
      return;
    }

    if (statsLivePollRef.current) return;

    statsLivePollRef.current = setInterval(async () => {
      if (statsLoadingRef.current) return;

      statsLoadingRef.current = true;

      try {
        const freshService = new StatisticsService(
          import.meta.env.VITE_FIREBASE_STATS_COLLECTION || 'live_detections_stats'
        );

        await freshService.loadDate(loadedDateRef.current, storeId);
        setStatsSeries(freshService.getSeries());
        statsServiceRef.current = freshService;
      } finally {
        statsLoadingRef.current = false;
      }
    }, 3000);

    return () => {
      clearInterval(statsLivePollRef.current);
      statsLivePollRef.current = null;
    };
  }, [isLive, storeId]);

  const handleDateChange = async (dateString) => {
    loadedDateRef.current = null;
    setStatsSeries([]);
    isInitialStatsLoadRef.current = true;
    return controllerRef.current.setDateRange(dateString);
  };

  const handleChartTimeSelect = useCallback((t) => {
    controllerRef.current?.pause();
    controllerRef.current?.setTime(t);
  }, []);

  const currentStats =
    playbackState.currentTime &&
    statsServiceRef.current.hasDataForDate(loadedDateRef.current)
      ? {
          cameraStats: statsServiceRef.current.getCameraStatsAt(
            playbackState.currentTime
          )
        }
      : { cameraStats: [] };

  const {
    peakPeople,
    averagePeople,
    minimumPeople,
    currentPeople
  } = useMemo(() => {
    if (!statsSeries.length) {
      return {
        peakPeople: 0,
        averagePeople: 0,
        minimumPeople: 0,
        currentPeople: 0
      };
    }

    let peak = 0;
    let sum = 0;
    let min = Infinity;
    let current = 0;

    for (let i = 0; i < statsSeries.length; i++) {
      const { time, count } = statsSeries[i];

      if (count > peak) peak = count;
      if (count > 0 && count < min) min = count;

      sum += count;

      if (
        playbackState.currentTime != null &&
        time <= playbackState.currentTime
      ) {
        current = count;
      }
    }

    return {
      peakPeople: peak,
      averagePeople: Math.round(sum / statsSeries.length),
      minimumPeople: min === Infinity ? 0 : min,
      currentPeople: current
    };
  }, [statsSeries, playbackState.currentTime]);

  const shouldShowStatsLoader =
    isInitialStatsLoadRef.current && statsSeries.length === 0;

  return (
    <div className="dashboard-layout dashboard-page">
      <div className="dashboard-body">
        <div className="dashboard-content">
          <section className="dashboard-timeline">
            <div className="dashboard-timeline-header">
              <TimelineSeekbar
                playbackState={playbackState}
                isLive={isLive}
                onTimeChange={(t) => controllerRef.current?.setTime(t)}
                onPlayPause={() =>
                  playbackState.isPlaying
                    ? controllerRef.current?.pause()
                    : controllerRef.current?.play()
                }
                onGoLive={() => controllerRef.current?.goLive()}
                onDateChange={handleDateChange}
                onSkipToNext={() => controllerRef.current?.skipToNextData()}
                hasDataForDate={
                  playbackState.minTime !== null &&
                  playbackState.maxTime !== null
                }
              />
            </div>
          </section>

          {isFloorPlanFocus ? (
            <div className="dashboard-floorplan-focus">
              <FloorPlanMap
                people={playbackState.detections}
                playbackState={playbackState}
                loading={playbackState.bufferLoading}
                isFloorPlanFocus={isFloorPlanFocus}
                setIsFloorPlanFocus={setIsFloorPlanFocus}
              />
            </div>
          ) : (
            <>
              <div className="dashboard-left-section">
                <div className="floor-plan-card">
                  <FloorPlanMap
                    people={playbackState.detections}
                    playbackState={playbackState}
                    loading={playbackState.bufferLoading}
                    isFloorPlanFocus={isFloorPlanFocus}
                    setIsFloorPlanFocus={setIsFloorPlanFocus}
                  />
                </div>

                <section className="dashboard-stats-chart">
                  <HorizontalStatsChart
                    series={statsSeries}
                    currentTime={playbackState.currentTime}
                    loading={shouldShowStatsLoader}
                    onTimeSelect={handleChartTimeSelect}
                  />
                </section>
              </div>

              <aside className="dashboard-right-section">
                <section className="dashboard-stats-cards">
                  <div className="stats-cards-container">
                    <StatCard label="Current People" value={currentPeople} type="current" />
                    <StatCard label="Peak" value={peakPeople} type="peak" />
                    <StatCard label="Average" value={averagePeople} type="average" />
                    <StatCard label="Minimum" value={minimumPeople} type="minimum" />
                  </div>
                </section>

                <section className="dashboard-camera-status">
                  <CameraStatusPanel
                    currentTime={playbackState.currentTime}
                    cameraStats={currentStats.cameraStats}
                    loading={shouldShowStatsLoader}
                  />
                </section>
              </aside>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ label, value, type }) => (
  <div className={`stat-card stat-card-${type}`}>
    <div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div>
  </div>
);

export default Dashboard;