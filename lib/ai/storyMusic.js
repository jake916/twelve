"use client";

/**
 * Curated Genre Jukebox for the Twelve AI Wrapped Story.
 * - Supports real MP3 tracks dropped into `public/audio/story/<genre>/<file>.mp3`
 * - Automatically falls back to genre-tailored Web Audio API grooves if an MP3
 *   file is not present yet, so every genre plays smoothly out of the box.
 */

export const STORY_GENRES = [
  {
    id: "afrobeats",
    label: "Afrobeats",
    tagline: "Warm bounce & sunny rhythm",
    bpm: 106,
    tracks: [
      { title: "Lagos Sunset", src: "/audio/story/afrobeats-1.mp3" },
      { title: "Golden Hour Bounce", src: "/audio/story/afrobeats-2.mp3" },
    ],
  },
  {
    id: "lofi",
    label: "Lo-Fi Chill",
    tagline: "Cozy beats & soft chords",
    bpm: 82,
    tracks: [
      { title: "Rainy Desk", src: "/audio/story/lofi-1.mp3" },
      { title: "Midnight Coffee", src: "/audio/story/lofi-2.mp3" },
    ],
  },
  {
    id: "synthpop",
    label: "Synth Pop",
    tagline: "Upbeat Spotify Wrapped energy",
    bpm: 114,
    tracks: [
      { title: "Electric Horizon", src: "/audio/story/synthpop-1.mp3" },
      { title: "Neon Momentum", src: "/audio/story/synthpop-2.mp3" },
    ],
  },
  {
    id: "house",
    label: "Deep House",
    tagline: "Smooth pulse & steady drive",
    bpm: 120,
    tracks: [
      { title: "Velvet Groove", src: "/audio/story/house-1.mp3" },
      { title: "City Lights", src: "/audio/story/house-2.mp3" },
    ],
  },
  {
    id: "piano",
    label: "Focus Piano",
    tagline: "Calm keys for clear thinking",
    bpm: 74,
    tracks: [
      { title: "Quiet Clarity", src: "/audio/story/piano-1.mp3" },
      { title: "Morning Sketch", src: "/audio/story/piano-2.mp3" },
    ],
  },
  {
    id: "silent",
    label: "No Music",
    tagline: "Keep it quiet & focused",
    bpm: 0,
    tracks: [],
  },
];

