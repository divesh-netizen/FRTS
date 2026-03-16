import { useRef, useCallback, useEffect } from 'react';
import {
  LoadingIcon,
  CalendarIcon,
  ClockIcon,
} from './icons/TimelineIcons';

const DateTimeControls = (props) => {
  const timeControlsRef = useRef(null);


  // Handle date/time changes with smart filtering
    const handleDateChange = useCallback(async (e) => {
      const newDate = e.target.value;
      props.setSelectedDate(newDate);
      if (props.onDateChange) {
        try {
          await props.onDateChange(newDate);
        } catch (error) {
          console.error('Error changing date:', error);
        }
      }
    }, [props.onDateChange]);

    useEffect(() => {
        const handleClickOutside = (event) => {
          if (timeControlsRef.current && !timeControlsRef.current.contains(event.target)) {
            props.setShowTimeControls(false);
          }
        };
    
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
          document.removeEventListener('mousedown', handleClickOutside);
        };
      }, []);

  return (
    <>
      {/* Date & Time Controls */}
      <div className="datetime-controls">
        {/* DATE PICKER */}
        <div
          className="date-input-container"
          onClick={() =>
            document.getElementById('date-picker')?.showPicker()
          }
        >
          <input
            id="date-picker"
            type="date"
            value={props.selectedDate}
            max={props.today}
            onChange={handleDateChange}
            className="date-input"
            title="Select date"
          />
          <span className="date-display">{props.selectedDate}</span>
          <CalendarIcon />
        </div>

        {/* TIME CONTROLS */}
        <div className="time-controls" ref={timeControlsRef}>
          <button
            className="time-controls-btn"
            onClick={() => props.setShowTimeControls(!props.showTimeControls)}
            title="Time controls"
          >
            <ClockIcon />
            <span style={{ display: 'none' }}>⏰</span>
          </button>

          {props.showTimeControls && (
            <div className="time-controls-panel">
              <div className="time-controls-tabs">
                <button
                  className={`tab-btn ${props.activeTab === 'quick' ? 'active' : ''}`}
                  onClick={() => props.setActiveTab('quick')}
                >
                  Quick Times
                </button>
                <button
                  className={`tab-btn ${props.activeTab === 'range' ? 'active' : ''}`}
                  onClick={() => props.setActiveTab('range')}
                >
                  Time Range
                </button>
              </div>

              {/* QUICK TIMES */}
              {props.activeTab === 'quick' && (
                <div className="quick-times-content">
                  <button onClick={() => props.handleTimeJump('09:00')}>9 AM</button>
                  <button onClick={() => props.handleTimeJump('12:00')}>12 PM</button>
                  <button onClick={() => props.handleTimeJump('15:00')}>3 PM</button>
                  <button onClick={() => props.handleTimeJump('18:00')}>6 PM</button>
                  <button onClick={() => props.handleTimeJump('21:00')}>9 PM</button>
                </div>
              )}

              {/* TIME RANGE */}
              {props.activeTab === 'range' && (
                <div className="time-range-content">
                  <div className="time-range-inputs">
                    <div className="time-input-group">
                      <label>Start:</label>
                      <input
                        type="time"
                        value={props.startTime}
                        onChange={props.handleStartTimeChange}
                        className="time-input"
                      />
                    </div>

                    <div className="time-input-group">
                      <label>End:</label>
                      <input
                        type="time"
                        value={props.endTime}
                        onChange={props.handleEndTimeChange}
                        className="time-input"
                      />
                    </div>
                  </div>

                  <button
                    className="apply-range-btn"
                    onClick={props.applyTimeRange}
                  >
                    Apply Range
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* CURRENT TIME DISPLAY */}
      <div className="time-display">
        {props.loading ? (
          <div className="time-loading">
            <span className="loading-dots">
              <LoadingIcon />
            </span>
            <span className="loading-text">Loading</span>
          </div>
        ) : (
          <>
            <div className="current-time">
              {props.formattedValues.currentTime}
            </div>
            <div className="current-date">
              {props.formattedValues.currentDate}
            </div>
          </>
        )}
      </div>
    </>
  );
};

export default DateTimeControls;
