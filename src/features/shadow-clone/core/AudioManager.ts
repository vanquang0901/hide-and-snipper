export type SfxId =
  | "uiClick"
  | "uiHover"
  | "uiBack"
  | "footstep"
  | "slide"
  | "jump"
  | "land"
  | "camoOn"
  | "camoOff"
  | "cloneSpawn"
  | "cloneVanish"
  | "clonePop"
  | "shot"
  | "reload"
  | "reloadDone"
  | "dryFire"
  | "impact"
  | "zoom"
  | "countdown"
  | "go"
  | "phase"
  | "victory"
  | "defeat"
  | "capture"
  | "lockBeep"
  | "alert"
  | "swap"
  | "whoosh"
  | "mark"
  | "deny";

export type MusicMood = "menu" | "prep" | "hunt" | "none";

interface PlayOpts {
  /** Vị trí nguồn âm trong thế giới: âm nhỏ dần theo khoảng cách tới người nghe. */
  x?: number;
  z?: number;
  volume?: number;
  pitch?: number;
}

interface Track {
  bpm: number;
  root: number;
  scale: number[];
  bass: (number | null)[];
  lead: (number | null)[];
  hat: number[];
  leadType: OscillatorType;
  bassType: OscillatorType;
}

const TRACKS: Record<Exclude<MusicMood, "none">, Track> = {
  menu: {
    bpm: 104,
    root: 60,
    scale: [0, 2, 4, 7, 9],
    bass: [0, null, null, 0, null, null, 2, null, 3, null, null, 3, null, null, 2, null],
    lead: [4, null, 5, 6, null, 5, 4, null, 2, null, 3, 4, null, 2, null, null, 5, null, 6, 7, null, 6, 5, null, 4, null, 2, 3, null, 4, null, null],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
    leadType: "triangle",
    bassType: "sine",
  },
  prep: {
    bpm: 92,
    root: 57,
    scale: [0, 2, 3, 5, 7, 8, 10],
    bass: [0, null, null, null, 0, null, 2, null, 3, null, null, null, 3, null, 1, null],
    lead: [null, null, 4, null, null, 5, null, null, 4, null, null, 2, null, null, null, null, null, null, 6, null, null, 5, null, 4, null, null, 2, null, null, null, null, null],
    hat: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    leadType: "triangle",
    bassType: "triangle",
  },
  hunt: {
    bpm: 112,
    root: 50,
    scale: [0, 2, 3, 5, 7, 8, 10],
    bass: [0, null, 0, null, 0, null, 0, 2, 3, null, 3, null, 3, null, 5, 4],
    lead: [null, null, null, null, 7, null, null, null, null, null, 6, null, null, null, null, null, null, null, null, null, 8, null, null, 7, null, null, null, null, 4, null, null, null],
    hat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
    leadType: "sine",
    bassType: "sawtooth",
  },
};

