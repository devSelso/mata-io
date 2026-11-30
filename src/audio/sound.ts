/**
 * Áudio 100% sintetizado com Web Audio (sem arquivos, sem licença).
 * - Efeitos sonoros curtos com limite de repetição (centenas de acertos por segundo).
 * - Música procedural em ritmo de baião: zabumba, triângulo, baixo e sanfona.
 * Quando houver trilha e efeitos gravados, basta trocar as funções públicas.
 */

type Wave = OscillatorType;
export type MusicMode = 'menu' | 'game' | 'boss';

interface VoiceOpts {
  type?: Wave;
  freq: number;
  freqEnd?: number;
  dur: number;
  vol: number;
  attack?: number;
  detune?: number;
  filter?: { type: BiquadFilterType; freq: number; q?: number };
  vibrato?: number; // profundidade em cents
}

interface NoiseOpts {
  dur: number;
  vol: number;
  type: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
}

const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class SoundSystem {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  musicBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private last: Record<string, number> = {};
  private gemCombo = 0;
  private lastGem = 0;

  musicOn = localStorage.getItem('ldm_music') !== '0';
  sfxOn = localStorage.getItem('ldm_sfx') !== '0';
  readonly music = new Music(this);

  /** O navegador só libera áudio depois de um clique ou tecla. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxOn ? 0.6 : 0;
      this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicOn ? 0.32 : 0;
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.music.wake();
  }

  /** Silencia tudo durante um anúncio. */
  duck(on: boolean) {
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    localStorage.setItem('ldm_music', on ? '1' : '0');
    if (this.ctx) this.musicBus.gain.setTargetAtTime(on ? 0.32 : 0, this.ctx.currentTime, 0.05);
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    localStorage.setItem('ldm_sfx', on ? '1' : '0');
    if (this.ctx) this.sfxBus.gain.setTargetAtTime(on ? 0.6 : 0, this.ctx.currentTime, 0.05);
  }

  // ------------------------------------------------------------ blocos de síntese

  voice(o: VoiceOpts, when = 0, dest?: AudioNode) {
    const c = this.ctx;
    if (!c) return;
    const t = Math.max(when, c.currentTime);
    const osc = c.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqEnd), t + o.dur);
    if (o.detune) osc.detune.value = o.detune;
    if (o.vibrato) {
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(o.vibrato, t + 0.15);
      lfo.connect(depth).connect(osc.detune);
      lfo.start(t);
      lfo.stop(t + o.dur + 0.05);
    }
    const g = c.createGain();
    const a = o.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    let node: AudioNode = osc;
    if (o.filter) {
      const f = c.createBiquadFilter();
      f.type = o.filter.type;
      f.frequency.value = o.filter.freq;
      f.Q.value = o.filter.q ?? 0.7;
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(dest ?? this.sfxBus);
    osc.start(t);
    osc.stop(t + o.dur + 0.02);
  }

  noise(o: NoiseOpts, when = 0, dest?: AudioNode) {
    const c = this.ctx;
    if (!c) return;
    const t = Math.max(when, c.currentTime);
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = o.type;
    f.frequency.setValueAtTime(o.freq, t);
    if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
    f.Q.value = o.q ?? 1;
    const g = c.createGain();
    g.gain.setValueAtTime(o.vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f).connect(g).connect(dest ?? this.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + o.dur + 0.02);
  }

  private gate(name: string, ms: number) {
    const now = performance.now();
    if (now - (this.last[name] ?? -1e9) < ms) return false;
    this.last[name] = now;
    return true;
  }

  private ok(name: string, ms: number) {
    return !!this.ctx && this.sfxOn && this.gate(name, ms);
  }

  private now() {
    return this.ctx?.currentTime ?? 0;
  }

  private arp(notes: number[], step: number, o: Omit<VoiceOpts, 'freq'>) {
    const t = this.now();
    notes.forEach((f, i) => this.voice({ ...o, freq: f }, t + i * step));
  }

  // ------------------------------------------------------------ efeitos sonoros

  hover() { if (this.ok('hover', 60)) this.voice({ type: 'sine', freq: 1400, dur: 0.035, vol: 0.04 }); }

  select() { if (this.ok('select', 50)) this.voice({ type: 'triangle', freq: 620, freqEnd: 940, dur: 0.08, vol: 0.18 }); }

  hit() {
    if (!this.ok('hit', 45)) return;
    this.noise({ dur: 0.05, vol: 0.22, type: 'bandpass', freq: 2600, q: 1.2 });
    this.voice({ type: 'square', freq: 320, freqEnd: 120, dur: 0.05, vol: 0.04 });
  }

  kill() {
    if (!this.ok('kill', 28)) return;
    const p = 0.9 + Math.random() * 0.2;
    this.voice({ type: 'triangle', freq: 540 * p, freqEnd: 170 * p, dur: 0.1, vol: 0.16 });
    this.noise({ dur: 0.07, vol: 0.1, type: 'lowpass', freq: 1400 });
  }

  /** Cada gema seguida sobe um semitom: o "plim plim plim" que dá vontade de coletar. */
  gem() {
    if (!this.ok('gem', 28)) return;
    const now = performance.now();
    this.gemCombo = now - this.lastGem < 380 ? Math.min(this.gemCombo + 1, 14) : 0;
    this.lastGem = now;
    const f = 700 * Math.pow(2, this.gemCombo / 12);
    this.voice({ type: 'sine', freq: f, freqEnd: f * 1.5, dur: 0.08, vol: 0.13 });
    this.voice({ type: 'triangle', freq: f * 2, dur: 0.05, vol: 0.035 });
  }

  coin() {
    if (!this.ok('coin', 40)) return;
    const t = this.now();
    this.voice({ type: 'square', freq: 988, dur: 0.07, vol: 0.06, filter: { type: 'lowpass', freq: 4000 } }, t);
    this.voice({ type: 'square', freq: 1319, dur: 0.16, vol: 0.06, filter: { type: 'lowpass', freq: 4000 } }, t + 0.06);
  }

  leaf() {
    if (!this.ok('leaf', 70)) return;
    this.noise({ dur: 0.08, vol: 0.06, type: 'highpass', freq: 2500, freqEnd: 6000 });
  }

  /** Assobio do Saci: um assobio de verdade, subindo. */
  pulse() {
    if (!this.ok('pulse', 150)) return;
    this.voice({ type: 'sine', freq: 1500, freqEnd: 2300, dur: 0.24, vol: 0.09, attack: 0.02, vibrato: 30 });
    this.noise({ dur: 0.3, vol: 0.12, type: 'bandpass', freq: 500, freqEnd: 2600, q: 1.5 });
  }

  hurt() {
    if (!this.ok('hurt', 140)) return;
    this.voice({ type: 'sine', freq: 170, freqEnd: 55, dur: 0.2, vol: 0.4 });
    this.noise({ dur: 0.12, vol: 0.18, type: 'lowpass', freq: 900 });
  }

  levelUp() {
    if (!this.ok('levelUp', 200)) return;
    this.arp([392, 494, 587, 784, 988], 0.06, { type: 'triangle', dur: 0.22, vol: 0.16 });
    this.arp([1568, 2093], 0.09, { type: 'sine', dur: 0.3, vol: 0.05 });
  }

  boss() {
    if (!this.ok('boss', 1000)) return;
    const t = this.now();
    for (const [f, d] of [[98, 0], [147, 0], [98, 0.6], [139, 0.6]] as const) {
      this.voice({ type: 'sawtooth', freq: f, dur: 1.1, vol: 0.12, attack: 0.08, filter: { type: 'lowpass', freq: 700 } }, t + d);
    }
    this.voice({ type: 'sine', freq: 90, freqEnd: 35, dur: 0.6, vol: 0.5 }, t);
  }

  revive() {
    if (!this.ok('revive', 500)) return;
    this.voice({ type: 'sine', freq: 300, freqEnd: 1800, dur: 0.6, vol: 0.14, attack: 0.03 });
    this.arp([784, 988, 1175, 1568], 0.08, { type: 'triangle', dur: 0.3, vol: 0.1 });
  }

  victory() {
    if (!this.ok('end', 1000)) return;
    this.arp([523, 659, 784, 1047], 0.12, { type: 'square', dur: 0.25, vol: 0.08, filter: { type: 'lowpass', freq: 3000 } });
    const t = this.now() + 0.5;
    for (const f of [523, 659, 784, 1047]) this.voice({ type: 'triangle', freq: f, dur: 1.4, vol: 0.09, attack: 0.02, vibrato: 12 }, t);
  }

  defeat() {
    if (!this.ok('end', 1000)) return;
    this.arp([392, 370, 349, 262], 0.22, { type: 'triangle', dur: 0.45, vol: 0.15, vibrato: 18 });
  }

  /** Pegada do Curupira explodindo: baque + estalo de galho. */
  trap() {
    if (!this.ok('trap', 90)) return;
    this.voice({ type: 'sine', freq: 220, freqEnd: 60, dur: 0.18, vol: 0.3 });
    this.noise({ dur: 0.12, vol: 0.2, type: 'bandpass', freq: 1200, freqEnd: 300, q: 1 });
  }

  /** Canto da Iara encantando um inimigo: glissando suave. */
  charm() {
    if (!this.ok('charm', 120)) return;
    this.voice({ type: 'sine', freq: 880, freqEnd: 1320, dur: 0.25, vol: 0.08, attack: 0.03, vibrato: 25 });
    this.voice({ type: 'triangle', freq: 1320, freqEnd: 1760, dur: 0.2, vol: 0.04, attack: 0.03 });
  }

  enemyShot() {
    if (!this.ok('enemyShot', 120)) return;
    this.voice({ type: 'square', freq: 520, freqEnd: 260, dur: 0.1, vol: 0.04, filter: { type: 'lowpass', freq: 1800 } });
  }

  buy() {
    if (!this.ok('buy', 60)) return;
    this.coin();
    this.arp([1568, 2093, 2637], 0.05, { type: 'sine', dur: 0.18, vol: 0.06 });
  }

  collect() {
    if (!this.ok('collect', 200)) return;
    this.arp([784, 988, 1175, 1568, 1976], 0.06, { type: 'sine', dur: 0.25, vol: 0.1 });
  }
}

