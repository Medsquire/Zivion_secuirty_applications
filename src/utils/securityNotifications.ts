import { Platform } from 'react-native';

let audioUnlocked = false;
let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx && sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function initSecurityAudioUnlock(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || audioUnlocked) return;
  audioUnlocked = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function playSecurityGateRing(kind: 'approved' | 'arrival' | 'ring' = 'approved'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes =
      kind === 'approved'
        ? [587.33, 783.99, 1046.5] // uplifting chime when resident approves gate pass
        : kind === 'ring'
          ? [880, 1046.5]
          : [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.3);
    });
  } catch {
    // ignore Web Audio errors
  }
}

export type PushPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getSecurityPushPermission(): PushPermissionState {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof (window as any).Notification === 'undefined') {
    return 'unsupported';
  }
  return (window as any).Notification.permission as PushPermissionState;
}

export async function requestSecurityPushPermission(): Promise<PushPermissionState> {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof (window as any).Notification === 'undefined') {
    return 'unsupported';
  }
  initSecurityAudioUnlock();
  try {
    const perm = (await (window as any).Notification.requestPermission()) as PushPermissionState;
    if (perm === 'granted') {
      playSecurityGateRing('approved');
    }
    return perm;
  } catch {
    return ((window as any).Notification?.permission || 'default') as PushPermissionState;
  }
}

export function sendSecurityPushNotification(opts: {
  title: string;
  body: string;
  tag?: string;
  onClick?: () => void;
}): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof (window as any).Notification === 'undefined') {
    return;
  }
  if ((window as any).Notification.permission !== 'granted') return;
  try {
    const Notif = (window as any).Notification;
    const notif = new Notif(opts.title, {
      body: opts.body,
      tag: opts.tag || `bee-security-${Date.now()}`,
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch { /* ignore */ }
      if (opts.onClick) opts.onClick();
      notif.close();
    };
  } catch {
    // ignore Notification errors
  }
}
