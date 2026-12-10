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

  public playMatchEnd(_victory: boolean): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'playerDeath', 0.9, 1.0);
  }

  public playRespawn(): void {
    const ch = this.ensureChannel('game');
    if (!ch) return;
    this.playDecodedBuffer(ch.ctx, ch.out, 'respawn', 0.85, 1.0);
  }

  public playInspect(): void {
    this.stopInspect();
    const ch = this.ensureChannel('sniper');
    if (!ch) return;
    const buffer = this.decodedBuffers.inspect;
    if (!buffer) return;
    const playDuration = computeInspectPlayDuration(buffer.duration);
    if (playDuration <= 0.01) return;
    const src = this.playDecodedBuffer(
      ch.ctx,
      ch.out,
      'inspect',
      0.85,
      1.0,
      0,
      playDuration
    );
    if (src) {
      this.activeInspectSource = src;
      src.onended = () => {
        if (this.activeInspectSource === src) {
          this.activeInspectSource = null;
        }
      };
    }
  }

  public stopInspect(): void {
    if (!this.activeInspectSource) return;
    try {
      this.activeInspectSource.stop();
    } catch {
      // Ignore already-stopped source
    }
    this.activeInspectSource = null;
  }
}