const GENRE_PATTERNS = {
  afrobeats: {
    bpm: 106,
    kickSteps: [0, 3, 6, 10, 12],
    hatSteps: [2, 4, 8, 10, 14],
    bassSteps: [0, 3, 6, 10, 14],
    chordSteps: [0, 6, 12],
    arpSteps: [2, 5, 8, 11, 14],
    bars: [
      { bass: 98.0, chord: [392.0, 493.88, 587.33, 739.99], arp: [587.33, 659.25, 783.99, 987.77] },
      { bass: 82.41, chord: [329.63, 392.0, 493.88, 587.33], arp: [493.88, 587.33, 659.25, 783.99] },
      { bass: 130.81, chord: [261.63, 329.63, 392.0, 493.88], arp: [523.25, 659.25, 783.99, 987.77] },
      { bass: 110.0, chord: [220.0, 293.66, 369.99, 440.0], arp: [440.0, 587.33, 739.99, 880.0] },
    ],
  },
  lofi: {
    bpm: 82,
    kickSteps: [0, 10],
    hatSteps: [2, 6, 10, 14],
    bassSteps: [0, 8],
    chordSteps: [0, 8],
    arpSteps: [4, 12],
    bars: [
      { bass: 87.31, chord: [349.23, 440.0, 523.25, 659.25], arp: [523.25, 659.25, 783.99, 659.25] },
      { bass: 82.41, chord: [329.63, 392.0, 493.88, 587.33], arp: [493.88, 587.33, 659.25, 587.33] },
      { bass: 73.42, chord: [293.66, 349.23, 440.0, 523.25], arp: [440.0, 523.25, 659.25, 523.25] },
      { bass: 98.0, chord: [246.94, 293.66, 392.0, 493.88], arp: [392.0, 493.88, 587.33, 493.88] },
    ],
  },
  synthpop: {
    bpm: 114,
    kickSteps: [0, 4, 8, 12],
    hatSteps: [2, 6, 10, 14],
    bassSteps: [0, 6, 10, 14],
    chordSteps: [0, 6, 12],
    arpSteps: [2, 8, 11, 14],
    bars: [
      { bass: 87.31, chord: [349.23, 440.0, 523.25, 659.25], arp: [523.25, 659.25, 783.99, 880.0] },
      { bass: 98.0, chord: [392.0, 493.88, 587.33, 659.25], arp: [587.33, 659.25, 783.99, 987.77] },
      { bass: 82.41, chord: [329.63, 392.0, 493.88, 587.33], arp: [493.88, 587.33, 659.25, 783.99] },
      { bass: 110.0, chord: [220.0, 329.63, 392.0, 523.25], arp: [523.25, 659.25, 783.99, 1046.5] },
    ],
  },
  house: {
    bpm: 120,
    kickSteps: [0, 4, 8, 12],
    hatSteps: [2, 6, 10, 14],
    bassSteps: [0, 3, 6, 10, 14],
    chordSteps: [0, 3, 10],
    arpSteps: [6, 14],
    bars: [
      { bass: 110.0, chord: [220.0, 261.63, 329.63, 392.0], arp: [523.25, 659.25, 783.99, 659.25] },
      { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63], arp: [440.0, 523.25, 659.25, 523.25] },
      { bass: 98.0, chord: [196.0, 246.94, 293.66, 392.0], arp: [493.88, 587.33, 783.99, 587.33] },
      { bass: 82.41, chord: [164.81, 196.0, 246.94, 329.63], arp: [392.0, 493.88, 659.25, 493.88] },
    ],
  },
  piano: {
    bpm: 74,
    kickSteps: [],
    hatSteps: [],
    bassSteps: [0],
    chordSteps: [0, 8],
    arpSteps: [2, 6, 10, 14],
    bars: [
      { bass: 130.81, chord: [261.63, 329.63, 392.0, 493.88], arp: [523.25, 659.25, 783.99, 659.25] },
      { bass: 110.0, chord: [220.0, 261.63, 329.63, 392.0], arp: [440.0, 523.25, 659.25, 523.25] },
      { bass: 87.31, chord: [174.61, 220.0, 261.63, 349.23], arp: [440.0, 523.25, 698.46, 523.25] },
      { bass: 98.0, chord: [196.0, 246.94, 293.66, 392.0], arp: [493.88, 587.33, 783.99, 587.33] },
    ],
  },
};