/**
 * Âm thanh tổng hợp bằng WebAudio (không cần tệp): hiệu ứng, bước chân, tiếng súng và nhạc nền
 * theo vòng lặp. Âm thanh gameplay có vị trí nên nghe gần/xa, nhưng cố ý không cho biết ai là
 * người thật.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private vol = { master: 0.8, music: 0.55, sfx: 0.9 };
  private lx = 0;
  private lz = 0;
  private mood: MusicMood = "none";
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;

  /** Gọi sau một thao tác của người dùng (trình duyệt chặn âm thanh tự phát). */
  resume() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, len);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.applyVolumes();
      if (this.mood !== "none") this.startSequencer();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => undefined);
  }

  setVolumes(master: number, music: number, sfx: number) {
    this.vol = { master, music, sfx };
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.master || !this.musicGain || !this.sfxGain) return;
    this.master.gain.value = this.vol.master;
    this.musicGain.gain.value = this.vol.music * 0.5;
    this.sfxGain.gain.value = this.vol.sfx;
  }

  setListener(x: number, z: number) {
    this.lx = x;
    this.lz = z;
  }

  // ------------------------------------------------------------------ nhạc nền

  music(mood: MusicMood) {
    if (this.mood === mood) return;
    this.mood = mood;
    this.step = 0;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (mood !== "none" && this.ctx) this.startSequencer();
  }

  private startSequencer() {
    if (!this.ctx || this.timer) return;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 60);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || this.mood === "none" || !this.musicGain) return;
    const tr = TRACKS[this.mood];
    const stepDur = 60 / tr.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.16) {
      const t = this.nextTime;
      const s = this.step;
      const bass = tr.bass[s % tr.bass.length];
      const lead = tr.lead[s % tr.lead.length];
      if (bass !== null) this.note(this.degree(tr, bass) - 24, t, stepDur * 2.4, 0.2, tr.bassType, this.musicGain);
      if (lead !== null) this.note(this.degree(tr, lead), t, stepDur * 2.8, 0.13, tr.leadType, this.musicGain);
      if (tr.hat[s % tr.hat.length]) this.noiseHit(t, 0.03, 0.05, 7000, "highpass", this.musicGain);
      if (this.mood === "hunt" && s % 4 === 0) this.tone(90, t, 0.14, 0.2, "sine", this.musicGain, 42);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private degree(tr: Track, d: number) {
    const n = tr.scale.length;
    return tr.root + tr.scale[((d % n) + n) % n] + 12 * Math.floor(d / n);
  }

  private note(midi: number, t: number, dur: number, vol: number, type: OscillatorType, out: AudioNode) {
    this.tone(440 * Math.pow(2, (midi - 69) / 12), t, dur, vol, type, out);
  }

  // ------------------------------------------------------------------ khối dựng âm

  private tone(freq: number, t: number, dur: number, vol: number, type: OscillatorType, out: AudioNode, slideTo?: number, attack = 0.006) {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  private noiseHit(t: number, dur: number, vol: number, freq: number, type: BiquadFilterType, out: AudioNode, slideTo?: number, q = 0.8) {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.03);
  }

  // ------------------------------------------------------------------ hiệu ứng

  play(id: SfxId, o: PlayOpts = {}) {
    const ctx = this.ctx;
    const out = this.sfxGain;
    if (!ctx || !out || ctx.state !== "running") return;
    let v = o.volume ?? 1;
    if (o.x !== undefined && o.z !== undefined) {
      const d = Math.hypot(o.x - this.lx, o.z - this.lz);
      v *= 1 / Math.pow(1 + d / 14, 1.25);
      if (v < 0.015) return;
    }
    const p = o.pitch ?? 1;
    const t = ctx.currentTime + 0.001;
    const T = (f: number, at: number, dur: number, vol: number, type: OscillatorType = "sine", slide?: number) =>
      this.tone(f * p, t + at, dur, vol * v, type, out, slide ? slide * p : undefined);
    const N = (at: number, dur: number, vol: number, freq: number, type: BiquadFilterType = "lowpass", slide?: number, q?: number) =>
      this.noiseHit(t + at, dur, vol * v, freq * p, type, out, slide ? slide * p : undefined, q);

    switch (id) {
      case "uiClick":
        T(620, 0, 0.07, 0.16, "triangle", 930);
        break;
      case "uiHover":
        T(880, 0, 0.035, 0.05, "sine");
        break;
      case "uiBack":
        T(520, 0, 0.09, 0.14, "triangle", 330);
        break;
      case "footstep":
        N(0, 0.07, 0.16, 520, "lowpass", 180);
        break;
      case "slide":
        N(0, 0.22, 0.09, 1500, "bandpass", 700, 0.6);
        break;
      case "jump":
        T(280, 0, 0.16, 0.14, "sine", 620);
        break;
      case "land":
        N(0, 0.11, 0.25, 320, "lowpass", 90);
        T(110, 0, 0.1, 0.12, "sine", 55);
        break;
      case "camoOn":
        T(420, 0, 0.5, 0.1, "sine", 1500);
        T(630, 0.05, 0.45, 0.06, "triangle", 2100);
        N(0, 0.45, 0.07, 900, "bandpass", 5200, 2);
        break;
      case "camoOff":
        T(1300, 0, 0.32, 0.09, "sine", 380);
        N(0, 0.28, 0.05, 4200, "bandpass", 700, 2);
        break;
      case "cloneSpawn":
        T(880, 0, 0.1, 0.16, "sine", 220);
        T(1180, 0.07, 0.07, 0.09, "triangle");
        T(1570, 0.13, 0.07, 0.08, "triangle");
        T(2090, 0.19, 0.12, 0.07, "triangle");
        N(0, 0.16, 0.1, 2400, "bandpass", 700, 1.4);
        break;
      case "cloneVanish":
        N(0, 0.3, 0.16, 2600, "bandpass", 300, 1.2);
        T(620, 0, 0.22, 0.07, "sine", 180);
        break;
      case "clonePop":
        T(760, 0, 0.09, 0.2, "square", 300);
        T(520, 0.09, 0.3, 0.14, "triangle", 170);
        N(0, 0.22, 0.2, 3000, "bandpass", 500, 1);
        break;
      case "shot":
        N(0, 0.05, 0.55, 6000, "highpass");
        N(0, 0.42, 0.5, 2600, "lowpass", 220);
        T(170, 0, 0.3, 0.45, "sine", 42);
        N(0.12, 0.7, 0.12, 900, "lowpass", 160);
        break;
      case "reload":
        N(0, 0.045, 0.22, 2200, "bandpass", undefined, 3);
        T(1500, 0, 0.03, 0.05, "square");
        N(0.42, 0.06, 0.2, 1500, "bandpass", undefined, 3);
        N(0.95, 0.05, 0.24, 2600, "bandpass", undefined, 3);
        break;
      case "reloadDone":
        N(0, 0.06, 0.28, 2000, "bandpass", undefined, 3);
        T(980, 0.03, 0.08, 0.08, "triangle", 1320);
        break;
      case "dryFire":
        N(0, 0.03, 0.18, 3200, "bandpass", undefined, 4);
        break;
      case "impact":
        N(0, 0.14, 0.32, 700, "lowpass", 150);
        T(140, 0, 0.1, 0.12, "sine", 70);
        break;
      case "zoom":
        T(540, 0, 0.05, 0.05, "triangle", 720);
        break;
      case "countdown":
        T(880, 0, 0.11, 0.16, "sine");
        break;
      case "go":
        T(1320, 0, 0.34, 0.18, "sine");
        T(1760, 0.02, 0.3, 0.08, "triangle");
        break;
      case "phase":
        T(660, 0, 0.16, 0.14, "triangle");
        T(990, 0.12, 0.26, 0.14, "triangle");
        break;
      case "victory":
        [523, 659, 784, 1047].forEach((f, i) => T(f, i * 0.12, 0.3, 0.16, "triangle"));
        T(1319, 0.5, 0.7, 0.14, "triangle");
        T(1047, 0.5, 0.7, 0.1, "sine");
        T(784, 0.5, 0.7, 0.08, "sine");
        break;
      case "defeat":
        [440, 349, 294, 220].forEach((f, i) => T(f, i * 0.2, 0.42, 0.15, "triangle"));
        T(110, 0.8, 0.8, 0.14, "sine", 70);
        break;
      case "capture":
        T(320, 0, 0.32, 0.16, "sine", 980);
        T(1320, 0.3, 0.12, 0.12, "triangle");
        T(1760, 0.4, 0.3, 0.12, "triangle");
        N(0.28, 0.12, 0.14, 3000, "bandpass", 900, 1.2);
        break;
      case "lockBeep":
        T(1480, 0, 0.055, 0.1, "square");
        break;
      case "alert":
        T(1180, 0, 0.08, 0.12, "square");
        T(1180, 0.13, 0.08, 0.12, "square");
        break;
      case "swap":
        N(0, 0.28, 0.16, 500, "bandpass", 4200, 1.6);
        T(300, 0, 0.26, 0.09, "sine", 1200);
        break;
      case "whoosh":
        N(0, 0.42, 0.16, 300, "bandpass", 1800, 1);
        break;
      case "mark":
        T(1040, 0, 0.05, 0.1, "triangle");
        break;
      case "deny":
        T(220, 0, 0.12, 0.13, "square", 170);
        break;
    }
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}
