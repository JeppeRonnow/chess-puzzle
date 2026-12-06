import { useSyncExternalStore } from 'react';

/**
 * Rewarded ads. Screens only call `showRewardedAd()`, which resolves true if
 * the user watched to the end and earned the reward.
 *
 * Right now this shows a placeholder (components/PlaceholderAd.tsx), because
 * real ads can't run in Expo Go or on the web. To go live with Google AdMob:
 *   1. npx expo install react-native-google-mobile-ads, add its config plugin
 *      with your AdMob app ids to app.json, and make a development build.
 *   2. Replace the body of showRewardedAd() with RewardedAd.createForAdRequest
 *      (your rewarded ad unit id): resolve true on EARNED_REWARD, false when
 *      the ad closes without it or fails to load.
 * Nothing else in the app needs to change.
 */

/** Seconds the placeholder must run before the reward is earned. */
export const PLACEHOLDER_AD_SECONDS = 5;

type Request = { id: number; resolve: (rewarded: boolean) => void };

let current: Request | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export function showRewardedAd(): Promise<boolean> {
  if (current) return Promise.resolve(false); // one ad at a time
  return new Promise(resolve => {
    current = { id: nextId++, resolve };
    emit();
  });
}

/** Called by the placeholder ad when it closes. */
export function finishAd(rewarded: boolean) {
  const req = current;
  current = null;
  emit();
  req?.resolve(rewarded);
}

/** Id of the ad being shown, or null. */
export function useAdRequest(): number | null {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current?.id ?? null,
    () => null,
  );
}
