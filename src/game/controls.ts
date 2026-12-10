import { ControlAction, ControlBindings, SoundSettings } from './types';

export const DEFAULT_CONTROL_BINDINGS: ControlBindings = {
  moveForward: 'KeyW',
  moveBackward: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  jumpGrapple: 'Space',
  crouchSlide: 'ShiftLeft',
  scope: 'Digit2',
  shoot: 'Mouse0',
  reload: 'KeyR',
  inspect: 'KeyT',
  pause: 'KeyP',
};

export interface ControlActionMeta {
  action: ControlAction;
  label: string;
  group: 'Movement' | 'Weapon' | 'System';
}

export const CONTROL_ACTION_LIST: ControlActionMeta[] = [
  { action: 'moveForward', label: 'Move Forward', group: 'Movement' },
  { action: 'moveBackward', label: 'Move Backward', group: 'Movement' },
  { action: 'moveLeft', label: 'Strafe Left', group: 'Movement' },
  { action: 'moveRight', label: 'Strafe Right', group: 'Movement' },
  { action: 'jumpGrapple', label: 'Jump / Air Grapple', group: 'Movement' },
  { action: 'crouchSlide', label: 'Crouch / Slide', group: 'Movement' },
  { action: 'scope', label: 'Sniper Scope', group: 'Weapon' },
  { action: 'shoot', label: 'Fire Sniper', group: 'Weapon' },
  { action: 'reload', label: 'Reload Magazine', group: 'Weapon' },
  { action: 'inspect', label: 'Inspect Sniper', group: 'Weapon' },
  { action: 'pause', label: 'Pause Match', group: 'System' },
];

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  master: 1.0,
  sniper: 1.0,
  game: 1.0,
};

export function mouseButtonToCode(button: number): string {
  return `Mouse${button}`;
}

export function isMouseCode(code: string): boolean {
  return code.startsWith('Mouse');
}

export function formatControlCode(code: string): string {
  if (!code) return '—';
  if (code === 'Mouse0') return 'MB1';
  if (code === 'Mouse1') return 'MB3';
  if (code === 'Mouse2') return 'MB2';
  if (code.startsWith('Mouse')) {
    const idx = Number(code.slice(5));
    return Number.isFinite(idx) ? `MB${idx + 1}` : code;
  }
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft') return 'L-Shift';
  if (code === 'ShiftRight') return 'R-Shift';
  if (code === 'ControlLeft') return 'L-Ctrl';
  if (code === 'ControlRight') return 'R-Ctrl';
  if (code === 'AltLeft') return 'L-Alt';
  if (code === 'AltRight') return 'R-Alt';
  if (code === 'Tab') return 'Tab';
  if (code === 'CapsLock') return 'Caps';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export function rebindControl(
  bindings: ControlBindings,
  action: ControlAction,
  newCode: string
): ControlBindings {
  const prevCode = bindings[action];
  if (prevCode === newCode) {
    return bindings;
  }
  const next: ControlBindings = { ...bindings };
  for (const key of Object.keys(next) as ControlAction[]) {
    if (key !== action && next[key] === newCode) {
      next[key] = prevCode;
    }
  }
  next[action] = newCode;
  return next;
}

export function sanitizeControlBindings(raw: unknown): ControlBindings {
  const next: ControlBindings = { ...DEFAULT_CONTROL_BINDINGS };
  if (!raw || typeof raw !== 'object') return next;
  const obj = raw as Record<string, unknown>;
  for (const action of Object.keys(DEFAULT_CONTROL_BINDINGS) as ControlAction[]) {
    const val = obj[action];
    if (typeof val === 'string' && val.length > 0 && val.length <= 24) {
      next[action] = val;
    }
  }
  return next;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 1.0;
  return Math.round(Math.max(0, Math.min(1, value)) * 100) / 100;
}

export function computeCategoryVolume(
  settings: SoundSettings,
  category: 'sniper' | 'game',
  muted: boolean
): number {
  if (muted) return 0;
  const master = clampVolume(settings.master);
  const sub = clampVolume(category === 'sniper' ? settings.sniper : settings.game);
  return Math.round(master * sub * 1000) / 1000;
}
