"use client";

/**
 * Upbeat, groovy Web Audio API soundtrack engine for the Twelve AI Wrapped Story.
 * Synthesizes a 112 BPM uplifting nu-disco / synth-pop groove:
 * - Soft four-on-the-floor kick
 * - Crisp off-beat shaker hats
 * - Syncopated warm bassline
 * - Bouncy electric-piano chord stabs (Fmaj7 -> G6 -> Em7 -> Am7)
 * - Sparkling pentatonic top melody pluck
 * Zero external MP3s, instant start, clean mute/fade controls.
 */

const BPM = 112;
const STEP_MS = (60 / BPM / 4) * 1000; // 16th-note step (~133.9ms)

const BARS = [
  {
    bass: 87.31, // F2
    chord: [349.23, 440.0, 523.25, 659.25], // Fmaj7
    arp: [523.25, 659.25, 783.99, 880.0],
  },
  {
    bass: 98.0, // G2
    chord: [392.0, 493.88, 587.33, 659.25], // G6
    arp: [587.33, 659.25, 783.99, 987.77],
  },
  {
    bass: 82.41, // E2
    chord: [329.63, 392.0, 493.88, 587.33], // Em7
    arp: [493.88, 587.33, 659.25, 783.99],
  },
  {
    bass: 110.0, // A2
    chord: [220.0, 329.63, 392.0, 523.25], // Am7
    arp: [523.25, 659.25, 783.99, 1046.5],
  },
];

export function createStoryAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let timerId = null;
  let step = 0;
  let muted = false;
  let started = false;

  function ensureContext() {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;
      masterGain.connect(ctx.destination);

      // Pre-generate short white-noise buffer for crisp soft shakers/hi-hats
      const len = Math.floor(ctx.sampleRate * 0.08);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playKick(now) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.11);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playHat(now, accent = false) {
    if (!noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(6800, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(accent ? 0.045 : 0.022, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (accent ? 0.06 : 0.035));

    src.connect(hp);
    hp.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.07);
  }

  function playBass(now, freq, octaveUp = false) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(octaveUp ? freq * 2 : freq, now);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(420, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(lp);
    lp.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  function playChordStab(now, freqs, long = false) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1750, now);
    lp.frequency.exponentialRampToValueAtTime(720, now + (long ? 0.55 : 0.28));
    lp.connect(masterGain);

    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.038, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (long ? 0.6 : 0.3));

      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      osc.stop(now + (long ? 0.65 : 0.34));
    }
  }

  function playPluck(now, freq) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  function tick() {
    if (muted || !ctx || !masterGain || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const barIdx = Math.floor(step / 16) % BARS.length;
    const s = step % 16;
    const bar = BARS[barIdx];

    // 4-on-the-floor warm kick
    if (s === 0 || s === 4 || s === 8 || s === 12) {
      playKick(now);
    }
    // Off-beat shaker hats for energy
    if (s === 2 || s === 6 || s === 10 || s === 14) {
      playHat(now, true);
    } else if (s % 2 === 1) {
      playHat(now, false);
    }
    // Funky syncopated bassline
    if (s === 0 || s === 6 || s === 10) {
      playBass(now, bar.bass, false);
    } else if (s === 14) {
      playBass(now, bar.bass, true);
    }
    // Bouncy Rhodes-style chord stabs
    if (s === 0) {
      playChordStab(now, bar.chord, true);
    } else if (s === 6 || s === 12) {
      playChordStab(now, bar.chord, false);
    }
    // Sparkling upbeat top melody pluck
    if (s === 2 || s === 8 || s === 11 || s === 14) {
      const noteIdx = s === 2 ? 0 : s === 8 ? 1 : s === 11 ? 2 : 3;
      playPluck(now, bar.arp[noteIdx]);
    }

    step = (step + 1) % 64;
  }

  function start() {
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;
    if (started) {
      if (!muted) {
        masterGain.gain.setTargetAtTime(0.5, audioCtx.currentTime, 0.2);
      }
      return;
    }
    started = true;
    if (!muted) {
      masterGain.gain.setTargetAtTime(0.5, audioCtx.currentTime, 0.25);
    }
    tick();
    timerId = window.setInterval(tick, STEP_MS);
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    if (muted) {
      masterGain.gain.setTargetAtTime(0.0001, now, 0.1);
    } else {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      masterGain.gain.setTargetAtTime(0.5, now, 0.18);
      if (!started) start();
    }
  }

  function playChime(kind = "tap") {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;

    const notes =
      kind === "finale"
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === "next"
          ? [523.25, 659.25]
          : [587.33];

    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.06);

      g.gain.setValueAtTime(0.0001, now + i * 0.06);
      g.gain.linearRampToValueAtTime(
        kind === "finale" ? 0.1 : 0.065,
        now + i * 0.06 + 0.015
      );
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        now + i * 0.06 + (kind === "finale" ? 0.65 : 0.24)
      );

      osc.connect(g);
      g.connect(masterGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + (kind === "finale" ? 0.7 : 0.28));
    });
  }

  function stop() {
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
    started = false;
    if (ctx && masterGain) {
      try {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        const toClose = ctx;
        ctx = null;
        masterGain = null;
        window.setTimeout(() => {
          toClose.close().catch(() => {});
        }, 250);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  return { start, setMuted, playChime, stop };
}
