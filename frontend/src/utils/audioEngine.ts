export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS: Record<string, number[]> = {
  flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  bass: [7, 6, 4.5, 2, 0, -1, -1, 0, 1, 2],
  vocal: [-2, -2, -1, 1.5, 4, 5, 4, 2, 0, -1],
  electronic: [5, 4, 1.5, -1, -2, 1, 2.5, 4, 5, 6],
  rock: [4, 3, 1.5, -1, -1.5, 1, 3, 4, 4.5, 3.5],
  night: [2, 1.5, 0, -1, -2, -2, -1, -1, -2, -3],
};

class WebAudioEngine {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private connectedElement: HTMLAudioElement | null = null;
  private bands: number[] = [...EQ_PRESETS.flat];

  public init(audioEl: HTMLAudioElement): void {
    if (this.connectedElement === audioEl && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    this.source = this.ctx.createMediaElementSource(audioEl);

    this.filters = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = this.ctx!.createBiquadFilter();
      if (idx === 0) filter.type = 'lowshelf';
      else if (idx === EQ_FREQUENCIES.length - 1) filter.type = 'highshelf';
      else filter.type = 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.4;
      filter.gain.value = this.bands[idx] ?? 0;
      return filter;
    });

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.82;

    let node: AudioNode = this.source;
    for (const f of this.filters) {
      node.connect(f);
      node = f;
    }
    node.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.connectedElement = audioEl;
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setBands(newBands: number[]): void {
    this.bands = [...newBands];
    this.filters.forEach((f, idx) => {
      if (this.ctx) {
        f.gain.setTargetAtTime(newBands[idx] ?? 0, this.ctx.currentTime, 0.02);
      }
    });
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }
}

export const audioEngine = new WebAudioEngine();
