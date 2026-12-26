// Small sounds made on the spot with Web Audio: no files. Silent until the first key or click.
(() => {
const Isles = (globalThis.Isles ??= {});
const NOTES = {
  pickup: [[660, 0, 0.08], [990, 0.07, 0.12]],
  swing: [[240, 0, 0.07]],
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
  splash: [[320, 0, 0.1], [420, 0.08, 0.14]],
  beacon: [[392, 0, 0.35], [523, 0.12, 0.35], [659, 0.24, 0.4], [784, 0.36, 0.8]],
};

function createSound() {
  let audio = null;
  let muted = false;
  function wake() {
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume();
    } catch {
      audio = null; // no sound device: the game plays on in silence
    }
  }
  function play(name) {
    if (!audio || muted) return;
    for (const [pitch, delay, length] of NOTES[name]) {
      const at = audio.currentTime + delay;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = 'triangle';
      tone.frequency.value = pitch;
      gain.gain.setValueAtTime(0.13, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + length);
      tone.connect(gain).connect(audio.destination);
      tone.start(at);
      tone.stop(at + length);
    }
  }
  return { wake, play, toggle: () => (muted = !muted) };
}

Object.assign(Isles, { createSound });
})();
