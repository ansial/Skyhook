import { clampVolume, DEFAULT_SOUND_SETTINGS } from './controls';
import { SoundSettings } from './types';

const CUSTOM_SFX_URLS = {
  firing: '/assets/aistudio/firing_sfx_ba77314b.MP3',
  grapple: '/assets/aistudio/grappling_hook_sfx_d86420e1.MP3',
  onHit: '/assets/aistudio/on_hit_sfx_42969ef0.MP3',
  reload: '/assets/aistudio/sniper_reload_46152bf3.MP3',
  scopeIn: '/assets/aistudio/scope_in_cdb0f0a4.MP3',
  playerHurt: '/assets/aistudio/player_hurt_0f05a2f7.MP3',
  shieldBlock: '/assets/aistudio/shield_block_58bb4485.MP3',
  respawn: '/assets/aistudio/respawn_3972d047.MP3',
  landing: '/assets/aistudio/landing_f98b43f7.MP3',
  playerDeath: '/assets/aistudio/player_death_51a715fe.MP3',
  inspect: '/assets/aistudio/weapon_inspect_9eb1e6ea.MP3',
} as const;

/**
 * Optional remaining SFX slots not yet provided (not shown in UI):
 * - scopeOut (Zooming out of sniper scope)
 * - jump (Player jump takeoff)
 * - grappleRelease (Grapple tether detach)
 */
export const PENDING_USER_SFX_SLOTS = [
  'scopeOut',
  'jump',
  'grappleRelease',
] as const;

export const LANDING_SFX_START_OFFSET_SEC = 0.145;
export const INSPECT_SFX_TRIM_END_SEC = 0.3;

export function computeInspectPlayDuration(
  bufferDurationSec: number,
  trimEndSec = INSPECT_SFX_TRIM_END_SEC
): number {
  if (!Number.isFinite(bufferDurationSec) || bufferDurationSec <= 0) {
    return 0;
  }
  return Math.max(0, bufferDurationSec - Math.max(0, trimEndSec));
}

type CustomSfxKey = keyof typeof CUSTOM_SFX_URLS;

interface InspectSfxSession {
  masterGain: GainNode;
  nodes: (AudioScheduledSourceNode | AudioNode)[];
  timeouts: number[];
  stop: () => void;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sniperGain: GainNode | null = null;
  private gameGain: GainNode | null = null;
  private muted = false;
  private settings: SoundSettings = { ...DEFAULT_SOUND_SETTINGS };
  private rawBuffers: Partial<Record<CustomSfxKey, ArrayBuffer>> = {};
  private decodedBuffers: Partial<Record<CustomSfxKey, AudioBuffer>> = {};
  private activeInspectSource: AudioBufferSourceNode | null = null;
  private activeInspectSession: InspectSfxSession | null = null;
  private slideNoiseBuffer: AudioBuffer | null = null;
  private preloadStarted = false;
  private decodeStarted = false;

  constructor() {
    this.preloadCustomSfxRaw();
  }

