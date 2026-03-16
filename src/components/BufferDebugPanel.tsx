import { useState, useMemo, useCallback } from 'react';
import { formatTime } from '../services/playbackUtils';

const BufferDebugPanel = ({ bufferStats, currentTime, bufferRange, loading = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState('summary');
  const [searchTime, setSearchTime] = useState('');
  const [expandedEpochs, setExpandedEpochs] = useState(new Set());
  const [selectedPerson, setSelectedPerson] = useState(null);

  const togglePanel = useCallback(() => {
    setIsOpen(prev => !prev);
    setSelectedPerson(null);
  }, []);

  const toggleEpoch = useCallback((epoch) => {
    setExpandedEpochs(prev => {
      const next = new Set(prev);
      if (next.has(epoch)) next.delete(epoch);
      else next.add(epoch);
      return next;
    });
  }, []);

  const clearSelectedPerson = useCallback(() => setSelectedPerson(null), []);

  const currentSecondData = useMemo(() => {
    if (!bufferStats?.timeline || currentTime == null) return null;
    const bucket = bufferStats.timeline.get(currentTime);
    if (!bucket || bucket.size === 0) return null;
    return {
      epochSecond: currentTime,
      peopleCount: bucket.size,
      people: Array.from(bucket.values())
    };
  }, [bufferStats, currentTime]);

  const summaryStats = useMemo(() => {
    if (!bufferStats?.timeline) return null;
    let totalPeople = 0;
    let secondsWithData = 0;
    const uniquePeople = new Set();
    const uniqueDocIds = new Set();
    let min = null;
    let max = null;
    for (const [epochSecond, people] of bufferStats.timeline.entries()) {
      if (!people || people.size === 0) continue;
      secondsWithData++;
      totalPeople += people.size;
      if (min === null || epochSecond < min) min = epochSecond;
      if (max === null || epochSecond > max) max = epochSecond;
      for (const person of people.values()) {
        if (person.personHash) uniquePeople.add(person.personHash);
        if (person.docId) uniqueDocIds.add(person.docId);
      }
    }
    return {
      totalDetections: totalPeople,
      secondsWithData,
      uniquePeopleCount: uniquePeople.size,
      uniquePeople: Array.from(uniquePeople),
      uniqueDocIds: Array.from(uniqueDocIds),
      timeRange: { min, max }
    };
  }, [bufferStats]);

  const timelineData = useMemo(() => {
    if (!bufferStats?.timeline) return [];
    const results = [];
    const searchEpoch = searchTime ? Number(searchTime) : null;
    for (const [epochSecond, people] of bufferStats.timeline.entries()) {
      if (!people || people.size === 0) continue;
      if (searchEpoch && Math.abs(epochSecond - searchEpoch) > 30) continue;
      results.push({
        epochSecond: Number(epochSecond),
        peopleCount: people.size,
        people: Array.from(people.values())
      });
    }
    results.sort((a, b) => a.epochSecond - b.epochSecond);
    return searchEpoch ? results : results.slice(-20);
  }, [bufferStats, searchTime]);

  if (!bufferStats) return null;

  return (
    <>
      <button
        className={`debug-toggle-button ${loading ? 'loading' : ''}`}
        onClick={togglePanel}
        title="Toggle Buffer Debug Panel"
      >
        {loading ? ' DEBUG' : 'DEBUG'}
      </button>

      {isOpen && (
        <div className="debug-panel">
          <div className="debug-panel-header">
            <h3>Buffer Debug Panel</h3>
            {loading && <span className="debug-loading-indicator"> Loading...</span>}
            <button className="debug-close-button" onClick={togglePanel}>×</button>
          </div>

          <div className="debug-panel-content">
            <div className="debug-tabs">
              <button
                className={`debug-tab ${viewMode === 'summary' ? 'active' : ''}`}
                onClick={() => { setViewMode('summary'); setSelectedPerson(null); }}
              >
                SUMMARY
              </button>
              <button
                className={`debug-tab ${viewMode === 'current' ? 'active' : ''}`}
                onClick={() => { setViewMode('current'); setSelectedPerson(null); }}
              >
                CURRENT
              </button>
              <button
                className={`debug-tab ${viewMode === 'timeline' ? 'active' : ''}`}
                onClick={() => { setViewMode('timeline'); setSelectedPerson(null); }}
              >
                TIMELINE
              </button>
            </div>

            {viewMode === 'summary' && summaryStats && (
              <div className="debug-section">
                <div className="debug-summary-grid">
                  <div className="debug-summary-card">
                    <div className="debug-summary-number">{summaryStats.totalDetections}</div>
                    <div className="debug-summary-label">Total Detections</div>
                  </div>
                  <div className="debug-summary-card">
                    <div className="debug-summary-number">{summaryStats.uniquePeopleCount}</div>
                    <div className="debug-summary-label">Unique People</div>
                  </div>
                  <div className="debug-summary-card">
                    <div className="debug-summary-number">{summaryStats.secondsWithData}</div>
                    <div className="debug-summary-label">Seconds with Data</div>
                  </div>
                  <div className="debug-summary-card">
                    <div className="debug-summary-number">{bufferStats.totalSeconds}</div>
                    <div className="debug-summary-label">Buffer Size (seconds)</div>
                  </div>
                </div>

                <div className="debug-time-range">
                  <h4>Data Range</h4>
                  <p>
                    <strong>From:</strong>{' '}
                    {summaryStats.timeRange.min ? formatTime(summaryStats.timeRange.min) : 'N/A'}
                    <br />
                    <strong>To:</strong>{' '}
                    {summaryStats.timeRange.max ? formatTime(summaryStats.timeRange.max) : 'N/A'}
                  </p>
                </div>
              </div>
            )}

            {viewMode === 'current' && (
              <div className="debug-section">
                <h4>Current Time: {currentTime ? formatTime(currentTime) : 'N/A'}</h4>

                {currentSecondData ? (
                  <div className="debug-current-summary">
                    <strong>{currentSecondData.peopleCount} people detected</strong>
                    <div className="debug-people-list">
                      {currentSecondData.people.map((person, idx) => {
                        const key = person.id ?? person.personHash ?? `${currentSecondData.epochSecond}-${idx}`;
                        return (
                          <div key={key} className="debug-person-item">
                            <div className="debug-person-summary">
                              <div className="debug-person-title">
                                {person.name || person.personHash || person.id || `Person ${idx + 1}`}
                              </div>
                              <div className="debug-person-meta">
                                <span>{person.docId ? `doc: ${person.docId}` : null}</span>
                                <span>{person.score ? `score: ${Number(person.score).toFixed(2)}` : null}</span>
                              </div>
                              <div className="debug-person-actions">
                                <button onClick={() => setSelectedPerson(person)} className="debug-person-btn">Details</button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="debug-no-data">No detections at current time</div>
                )}
              </div>
            )}

            {viewMode === 'timeline' && (
              <div className="debug-section">
                <div className="debug-timeline-controls">
                  <input
                    type="number"
                    placeholder="Search around epoch time..."
                    value={searchTime}
                    onChange={e => setSearchTime(e.target.value)}
                    className="debug-search-input"
                  />
                  <button
                    onClick={() => setSearchTime(currentTime?.toString() || '')}
                    className="debug-search-btn"
                  >
                    Current Time
                  </button>
                  <button
                    onClick={() => setSearchTime('')}
                    className="debug-search-btn"
                  >
                    Clear
                  </button>
                </div>

                <div className="debug-timeline-list">
                  {timelineData.length === 0 ? (
                    <div className="debug-no-data">No timeline data found</div>
                  ) : (
                    timelineData.map(({ epochSecond, peopleCount, people }) => {
                      const isExpanded = expandedEpochs.has(epochSecond);
                      return (
                        <div key={epochSecond} className={`debug-timeline-item ${epochSecond === currentTime ? 'current' : ''}`}>
                          <div className="debug-timeline-row">
                            <div>
                              <strong>{formatTime(epochSecond)}</strong>
                              <div className="debug-timeline-count">{peopleCount} people</div>
                            </div>
                            <div className="debug-timeline-actions">
                              <button onClick={() => toggleEpoch(epochSecond)} className="debug-person-btn">
                                {isExpanded ? 'Hide people' : 'Show people'}
                              </button>
                              <button onClick={() => setSearchTime(epochSecond.toString())} className="debug-person-btn">Search here</button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="debug-people-expanded">
                              {people.map((person, idx) => {
                                const personKey = person.id ?? person.personHash ?? `${epochSecond}-${idx}`;
                                return (
                                  <div key={personKey} className="debug-person-item">
                                    <div className="debug-person-summary">
                                      <div className="debug-person-title">
                                        {person.name || person.personHash || person.id || `Person ${idx + 1}`}
                                      </div>
                                      <div className="debug-person-meta">
                                        <span>{person.docId ? `doc: ${person.docId}` : null}</span>
                                        <span>{person.score ? `score: ${Number(person.score).toFixed(2)}` : null}</span>
                                      </div>
                                      <div className="debug-person-actions">
                                        <button onClick={() => setSelectedPerson(person)} className="debug-person-btn">Details</button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {selectedPerson && (
            <div className="debug-person-details">
              <div className="debug-person-details-header">
                <h4>Person Details</h4>
                <button onClick={clearSelectedPerson} className="debug-close-button">×</button>
              </div>
              <div className="debug-person-details-body">
                <div className="debug-person-field">
                  <strong>ID:</strong> {selectedPerson.id ?? 'N/A'}
                </div>
                <div className="debug-person-field">
                  <strong>Person Hash:</strong> {selectedPerson.personHash ?? 'N/A'}
                </div>
                <div className="debug-person-field">
                  <strong>Doc ID:</strong> {selectedPerson.docId ?? 'N/A'}
                </div>
                <div className="debug-person-field">
                  <strong>Score:</strong> {selectedPerson.score != null ? String(selectedPerson.score) : 'N/A'}
                </div>
                <div className="debug-person-field">
                  <strong>BBox / Position:</strong> {selectedPerson.bbox ? JSON.stringify(selectedPerson.bbox) : (selectedPerson.position ? JSON.stringify(selectedPerson.position) : 'N/A')}
                </div>
                <div className="debug-person-field">
                  <strong>Raw Object:</strong>
                  <pre className="debug-person-pre">{JSON.stringify(selectedPerson, null, 2)}</pre>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default BufferDebugPanel;
