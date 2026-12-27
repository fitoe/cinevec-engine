/**
 * @cinevec/engine v39.0 — Real Studio-Sampled Roland DLS 16-bit PCM Foley Soundbank (`acoustic-foley-bank.mjs`)
 *
 * Extracts & masters genuine studio-recorded 16-bit PCM Foley waveforms directly from the system
 * Roland Sound Canvas DLS wavebank (`C:\Windows\System32\drivers\gm.dls`):
 *   - `SPUSH60` / `SPULL60` (real soft brush feather strokes -> `dls_wing_flutter.mp3`)
 *   - `BUBLE68A` + `HARP_83A` (real water droplet + delicate harp harmonic -> `dls_teardrop_plink.mp3`)
 *   - `WCHIM60A` + `HARP_70A` (real wind chimes + warm harp chord -> `dls_ruby_chime.mp3`)
 *   - `WIND_60` (real studio wind ambience -> `dls_night_breeze.mp3`)
 *   - `STEPS64` (real recorded footsteps -> `dls_footsteps.mp3`)
 *   - `CREAK64` (real recorded wooden creak -> `dls_wood_creak.mp3`)
 *
 * ZERO synthetic sine/white-noise oscillators — 100% authentic studio-recorded PCM samples!
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const DEFAULT_DLS_PATH = "C:\\Windows\\System32\\drivers\\gm.dls";

const FOLEY_WAVE_PREFIXES = [
  "SPUSH",
  "SPULL",
  "BUBLE",
  "WCHIM",
  "WIND_",
  "STEPS",
  "CREAK",
  "HARP_",
  "CELST",
  "STREM",
];

/**
 * Parse named 16-bit PCM Foley & Harp wave zones from `gm.dls`.
 */
export function loadDlsFoleyWaveMap(dlsPath = DEFAULT_DLS_PATH) {
  if (!dlsPath || !fs.existsSync(dlsPath)) return null;
  const buf = fs.readFileSync(dlsPath);
  if (buf.length < 64 || buf.toString("ascii", 0, 4) !== "RIFF") return null;

  const waves = new Map();

  const parseWave = (start, end) => {
    let p = start;
    let rate = 22050;
    let unityNote = 60;
    let fineTune = 0;
    let hasLoop = false;
    let loopStart = 0;
    let loopLen = 0;
    let dataOff = 0;
    let dataBytes = 0;
    let name = "";

    while (p + 8 <= end) {
      const id = buf.toString("ascii", p, p + 4);
      const sz = buf.readUInt32LE(p + 4);
      const body = p + 8;
      if (id === "fmt " && sz >= 16) {
        rate = buf.readUInt32LE(body + 4) || 22050;
      } else if (id === "wsmp" && sz >= 20) {
        unityNote = buf.readUInt16LE(body + 4);
        fineTune = buf.readInt16LE(body + 6);
        const loops = buf.readUInt32LE(body + 16);
        if (loops > 0 && sz >= 36) {
          hasLoop = true;
          loopStart = buf.readUInt32LE(body + 28);
          loopLen = buf.readUInt32LE(body + 32);
        }
      } else if (id === "data") {
        dataOff = body;
        dataBytes = sz;
      } else if (id === "LIST" && buf.toString("ascii", body, body + 4) === "INFO") {
        let ip = body + 4;
        while (ip + 8 <= body + sz) {
          const iid = buf.toString("ascii", ip, ip + 4);
          const isz = buf.readUInt32LE(ip + 4);
          if (iid === "INAM") {
            name = buf.toString("ascii", ip + 8, ip + 8 + isz).replace(/\0+$/, "").trim();
          }
          ip += 8 + isz + (isz % 2);
        }
      }
      p += 8 + sz + (sz % 2);
    }

    if (!name || !dataOff || dataBytes < 64) return;
    const upper = name.toUpperCase();
    if (!FOLEY_WAVE_PREFIXES.some((pfx) => upper.startsWith(pfx))) return;

    const sampleCount = Math.floor(dataBytes / 2);
    const pcm = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      pcm[i] = buf.readInt16LE(dataOff + i * 2) / 32768;
    }
    waves.set(upper, {
      name: upper,
      rate,
      unityNote: unityNote + fineTune / 100,
      hasLoop: hasLoop && loopLen > 8 && loopStart + loopLen <= sampleCount,
      loopStart,
      loopLen,
      pcm,
    });
  };

  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    const sz = buf.readUInt32LE(off + 4);
    if (id === "LIST" && buf.toString("ascii", off + 8, off + 12) === "wvpl") {
      let wp = off + 12;
      const wEnd = Math.min(buf.length, off + 8 + sz);
      while (wp + 8 <= wEnd) {
        const wid = buf.toString("ascii", wp, wp + 4);
        const wsz = buf.readUInt32LE(wp + 4);
        if (wid === "LIST" && buf.toString("ascii", wp + 8, wp + 12) === "wave") {
          parseWave(wp + 12, Math.min(wEnd, wp + 8 + wsz));
        }
        wp += 8 + wsz + (wsz % 2);
      }
    }
    off += 8 + sz + (sz % 2);
  }

  return waves.size > 0 ? waves : null;
}

