// The music and the sea, all made on the spot with Web Audio: slow chords and a plucked tune that wander over a scale and never
// repeat, with a mood for the day, the night, the dark and the Storm Herald, and soft noise for waves, wind and rain.
(() => {
const Isles = (globalThis.Isles ??= {});

const note = (n) => 440 * 2 ** ((n - 69) / 12);
/** Chords as notes (60 is middle C), how long each lasts, the tune's scale, how often it plays, and how bright all is. */
const MOODS = {
  day: { chords: [[50, 57, 62, 66], [55, 59, 62, 69], [47, 54, 62, 66], [52, 59, 64, 67]], bar: 6, scale: [62, 64, 66, 69, 71, 74, 76, 78], pluck: 0.62, tone: 1500, level: 1 },
  night: { chords: [[45, 52, 60, 64], [41, 53, 57, 64], [48, 55, 59, 64], [43, 50, 59, 62]], bar: 7.5, scale: [69, 72, 74, 76, 79, 81], pluck: 0.36, tone: 900, level: 0.9 },
  dark: { chords: [[38, 45, 50, 53], [38, 46, 50, 53], [36, 43, 51, 55], [37, 45, 49, 52]], bar: 5, scale: [62, 65, 68, 69, 74], pluck: 0.2, tone: 560, level: 1 },
  herald: { chords: [[38, 45, 50, 53], [34, 41, 50, 53], [43, 46, 50, 55], [33, 45, 49, 52]], bar: 3, scale: [62, 65, 69, 70, 74, 77], pluck: 0.8, tone: 1300, level: 1.15, drum: true },
};

/** Picks the mood for where the voyage stands. */
function moodOf(game) {
  if (game.herald) return 'herald';
  const { state } = game.light;
  if (state === 'low' || (state === 'lantern' && game.light.hunters.length > 0)) return 'dark';
  return state === 'day' && game.weather.storm < 0.5 ? 'day' : state === 'day' ? 'dark' : 'night';
}

/** Starts the music on an awake AudioContext, into `out`. Nothing sounds until `follow` is first called. */
function createMusic(audio, out) {
  const bus = audio.createGain();
  bus.gain.value = 0;
  const soft = audio.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 1400;
  // A little echo stands in for a wide open bay.
  const echo = audio.createDelay(1);
  echo.delayTime.value = 0.42;
  const back = audio.createGain();
  back.gain.value = 0.36;
  soft.connect(bus);
  soft.connect(echo).connect(back).connect(echo);
  back.connect(bus);
  bus.connect(out);

  const hiss = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  /** Endless noise through a filter: waves, wind or rain by its pitch. */
  const noise = (type, pitch, q) => {
    const source = audio.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    const filter = audio.createBiquadFilter();
    Object.assign(filter, { type });
    filter.frequency.value = pitch;
    filter.Q.value = q;
    const level = audio.createGain();
    level.gain.value = 0;
    for (const slow of [filter.frequency, filter.Q, level.gain]) slow.automationRate = 'k-rate'; // they drift: once a block will do
    source.connect(filter).connect(level).connect(out);
    source.start();
    return { filter, level };
  };
  const [waves, wind, rain] = [noise('lowpass', 420, 0.3), noise('bandpass', 380, 1.6), noise('highpass', 2600, 0.2)];

  const voice = (pitch, at, lasts, level, type, attack, desk = audio, into = soft) => {
    const tone = desk.createOscillator();
    const gain = desk.createGain();
    tone.type = type;
    tone.frequency.value = pitch;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + lasts);
    tone.connect(gain).connect(into);
    tone.start(at);
    tone.stop(at + lasts + 0.05);
  };
  /**
   * The slow chords, eight voices each, are worked out once in the background and kept: playing one is then a single source for the
   * sound thread instead of eight, all the time. Asked for one bar ahead; a chord that is not ready yet is played voice by voice.
   */
  const pads = new Map();
  const chordOf = (m, chord, at, desk = audio, into = soft) => chord.forEach((n, i) => {
    voice(note(n), at + i * 0.05, m.bar * 1.25, 0.05 * m.level, i ? 'triangle' : 'sine', m.bar * 0.3, desk, into);
    voice(note(n) * 1.004, at + i * 0.05, m.bar * 1.25, 0.022 * m.level, 'sawtooth', m.bar * 0.35, desk, into);
  });
  function prepare(name, n) {
    const m = MOODS[name];
    const key = `${name}/${n % m.chords.length}`;
    if (pads.has(key)) return key;
    pads.set(key, null);
    const desk = new OfflineAudioContext(1, Math.ceil((m.bar * 1.25 + 0.3) * audio.sampleRate), audio.sampleRate);
    chordOf(m, m.chords[n % m.chords.length], 0, desk, desk.destination);
    desk.startRendering().then((piece) => pads.set(key, piece)).catch(() => {});
    return key;
  }
  const drum = (at, level) => {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.setValueAtTime(110, at);
    tone.frequency.exponentialRampToValueAtTime(42, at + 0.18);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
    tone.connect(gain).connect(bus);
    tone.start(at);
    tone.stop(at + 0.4);
  };

  soft.frequency.automationRate = bus.gain.automationRate = 'k-rate';
  let mood = 'day';
  let steered = { at: -1, on: null }; // the last time the levels were set, and whether the music was on
  let next = 0; // when the next bar starts, on the audio clock
  let bar = 0;
  let step = 3; // where in the scale the tune is
  function compose(at) {
    const m = MOODS[mood];
    const pad = pads.get(prepare(mood, bar));
    const chord = m.chords[bar++ % m.chords.length];
    prepare(mood, bar);
    soft.frequency.setTargetAtTime(m.tone, at, 1.2);
    if (pad) {
      const source = audio.createBufferSource();
      source.buffer = pad;
      source.connect(soft);
      source.start(at);
    } else chordOf(m, chord, at);
    const beats = m.drum ? 12 : 10;
    for (let i = 0; i < beats; i++) {
      const when = at + (i * m.bar) / beats;
      if (m.drum && [0, 3, 6, 8, 10].includes(i)) drum(when, i ? 0.2 : 0.34);
      if (Math.random() > m.pluck) continue;
      step = Math.max(0, Math.min(m.scale.length - 1, step + Math.floor(Math.random() * 5) - 2));
      voice(note(m.scale[step]), when, 1.5, 0.055 * m.level, 'triangle', 0.012);
    }
  }

  /** Called every frame, though it only acts five times a second: keeps the next bar written, and the noises in step with the weather. */
  function follow(game, on, playing) {
    const now = audio.currentTime;
    if (on === steered.on && now - steered.at < 0.2) return; // every setting costs the sound thread work, and the picture frames
    steered = { at: now, on };
    bus.gain.setTargetAtTime(on ? 0.85 : 0, now, 0.5);
    const { storm, rain: wet } = game.weather;
    const quiet = playing ? 1 : 0.4;
    const atSea = game.player.aboard ? 1 : Math.max(0.15, 1 - Math.max(0, game.world.nearestIsland(game.player.x, game.player.y).inland(game.player.x, game.player.y)) / 420);
    waves.level.gain.setTargetAtTime(quiet * (0.035 + 0.03 * atSea + 0.05 * storm) * (0.75 + 0.25 * Math.sin(now * 0.7)), now, 0.4);
    wind.level.gain.setTargetAtTime(quiet * (0.012 + 0.11 * storm) * (0.7 + 0.3 * Math.sin(now * 0.9 + 1)), now, 0.5);
    wind.filter.frequency.setTargetAtTime(340 + 160 * Math.sin(now * 0.5) + storm * 120, now, 0.5);
    rain.level.gain.setTargetAtTime(quiet * 0.035 * wet, now, 0.6);
    const wanted = moodOf(game);
    if (wanted !== mood) {
      mood = wanted;
      next = Math.min(next, now + 1); // it turns within a second
    }
    if (next < now) next = now + 0.1;
    if (on && next < now + 0.4) {
      compose(next);
      next += MOODS[mood].bar;
    }
  }
  /** One roll of thunder or a crash, `low` and long or near and sharp. */
  function rumble(low, lasts, level) {
    const source = audio.createBufferSource();
    source.buffer = hiss;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    const gain = audio.createGain();
    const now = audio.currentTime;
    filter.frequency.setValueAtTime(low * 4, now);
    filter.frequency.exponentialRampToValueAtTime(low, now + lasts * 0.7);
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + lasts);
    source.connect(filter).connect(gain).connect(out);
    source.start(now, Math.random());
    source.stop(now + lasts);
  }
  return { follow, rumble };
}

Object.assign(Isles, { MOODS, moodOf, createMusic });
})();
