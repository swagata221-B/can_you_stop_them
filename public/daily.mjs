export const DRILL_SECONDS = 60;
const DAY_MS = 86_400_000;
export const STARTERS = ['Fahim', 'Tether', 'Zub', 'Mushi'];

const objectives = [
  { title: 'Save four drones and earn 250 points', test: run => run.drones >= 4 && run.score >= 250 },
  { title: 'Hold the campus for two minutes', test: run => run.time >= 120 || run.won },
  { title: 'Earn 500 points before the run ends', test: run => run.score >= 500 },
  { title: 'Defeat Breaker with at least two drones left', test: run => run.won && run.drones >= 2 },
  { title: 'Clear 20 enemies in one run', test: run => run.kills >= 20 },
];

const drillObjectives = [
  { title: 'Save four drones and get a student KO', test: run => run.drones >= 4 && run.defenderKills >= 1 },
  { title: 'Defeat three enemies with students', test: run => run.defenderKills >= 3 },
  { title: 'Deploy three students and get a student KO', test: run => run.deployments >= 3 && run.defenderKills >= 1 },
];

const dayNumber = date => Math.floor(Date.parse(date + 'T00:00:00Z') / DAY_MS);
export const objectiveFor = date => objectives[dayNumber(date) % objectives.length];
export const drillObjectiveFor = date => drillObjectives[dayNumber(date) % drillObjectives.length];
export const dayOffset = (date, days) => new Date((dayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10);

export function recordRun(history, run, drill = false) {
  const previous = history[run.date] ?? {};
  const updated = drill ? {
    ...previous,
    drillBest: Math.max(previous.drillBest ?? 0, run.score),
    drillCleared: Boolean(previous.drillCleared || (run.won && (run.mission || drillObjectiveFor(run.date).test(run)))),
  } : {
    ...previous,
    best: Math.max(previous.best ?? 0, run.score),
    cleared: Boolean(previous.cleared || objectiveFor(run.date).test(run)),
    pick: previous.pick,
  };
  return { ...history, [run.date]: updated };
}

export function streak(history, date) {
  let day = history[date]?.best !== undefined ? date : dayOffset(date, -1);
  let count = 0;
  while (history[day]?.best !== undefined) {
    count++;
    day = dayOffset(day, -1);
  }
  return count;
}
