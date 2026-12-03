// Glacier Cave Rally — sound, all synthesized locally with WebAudio: no
// audio files, no network. An engine hum that rises with speed, a scrape
// of noise while the car drifts, beeps for the countdown and a little
// arpeggio at the finish. M toggles mute; nothing plays before the first
// key press, so browsers allow it.

export function makeAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    skidFilter: null,
    muted: false,
    beepedStep: -1,
    started: false,
  };
}

export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  audio.ctx = ctx;
  audio.master = ctx.createGain();
  audio.master.gain.value = audio.muted ? 0 : 0.5;
  audio.master.connect(ctx.destination);

  // Engine: two detuned saws through a low-pass, pitch follows speed.
  audio.engineOsc = ctx.createOscillator();
  audio.engineOsc.type = 'sawtooth';
  audio.engineOsc.frequency.value = 55;
  const engineOsc2 = ctx.createOscillator();
  engineOsc2.type = 'square';
  engineOsc2.frequency.value = 82;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 620;
  audio.engineGain = ctx.createGain();
  audio.engineGain.gain.value = 0;
  audio.engineOsc.connect(engineFilter);
  engineOsc2.connect(engineFilter);
  engineFilter.connect(audio.engineGain);
  audio.engineGain.connect(audio.master);
  audio.engineOsc.start();
  engineOsc2.start();
  audio.engineOsc2 = engineOsc2;

  // Skid: looped white noise through a band-pass.
  const len = ctx.sampleRate * 1;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  audio.skidSrc = ctx.createBufferSource();
  audio.skidSrc.buffer = buf;
  audio.skidSrc.loop = true;
  audio.skidFilter = ctx.createBiquadFilter();
  audio.skidFilter.type = 'bandpass';
  audio.skidFilter.frequency.value = 900;
  audio.skidGain = ctx.createGain();
  audio.skidGain.gain.value = 0;
  audio.skidSrc.connect(audio.skidFilter);
  audio.skidFilter.connect(audio.skidGain);
  audio.skidGain.connect(audio.master);
  audio.skidSrc.start();
  audio.started = true;
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
}

export function updateAudio(audio, game) {
  if (!audio.ctx || audio.muted) return;
  const player = game.cars[0];
  const speedRatio = Math.min(1, player.speed / 520);
  const t = audio.ctx.currentTime;
  audio.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.08);
  audio.engineOsc2.frequency.setTargetAtTime(82 + speedRatio * 220, t, 0.08);
  const racing = game.race.phase === 'racing';
  audio.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.09 : 0.02, t, 0.1);
  const skid = racing && player.drift > 0.45 && player.speed > 140 ? (player.drift - 0.45) * 0.5 : 0;
  audio.skidGain.gain.setTargetAtTime(Math.min(0.22, skid), t, 0.06);
}

// One-shot tones: countdown beeps (low for 3-2-1, high for GO) and the
// finish arpeggio.
export function beep(audio, freq, dur = 0.12, type = 'sine', vol = 0.25) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function countdownBeeps(audio, race) {
  if (!audio.ctx) return;
  const step = race.countdownStep;
  if (race.phase === 'countdown' && step !== audio.beepedStep) {
    audio.beepedStep = step;
    if (step > 0) beep(audio, 440, 0.14, 'sine', 0.3);
    else beep(audio, 880, 0.35, 'sine', 0.35);
  }
  if (race.phase !== 'countdown') audio.beepedStep = -1;
}

export function finishFanfare(audio) {
  if (!audio.ctx) return;
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => beep(audio, f, 0.22, 'triangle', 0.3), i * 130);
  });
}
