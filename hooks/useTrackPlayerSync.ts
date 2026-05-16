import { useEffect, useRef } from 'react';
import { DeviceEventEmitter, Platform } from 'react-native';
import { useAudioStatus, useAudioControls } from '@/contexts/AudioContext';

// Safe RNTP import — won't crash in Expo Go, just won't do anything
let TrackPlayer: any = null;
let Capability: any = null;
let State: any = null;

try {
    const rntp = require('react-native-track-player');
    TrackPlayer = rntp.default;
    Capability = rntp.Capability;
    State = rntp.State;
} catch (e) {
    console.warn('[TrackPlayerSync] react-native-track-player not available (Expo Go?)');
}

/**
 * useTrackPlayerSync
 *
 * Bridges expo-av (AudioContext) ↔ react-native-track-player so that:
 * - The current song's metadata (title, artist, artwork) is published to
 *   Android's MediaSession → appears in the notification shade and lock screen.
 * - Remote control taps (prev/pause/next) in the notification call back into
 *   the existing AudioContext controls (which drive expo-av).
 *
 * RNTP is used in "metadata-only" mode — expo-av remains the actual audio engine.
 */
export function useTrackPlayerSync() {
    const { currentSong, isPlaying } = useAudioStatus();
    const { togglePlayPause, playNextSong, playPreviousSong, pauseSound } = useAudioControls();
    const isSetup = useRef(false);
    const lastSongId = useRef<string | number | null>(null);

    // ─── 1. Initialize RNTP once ─────────────────────────────────────────────
    useEffect(() => {
        if (!TrackPlayer || Platform.OS === 'web') return;
        if (isSetup.current) return;

        const setup = async () => {
            try {
                await TrackPlayer.setupPlayer({
                    // Disable automatic focus handling — expo-av handles focus.
                    // This prevents the notification from pausing your music.
                    autoHandleAudioFocus: false, 
                    // We're not using RNTP for audio output, so keep buffer tiny
                    minBuffer: 0,
                    maxBuffer: 0,
                    backBuffer: 0,
                    waitForBuffer: false,
                });

                // Silence the player so even if it plays, nothing is heard
                await TrackPlayer.setVolume(0);

                await TrackPlayer.updateOptions({
                    // Show prev / pause|play / next in notification
                    capabilities: [
                        Capability.Play,
                        Capability.Pause,
                        Capability.SkipToNext,
                        Capability.SkipToPrevious,
                        Capability.Stop,
                    ],
                    compactCapabilities: [
                        Capability.SkipToPrevious,
                        Capability.Play,
                        Capability.Pause,
                        Capability.SkipToNext,
                    ],
                    // Notification icon color (Apple Music red)
                    color: 0xFA2D48,
                    // Keep notification alive in background while playing
                    stoppingAppPausesPlayback: false,
                });

                isSetup.current = true;
                console.log('[TrackPlayerSync] RNTP initialized ✓');
            } catch (err) {
                console.warn('[TrackPlayerSync] setup failed:', err);
            }
        };

        setup();
    }, []);

    // ─── 2. Sync current song metadata to RNTP notification ─────────────────
    useEffect(() => {
        if (!TrackPlayer || !isSetup.current || !currentSong) return;

        // Only update the track when the song actually changes
        if (currentSong.id === lastSongId.current) return;
        lastSongId.current = currentSong.id;

        const updateTrack = async () => {
            try {
                // Build the track object RNTP will display in the notification
                const track = {
                    id: String(currentSong.id),
                    // Use a tiny silent base64 track — expo-av handles real audio.
                    // This prevents the "funky beat" (overlapping music).
                    url: 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAP8A/wD/',
                    title: currentSong.title || 'Unknown Title',
                    artist: currentSong.artist || 'Unknown Artist',
                    artwork: currentSong.artwork || undefined,
                };

                // Reset and add track (this updates the notification card)
                await TrackPlayer.reset();
                await TrackPlayer.add(track);

                // Don't actually play via RNTP — just set the state so the
                // notification icon matches what expo-av is doing
                if (isPlaying) {
                    await TrackPlayer.play();
                } else {
                    await TrackPlayer.pause();
                }

                console.log('[TrackPlayerSync] Notification updated:', currentSong.title);
            } catch (err) {
                console.warn('[TrackPlayerSync] updateTrack failed:', err);
            }
        };

        updateTrack();
    }, [currentSong?.id]);

    // ─── 3. Sync play/pause state in notification ────────────────────────────
    useEffect(() => {
        if (!TrackPlayer || !isSetup.current || !currentSong) return;

        const syncPlayState = async () => {
            try {
                if (isPlaying) {
                    await TrackPlayer.play();
                } else {
                    await TrackPlayer.pause();
                }
            } catch (err) {
                // Non-critical — state will resync on next song change
            }
        };

        syncPlayState();
    }, [isPlaying]);

    // ─── 4. Listen for remote control events from the notification ───────────
    useEffect(() => {
        if (!TrackPlayer || Platform.OS === 'web') return;

        const playListener = DeviceEventEmitter.addListener('REMOTE_PLAY', () => {
            togglePlayPause();
        });

        const pauseListener = DeviceEventEmitter.addListener('REMOTE_PAUSE', () => {
            togglePlayPause();
        });

        const nextListener = DeviceEventEmitter.addListener('REMOTE_NEXT', () => {
            playNextSong();
        });

        const prevListener = DeviceEventEmitter.addListener('REMOTE_PREVIOUS', () => {
            playPreviousSong();
        });

        const stopListener = DeviceEventEmitter.addListener('REMOTE_STOP', () => {
            pauseSound();
        });

        return () => {
            playListener.remove();
            pauseListener.remove();
            nextListener.remove();
            prevListener.remove();
            stopListener.remove();
        };
    }, [togglePlayPause, playNextSong, playPreviousSong, pauseSound]);
}