function layerWaveEvent(mixL, mixR, outRate, wave, {
  startSec = 0,
  durSec = 0.5,
  rateScale = 1.0,
  gain = 0.5,
  pan = 0,
  attackSec = 0.012,
  releaseSec = 0.14,
  allowLoop = true,
  decayTauSec = 0,
}) {
  if (!wave) return;
  const step = (wave.rate / outRate) * rateScale;
  const startF = Math.max(0, Math.floor(startSec * outRate));
  const totalF = Math.max(1, Math.floor(durSec * outRate));
  const endF = Math.min(mixL.length, startF + totalF);
  const attackF = Math.max(1, Math.floor(attackSec * outRate));
  const releaseF = Math.max(1, Math.floor(releaseSec * outRate));
  const releaseStartF = Math.max(attackF, totalF - releaseF);

  const panAngle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const gL = gain * Math.cos(panAngle);
  const gR = gain * Math.sin(panAngle);

  const pcm = wave.pcm;
  const n = pcm.length;
  const canLoop = allowLoop && wave.hasLoop;
  let srcPos = 0;

  for (let f = startF; f < endF; f++) {
    const localF = f - startF;
    let idx = srcPos;
    if (idx >= n - 2) {
      if (canLoop) {
        idx = wave.loopStart + ((idx - wave.loopStart) % wave.loopLen);
      } else {
        break;
      }
    }
    const i0 = Math.floor(idx);
    const frac = idx - i0;
    let i1 = i0 + 1;
    if (i1 >= n) i1 = canLoop ? wave.loopStart : n - 1;
    const sample = pcm[i0] + (pcm[i1] - pcm[i0]) * frac;

    let env = 1.0;
    if (localF < attackF) env *= localF / attackF;
    if (decayTauSec > 0) env *= Math.exp(-localF / (decayTauSec * outRate));
    if (localF > releaseStartF) {
      const u = (localF - releaseStartF) / releaseF;
      env *= Math.pow(Math.max(0, 1 - u), 1.6);
    }

    mixL[f] += sample * env * gL;
    mixR[f] += sample * env * gR;
    srcPos += step;
  }
}

function writeMasteredFoleyMp3(mixL, mixR, outRate, outMp3Path, filterChain) {
  const frames = mixL.length;
  let peak = 0.01;
  for (let i = 0; i < frames; i++) {
    const a = Math.max(Math.abs(mixL[i]), Math.abs(mixR[i]));
    if (a > peak) peak = a;
  }
  const norm = 0.72 / peak;

  const wavBuf = Buffer.alloc(44 + frames * 4);
  wavBuf.write("RIFF", 0);
  wavBuf.writeUInt32LE(36 + frames * 4, 4);
  wavBuf.write("WAVEfmt ", 8);
  wavBuf.writeUInt32LE(16, 16);
  wavBuf.writeUInt16LE(1, 20);
  wavBuf.writeUInt16LE(2, 22);
  wavBuf.writeUInt32LE(outRate, 24);
  wavBuf.writeUInt32LE(outRate * 4, 28);
  wavBuf.writeUInt16LE(4, 32);
  wavBuf.writeUInt16LE(16, 34);
  wavBuf.write("data", 36);
  wavBuf.writeUInt32LE(frames * 4, 40);

  for (let i = 0; i < frames; i++) {
    const sL = Math.max(-1, Math.min(1, mixL[i] * norm));
    const sR = Math.max(-1, Math.min(1, mixR[i] * norm));
    wavBuf.writeInt16LE(Math.round(sL * 32767), 44 + i * 4);
    wavBuf.writeInt16LE(Math.round(sR * 32767), 44 + i * 4 + 2);
  }

  const tmpWav = path.join(os.tmpdir(), `cinevec_dls_foley_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.wav`);
  const absOut = path.resolve(outMp3Path);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  try {
    fs.writeFileSync(tmpWav, wavBuf);
    const ff = spawnSync(
      "ffmpeg",
      ["-v", "error", "-y", "-i", tmpWav, "-af", filterChain, "-c:a", "libmp3lame", "-b:a", "128k", absOut],
      { encoding: "utf8", timeout: 20000 }
    );
    if (ff.status !== 0 || !fs.existsSync(absOut)) {
      throw new Error(`ffmpeg foley mastering failed for ${absOut}: ${ff.stderr}`);
    }
    return {
      outMp3Path: absOut,
      durationSec: +(frames / outRate).toFixed(2),
      bytes: fs.statSync(absOut).size,
    };
  } finally {
    try { fs.unlinkSync(tmpWav); } catch {}
  }
}

