const FloorPlanInfoPanel = (props) => {
    return (
        <div className="floor-plan-info-panel" aria-hidden={false}>
            <div className="info-stats" aria-hidden={false}>
                <div className="info-stat">
                    <span className="info-icon info-icon-red">■</span>
                    <span>
                        Floor Plan: {props.imageDimensions.width}×{props.imageDimensions.height}px
                    </span>
                </div>

                <div className="info-stat">
                    <span className="info-icon info-icon-orange">●</span>
                    <span>
                        Display: {Math.round(props.actualImageSize.width)}×
                        {Math.round(props.actualImageSize.height)}px
                    </span>
                </div>

                <div className="info-stat">
                    <span className="info-icon info-icon-red">◉</span>
                    <span>{props.renderedPeopleCount} Targets</span>
                    {props.loading && <span className="loading-text">Loading...</span>}
                </div>
            </div>

            <div className="info-controls" role="group" aria-label="Floor plan zoom and view controls">
                <button
                    className="zoom-btn zoom-out"
                    onClick={props.handleZoomOut}
                    disabled={props.zoomLevel <= 0.5}
                    title="Zoom Out"
                >
                    −
                </button>

                <button className="zoom-level zoom-level-clickable" title="Reset zoom to 100%"
                    onClick={props.handleResetZoom}
                >
                    {Math.round(props.zoomLevel * 100)}%
                </button>

                <button className="zoom-btn zoom-in" title="Zoom In"
                    onClick={props.handleZoomIn}
                    disabled={props.zoomLevel >= 5}
                >
                    +
                </button>
                <button
                    className={`floorplan-focus-btn ${props.isFloorPlanFocus ? 'is-active' : ''}`}
                    onClick={() => props.setIsFloorPlanFocus(v => !v)}
                >
                    {props.isFloorPlanFocus ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                            <polyline points="9 3 3 3 3 9" />
                            <polyline points="15 21 21 21 21 15" />
                            <line x1="3" y1="3" x2="10" y2="10" />
                            <line x1="21" y1="21" x2="14" y2="14" />
                        </svg>
                    ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                            <polyline points="15 3 21 3 21 9" />
                            <polyline points="9 21 3 21 3 15" />
                            <line x1="21" y1="3" x2="14" y2="10" />
                            <line x1="3" y1="21" x2="10" y2="14" />
                        </svg>
                    )}
                </button>
            </div>
        </div>
    );
};

export default FloorPlanInfoPanel;
