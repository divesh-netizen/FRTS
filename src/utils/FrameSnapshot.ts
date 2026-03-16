const createFrameSnapshot = (timestamp, detections = []) => {
  if (!Array.isArray(detections)) {
    return {
      timestamp,
      people: []
    };
  }

  const people = detections
    .map((d, idx) => {
      const x = Number(d.x ?? d.map_x ?? d.mapX ?? d.map_coords?.[0]);
      const y = Number(d.y ?? d.map_y ?? d.mapY ?? d.map_coords?.[1]);

      if (Number.isNaN(x) || Number.isNaN(y)) {
        return null;
      }

      return {
        x,
        y,
        sourceId:
          d.id ??
          d.personId ??
          d.trackId ??
          d.docId ??
          d.personHash ??
          idx
      };
    })
    .filter(Boolean);

  return {
    timestamp,
    people
  };
};

export default createFrameSnapshot;
