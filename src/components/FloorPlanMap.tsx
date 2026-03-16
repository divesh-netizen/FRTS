import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import BufferDebugPanel from './BufferDebugPanel';
import FloorPlanInfoPanel from './FloorPlanInfoPanel';
import createFrameSnapshot from '../utils/FrameSnapshot';
import resolveMotion from '../utils/motionResolver';
import interpolationEngine from '../utils/interpolationEngine';
import { useGridSettings } from '../services/gridSettings';
import { usePreferences } from '../context/PreferencesContext';
import imageService from '../services/imageService';

const safeParseAttributes = (raw) => {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return null;
};

const getTopAttribute = (group = {}) => {
  if (!group || typeof group !== 'object') return null;
  const entries = Object.entries(group);
  if (!entries.length) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0];
};

const parseDocId = (docId) => {
  if (!docId || typeof docId !== 'string') {
    return {
      cameraId: null,
      hash: null,
      full: null
    };
  }

  const parts = docId.split('_');

  return {
    cameraId: parts[0] || null,
    hash: parts[parts.length - 1] || null,
    full: docId
  };
};

const formatLabel = (key = '') =>
  String(key)
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const DEFAULT_MOVEMENT_THRESHOLDS = {
  jitter_px: 10,
  stationary_px: 20,
  valid_move_px: 40,
  teleport_px: 300
};

