const distanceSq = (a, b) => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
};

const generateId = (() => {
  let c = 0;
  return () => `p-${++c}`;
})();

const MAX_WALKING_SPEED_PX = 50;
const MAX_RUNNING_SPEED_PX = 120;

const velocityHistory = new Map();
const smoothedPositions = new Map();

const predictPosition = (prev, derivedId) => {
  const history = velocityHistory.get(derivedId);
  if (!history || history.length < 2) return prev;

  const lastVel = history[history.length - 1];

  return {
    x: prev.x + lastVel.vx,
    y: prev.y + lastVel.vy
  };
};

const smoothPosition = (derivedId, rawPos, valid_move_px) => {
  const prevSmoothed = smoothedPositions.get(derivedId);

  if (!prevSmoothed) {
    smoothedPositions.set(derivedId, { ...rawPos });
    return rawPos;
  }

  const dx = rawPos.x - prevSmoothed.x;
  const dy = rawPos.y - prevSmoothed.y;
  const distance = Math.sqrt(dx * dx + dy * dy);

  let alpha;

  if (distance > valid_move_px * 3) {
    alpha = 0.85;
  } else if (distance > valid_move_px * 1.5) {
    alpha = 0.7;
  } else if (distance > valid_move_px) {
    alpha = 0.6;
  } else {
    alpha = 0.4;
  }

  const smoothed = {
    x: prevSmoothed.x + (rawPos.x - prevSmoothed.x) * alpha,
    y: prevSmoothed.y + (rawPos.y - prevSmoothed.y) * alpha
  };

  smoothedPositions.set(derivedId, smoothed);
  return smoothed;
};

const updateVelocity = (derivedId, prev, curr) => {
  const vx = curr.x - prev.x;
  const vy = curr.y - prev.y;

  let history = velocityHistory.get(derivedId) || [];
  history.push({ vx, vy });

  if (history.length > 3) history = history.slice(-3);

  velocityHistory.set(derivedId, history);
};

const resolveMotion = (prevFrame, currentFrame, movementThresholdsPx) => {
  if (!movementThresholdsPx) return [];

  const {
    jitter_px,
    stationary_px,
    valid_move_px,
    teleport_px
  } = movementThresholdsPx;

  const isJitterMovement = (d) => d <= jitter_px;
  const isStationaryMovement = (d) => d <= stationary_px;
  const isTeleportMovement = (d) => d >= teleport_px;

  const results = [];
  const usedPrev = new Set();
  const usedCurr = new Set();

  const prevPeople = prevFrame?.people || [];
  const currPeople = currentFrame?.people || [];

  const timeDelta =
    currentFrame.timestamp && prevFrame.timestamp
      ? (currentFrame.timestamp - prevFrame.timestamp) / 1000
      : 1;

  for (let i = 0; i < currPeople.length; i++) {
    if (usedCurr.has(i)) continue;
    const curr = currPeople[i];

    for (let j = 0; j < prevPeople.length; j++) {
      if (usedPrev.has(j)) continue;
      const prev = prevPeople[j];

      const d = Math.sqrt(distanceSq(curr, prev));

      if (d <= stationary_px * 2) {
        usedPrev.add(j);
        usedCurr.add(i);

        const smoothed = smoothPosition(
          prev.derivedId,
          curr,
          valid_move_px
        );

        let classification = 'moving';
        let finalPosition = smoothed;

        if (isJitterMovement(d)) {
          classification = 'static';
          finalPosition = prev;
        } else if (!isStationaryMovement(d)) {
          const prevSmooth =
            smoothedPositions.get(prev.derivedId) || prev;
          updateVelocity(prev.derivedId, prevSmooth, smoothed);
        }

        results.push({
          derivedId: prev.derivedId,
          start: { ...prev },
          end: { ...finalPosition },
          classification,
          confidence: 'high',
          distance: d
        });

        break;
      }
    }
  }

  for (let i = 0; i < currPeople.length; i++) {
    if (usedCurr.has(i)) continue;
    const curr = currPeople[i];

    let bestIdx = -1;
    let bestScore = Infinity;

    for (let j = 0; j < prevPeople.length; j++) {
      if (usedPrev.has(j)) continue;
      const prev = prevPeople[j];

      const d = Math.sqrt(distanceSq(curr, prev));

      if (isTeleportMovement(d)) continue;

      const maxSpeed = MAX_RUNNING_SPEED_PX * timeDelta;
      if (d > maxSpeed) continue;

      const predicted = predictPosition(prev, prev.derivedId);
      const predictionError = Math.sqrt(distanceSq(curr, predicted));

      let score = d;

      if (
        velocityHistory.has(prev.derivedId) &&
        velocityHistory.get(prev.derivedId).length >= 2
      ) {
        score += predictionError * 1.5;
      }

      if (curr.derivedId && curr.derivedId === prev.derivedId) {
        score -= valid_move_px;
      }

      if (score < bestScore) {
        bestScore = score;
        bestIdx = j;
      }
    }

    if (bestIdx !== -1) {
      const prev = prevPeople[bestIdx];
      const d = Math.sqrt(distanceSq(curr, prev));

      const walkLimit = MAX_WALKING_SPEED_PX * timeDelta;

      if (d <= walkLimit || bestScore < walkLimit) {
        usedPrev.add(bestIdx);
        usedCurr.add(i);

        const smoothed = smoothPosition(
          prev.derivedId,
          curr,
          valid_move_px
        );

        const prevSmooth =
          smoothedPositions.get(prev.derivedId) || prev;

        updateVelocity(prev.derivedId, prevSmooth, smoothed);

        results.push({
          derivedId: prev.derivedId,
          start: { ...prev },
          end: { ...smoothed },
          classification: 'moving',
          confidence: 'medium',
          distance: d
        });
      }
    }
  }

  for (let i = 0; i < currPeople.length; i++) {
    if (usedCurr.has(i)) continue;
    const curr = currPeople[i];

    const newId = generateId();
    smoothedPositions.set(newId, { ...curr });

    results.push({
      derivedId: newId,
      start: { ...curr },
      end: { ...curr },
      classification: 'new',
      confidence: 'new',
      distance: 0
    });
  }

  for (let j = 0; j < prevPeople.length; j++) {
    if (!usedPrev.has(j)) {
      const prev = prevPeople[j];
      velocityHistory.delete(prev.derivedId);
      smoothedPositions.delete(prev.derivedId);
    }
  }

  return results;
};

export default resolveMotion;