// ============================================================ música procedural

interface Style {
  bpm: number;
  key: number; // nota MIDI da tônica (oitava do baixo)
  scale: number[]; // intervalos da escala
  chords: { root: number; minor: boolean }[]; // um acorde por compasso (graus em semitons)
  energy: number; // 0..1, volume da percussão
}

const MIXO = [0, 2, 4, 5, 7, 9, 10]; // mixolídio: a cor do baião
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

const STYLES: Record<MusicMode, Style> = {
  menu: { bpm: 92, key: 43, scale: MIXO, chords: [{ root: 0, minor: false }, { root: 10, minor: false }, { root: 5, minor: false }, { root: 0, minor: false }], energy: 0.55 },
  game: { bpm: 116, key: 43, scale: MIXO, chords: [{ root: 0, minor: false }, { root: 10, minor: false }, { root: 0, minor: false }, { root: 7, minor: false }], energy: 0.85 },
  boss: { bpm: 132, key: 40, scale: DORIAN, chords: [{ root: 0, minor: true }, { root: 10, minor: false }, { root: 8, minor: false }, { root: 7, minor: false }], energy: 1 },
};

// ritmos de melodia (passos de semicolcheia dentro de um compasso de 16)
const RHYTHMS = [
  [0, 3, 6, 8, 10, 12],
  [0, 2, 3, 6, 8, 11, 14],
  [2, 4, 6, 8, 12, 14],
  [0, 3, 4, 7, 8, 12],
  [0, 6, 8, 10, 11, 14],
];

