export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterMusicGain: GainNode | null = null;
  private masterSfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private tensionOsc: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicVolume = 0.65;
  private sfxVolume = 0.8;
  private isPlayingAmbient = false;
  private lastHeartbeatTime = 0;
  private lastCreakTime = 0;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterMusicGain = this.ctx.createGain();
    this.masterSfxGain = this.ctx.createGain();
    this.masterMusicGain.gain.value = this.musicVolume;
    this.masterSfxGain.gain.value = this.sfxVolume;
    this.masterMusicGain.connect(this.ctx.destination);
    this.masterSfxGain.connect(this.ctx.destination);

    // Pre-generate 2s noise buffer for wind, rustles, static, footsteps
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (this.ctx && this.masterMusicGain && this.masterSfxGain) {
      const now = this.ctx.currentTime;
      this.masterMusicGain.gain.setTargetAtTime(music, now, 0.08);
      this.masterSfxGain.gain.setTargetAtTime(sfx, now, 0.08);
    }
  }

  public startAmbient(): void {
    this.init();
    if (!this.ctx || !this.masterMusicGain || this.isPlayingAmbient) return;
    this.isPlayingAmbient = true;

    const now = this.ctx.currentTime;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.setValueAtTime(0.001, now);
    this.ambientGain.gain.exponentialRampToValueAtTime(0.26, now + 2.5);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 41.2; // E1

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 61.7; // B1 dissonant dark fifth

    this.droneOsc1.connect(filter);
    this.droneOsc2.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterMusicGain);

    this.droneOsc1.start();
    this.droneOsc2.start();

    // Tension layer that rises with creature proximity
    this.tensionGain = this.ctx.createGain();
    this.tensionGain.gain.value = 0.0;

    const tensionFilter = this.ctx.createBiquadFilter();
    tensionFilter.type = 'bandpass';
    tensionFilter.frequency.value = 420;
    tensionFilter.Q.value = 3.5;

    this.tensionOsc = this.ctx.createOscillator();
    this.tensionOsc.type = 'sawtooth';
    this.tensionOsc.frequency.value = 116.54; // Bb2 tritone tension

    this.tensionOsc.connect(tensionFilter);
    tensionFilter.connect(this.tensionGain);
    this.tensionGain.connect(this.masterMusicGain);
    this.tensionOsc.start();
  }

  public stopAmbient(): void {
    if (!this.ctx || !this.isPlayingAmbient) return;
    this.isPlayingAmbient = false;
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      this.tensionOsc?.stop();
      this.ambientGain?.disconnect();
      this.tensionGain?.disconnect();
    } catch {
      // ignore
    }
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.tensionOsc = null;
  }

  public updateAtmosphere(time: number, dangerLevel: number, isPlaying: boolean): void {
    if (!this.ctx || !this.isPlayingAmbient) return;
    const now = this.ctx.currentTime;

    if (this.tensionGain && this.tensionOsc) {
      const targetTension = isPlaying ? Math.pow(dangerLevel, 1.3) * 0.25 : 0;
      this.tensionGain.gain.setTargetAtTime(targetTension, now, 0.15);
      // Subtle eerie pitch bend when creature is very close
      this.tensionOsc.frequency.setTargetAtTime(116.54 + dangerLevel * 28 + Math.sin(time * 4) * dangerLevel * 3, now, 0.1);
    }

    if (isPlaying && dangerLevel > 0.25) {
      const interval = 1.05 - dangerLevel * 0.68; // faster heartbeat
      if (time - this.lastHeartbeatTime > interval) {
        this.lastHeartbeatTime = time;
        this.playHeartbeat(0.18 + dangerLevel * 0.45);
      }
    }

    // Occasional distant house creaks
    if (isPlaying && time - this.lastCreakTime > 9 + Math.random() * 8) {
      this.lastCreakTime = time;
      if (Math.random() < 0.7) {
        this.playHouseCreak();
      }
    }
  }

  private playHeartbeat(volume: number): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;

    const beat = (offset: number, pitch: number, amp: number) => {
      if (!this.ctx || !this.masterSfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(amp, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(g);
      g.connect(this.masterSfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    };

    beat(0, 68, volume);
    beat(0.16, 56, volume * 0.72);
  }

  public playFootstep(surface: 'wood' | 'stone', crouch: boolean, sprint: boolean): void {
    if (!this.ctx || !this.masterSfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = crouch ? 0.12 : sprint ? 0.42 : 0.26;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = surface === 'wood' ? 260 + Math.random() * 90 : 520 + Math.random() * 140;
    filter.Q.value = surface === 'wood' ? 2.2 : 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterSfxGain);
    src.start(now, Math.random() * 1.2, 0.14);

    // Subtle wood floorboard creak on random wooden steps
    if (surface === 'wood' && !crouch && Math.random() < 0.22) {
      const creakOsc = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      creakOsc.type = 'sawtooth';
      const baseF = 180 + Math.random() * 110;
      creakOsc.frequency.setValueAtTime(baseF, now);
      creakOsc.frequency.linearRampToValueAtTime(baseF * 0.78, now + 0.18);
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.value = 600;
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(0.05, now + 0.04);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      creakOsc.connect(cf);
      cf.connect(cg);
      cg.connect(this.masterSfxGain);
      creakOsc.start(now);
      creakOsc.stop(now + 0.22);
    }
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playDoorCreak(open: boolean): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(open ? 110 : 145, now);
    osc.frequency.linearRampToValueAtTime(open ? 165 : 95, now + 0.45);
    osc.frequency.linearRampToValueAtTime(open ? 130 : 80, now + 0.7);

    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 5;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  public playLockedRattle(): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    [0, 0.09].forEach((offset) => {
      if (!this.ctx || !this.masterSfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now + offset);
      osc.frequency.exponentialRampToValueAtTime(90, now + offset + 0.06);
      g.gain.setValueAtTime(0.25, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      osc.connect(g);
      g.connect(this.masterSfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.08);
    });
  }

  public playKeyPickup(): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    [1480, 1980, 2480].forEach((freq, idx) => {
      if (!this.ctx || !this.masterSfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      g.gain.setValueAtTime(0.14, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.25);
      osc.connect(g);
      g.connect(this.masterSfxGain);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.28);
    });
  }

  public playPaperRustle(): void {
    if (!this.ctx || !this.masterSfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterSfxGain);
    src.start(now, 0, 0.3);
  }

  public playCrowbarBreak(): void {
    if (!this.ctx || !this.masterSfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterSfxGain);
    src.start(now, 0, 0.48);
  }

  public playHouseCreak(): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = 90 + Math.random() * 70;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.linearRampToValueAtTime(f * 0.72, now + 0.9);
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 6;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  public playScareStinger(intensity: 'mild' | 'sharp' | 'lethal'): void {
    if (!this.ctx || !this.masterSfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = intensity === 'lethal' ? 1.5 : intensity === 'sharp' ? 0.85 : 0.45;
    const vol = intensity === 'lethal' ? 0.55 : intensity === 'sharp' ? 0.36 : 0.22;

    // Dissonant shriek cluster
    const freqs = intensity === 'lethal' ? [370, 523, 740, 1108] : [311, 466, 659];
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterSfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.84, now + dur);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol / freqs.length, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.masterSfxGain);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    });

    // Sub-bass boom
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.6);
    subG.gain.setValueAtTime(vol * 0.9, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    sub.connect(subG);
    subG.connect(this.masterSfxGain);
    sub.start(now);
    sub.stop(now + 0.7);

    // Static burst
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 1400;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.45, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.75);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(this.masterSfxGain);
    noise.start(now, 0, dur);
  }

  public playPowerOutage(): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.55);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  public playKeypadBeep(success?: boolean): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(success === true ? 880 : success === false ? 210 : 620, now);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (success === undefined ? 0.08 : 0.28));
    osc.connect(g);
    g.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playUiHover(): void {
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.04);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playUiClick(): void {
    this.init();
    if (!this.ctx || !this.masterSfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playEndingMusic(): void {
    if (!this.ctx || !this.masterMusicGain) return;
    this.stopAmbient();
    const now = this.ctx.currentTime;
    // Haunting minor chord progression (Am - F - Dm - E7sus4)
    const notes = [220, 261.63, 329.63, 174.61, 220, 261.63, 146.83, 196, 293.66, 164.81, 220, 329.63];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterMusicGain) return;
      const start = now + idx * 0.85;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, start + 2.4);
      osc.connect(g);
      g.connect(this.masterMusicGain);
      osc.start(start);
      osc.stop(start + 2.5);
    });
  }
}
