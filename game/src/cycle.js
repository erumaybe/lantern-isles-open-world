// The time of day: day, dusk, night and dawn follow each other for ever. It changes how the isles look and how bold
// their creatures are; it never ends a voyage.
(() => {
const Isles = (globalThis.Isles ??= {});

/** The phases in order, each with its length in seconds. A voyage begins on the morning of Day 1. */
const PHASES = [['Day', 432], ['Dusk', 216], ['Night', 252], ['Dawn', 120]].map(([name, lasts]) => ({ name, lasts }));
PHASES.reduce((from, phase) => (phase.from = from) + phase.lasts, 0);
const CYCLE = PHASES.reduce((sum, { lasts }) => sum + lasts, 0);
const [, , NIGHT, DAWN] = PHASES;
/** When the first night falls: all seven beacons before then earn the First Night bonus. */
const FIRST_NIGHT = NIGHT.from;

/**
 * The time of day `clock` seconds into a voyage: {phase, day, second, into}. `second` counts from the cycle's morning
 * and `into` runs from 0 to 1 through the phase. A new day is counted from its dawn.
 */
function timeOfDay(clock) {
  const second = clock % CYCLE;
  const phase = PHASES.findLast(({ from }) => second >= from);
  return { phase: phase.name, day: 1 + Math.floor((clock + CYCLE - DAWN.from) / CYCLE), second, into: (second - phase.from) / phase.lasts };
}
/** How much of the daylight is gone, 0 to 1: the look of the sky (sky.js) and the hunters in the dark (night.js) both go by it. */
function nightfall(clock) {
  const { second } = timeOfDay(clock);
  const back = Math.max(0, Math.min(1, (second - 900) / 100));
  return Math.max(0, Math.min(1, (second - 432) / 216)) * (1 - back * back * (3 - 2 * back));
}
const isNight = (clock) => timeOfDay(clock).phase === 'Night';

Object.assign(Isles, { CYCLE, FIRST_NIGHT, timeOfDay, nightfall, isNight });
})();
