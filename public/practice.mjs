const storageKey = 'mist-practice-bests-v1';

function readBests() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  } catch {
    return {};
  }
}

let bests = readBests();

// Layouts vary in difficulty, so records compare attempts on the same layout.
export function practiceBest(mission) {
  const best = bests[`${mission.id}:${mission.variant}`];
  return Number.isInteger(best) && best >= 0 && best <= mission.duration ? best : null;
}

export function recordPractice(mission, result) {
  const previous = practiceBest(mission);
  const elapsed = mission.duration - result.remaining;
  const personalBest = result.won && (previous === null || elapsed < previous);
  if (personalBest) {
    bests = {...bests, [`${mission.id}:${mission.variant}`]:elapsed};
    try { localStorage.setItem(storageKey,JSON.stringify(bests)); } catch {}
  }
  return {best:personalBest ? elapsed : previous, personalBest};
}
