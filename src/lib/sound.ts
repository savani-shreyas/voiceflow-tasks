export type AlarmTone = 'chime' | 'urgent' | 'bell' | 'pulse';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private alarmTimer: number | null = null;
  private vibrateTimer: number | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  unlock(): void {
    this.getContext();
  }

  private playNote(freq: number, duration: number, volume: number, type: OscillatorType = 'sine', startOffset = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  playSaveChime(volume = 0.16): void {
    this.playNote(523.25, 0.12, volume, 'triangle', 0);
    this.playNote(659.25, 0.14, volume, 'triangle', 0.07);
    this.playNote(783.99, 0.22, volume * 0.9, 'sine', 0.14);
  }

  playCompleteChime(volume = 0.18): void {
    this.playNote(587.33, 0.1, volume, 'sine', 0);
    this.playNote(880, 0.24, volume, 'triangle', 0.09);
  }

  playReopenTick(volume = 0.14): void {
    this.playNote(440, 0.08, volume, 'sine', 0);
    this.playNote(392, 0.12, volume * 0.8, 'sine', 0.06);
  }

  playVoiceStart(volume = 0.12): void {
    this.playNote(480, 0.07, volume, 'sine', 0);
    this.playNote(640, 0.09, volume, 'sine', 0.05);
  }

  playAlarmBurst(tone: AlarmTone = 'urgent', volume = 0.35): void {
    if (tone === 'bell') {
      this.playNote(880, 0.45, volume, 'sine', 0);
      this.playNote(1318.5, 0.35, volume * 0.6, 'sine', 0.01);
      this.playNote(880, 0.45, volume, 'sine', 0.45);
      this.playNote(1318.5, 0.35, volume * 0.6, 'sine', 0.46);
    } else if (tone === 'chime') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playNote(f, 0.26, volume * 0.85, 'triangle', i * 0.14);
      });
    } else if (tone === 'pulse') {
      for (let i = 0; i < 4; i++) {
        this.playNote(740, 0.12, volume, 'square', i * 0.22);
      }
    } else {
      // 'urgent' classic crisp phone-like alarm melody
      this.playNote(880, 0.14, volume, 'square', 0);
      this.playNote(1174.66, 0.14, volume, 'square', 0.16);
      this.playNote(880, 0.14, volume, 'square', 0.32);
      this.playNote(1174.66, 0.22, volume, 'triangle', 0.48);
    }
  }

  startAlarmLoop(tone: AlarmTone = 'urgent', volume = 0.35, playAudio = true): void {
    this.stopAlarmLoop();
    if (playAudio) {
      this.playAlarmBurst(tone, volume);
      this.alarmTimer = window.setInterval(() => {
        this.playAlarmBurst(tone, volume);
      }, 1500);
    }
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      (!('userActivation' in navigator) || (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive)
    ) {
      try {
        navigator.vibrate([450, 200, 450, 200, 700]);
        this.vibrateTimer = window.setInterval(() => {
          navigator.vibrate?.([450, 200, 450, 200, 700]);
        }, 2400);
      } catch {
        // Ignore vibration permission errors
      }
    }
  }

  stopAlarmLoop(): void {
    if (this.alarmTimer !== null) {
      clearInterval(this.alarmTimer);
      this.alarmTimer = null;
    }
    if (this.vibrateTimer !== null) {
      clearInterval(this.vibrateTimer);
      this.vibrateTimer = null;
    }
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      (!('userActivation' in navigator) || (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive)
    ) {
      try {
        navigator.vibrate(0);
      } catch {
        // ignore
      }
    }
  }

  speak(text: string, lang = 'en-US'): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = 1.04;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech errors
    }
  }
}

export const soundEngine = new SoundEngine();
