import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { formatTime, formatDate } from '../services/playbackUtils';
import DateTimeControls from './DateTimeControls';
import {
  PlayIcon,
  PauseIcon,
  LoadingIcon,
  SkipIcon,
  LiveIcon
} from './icons/TimelineIcons';



const TimelineSeekbar = ({
  playbackState,
  isLive,
  onTimeChange,
  onPlayPause,
  onGoLive,
  onDateChange,
  onSkipToNext,
  hasDataForDate = true
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('00:00');
  const [endTime, setEndTime] = useState('23:59');
  const [showTimeControls, setShowTimeControls] = useState(false);
  const [activeTab, setActiveTab] = useState('quick'); // 'quick' or 'range'
  const seekbarRef = useRef(null);
  const dragTimeoutRef = useRef(null);
  const timeControlsRef = useRef(null);

  // Update selected date when currentTime changes (for external date changes)
  useEffect(() => {
    if (playbackState.currentTime) {
      const dateFromTime = new Date(playbackState.currentTime * 1000).toISOString().split('T')[0];
      setSelectedDate(dateFromTime);
    }
  }, [playbackState.currentTime]);

  // Get today's date for max date restriction
  const today = new Date().toISOString().split('T')[0];

  // Memoize formatted values to prevent unnecessary recalculations
  const formattedValues = useMemo(() => ({
    currentTime: playbackState.currentTime ? formatTime(playbackState.currentTime) : '--:--:--',
    currentDate: playbackState.currentTime ? formatDate(playbackState.currentTime) : 'No data',
    minTime: playbackState.minTime ? formatTime(playbackState.minTime) : '00:00:00',
    maxTime: playbackState.maxTime ? formatTime(playbackState.maxTime) : '23:59:59'
  }), [playbackState.currentTime, playbackState.minTime, playbackState.maxTime]);

  // Calculate position percentage (memoized for performance)
  const positionPercentage = useMemo(() => {
    if (!playbackState.minTime || !playbackState.maxTime || !playbackState.currentTime) return 0;
    const range = playbackState.maxTime - playbackState.minTime;
    if (range === 0) return 0;
    return Math.max(0, Math.min(100, ((playbackState.currentTime - playbackState.minTime) / range) * 100));
  }, [playbackState.currentTime, playbackState.minTime, playbackState.maxTime]);

  // Optimized timestamp calculation
  const getTimestampFromPosition = useCallback((clientX) => {
    if (!seekbarRef.current || !playbackState.minTime || !playbackState.maxTime) return playbackState.currentTime;
    
    const rect = seekbarRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    const range = playbackState.maxTime - playbackState.minTime;
    
    return Math.floor(playbackState.minTime + (percentage * range));
  }, [playbackState.minTime, playbackState.maxTime, playbackState.currentTime]);

  // Debounced time change to avoid rapid updates
  const debouncedTimeChange = useCallback((timestamp) => {
    if (dragTimeoutRef.current) {
      clearTimeout(dragTimeoutRef.current);
    }
    
    dragTimeoutRef.current = setTimeout(() => {
      onTimeChange(timestamp);
    }, isDragging ? 50 : 0); // Debounce during drag
  }, [onTimeChange, isDragging]);

  // Handle seekbar interactions
  const handleSeekbarClick = useCallback((e) => {
    if (isDragging) return;
    const timestamp = getTimestampFromPosition(e.clientX);
    onTimeChange(timestamp);
  }, [isDragging, getTimestampFromPosition, onTimeChange]);

  const handleMouseDown = useCallback((e) => {
    setIsDragging(true);
    const timestamp = getTimestampFromPosition(e.clientX);
    debouncedTimeChange(timestamp);
  }, [getTimestampFromPosition, debouncedTimeChange]);

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    const timestamp = getTimestampFromPosition(e.clientX);
    debouncedTimeChange(timestamp);
  }, [isDragging, getTimestampFromPosition, debouncedTimeChange]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Global mouse events for dragging
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Quick time jump functions
  const jumpToTime = useCallback((hours, minutes = 0) => {
    const targetDate = new Date(`${selectedDate}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`);
    const timestamp = Math.floor(targetDate.getTime() / 1000);
    onTimeChange(timestamp);
    setShowTimeControls(false);
  }, [selectedDate, onTimeChange]);

  const handleTimeJump = useCallback((timeStr) => {
    const [hours, minutes] = timeStr.split(':').map(Number);
    jumpToTime(hours, minutes);
  }, [jumpToTime]);

  // Handle time range selection
  const handleStartTimeChange = useCallback((e) => {
    setStartTime(e.target.value);
  }, []);

  const handleEndTimeChange = useCallback((e) => {
    setEndTime(e.target.value);
  }, []);

  const applyTimeRange = useCallback(() => {
    const startDateTime = new Date(`${selectedDate}T${startTime}:00`);
    const startTimestamp = Math.floor(startDateTime.getTime() / 1000);
    onTimeChange(startTimestamp);
    setShowTimeControls(false);
  }, [selectedDate, startTime, onTimeChange]);

  // Handle skip to next data
  const handleSkipToNext = useCallback(async () => {
    if (onSkipToNext) {
      try {
        const success = await onSkipToNext();
        if (!success) {
          // Could show a toast or notification here
          console.log('No more data to skip to');
        }
      } catch (error) {
        console.error('Error skipping to next data:', error);
      }
    }
  }, [onSkipToNext]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (dragTimeoutRef.current) {
        clearTimeout(dragTimeoutRef.current);
      }
    };
  }, []);


  return (
    <div className="timeline-seekbar">
      {/* Main Controls Row */}
      <div className="timeline-main-row">
        {/* Play Button */}
        <button
          className={`play-btn ${playbackState.isPlaying ? 'playing' : ''} ${playbackState.loading ? 'loading' : ''}`}
          onClick={onPlayPause}
          disabled={!hasDataForDate || playbackState.loading}
          title={playbackState.loading ? 'Loading...' : (playbackState.isPlaying ? 'Pause' : 'Play')}
        >
          {playbackState.loading ? <LoadingIcon /> : playbackState.isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>

        {/* Date & Time Controls */}
        <DateTimeControls
          selectedDate={selectedDate}
          today={today}
          setSelectedDate={setSelectedDate}
          onDateChange={onDateChange}
          showTimeControls={showTimeControls}
          setShowTimeControls={setShowTimeControls}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          handleTimeJump={handleTimeJump}
          startTime={startTime}
          endTime={endTime}
          handleStartTimeChange={handleStartTimeChange}
          handleEndTimeChange={handleEndTimeChange}
          applyTimeRange={applyTimeRange}
          formattedValues={formattedValues}
          loading={playbackState.loading}
        />


        {/* Status & Actions */}
        <div className="status-actions">
          
          {/* Skip Button - only show when there's no data at current time and we're not at the end */}
          {playbackState.detectionCount === 0 && !playbackState.loading && hasDataForDate && playbackState.currentTime < playbackState.maxTime && (
            <button
              className="skip-btn"
              onClick={handleSkipToNext}
              title="Skip to next available data"
            >
              <SkipIcon />
              <span>SKIP</span>
            </button>
          )}
          
          <button
            className={`live-btn ${isLive ? 'active' : ''}`}
            onClick={onGoLive}
            disabled={isLive || playbackState.loading}
            title={isLive ? 'Currently at live time' : 'Go to live time'}
          >
            <LiveIcon />
            <span>{isLive ? 'LIVE' : 'GO LIVE'}</span>
          </button>
        </div>
      </div>

      {/* Seekbar */}
      <div className="seekbar-row">
        <span className="time-label">{formattedValues.minTime}</span>
        
        <div className="seekbar-container">
          <div
            ref={seekbarRef}
            className={`seekbar-track ${!hasDataForDate ? 'disabled' : ''}`}
            onClick={hasDataForDate ? handleSeekbarClick : undefined}
          >
            <div
              className="seekbar-progress"
              style={{ width: `${hasDataForDate ? positionPercentage : 0}%` }}
            />
            <div
              className="seekbar-handle"
              style={{ 
                left: `${hasDataForDate ? positionPercentage : 0}%`,
                opacity: hasDataForDate ? 1 : 0.3
              }}
              onMouseDown={hasDataForDate ? handleMouseDown : undefined}
            />
          </div>
          
          {/* No data indicator */}
          {!hasDataForDate && (
            <div className="no-data-overlay">
              <span className="no-data-text">No recordings available for this date</span>
            </div>
          )}
          
          
        </div>

        <span className="time-label">{formattedValues.maxTime}</span>
      </div>
    </div>
  );
};

export default TimelineSeekbar;