class Music {
  private mode: MusicMode | null = null;
  private style: Style = STYLES.menu;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  private intensity = 2;
  private phrase: { step: number; note: number; len: number }[][] = [];
  private seed = 1;

  private sys: SoundSystem;

  constructor(sys: SoundSystem) {
    this.sys = sys;
  }

  play(mode: MusicMode) {
    if (this.mode === mode) return;
    const fresh = this.mode === null;
    this.mode = mode;
    this.style = STYLES[mode];
    this.seed = Math.floor(Math.random() * 1e6);
    this.newPhrase();
    if (!fresh) this.step = 0;
    this.wake();
  }

  stop() {
    this.mode = null;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  setIntensity(n: number) {
    this.intensity = n;
  }

  /** Começa a tocar assim que o áudio estiver liberado. */
  wake() {
    const c = this.sys.ctx;
    if (!c || !this.mode || this.timer !== null) return;
    this.nextTime = c.currentTime + 0.08;
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  private tick() {
    const c = this.sys.ctx;
    if (!c || !this.mode) return;
    if (this.nextTime < c.currentTime - 0.3) this.nextTime = c.currentTime + 0.05; // aba voltou do segundo plano
    while (this.nextTime < c.currentTime + 0.12) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += 60 / this.style.bpm / 4;
      this.step++;
      if (this.step % 128 === 0) this.newPhrase(); // nova melodia a cada 8 compassos
    }
  }

  private rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** Gera 4 compassos de melodia (tocados 2 vezes): notas da escala, acorde nos tempos fortes. */
  private newPhrase() {
    const s = this.style;
    this.phrase = [];
    let deg = 4;
    for (let bar = 0; bar < 4; bar++) {
      const rhythm = RHYTHMS[Math.floor(this.rand() * RHYTHMS.length)];
      const chord = s.chords[bar];
      const notes = rhythm.map((st, i) => {
        if (st % 8 === 0) {
          // tempo forte: nota do acorde
          const tones = [0, chord.minor ? 3 : 4, 7].map((x) => (chord.root + x) % 12);
          const target = tones[Math.floor(this.rand() * 3)];
          const idx = s.scale.findIndex((x) => x === target);
          if (idx >= 0) deg = idx + 7 * Math.floor(deg / 7);
        } else {
          deg += Math.floor(this.rand() * 5) - 2;
        }
        deg = Math.max(2, Math.min(12, deg));
        const oct = Math.floor(deg / 7);
        const note = s.key + 24 + s.scale[deg % 7] + 12 * oct;
        const next = rhythm[i + 1] ?? 16;
        return { step: st, note, len: Math.min(next - st, 4) };
      });
      this.phrase.push(notes);
    }
  }

  private playStep(step: number, t: number) {
    const s = this.style;
    const sys = this.sys;
    const out = sys.musicBus;
    const sixteenth = 60 / s.bpm / 4;
    const inBar = step % 16;
    const cell = step % 8;
    const bar = Math.floor(step / 16) % 4;
    const chord = s.chords[bar];
    const root = s.key + chord.root;
    const e = s.energy;

    // zabumba: o "tum . . tum tum" do baião
    if (cell === 0 || cell === 3 || cell === 4) {
      sys.voice({ type: 'sine', freq: 150, freqEnd: 45, dur: 0.2, vol: 0.55 * e }, t, out);
    }
    // bacalhau (o estalo da zabumba)
    if (cell === 2 || cell === 6) sys.noise({ dur: 0.05, vol: 0.18 * e, type: 'bandpass', freq: 1900, q: 1.4 }, t, out);
    // triângulo: abafado no tempo, aberto no contratempo
    const open = cell === 2 || cell === 6;
    sys.noise({ dur: open ? 0.16 : 0.03, vol: (open ? 0.1 : 0.05) * e, type: 'highpass', freq: 7000 }, t, out);
    if (open) sys.voice({ type: 'sine', freq: 5400, dur: 0.16, vol: 0.012 * e }, t, out);

    // baixo: tônica, quinta, oitava
    const bassMap: Record<number, number> = { 0: 0, 3: 7, 4: 12, 8: 0, 11: 7, 12: 12 };
    if (inBar in bassMap) {
      sys.voice({ type: 'triangle', freq: midi(root - 12 + bassMap[inBar]), dur: sixteenth * 2.6, vol: 0.32, attack: 0.008 }, t, out);
    }

    // sanfona: acorde curto nos contratempos
    if (this.intensity >= 1 && (inBar === 2 || inBar === 6 || inBar === 10 || inBar === 14)) {
      for (const iv of [0, chord.minor ? 3 : 4, 7]) {
        sys.voice({
          type: 'sawtooth', freq: midi(root + 12 + iv), dur: sixteenth * 1.6, vol: 0.035, attack: 0.01,
          filter: { type: 'lowpass', freq: 1500 },
        }, t, out);
      }
    }

    // melodia da sanfona
    if (this.intensity >= 2) {
      for (const n of this.phrase[bar]) {
        if (n.step !== inBar) continue;
        const dur = sixteenth * n.len * 0.95;
        sys.voice({ type: 'sawtooth', freq: midi(n.note), dur, vol: 0.06, attack: 0.012, detune: -7, vibrato: 10, filter: { type: 'lowpass', freq: 2600 } }, t, out);
        sys.voice({ type: 'sawtooth', freq: midi(n.note), dur, vol: 0.05, attack: 0.012, detune: 7, filter: { type: 'lowpass', freq: 2600 } }, t, out);
        sys.voice({ type: 'square', freq: midi(n.note - 12), dur, vol: 0.02, attack: 0.012, filter: { type: 'lowpass', freq: 1200 } }, t, out);
      }
    }
  }
}

export const sound = new SoundSystem();
