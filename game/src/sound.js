// Small sounds made on the spot with Web Audio: no files. Silent until the first key or click. N turns all sound off, B only the music (music.js).
(() => {
const Isles = (globalThis.Isles ??= {});
const NOTES = {
  pickup: [[660, 0, 0.08], [990, 0.07, 0.12]],
  swing: [[240, 0, 0.07]],
  arrow: [[520, 0, 0.05], [260, 0.03, 0.07]],
  loose: [[180, 0, 0.09], [740, 0.02, 0.1], [370, 0.06, 0.14]],
  hit: [[150, 0, 0.1]],
  critical: [[150, 0, 0.12], [620, 0.02, 0.16]],
  dodge: [[300, 0, 0.06], [420, 0.04, 0.08]],
  tired: [[140, 0, 0.09]],
  guard: [[520, 0, 0.05]],
  glint: [[1760, 0, 0.09]],
  parry: [[1320, 0, 0.3], [1980, 0.02, 0.36], [880, 0, 0.18]],
  hurt: [[190, 0, 0.12], [120, 0.08, 0.18]],
  wrong: [[220, 0, 0.16], [165, 0.14, 0.26]],
  brazier: [[440, 0, 0.12], [660, 0.08, 0.2]],
  quest: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.26]],
  flare: [[523, 0, 0.3], [784, 0.03, 0.4], [1047, 0.06, 0.5]],
  hiss: [[196, 0, 0.18], [185, 0.05, 0.3]],
  charge: [[311, 0, 0.2], [466, 0.14, 0.24], [622, 0.3, 0.3]],
  bolt: [[1400, 0, 0.06], [90, 0.01, 0.4]],
  herald: [[73, 0, 1.4], [110, 0.1, 1.5], [116, 0.2, 1.4]],
  thunder: [],
  shard: [[1047, 0, 0.2], [1319, 0.08, 0.24], [1568, 0.16, 0.3], [2093, 0.24, 0.5]],
  fanfare: [[392, 0, 0.3], [523, 0.22, 0.3], [659, 0.44, 0.3], [784, 0.66, 0.9], [523, 0.68, 1], [1047, 1.2, 1.2], [659, 1.22, 1.3]],
  bite: [[880, 0, 0.07], [1175, 0.09, 0.07], [880, 0.18, 0.09]],
  craft: [[330, 0, 0.08], [330, 0.16, 0.08], [659, 0.32, 0.3]],
  splash: [[320, 0, 0.1], [420, 0.08, 0.14]],
  beacon: [[392, 0, 0.35], [523, 0.12, 0.35], [659, 0.24, 0.4], [784, 0.36, 0.8]],
};

function createSound() {
  let audio = null;
  let out = null; // everything goes through here, so that one switch silences it all
  let music = null;
  const kept = readSound();
  let [muted, musicOn] = [kept.muted, kept.music];
  /** Noise that goes with some of the sounds: how low, how long, how loud. */
  const RUMBLES = { thunder: [60, 2.6, 0.5], bolt: [220, 0.5, 0.4], flare: [900, 0.5, 0.1], herald: [70, 2, 0.35], splash: [500, 0.35, 0.12] };
  function wake() {
    try {
      audio ??= new AudioContext({ latencyHint: 'balanced', sampleRate: 24000 }); // plenty for soft tones, at half the work
      if (!out) {
        out = audio.createGain();
        out.gain.value = muted ? 0 : 1;
        out.connect(audio.destination);
        music = Isles.createMusic(audio, out);
      }
      if (audio.state === 'suspended') audio.resume();
    } catch {
      audio = null; // no sound device: the game plays on in silence
    }
  }
  /** Each sound is worked out once, in the background, and played from then on as one ready-made piece. */
  const ready = new Map();
  function prepare(name) {
    const notes = NOTES[name];
    ready.set(name, null);
    const lasts = Math.max(...notes.map(([, delay, length]) => delay + length)) + 0.02;
    const desk = new OfflineAudioContext(1, Math.ceil(lasts * audio.sampleRate), audio.sampleRate);
    ring(desk, desk.destination, notes, 0);
    desk.startRendering().then((piece) => ready.set(name, piece)).catch(() => {}); // failing that it is played note by note
  }
  function play(name) {
    if (!audio || muted) return;
    if (RUMBLES[name]) music?.rumble(...RUMBLES[name]);
    const notes = NOTES[name];
    if (notes.length === 0) return;
    const piece = ready.get(name);
    if (piece) {
      const source = audio.createBufferSource();
      source.buffer = piece;
      source.connect(out);
      source.start();
      return;
    }
    if (!ready.has(name)) prepare(name);
    ring(audio, out, notes, audio.currentTime);
  }
  function ring(audio, out, notes, from) {
    for (const [pitch, delay, length] of notes) {
      const at = from + delay;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = 'triangle';
      tone.frequency.value = pitch;
      gain.gain.setValueAtTime(0.13, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + length);
      tone.connect(gain).connect(out);
      tone.start(at);
      tone.stop(at + length);
    }
  }
  /** Keeps the music in step with the voyage; call it once a frame. */
  function follow(game, playing) {
    if (audio?.state === 'running' && !muted) music.follow(game, musicOn, playing);
  }
  function toggle() {
    muted = !muted;
    if (out) out.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, 0.05);
    saveSound({ muted, music: musicOn });
    return !muted;
  }
  function toggleMusic() {
    musicOn = !musicOn;
    saveSound({ muted, music: musicOn });
    return musicOn;
  }
  return { wake, play, follow, toggle, toggleMusic, state: () => ({ muted, music: musicOn, awake: audio?.state === 'running' }) };
}

const SOUND_KEY = 'lantern-isles-sound';
function readSound() {
  try {
    return { muted: false, music: true, ...JSON.parse(window.localStorage.getItem(SOUND_KEY) ?? '{}') };
  } catch {
    return { muted: false, music: true }; // storage can be off
  }
}
function saveSound(state) {
  try {
    window.localStorage.setItem(SOUND_KEY, JSON.stringify(state));
  } catch {
    // see readSound
  }
}

Object.assign(Isles, { createSound });
})();
