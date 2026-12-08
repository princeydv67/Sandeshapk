import { Capacitor, registerPlugin } from '@capacitor/core';

export interface StatusReactionPluginInterface {
  triggerReactionHaptic(options: { intensity?: 'light' | 'medium' | 'heavy' | 'pop' }): Promise<{ success: boolean }>;
  notifyStatusReaction(options: { senderName: string; emoji: string; statusSnippet: string }): Promise<{ success: boolean; notificationId?: number }>;
  shareStatus(options: { text: string }): Promise<{ success: boolean }>;
}

export interface SandeshNativePluginInterface {
  playFeedbackTone(options: { type?: 'sent' | 'received' | 'reaction' | 'alert' }): Promise<{ success: boolean }>;
  showNativeToast(options: { message: string; duration?: 'short' | 'long' }): Promise<{ success: boolean }>;
  getDeviceInfo(): Promise<{
    model: string;
    manufacturer: string;
    brand: string;
    sdkInt: number;
    platform: string;
    appLanguage: string;
    appName: string;
  }>;
}

const StatusReactionNative = registerPlugin<StatusReactionPluginInterface>('StatusReaction');
const SandeshNative = registerPlugin<SandeshNativePluginInterface>('SandeshNative');

export const NativeBridge = {
  isNative: Capacitor.isNativePlatform(),
  getPlatform: () => Capacitor.getPlatform(),

  /**
   * Triggers haptic feedback when user selects or reacts with an emoji.
   * Calls native Kotlin plugin on Android, fallback to navigator.vibrate on Web.
   */
  triggerHaptic: async (intensity: 'light' | 'medium' | 'heavy' | 'pop' = 'medium') => {
    if (Capacitor.isNativePlatform()) {
      try {
        await StatusReactionNative.triggerReactionHaptic({ intensity });
        return;
      } catch (err) {
        // Fallback to web vibration if plugin fails
      }
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      const pattern = intensity === 'light' ? [20] : intensity === 'heavy' ? [70] : intensity === 'pop' ? [15, 30, 25] : [40];
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore vibration errors
      }
    }
  },

  /**
   * Plays a feedback sound on reaction or message event.
   * Calls native ToneGenerator in Kotlin on Android, fallback to Web Audio API on Web.
   */
  playTone: async (type: 'sent' | 'received' | 'reaction' | 'alert' = 'reaction') => {
    if (Capacitor.isNativePlatform()) {
      try {
        await SandeshNative.playFeedbackTone({ type });
        return;
      } catch {
        // Fallback to web audio
      }
    }

    if (typeof window !== 'undefined' && (window.AudioContext || (window as any).webkitAudioContext)) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        const freq = type === 'reaction' ? 880 : type === 'sent' ? 659 : 523;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        if (type === 'reaction') {
          osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.12);
        }

        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.16);
      } catch {
        // Audio playback error ignored
      }
    }
  },

  /**
   * Sends status reaction notification via native Kotlin notification channel.
   */
  notifyStatusReaction: async (senderName: string, emoji: string, statusSnippet: string) => {
    if (Capacitor.isNativePlatform()) {
      try {
        return await StatusReactionNative.notifyStatusReaction({ senderName, emoji, statusSnippet });
      } catch {
        // native notification error ignored
      }
    }
    return { success: false };
  },

  /**
   * Shares status text or link natively via Android Intent in Kotlin.
   */
  shareStatus: async (text: string) => {
    if (Capacitor.isNativePlatform()) {
      try {
        return await StatusReactionNative.shareStatus({ text });
      } catch {
        // Fallback to web share
      }
    }
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ text, title: 'Sandesh Status' });
        return { success: true };
      } catch {
        // Share cancelled
      }
    }
    return { success: false };
  },

  /**
   * Displays a native Android toast.
   */
  showToast: async (message: string, duration: 'short' | 'long' = 'short') => {
    if (Capacitor.isNativePlatform()) {
      try {
        await SandeshNative.showNativeToast({ message, duration });
        return;
      } catch {
        // Fallback ignored
      }
    }
  }
};
