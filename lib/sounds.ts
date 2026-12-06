import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { Move } from 'chess.js';

// Sounds are synthesized by scripts/generate-sounds.py.
const SOURCES = {
  move: require('@/assets/sounds/move.wav'),
  capture: require('@/assets/sounds/capture.wav'),
  check: require('@/assets/sounds/check.wav'),
  wrong: require('@/assets/sounds/wrong.wav'),
  solved: require('@/assets/sounds/solved.wav'),
};

export type SoundName = keyof typeof SOURCES;

const VOLUME: Partial<Record<SoundName, number>> = { move: 0.8, capture: 0.9 };

const players: Partial<Record<SoundName, AudioPlayer>> = {};
let muted = false;
let initialized = false;

function init() {
  if (initialized) return;
  initialized = true;
  // Sound effects: respect the silent switch and never pause the user's music.
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
}

function getPlayer(name: SoundName) {
  init();
  let p = players[name];
  if (!p) {
    p = createAudioPlayer(SOURCES[name]);
    p.volume = VOLUME[name] ?? 0.7;
    players[name] = p;
  }
  return p;
}

/** Load all sounds up front so the first move doesn't lag. */
export function preloadSounds() {
  (Object.keys(SOURCES) as SoundName[]).forEach(getPlayer);
}

export function playSound(name: SoundName) {
  if (muted) return;
  try {
    const p = getPlayer(name);
    // Restart from the beginning so rapid repeats still play.
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // Audio is a nice-to-have; never let it break the game.
  }
}

/** Pick the right sound for a chess.js move result. */
export function playMoveSound(move: Move, inCheck: boolean) {
  if (inCheck) playSound('check');
  else if (move.captured) playSound('capture');
  else playSound('move');
}

export function setSoundsMuted(value: boolean) {
  muted = value;
}
