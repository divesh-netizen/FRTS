import { useMemo, useRef } from 'react';

const ICONS = {
  active: (
    <svg width="10" height="10" viewBox="0 0 10 10">
      <circle cx="5" cy="5" r="5" fill="#10B981" />
    </svg>
  ),
  inactive: (
    <svg width="10" height="10" viewBox="0 0 10 10">
      <circle cx="5" cy="5" r="5" fill="#6B7280" />
    </svg>
  )
};

const CameraStatusPanel = ({
  cameraStats = [],
  currentEpoch,
  loading = false
}) => {
  const historyRef = useRef(new Map());

  const cameras = useMemo(() => {
    const result = [];

    for (const entry of cameraStats) {
      if (!entry || typeof entry !== 'object') continue;

      const pair = Object.entries(entry)[0];
      if (!pair) continue;

      const [cameraId, hasFrame] = pair;
      const prev = historyRef.current.get(cameraId);

      const lastSeen = hasFrame
        ? currentEpoch
        : prev?.lastSeen ?? null;

      const camera = {
        cameraId: String(cameraId),
        active: Boolean(hasFrame),
        lastSeen
      };

      historyRef.current.set(cameraId, camera);
      result.push(camera);
    }

    result.sort((a, b) => Number(a.cameraId) - Number(b.cameraId));
    return result;
  }, [cameraStats, currentEpoch]);

  const summary = useMemo(() => {
    let active = 0;

    for (const c of cameras) {
      if (c.active) active++;
    }

    return {
      total: cameras.length,
      active,
      inactive: cameras.length - active
    };
  }, [cameras]);

  if (loading) {
    return (
      <div className="camera-status-panel">
        <div className="camera-status-header">
          <h3 className="panel-title">Camera Status</h3>
        </div>
        <div className="camera-status-loading">
          Loading camera status…
        </div>
      </div>
    );
  }

  return (
    <div className="camera-status-panel">
      <div className="camera-status-header">
        <h3 className="panel-title">Camera Status</h3>

        <div className="status-summary">
          <span className="summary-item active">
            {summary.active} active
          </span>
          <span className="summary-item inactive">
            {summary.inactive} missing
          </span>
        </div>
      </div>

      {summary.total === 0 ? (
        <div className="camera-status-empty">
          No camera data for this second
        </div>
      ) : (
        <div className="camera-grid">
          {cameras.map((c) => {
            const secondsAgo =
              !c.active && c.lastSeen !== null
                ? currentEpoch - c.lastSeen
                : null;

            return (
              <div
                key={c.cameraId}
                className={`camera-tile ${
                  c.active ? 'active' : 'inactive'
                }`}
              >
                <div className="camera-tile-top">
                  {c.active ? ICONS.active : ICONS.inactive}
                  <span className="camera-id">
                    {c.cameraId}
                  </span>
                </div>

                <div className="camera-tile-bottom">
                  {c.active ? (
                    <span className="camera-now">online</span>
                  ) : secondsAgo !== null ? (
                    <span className="camera-last-seen">
                      {secondsAgo}s ago
                    </span>
                  ) : (
                    <span className="camera-last-seen">
                      offline
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CameraStatusPanel;