const FloorPlanMap = ({
  people: propsPeople,
  playbackState = {},
  loading = false,
  isFloorPlanFocus,
  setIsFloorPlanFocus
}) => {
  // Grid / movement settings (dynamic)
  const { MOVEMENT_THRESHOLDS_PX } = useGridSettings();
  const movementThresholds = useMemo(() => {
    // Defensive: ensure we always have numbers for keys
    if (
      MOVEMENT_THRESHOLDS_PX &&
      typeof MOVEMENT_THRESHOLDS_PX === 'object' &&
      Number.isFinite(MOVEMENT_THRESHOLDS_PX.jitter_px) &&
      Number.isFinite(MOVEMENT_THRESHOLDS_PX.stationary_px) &&
      Number.isFinite(MOVEMENT_THRESHOLDS_PX.valid_move_px) &&
      Number.isFinite(MOVEMENT_THRESHOLDS_PX.teleport_px)
    ) {
      return MOVEMENT_THRESHOLDS_PX;
    }
    return DEFAULT_MOVEMENT_THRESHOLDS;
  }, [MOVEMENT_THRESHOLDS_PX]);

  const [resolvedPeople, setResolvedPeople] = useState([]);
  const [renderedPeople, setRenderedPeople] = useState([]);

  const prevFrameRef = useRef(null);
  const lastTimeRef = useRef(null);

  const rafReaderRef = useRef(null);
  const engineActiveRef = useRef(false);

  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [actualImageSize, setActualImageSize] = useState({ width: 0, height: 0 });
  const [imageOffset, setImageOffset] = useState({ x: 0, y: 0 });

  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const [hoveredId, setHoveredId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const containerRef = useRef(null);
  const imageRef = useRef(null);
  const svgRef = useRef(null);

  const memoizedPeople = useMemo(() => propsPeople || [], [propsPeople]);

  useEffect(() => {
    prevFrameRef.current = null;
    lastTimeRef.current = null;

    interpolationEngine.reset();
    engineActiveRef.current = false;

    setResolvedPeople([]);
    setRenderedPeople([]);
  }, [playbackState?.date]);

  useEffect(() => {
    if (playbackState?.currentTime == null) return;

    const currentTime = playbackState.currentTime;
    const lastTime = lastTimeRef.current;

    const isSeek =
      lastTime !== null &&
      Math.abs(currentTime - lastTime) > 1;

    lastTimeRef.current = currentTime;

    if (isSeek) {
      interpolationEngine.reset();
      engineActiveRef.current = false;
    }

    const currentFrame = createFrameSnapshot(
      playbackState.currentTime,
      memoizedPeople
    );

    if (!prevFrameRef.current) {
      const initial = currentFrame.people.map((p, idx) => ({
        derivedId: `p-${idx}`,
        x: p.x,
        y: p.y,
        source: memoizedPeople[idx] || {}
      }));

      setResolvedPeople(initial);
      setRenderedPeople(initial);

      prevFrameRef.current = {
        ...currentFrame,
        people: initial.map((p) => ({
          x: p.x,
          y: p.y,
          derivedId: p.derivedId
        }))
      };

      interpolationEngine.reset();
      engineActiveRef.current = false;
      return;
    }

    // <-- important: pass dynamic movement thresholds into resolver -->
    const resolved = resolveMotion(
      prevFrameRef.current,
      currentFrame,
      movementThresholds
    );

    const nextResolved = resolved.map((r, idx) => ({
      derivedId: r.derivedId,
      x: r.end.x,
      y: r.end.y,
      classification: r.classification,
      source: memoizedPeople[idx] || {}
    }));

    setResolvedPeople(nextResolved);

    prevFrameRef.current = {
      ...currentFrame,
      people: resolved.map((r) => ({
        x: r.end.x,
        y: r.end.y,
        derivedId: r.derivedId
      }))
    };

    const hasMoving = resolved.some((m) => m.classification === 'moving');
    const playbackIsPlaying = !!playbackState.isPlaying;
    const playbackSpeed = playbackState.playbackSpeed || 1;

    interpolationEngine.updatePlaybackState({
      isPlaying: playbackIsPlaying,
      playbackSpeed
    });

    if (hasMoving && playbackIsPlaying && !isSeek) {
      const motions = resolved.map((m) => ({
        derivedId: m.derivedId,
        start: m.start,
        end: m.end,
        classification: m.classification
      }));

      interpolationEngine.setTargets(motions);
      interpolationEngine.start();
      engineActiveRef.current = true;
    } else {
      interpolationEngine.reset();
      engineActiveRef.current = false;
      setRenderedPeople(nextResolved);
    }
  }, [
    memoizedPeople,
    playbackState?.currentTime,
    playbackState?.isPlaying,
    playbackState?.playbackSpeed,
    movementThresholds
  ]);

  useEffect(() => {
    let cancelled = false;

    const readLoop = () => {
      if (cancelled) return;

      if (!engineActiveRef.current) {
        rafReaderRef.current = requestAnimationFrame(readLoop);
        return;
      }

      const posMap = interpolationEngine.getPositions();
      if (!posMap || posMap.size === 0) {
        rafReaderRef.current = requestAnimationFrame(readLoop);
        return;
      }

      const composed = renderedPeople.map((prev) => {
        const pos = posMap.get(prev.derivedId);
        if (!pos) return prev;
        return {
          ...prev,
          x: pos.x,
          y: pos.y
        };
      });

      setRenderedPeople(composed);
      rafReaderRef.current = requestAnimationFrame(readLoop);
    };

    rafReaderRef.current = requestAnimationFrame(readLoop);

    return () => {
      cancelled = true;
      if (rafReaderRef.current) cancelAnimationFrame(rafReaderRef.current);
      rafReaderRef.current = null;
    };
  }, [renderedPeople]);

  //Image loading from blob
  const { preferences } = usePreferences();
  const [imagePath, setImagePath] = useState(null);
  const [imageError, setImageError] = useState(null);

  useEffect(() => {
  const loadFloorPlan = async () => {
    if (!preferences?.length) return;

    try {
      setImageLoaded(false);
      setImageError(null);

      const { url, width, height } =
        await imageService.loadFloorPlanFromPreferences(preferences);

      setImagePath(url);
      setImageDimensions({ width, height });
      setImageLoaded(true);

    } catch (error) {
      console.error('Failed to load floor plan:', error);

      setImageError('No floor plan found for this store.');
      setImageLoaded(false);
    }
  };

  loadFloorPlan();
}, [preferences]);

  useEffect(() => {
    let timeoutId;
    const updateSizes = () => {
      if (containerRef.current && imageRef.current && imageLoaded) {
        const rect = containerRef.current.getBoundingClientRect();
        const containerAspect = rect.width / rect.height;
        const imageAspect = imageDimensions.width / imageDimensions.height || 1;

        let w, h, ox, oy;
        if (imageAspect > containerAspect) {
          w = rect.width;
          h = rect.width / imageAspect;
          ox = 0;
          oy = (rect.height - h) / 2;
        } else {
          w = rect.height * imageAspect;
          h = rect.height;
          ox = (rect.width - w) / 2;
          oy = 0;
        }

        setActualImageSize({ width: w, height: h });
        setImageOffset({ x: ox, y: oy });
      }
    };

    const debounced = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(updateSizes, 100);
    };

    updateSizes();
    window.addEventListener('resize', debounced);
    return () => {
      window.removeEventListener('resize', debounced);
      clearTimeout(timeoutId);
    };
  }, [imageLoaded, imageDimensions]);

  const mapCoordinate = useCallback((coord, isX = true) => {
    if (!imageDimensions.width || !actualImageSize.width || Number.isNaN(coord)) return 0;
    const original = isX ? imageDimensions.width : imageDimensions.height;
    const displayed = isX ? actualImageSize.width : actualImageSize.height;
    const offset = isX ? imageOffset.x : imageOffset.y;
    const scale = displayed / original;
    return Math.round((coord * scale + offset) * 100) / 100;
  }, [imageDimensions, actualImageSize, imageOffset]);

  const isPointInBounds = useCallback((x, y) => {
    if (x < 0 || x > imageDimensions.width || y < 0 || y > imageDimensions.height) return false;
    const mx = mapCoordinate(x, true);
    const my = mapCoordinate(y, false);
    return (
      mx >= imageOffset.x &&
      mx <= imageOffset.x + actualImageSize.width &&
      my >= imageOffset.y &&
      my <= imageOffset.y + actualImageSize.height
    );
  }, [imageDimensions, actualImageSize, imageOffset, mapCoordinate]);

  const handleZoomIn = useCallback(() => {
    setZoomLevel((z) => Math.min(z * 1.2, 5));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoomLevel((z) => {
      const nz = Math.max(z / 1.2, 0.5);
      if (nz <= 1) setPanOffset({ x: 0, y: 0 });
      return nz;
    });
  }, []);

  const handleResetZoom = useCallback(() => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  const handleMouseMove = useCallback((e) => {
    if (isDragging && zoomLevel > 1) {
      setPanOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
    }
  }, [isDragging, zoomLevel, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const activeId = selectedId ?? hoveredId;

  const activePerson = useMemo(
    () => renderedPeople.find((p) => p.derivedId === activeId) || null,
    [activeId, renderedPeople]
  );

  const tooltipPosition = useMemo(() => {
    if (!activePerson) return null;
    const x = mapCoordinate(activePerson.x, true);
    const y = mapCoordinate(activePerson.y, false);
    return {
      x: Math.round(x * zoomLevel + panOffset.x + 12),
      y: Math.round(y * zoomLevel + panOffset.y - 10)
    };
  }, [activePerson, mapCoordinate, zoomLevel, panOffset]);

  const renderedPeopleNodes = useMemo(() => {
    return renderedPeople.map((p) => {
      const x = mapCoordinate(p.x, true);
      const y = mapCoordinate(p.y, false);
      if (Number.isNaN(x) || Number.isNaN(y) || !isPointInBounds(p.x, p.y)) return null;

      return (
        <g key={p.derivedId} className="person-marker">
          <circle
            cx={x}
            cy={y}
            r="6"
            fill="#E12424"
            stroke="#FFFFFF"
            strokeWidth="2"
            onMouseEnter={() => setHoveredId(p.derivedId)}
            onMouseLeave={() => setHoveredId(null)}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId((prev) => (prev === p.derivedId ? null : p.derivedId));
            }}
          />
        </g>
      );
    }).filter(Boolean);
  }, [renderedPeople, mapCoordinate, isPointInBounds]);

  const parsedAttributes = useMemo(
    () => (activePerson ? safeParseAttributes(activePerson.source?.attributes) : null),
    [activePerson]
  );

  const renderedAttributes = useMemo(() => {
    if (!parsedAttributes || typeof parsedAttributes !== 'object') return null;
    return Object.keys(parsedAttributes).map((groupKey) => {
      const top = getTopAttribute(parsedAttributes[groupKey]);
      if (!top) return null;
      return (
        <div key={groupKey} style={{ marginBottom: 4 }}>
          <strong>{formatLabel(groupKey)}</strong>: {formatLabel(top[0])} ({Number(top[1]).toFixed(1)}%)
        </div>
      );
    });
  }, [parsedAttributes]);

  if (imageError) {

    return (
      <div className="floor-plan-loading">
        <div className="loading-error">
          {imageError}
        </div>
      </div>
    );
  }

  if (!imageLoaded) {
  return (
    <div className="floor-plan-loading improved-loading">
      <div className="loading-card">
        <div className="spinner-ring"></div>
        <h3>Loading Floor Plan</h3>
        <div className="loading-progress-bar">
          <div className="loading-progress-animated"></div>
        </div>
      </div>
    </div>
  );
}

  return (
    <div className="floor-plan-map-container" onClick={() => setSelectedId(null)}>
      <div
        ref={containerRef}
        className={`floor-plan-image-container ${zoomLevel > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'}`}
        onMouseDown={(e) => {
          if (zoomLevel > 1) {
            setIsDragging(true);
            setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
          }
        }}
        style={{ position: 'relative' }}
      >
        <div
          className="floor-plan-content"
          style={{
            transform: `scale(${zoomLevel}) translate(${panOffset.x / zoomLevel}px, ${panOffset.y / zoomLevel}px)`
          }}
        >
          <img ref={imageRef} src={imagePath} alt="Floor Plan" className="floor-plan-image" />
          <svg ref={svgRef} className="floor-plan-overlay" aria-hidden="true" focusable="false">
            {renderedPeopleNodes}
          </svg>
        </div>

        {activePerson && tooltipPosition && (
          <div
            className="person-tooltip"
            style={{
              position: 'fixed',
              left: tooltipPosition.x,
              top: tooltipPosition.y,
              transform: 'translate(8px, 8px)',
              background: 'rgba(113, 109, 109, 0.9)',
              color: '#fff',
              padding: '8px 10px',
              borderRadius: '8px',
              fontSize: '11px',
              minWidth: '160px',
              zIndex: 99999,
              pointerEvents: 'none',
              whiteSpace: 'nowrap'
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Person details"
          >
            {(() => {
              const { cameraId, hash, full } = parseDocId(activePerson.source?.docId);

              return (
                <div style={{ marginBottom: 8 }}>
                  {cameraId && (
                    <div style={{ fontWeight: 700 }}>
                      Camera Channel: {cameraId}
                    </div>
                  )}

                  {hash && (
                    <div style={{ fontSize: 11, opacity: 0.9 }}>
                      Person ID: {hash}
                    </div>
                  )}

                  {full && (
                    <div style={{ fontSize: 10, opacity: 0.7, marginTop: 4 }}>
                      Doc ID: {full}
                    </div>
                  )}
                </div>
              );
            })()}

            {renderedAttributes}
          </div>
        )}
      </div>

      <FloorPlanInfoPanel
        imageDimensions={imageDimensions}
        actualImageSize={actualImageSize}
        renderedPeopleCount={renderedPeople.length}
        loading={loading}
        zoomLevel={zoomLevel}
        handleZoomIn={handleZoomIn}
        handleZoomOut={handleZoomOut}
        handleResetZoom={handleResetZoom}
        isFloorPlanFocus={isFloorPlanFocus}
        setIsFloorPlanFocus={setIsFloorPlanFocus}
      />


      <div className="debug-panel-container">
        <BufferDebugPanel
          bufferStats={playbackState?.bufferStats}
          currentTime={playbackState?.currentTime}
          bufferRange={playbackState?.bufferRange}
          loading={loading}
        />
      </div>
    </div>
  );
};

export default FloorPlanMap;
