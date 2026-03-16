import React from "react";

const AutoGridLoader = ({ autoGridProgress }) => {


    return (
        <div className="autogrid-loading-overlay">
            <div className="autogrid-loading-card">
                <h3>Generating Zones</h3>

                <p>
                    {autoGridProgress.completed} / {autoGridProgress.total} zones created
                </p>

                <div className="autogrid-progress-bar">
                    <div
                        className="autogrid-progress-fill"
                        style={{
                            width: `${Math.round(
                                (autoGridProgress.completed / autoGridProgress.total) * 100
                            )}%`
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

export default AutoGridLoader;