export function createStoryJukebox() {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let htmlAudio = null;
  let synthTimer = null;
  let step = 0;
  let muted = false;
  let currentGenre = null;
  let currentTrackIdx = 0;
  let trackChangeCb = null;

  function notify(info) {
    if (typeof trackChangeCb === "function") {
      trackChangeCb(info);
    }
  }

  function ensureContext() {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0.0001 : 0.48;
      masterGain.connect(ctx.destination);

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

  function stopSynth() {
    if (synthTimer) {
      window.clearInterval(synthTimer);
      synthTimer = null;
    }
  }

  function stopHtmlAudio() {
    if (htmlAudio) {
      try {
        htmlAudio.pause();
        htmlAudio.src = "";
      } catch {
        // Ignore
      }
      htmlAudio = null;
    }
  }

  function startSynthFallback(genreId, variationOffset = 0) {
    stopSynth();
    const pattern = GENRE_PATTERNS[genreId] || GENRE_PATTERNS.synthpop;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.48, audioCtx.currentTime, 0.2);
    const stepMs = (60 / pattern.bpm / 4) * 1000;
    step = variationOffset * 16;

    const tick = () => {
      if (muted || !ctx || !masterGain || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const bar = pattern.bars[Math.floor(step / 16) % pattern.bars.length];
      const s = step % 16;

      if (pattern.kickSteps.includes(s)) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(132, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.11);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.2);
      }

      if (pattern.hatSteps.includes(s) && noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(6800, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.035, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        src.connect(hp);
        hp.connect(g);
        g.connect(masterGain);
        src.start(now);
        src.stop(now + 0.06);
      }

      if (pattern.bassSteps.includes(s)) {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(s === 14 ? bar.bass * 2 : bar.bass, now);
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(420, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.13, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(lp);
        lp.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      if (pattern.chordSteps.includes(s)) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1650, now);
        lp.frequency.exponentialRampToValueAtTime(680, now + 0.45);
        lp.connect(masterGain);
        for (const f of bar.chord) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(f, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.035, now + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
          osc.connect(g);
          g.connect(lp);
          osc.start(now);
          osc.stop(now + 0.52);
        }
      }

      if (pattern.arpSteps.includes(s)) {
        const idx = pattern.arpSteps.indexOf(s) % bar.arp.length;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(bar.arp[idx], now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.04, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.26);
      }

      step = (step + 1) % 64;
    };

    tick();
    synthTimer = window.setInterval(tick, stepMs);
  }

  function playTrack(genre, trackIndex) {
    stopHtmlAudio();
    stopSynth();

    if (!genre || genre.id === "silent" || !genre.tracks.length) {
      notify(null);
      return;
    }

    const track = genre.tracks[trackIndex % genre.tracks.length];
    notify({
      genreId: genre.id,
      genreLabel: genre.label,
      title: track.title,
    });

    if (typeof window === "undefined") return;

    // Try real MP3 file first; fall back seamlessly to genre-matched synth if missing
    const audio = new Audio(track.src);
    audio.loop = true;
    audio.volume = muted ? 0 : 0.45;
    htmlAudio = audio;

    let fellBack = false;
    const fallback = () => {
      if (fellBack || htmlAudio !== audio) return;
      fellBack = true;
      stopHtmlAudio();
      startSynthFallback(genre.id, trackIndex);
    };

    audio.addEventListener("error", fallback, { once: true });
    audio.play().catch(fallback);
  }

  function playGenre(genreId) {
    const genre = STORY_GENRES.find((g) => g.id === genreId);
    currentGenre = genre || null;
    if (!genre || genre.id === "silent") {
      muted = true;
      stopHtmlAudio();
      stopSynth();
      notify(null);
      return;
    }
    muted = false;
    currentTrackIdx = Math.floor(Math.random() * genre.tracks.length);
    playTrack(genre, currentTrackIdx);
  }

  function nextTrack() {
    const playable = STORY_GENRES.filter(
      (g) => g.id !== "silent" && g.tracks.length > 0
    );
    if (!playable.length) return;

    if (
      currentGenre &&
      currentTrackIdx + 1 < currentGenre.tracks.length
    ) {
      currentTrackIdx += 1;
      playTrack(currentGenre, currentTrackIdx);
      return;
    }

    // Move to the next genre in the library so every skip feels fresh
    const genreIdx = playable.findIndex((g) => g.id === currentGenre?.id);
    const nextGenre = playable[(genreIdx + 1) % playable.length];
    currentGenre = nextGenre;
    currentTrackIdx = 0;
    playTrack(nextGenre, 0);
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (htmlAudio) {
      htmlAudio.volume = muted ? 0 : 0.45;
      if (!muted && htmlAudio.paused) {
        htmlAudio.play().catch(() => {});
      }
    }
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      if (!muted && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.48, now, 0.12);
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
        kind === "finale" ? 0.095 : 0.06,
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

  function onTrackChange(cb) {
    trackChangeCb = cb;
  }

  function stop() {
    stopHtmlAudio();
    stopSynth();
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
        // Ignore
      }
    }
  }

  return {
    playGenre,
    nextTrack,
    setMuted,
    playChime,
    onTrackChange,
    stop,
  };
}