  private preloadCustomSfxRaw(): void {
    if (this.preloadStarted || typeof window === 'undefined' || typeof fetch !== 'function') {
      return;
    }
    this.preloadStarted = true;
    (Object.entries(CUSTOM_SFX_URLS) as [CustomSfxKey, string][]).forEach(([key, url]) => {
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (!buf) return;
          this.rawBuffers[key] = buf;
          if (this.ctx) {
            this.decodeSingleBuffer(this.ctx, key, buf);
          }
        })
        .catch(() => {
          // Audio asset unavailable
        });
    });
  }

  private decodeSingleBuffer(ctx: AudioContext, key: CustomSfxKey, raw: ArrayBuffer): void {
    if (this.decodedBuffers[key]) return;
    ctx
      .decodeAudioData(raw.slice(0))
      .then((decoded) => {
        this.decodedBuffers[key] = decoded;
      })
      .catch(() => {
        // Audio asset decode failed
      });
  }

  private ensureDecodedCustomSfx(ctx: AudioContext): void {
    if (this.decodeStarted) return;
    this.decodeStarted = true;
    this.preloadCustomSfxRaw();
    (Object.keys(CUSTOM_SFX_URLS) as CustomSfxKey[]).forEach((key) => {
      const raw = this.rawBuffers[key];
      if (raw) {
        this.decodeSingleBuffer(ctx, key, raw);
      }
    });
  }

  private playDecodedBuffer(
    ctx: AudioContext,
    out: GainNode,
    key: CustomSfxKey,
    volume: number,
    playbackRate = 1,
    offsetSec = 0,
    maxDurationSec?: number
  ): AudioBufferSourceNode | null {
    const buffer = this.decodedBuffers[key];
    if (!buffer) return null;
    const startOffset =
      offsetSec > 0 && offsetSec < buffer.duration - 0.02 ? offsetSec : 0;
    const availableSec = Math.max(0, buffer.duration - startOffset);
    const playDuration =
      maxDurationSec !== undefined
        ? Math.min(availableSec, Math.max(0, maxDurationSec))
        : availableSec;
    if (playDuration <= 0.01) return null;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    if (startOffset > 0) {
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.004);
    } else {
      gain.gain.setValueAtTime(volume, now);
    }

    if (maxDurationSec !== undefined) {
      const realDuration = playDuration / Math.max(0.01, playbackRate);
      const fadeOutSec = Math.min(0.018, realDuration * 0.25);
      const fadeStart = now + Math.max(0, realDuration - fadeOutSec);
      gain.gain.setValueAtTime(volume, fadeStart);
      gain.gain.linearRampToValueAtTime(0.0001, now + realDuration);
    }

    src.connect(gain).connect(out);
    if (maxDurationSec !== undefined) {
      src.start(now, startOffset, playDuration);
    } else {
      src.start(now, startOffset);
    }
    return src;
  }

  public warmUp(): void {
    this.ensureChannel('game');
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGains();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setSoundSettings(next: Partial<SoundSettings>): void {
    this.settings = {
      master: next.master !== undefined ? clampVolume(next.master) : this.settings.master,
      sniper: next.sniper !== undefined ? clampVolume(next.sniper) : this.settings.sniper,
      game: next.game !== undefined ? clampVolume(next.game) : this.settings.game,
    };
    this.syncGains();
  }

  public getSoundSettings(): SoundSettings {
    return { ...this.settings };
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sniperGain || !this.gameGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.settings.master, now);
    this.sniperGain.gain.setValueAtTime(this.settings.sniper, now);
    this.gameGain.gain.setValueAtTime(this.settings.game, now);
  }

  private ensureChannel(
    channel: 'sniper' | 'game'
  ): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted || this.settings.master <= 0) return null;
    if (channel === 'sniper' && this.settings.sniper <= 0) return null;
    if (channel === 'game' && this.settings.game <= 0) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.sniperGain = this.ctx.createGain();
      this.gameGain = this.ctx.createGain();
      this.sniperGain.connect(this.masterGain);
      this.gameGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.syncGains();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx) {
      this.ensureDecodedCustomSfx(this.ctx);
    }

    const out = channel === 'sniper' ? this.sniperGain : this.gameGain;
    if (!this.ctx || !out) return null;
    return { ctx: this.ctx, out };
  }

  public playSniperShot(): void {
    const ch = this.ensureChannel('sniper');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'firing', 0.9, 1.0);
  }

  public playHitmarker(headshot: boolean): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(
      ch.ctx,
      ch.out,
      'onHit',
      headshot ? 1.0 : 0.85,
      headshot ? 1.15 : 1.0
    );
  }

  public playGrappleAttach(): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'grapple', 0.85, 1.0);
  }

  public playGrappleRelease(): void {
    // Optional pending user SFX: grappleRelease
  }

  public playJump(): void {
    // Optional pending user SFX: jump
  }

  public playSlide(): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    const { ctx, out } = ch;
    const duration = 0.34;
    if (!this.slideNoiseBuffer || this.slideNoiseBuffer.sampleRate !== ctx.sampleRate) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.slideNoiseBuffer = buffer;
    }

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.slideNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.6, now);
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter).connect(gain).connect(out);
    src.start(now);
    src.stop(now + duration);
  }

  public playLanding(): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(
      ch.ctx,
      ch.out,
      'landing',
      0.85,
      1.0,
      LANDING_SFX_START_OFFSET_SEC
    );
  }

  public playScopeToggle(scopingIn: boolean): void {
    if (!scopingIn) {
      // Optional pending user SFX: scopeOut
      return;
    }
    const ch = this.ensureChannel('sniper');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'scopeIn', 0.8, 1.0);
  }

  public playReload(): void {
    const ch = this.ensureChannel('sniper');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'reload', 0.85, 1.0);
  }

  public playPlayerHurt(): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'playerHurt', 0.9, 1.0);
  }

  public playShieldBlock(): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'shieldBlock', 0.9, 1.0);
  }

  public playPlayerDeath(): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'playerDeath', 0.9, 1.0);
  }

  public playMatchEnd(_victory: boolean): void {
    this.playPlayerDeath();
  }

  public playRespawn(): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'respawn', 0.85, 1.0);
  }

  private getOrCreateSharedNoise(ctx: AudioContext): AudioBuffer {
    if (!this.slideNoiseBuffer || this.slideNoiseBuffer.sampleRate !== ctx.sampleRate) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 1.5));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.slideNoiseBuffer = buffer;
    }
    return this.slideNoiseBuffer;
  }

  private scheduleNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    duration: number,
    startFreq: number,
    endFreq: number,
    peakGain: number,
    q = 1.8,
    sessionNodes?: AudioNode[]
  ): AudioBufferSourceNode {
    const noise = this.getOrCreateSharedNoise(ctx);
    const src = ctx.createBufferSource();
    src.buffer = noise;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (Math.abs(startFreq - endFreq) > 10) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    const gain = ctx.createGain();
    const attack = Math.min(0.03, duration * 0.2);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter).connect(gain).connect(dest);
    src.start(startTime);
    src.stop(startTime + duration);

    if (sessionNodes) {
      sessionNodes.push(src, filter, gain);
    }
    return src;
  }

  private scheduleMechanicalClick(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    startFreq: number,
    dropFreq: number,
    duration: number,
    peakGain: number,
    sessionNodes?: AudioNode[]
  ): OscillatorNode {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, dropFreq), startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain).connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration);

    if (sessionNodes) {
      sessionNodes.push(osc, gain);
    }
    return osc;
  }

  private scheduleMetallicPing(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    freq: number,
    duration: number,
    peakGain: number,
    q = 14,
    sessionNodes?: AudioNode[]
  ): OscillatorNode {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(freq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter).connect(gain).connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration);

    if (sessionNodes) {
      sessionNodes.push(osc, filter, gain);
    }
    return osc;
  }

  private scheduleImpactThump(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    startFreq: number,
    endFreq: number,
    duration: number,
    peakGain: number,
    sessionNodes?: AudioNode[]
  ): OscillatorNode {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain).connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration);

    if (sessionNodes) {
      sessionNodes.push(osc, gain);
    }
    return osc;
  }

  public playInspect(): void {
    this.stopInspect();
    const ch = this.ensureChannel('sniper');
    if (!ch) return;
    const { ctx, out } = ch;
    const now = ctx.currentTime;

    const masterInspectGain = ctx.createGain();
    masterInspectGain.gain.setValueAtTime(0.92, now);
    masterInspectGain.connect(out);

    const nodes: AudioNode[] = [masterInspectGain];
    const timeouts: number[] = [];

    // Stage 1: Weapon lift & tactical sling handling rustle (0.10s - 0.45s)
    this.scheduleNoiseBurst(ctx, masterInspectGain, now + 0.10, 0.35, 520, 1150, 0.16, 1.8, nodes);
    this.scheduleMechanicalClick(ctx, masterInspectGain, now + 0.36, 1250, 680, 0.035, 0.10, nodes);

    // Stage 2: Bolt handle lift & unlock clack (0.80s - 0.90s)
    this.scheduleMechanicalClick(ctx, masterInspectGain, now + 0.82, 2400, 880, 0.04, 0.40, nodes);
    this.scheduleMetallicPing(ctx, masterInspectGain, now + 0.825, 3250, 0.10, 0.24, 12, nodes);

    // Stage 3: Bolt carrier slide backward (1.05s - 1.28s)
    this.scheduleNoiseBurst(ctx, masterInspectGain, now + 1.05, 0.22, 920, 1550, 0.24, 2.2, nodes);
    this.scheduleMechanicalClick(ctx, masterInspectGain, now + 1.25, 1700, 950, 0.03, 0.26, nodes);

    // Stage 4: Open chamber brass overtone resonance (1.34s - 1.55s)
    this.scheduleMetallicPing(ctx, masterInspectGain, now + 1.34, 3880, 0.22, 0.28, 16, nodes);
    this.scheduleMetallicPing(ctx, masterInspectGain, now + 1.345, 5150, 0.15, 0.20, 14, nodes);

    // Stage 5: Bolt slide forward & cam lock down (1.60s - 1.82s)
    this.scheduleNoiseBurst(ctx, masterInspectGain, now + 1.60, 0.16, 1400, 720, 0.25, 2.0, nodes);
    this.scheduleImpactThump(ctx, masterInspectGain, now + 1.76, 175, 68, 0.055, 0.35, nodes);
    this.scheduleMechanicalClick(ctx, masterInspectGain, now + 1.76, 2450, 1050, 0.045, 0.44, nodes);
    this.scheduleMetallicPing(ctx, masterInspectGain, now + 1.765, 2900, 0.09, 0.22, 10, nodes);

    // Stage 6: Magazine release latch click (2.38s)
    this.scheduleMechanicalClick(ctx, masterInspectGain, now + 2.38, 2750, 1280, 0.035, 0.36, nodes);
    this.scheduleMetallicPing(ctx, masterInspectGain, now + 2.38, 1850, 0.06, 0.18, 9, nodes);

    // Stage 7: Magazine extraction slide friction (2.52s - 2.76s)
    this.scheduleNoiseBurst(ctx, masterInspectGain, now + 2.52, 0.24, 880, 580, 0.20, 1.9, nodes);

    // Stage 8: Magazine slap & firm well lock seat (3.08s - 3.25s)
    this.scheduleImpactThump(ctx, masterInspectGain, now + 3.08, 135, 52, 0.075, 0.50, nodes);
    this.scheduleMechanicalClick(ctx, masterInspectGain, now + 3.09, 1950, 920, 0.04, 0.46, nodes);
    this.scheduleMechanicalClick(ctx, masterInspectGain, now + 3.11, 3150, 1380, 0.035, 0.40, nodes);
    this.scheduleMetallicPing(ctx, masterInspectGain, now + 3.10, 2480, 0.11, 0.24, 11, nodes);

    // Stage 9: Weapon return-to-aim settling rustle (3.70s - 4.05s)
    this.scheduleNoiseBurst(ctx, masterInspectGain, now + 3.70, 0.34, 680, 440, 0.13, 1.7, nodes);
    this.scheduleMechanicalClick(ctx, masterInspectGain, now + 3.92, 980, 620, 0.03, 0.09, nodes);

    // Also blend in recorded buffer if decoded, at gentle acoustic layer volume
    let bufferSrc: AudioBufferSourceNode | null = null;
    if (this.decodedBuffers.inspect) {
      const bufferDuration = this.decodedBuffers.inspect.duration;
      const playDuration = computeInspectPlayDuration(bufferDuration);
      if (playDuration > 0.01) {
        bufferSrc = this.playDecodedBuffer(ctx, masterInspectGain, 'inspect', 0.45, 1.0, 0, playDuration);
        if (bufferSrc) {
          nodes.push(bufferSrc);
          this.activeInspectSource = bufferSrc;
        }
      }
    }

    const session: InspectSfxSession = {
      masterGain: masterInspectGain,
      nodes,
      timeouts,
      stop: () => {
        try {
          const cutTime = ctx.currentTime;
          masterInspectGain.gain.cancelScheduledValues(cutTime);
          masterInspectGain.gain.setValueAtTime(masterInspectGain.gain.value, cutTime);
          masterInspectGain.gain.linearRampToValueAtTime(0.0001, cutTime + 0.025);
          nodes.forEach((n) => {
            if ('stop' in n && typeof (n as AudioScheduledSourceNode).stop === 'function') {
              try {
                (n as AudioScheduledSourceNode).stop(cutTime + 0.03);
              } catch {
                // Node might have already finished
              }
            }
          });
          timeouts.forEach((id) => clearTimeout(id));
          timeouts.length = 0;
          setTimeout(() => {
            try {
              masterInspectGain.disconnect();
            } catch {
              // Ignore disconnected
            }
          }, 40);
        } catch {
          // Ignore
        }
      },
    };

    this.activeInspectSession = session;

    if (typeof window !== 'undefined') {
      const timer = window.setTimeout(() => {
        if (this.activeInspectSession === session) {
          this.activeInspectSession = null;
          this.activeInspectSource = null;
        }
      }, 4300) as unknown as number;
      timeouts.push(timer);
    }
  }

  public stopInspect(): void {
    if (this.activeInspectSession) {
      this.activeInspectSession.stop();
      this.activeInspectSession = null;
    }
    if (this.activeInspectSource) {
      try {
        this.activeInspectSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.activeInspectSource = null;
    }
  }
}
