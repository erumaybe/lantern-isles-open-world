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

/** The hour each phase begins at, on a clock of 24. Within a phase the hands move evenly. */
const HOURS = { Dawn: 4.5, Day: 6, Dusk: 17, Night: 20 };
/** What the clock counts down to in each phase: the night while it is light, then the dawn, then the day. */
const COMING = { Day: 'Night', Dusk: 'Night', Night: 'Dawn', Dawn: 'Day' };
/** The hour on the isles' clock: {hour, minute, text}, as in 14:32. */
function hourOfDay(clock) {
  const { phase, into } = timeOfDay(clock);
  const next = PHASES[(PHASES.findIndex((p) => p.name === phase) + 1) % PHASES.length].name;
  const minutes = Math.floor((HOURS[phase] + ((HOURS[next] - HOURS[phase] + 24) % 24) * into) * 60 + 1e-6) % 1440;
  const [hour, minute] = [Math.floor(minutes / 60), minutes % 60];
  return { hour, minute, text: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
}
/** What comes next and in how many seconds of play: {name, left, text}, as in "Night in 3:12". */
function comingUp(clock) {
  const { phase, second } = timeOfDay(clock);
  const name = COMING[phase];
  const left = (PHASES.find((p) => p.name === name).from - second + CYCLE) % CYCLE;
  const whole = Math.ceil(left - 1e-6);
  return { name, left, text: `${name} in ${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}` };
}

Object.assign(Isles, { PHASES, hourOfDay, comingUp, CYCLE, FIRST_NIGHT, timeOfDay, nightfall, isNight });
})();
