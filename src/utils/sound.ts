// Background instrumental Christmas music player (only audio source requested by user).

const BGM_SRC = '/assets/aistudio/Navidad_Instrumental_fae1099f.mp3';

class VelitasSoundEngine {
  private bgm: HTMLAudioElement | null = null;
  public enabled = true;

  private ensureBgm(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.bgm) {
      const audio = new Audio(BGM_SRC);
      audio.loop = true;
      audio.volume = 0.72;
      audio.preload = 'auto';
      this.bgm = audio;
    }
    return this.bgm;
  }

  public isMusicPlaying(): boolean {
    return Boolean(this.bgm && !this.bgm.paused);
  }

  public async startBackgroundMusic(): Promise<boolean> {
    if (!this.enabled) return false;
    const bgm = this.ensureBgm();
    if (!bgm) return false;
    if (!bgm.paused) return true;
    try {
      await bgm.play();
      return true;
    } catch {
      return false;
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      if (this.bgm && !this.bgm.paused) {
        this.bgm.pause();
      }
      return;
    }
    void this.startBackgroundMusic();
  }

  // Sound effects intentionally muted so only the looping instrumental song plays.
  public playSparkIgnite(_index: number, _isGrand: boolean): void {}

  public playTreeRise(): void {}

  public playFireworkBurst(): void {}
}

export const soundEngine = new VelitasSoundEngine();