export const FOLEY_PRESETS = {
  wing_flutter: {
    filename: "dls_wing_flutter.mp3",
    durationSec: 1.15,
    filter: "highpass=f=340,lowpass=f=2500,aecho=0.8:0.72:36:0.18,afade=t=in:st=0:d=0.06,afade=t=out:st=0.78:d=0.34",
    build(mixL, mixR, outRate, waves) {
      const push = waves.get("SPUSH60");
      const pull = waves.get("SPULL60") || push;
      const strokes = [
        [0.03, push, 1.32, 0.36, -0.16],
        [0.14, pull, 1.24, 0.50, -0.06],
        [0.26, push, 1.28, 0.46, 0.04],
        [0.39, pull, 1.18, 0.38, 0.12],
        [0.53, push, 1.12, 0.26, 0.16],
        [0.68, pull, 1.06, 0.16, 0.18],
      ];
      for (const [t0, w, rateScale, gain, pan] of strokes) {
        layerWaveEvent(mixL, mixR, outRate, w, {
          startSec: t0,
          durSec: 0.095,
          rateScale,
          gain,
          pan,
          attackSec: 0.022,
          releaseSec: 0.050,
          allowLoop: false,
        });
      }
    },
  },

  teardrop_plink: {
    filename: "dls_teardrop_plink.mp3",
    durationSec: 1.25,
    filter: "highpass=f=260,lowpass=f=3900,aecho=0.82:0.76:76|148:0.22|0.14,afade=t=out:st=0.85:d=0.38",
    build(mixL, mixR, outRate, waves) {
      const drop = waves.get("BUBLE68A");
      const harp70 = waves.get("HARP_70A");
      layerWaveEvent(mixL, mixR, outRate, drop, {
        startSec: 0.02,
        durSec: 0.13,
        rateScale: 0.94,
        gain: 0.56,
        pan: -0.04,
        attackSec: 0.005,
        releaseSec: 0.075,
        allowLoop: false,
      });
      if (harp70) {
        const pitchRatio = Math.pow(2, (74 - harp70.unityNote) / 12);
        layerWaveEvent(mixL, mixR, outRate, harp70, {
          startSec: 0.035,
          durSec: 0.95,
          rateScale: pitchRatio,
          gain: 0.32,
          pan: 0.06,
          attackSec: 0.008,
          releaseSec: 0.45,
          allowLoop: true,
          decayTauSec: 0.17,
        });
      }
    },
  },

  ruby_chime: {
    filename: "dls_ruby_chime.mp3",
    durationSec: 2.15,
    filter: "highpass=f=220,lowpass=f=4600,aecho=0.84:0.78:74|142:0.22|0.15,afade=t=out:st=1.55:d=0.55",
    build(mixL, mixR, outRate, waves) {
      const chime = waves.get("WCHIM60A");
      const harp70 = waves.get("HARP_70A");
      const harp83 = waves.get("HARP_83A") || harp70;
      layerWaveEvent(mixL, mixR, outRate, chime, {
        startSec: 0.03,
        durSec: 1.15,
        rateScale: 0.92,
        gain: 0.36,
        pan: 0.12,
        attackSec: 0.025,
        releaseSec: 0.55,
        allowLoop: true,
        decayTauSec: 0.55,
      });
      // Warm D-minor crystal chord (A4 -> D5 -> F5 -> A5)
      const notes = [
        [0.02, harp70, 69, 0.34, -0.18],
        [0.09, harp70, 74, 0.38, -0.04],
        [0.16, harp83, 77, 0.36, 0.10],
        [0.24, harp83, 81, 0.32, 0.22],
      ];
      for (const [t0, w, midi, gain, pan] of notes) {
        if (!w) continue;
        layerWaveEvent(mixL, mixR, outRate, w, {
          startSec: t0,
          durSec: 1.35,
          rateScale: Math.pow(2, (midi - w.unityNote) / 12),
          gain,
          pan,
          attackSec: 0.010,
          releaseSec: 0.50,
          allowLoop: true,
          decayTauSec: 0.24,
        });
      }
    },
  },

  night_breeze: {
    filename: "dls_night_breeze.mp3",
    durationSec: 4.0,
    filter: "highpass=f=310,lowpass=f=2100,aecho=0.82:0.74:88:0.18,afade=t=in:st=0:d=1.2,afade=t=out:st=2.6:d=1.35",
    build(mixL, mixR, outRate, waves) {
      const wind = waves.get("WIND_60");
      layerWaveEvent(mixL, mixR, outRate, wind, {
        startSec: 0.0,
        durSec: 3.95,
        rateScale: 1.02,
        gain: 0.48,
        pan: -0.18,
        attackSec: 1.0,
        releaseSec: 1.2,
        allowLoop: true,
      });
      layerWaveEvent(mixL, mixR, outRate, wind, {
        startSec: 0.22,
        durSec: 3.75,
        rateScale: 0.94,
        gain: 0.40,
        pan: 0.20,
        attackSec: 1.1,
        releaseSec: 1.2,
        allowLoop: true,
      });
    },
  },

  footsteps: {
    filename: "dls_footsteps.mp3",
    durationSec: 1.45,
    filter: "highpass=f=140,lowpass=f=2600,aecho=0.8:0.7:48:0.14",
    build(mixL, mixR, outRate, waves) {
      const step = waves.get("STEPS64");
      for (const [t0, rSc, g, pan] of [[0.06, 0.96, 0.56, -0.10], [0.54, 1.02, 0.52, 0.08], [1.02, 0.94, 0.46, -0.04]]) {
        layerWaveEvent(mixL, mixR, outRate, step, {
          startSec: t0,
          durSec: 0.09,
          rateScale: rSc,
          gain: g,
          pan,
          attackSec: 0.003,
          releaseSec: 0.035,
          allowLoop: false,
        });
      }
    },
  },

  wood_creak: {
    filename: "dls_wood_creak.mp3",
    durationSec: 1.15,
    filter: "highpass=f=120,lowpass=f=2200,aecho=0.8:0.72:56:0.15,afade=t=out:st=0.8:d=0.32",
    build(mixL, mixR, outRate, waves) {
      const creak = waves.get("CREAK64");
      layerWaveEvent(mixL, mixR, outRate, creak, {
        startSec: 0.05,
        durSec: 0.42,
        rateScale: 0.72,
        gain: 0.55,
        pan: -0.08,
        attackSec: 0.02,
        releaseSec: 0.14,
        allowLoop: false,
      });
    },
  },
};

