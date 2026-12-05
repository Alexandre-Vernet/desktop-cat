// Sons synthétisés en WebAudio (aucun fichier, aucune licence à vérifier).
// Pour passer à de vrais enregistrements : remplacer ces méthodes par la lecture de assets/sounds/*.ogg.

export class Sounds {
  enabled = true;
  /** Volume global, bas par défaut : un compagnon, pas une alarme. */
  volume = 0.35;

  private ac?: AudioContext;
  private noise?: AudioBuffer;
  private purring?: { gain: GainNode; nodes: AudioScheduledSourceNode[] };

  private ctx(): AudioContext {
    if (!this.ac) {
      this.ac = new AudioContext();
      const len = this.ac.sampleRate * 2;
      this.noise = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ac.state === "suspended") void this.ac.resume();
    return this.ac;
  }

  private out(ac: AudioContext, level = 1): GainNode {
    const g = ac.createGain();
    g.gain.value = this.volume * level;
    g.connect(ac.destination);
    return g;
  }

  private noiseSource(ac: AudioContext, loop = false) {
    const src = ac.createBufferSource();
    src.buffer = this.noise!;
    src.loop = loop;
    return src;
  }

  /** Miaou : voix en dent de scie, glissando montant puis descendant, filtrée par deux formants. */
  meow() {
    if (!this.enabled) return;
    const ac = this.ctx();
    const t = ac.currentTime;
    const pitch = 0.85 + Math.random() * 0.3;
    const dur = 0.45 + Math.random() * 0.25;

    const osc = ac.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(420 * pitch, t);
    osc.frequency.linearRampToValueAtTime(760 * pitch, t + dur * 0.3);
    osc.frequency.linearRampToValueAtTime(480 * pitch, t + dur);

    const env = ac.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + 0.05);
    env.gain.setValueAtTime(1, t + dur * 0.6);
    env.gain.linearRampToValueAtTime(0, t + dur);

    const out = this.out(ac, 0.5);
    for (const [f, q] of [[900, 6], [1900, 8], [3000, 10]] as const) {
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(f * 0.8, t);
      bp.frequency.linearRampToValueAtTime(f * 1.1, t + dur * 0.3); // la bouche s'ouvre
      bp.Q.value = q;
      env.connect(bp).connect(out);
    }
    osc.connect(env);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Ronronnement : bruit grave modulé à ~25 Hz, avec une respiration lente. */
  startPurr() {
    if (!this.enabled || this.purring) return;
    const ac = this.ctx();
    const t = ac.currentTime;

    const src = this.noiseSource(ac, true);
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 260;

    const am = ac.createGain(); // modulation d'amplitude (le « rrrr »)
    am.gain.value = 0.5;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 24 + Math.random() * 4;
    const lfoDepth = ac.createGain();
    lfoDepth.gain.value = 0.5;
    lfo.connect(lfoDepth).connect(am.gain);

    const breath = ac.createGain(); // inspiration / expiration
    breath.gain.value = 0.7;
    const bLfo = ac.createOscillator();
    bLfo.frequency.value = 0.45;
    const bDepth = ac.createGain();
    bDepth.gain.value = 0.3;
    bLfo.connect(bDepth).connect(breath.gain);

    const gain = this.out(ac, 0);
    gain.gain.linearRampToValueAtTime(this.volume * 1.6, t + 0.4);
    src.connect(lp).connect(am).connect(breath).connect(gain);
    for (const n of [src, lfo, bLfo]) n.start(t);
    this.purring = { gain, nodes: [src, lfo, bLfo] };
  }

  stopPurr() {
    if (!this.purring || !this.ac) return;
    const { gain, nodes } = this.purring;
    const t = this.ac.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.5);
    for (const n of nodes) n.stop(t + 0.6);
    this.purring = undefined;
  }

  /** Feulement : souffle aigu bref. */
  hiss() {
    if (!this.enabled) return;
    const ac = this.ctx();
    const t = ac.currentTime;
    const src = this.noiseSource(ac);
    const hp = ac.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2500;
    const env = this.out(ac, 0);
    env.gain.linearRampToValueAtTime(this.volume * 0.6, t + 0.04);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    src.connect(hp).connect(env);
    src.start(t);
    src.stop(t + 0.65);
  }

  /** Quelques croquettes croquées. */
  crunch() {
    if (!this.enabled) return;
    const ac = this.ctx();
    for (let i = 0; i < 3; i++) {
      const t = ac.currentTime + i * 0.09 + Math.random() * 0.04;
      const src = this.noiseSource(ac);
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1200 + Math.random() * 1500;
      bp.Q.value = 2;
      const env = this.out(ac, 0);
      env.gain.setValueAtTime(this.volume * 0.5, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(bp).connect(env);
      src.start(t, Math.random());
      src.stop(t + 0.06);
    }
  }

  /** Petit « pok » mat : coup de patte dans la pelote. */
  pat() {
    if (!this.enabled) return;
    const ac = this.ctx();
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    const env = this.out(ac, 0);
    env.gain.setValueAtTime(this.volume * 0.8, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(env);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  /** Griffes sur le sisal : un frottement rêche, bref. */
  scratch() {
    if (!this.enabled) return;
    const ac = this.ctx();
    const t = ac.currentTime;
    const src = this.noiseSource(ac);
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(1800 + Math.random() * 600, t);
    bp.frequency.linearRampToValueAtTime(900, t + 0.18);
    const env = this.out(ac, 0);
    env.gain.linearRampToValueAtTime(this.volume * 0.35, t + 0.03);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    src.connect(bp).connect(env);
    src.start(t, Math.random());
    src.stop(t + 0.22);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) this.stopPurr();
  }
}