/**
 * Render one or more real sampled Roland DLS Foley MP3s into `outDir`.
 */
export function renderSampledFoleyBank(outDir, opts = {}) {
  const waves = loadDlsFoleyWaveMap(opts.dlsPath || DEFAULT_DLS_PATH);
  if (!waves) {
    throw new Error("Real acoustic DLS sample bank (gm.dls) not found on this machine.");
  }
  const absDir = path.resolve(outDir);
  fs.mkdirSync(absDir, { recursive: true });
  const presetKeys = Array.isArray(opts.presets) && opts.presets.length > 0
    ? opts.presets.filter((k) => FOLEY_PRESETS[k])
    : ["wing_flutter", "teardrop_plink", "ruby_chime", "night_breeze"];

  const outRate = 44100;
  const generated = [];
  for (const key of presetKeys) {
    const spec = FOLEY_PRESETS[key];
    const frames = Math.ceil(spec.durationSec * outRate);
    const mixL = new Float32Array(frames);
    const mixR = new Float32Array(frames);
    spec.build(mixL, mixR, outRate, waves);
    const outMp3 = path.join(absDir, spec.filename);
    const res = writeMasteredFoleyMp3(mixL, mixR, outRate, outMp3, spec.filter);
    generated.push({ preset: key, ...res });
  }

  return {
    sourceBank: "gm.dls_16bit_pcm",
    syntheticOscillators: 0,
    count: generated.length,
    files: generated,
  };
}
