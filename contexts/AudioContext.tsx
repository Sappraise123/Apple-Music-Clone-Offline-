import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio, AVPlaybackStatus } from 'expo-av';
import { songs } from '@/data/songs.json';
import { getCachedSongs, syncDeviceSongs } from '@/services/mediaScanner';
import { initDB, clearDB } from '@/database/db';
import { getArtists, getAlbums, getGenres } from '@/database/queries';

// Safe import for VolumeManager to prevent crashes in Expo Go
let VolumeManager: any = null;
try {
    const VolMgr = require('react-native-volume-manager');
    VolumeManager = VolMgr.VolumeManager || VolMgr;
} catch (e) {
    console.warn('VolumeManager native module not found. System volume sync will be disabled.');
}

export interface Song {
    id: number | string;
    title: string;
    artist?: string;
    artwork?: string;
    artwork_bg_color?: string;
    mp4_link?: string;
    filename?: string;
    uri?: string;
    duration?: number;
}

interface AudioLibraryContextType {
    librarySongs: Song[];
    artists: any[];
    albums: any[];
    genres: any[];
    syncProgress: { current: number, total: number };
    loadDeviceSongs: (forceSync?: boolean) => Promise<any>;
}

interface AudioPlaybackStatusContextType {
    sound: Audio.Sound | null;
    isPlaying: boolean;
    currentSong: Song | null;
    repeatMode: 'off' | 'all' | 'one';
    isShuffle: boolean;
    queue: Song[];
    isAutoplay: boolean;
    volume: number;
}

interface AudioControlContextType {
    setRepeatMode: (mode: 'off' | 'all' | 'one') => void;
    setIsShuffle: (isShuffle: boolean) => void;
    setIsAutoplay: (isAutoplay: boolean) => void;
    toggleShuffle: () => void;
    toggleRepeatMode: () => void;
    toggleAutoplay: () => void;
    playSound: (song: Song) => Promise<void>;
    pauseSound: () => Promise<void>;
    togglePlayPause: () => Promise<void>;
    playNextSong: () => Promise<void>;
    playPreviousSong: () => Promise<void>;
    setVolume: (volume: number) => Promise<void>;
    seekTo: (position: number) => Promise<void>;
}

interface AudioProgressContextType {
    position: number;
    duration: number;
}

const AudioLibraryContext = createContext<AudioLibraryContextType | undefined>(undefined);
const AudioStatusContext = createContext<AudioPlaybackStatusContextType | undefined>(undefined);
const AudioControlContext = createContext<AudioControlContextType | undefined>(undefined);
const AudioProgressContext = createContext<AudioProgressContextType | undefined>(undefined);

const STORAGE_KEYS = {
    LAST_SONG_ID: 'apple_music_last_song_id',
    LAST_POSITION: 'apple_music_last_position',
};

export function AudioProvider({ children }: { children: React.ReactNode }) {
    const [sound, setSound] = useState<Audio.Sound | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentSong, setCurrentSong] = useState<Song | null>(null);
    // Progress state isolated from main AudioProvider to prevent app-wide re-renders
    const [position, setPosition] = useState(0);
    const [duration, setDuration] = useState(0);
    const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');
    const [isShuffle, setIsShuffle] = useState(false);
    const [isAutoplay, setIsAutoplay] = useState(true);
    const [queue, setQueue] = useState<Song[]>([]);
    const [volume, setVolumeState] = useState(0.7);
    const isInternalUpdate = useRef(false);
    const lastSaveTime = useRef(0);
    const syncLock = useRef(false);
    const isInitialized = useRef(false);
    const soundRef = useRef<Audio.Sound | null>(null);
    const loadingRequestRef = useRef<string | null>(null);
    const isPlayingRef = useRef(false);
    const durationRef = useRef(0);

    const [librarySongs, setLibrarySongs] = useState<Song[]>([]);
    const [artists, setArtists] = useState<any[]>([]);
    const [albums, setAlbums] = useState<any[]>([]);
    const [genres, setGenres] = useState<any[]>([]);
    const [isLoadingSongs, setIsLoadingSongs] = useState(false);
    const [syncProgress, setSyncProgress] = useState({ current: 0, total: 0 });

    const loadDeviceSongs = useCallback(async (forceSync = false) => {
        if (syncLock.current) return;
        syncLock.current = true;
        setIsLoadingSongs(true);

        try {
            await initDB();
            let cached = await getCachedSongs();
            setLibrarySongs(cached);

            if (forceSync || cached.length === 0) {
                if (forceSync) await clearDB();
                
                await syncDeviceSongs((count, total) => {
                    setSyncProgress({ current: count, total });
                });
                
                cached = await getCachedSongs();
                setLibrarySongs(cached);
            }

            const [artistList, albumList, genreList] = await Promise.all([
                getArtists(),
                getAlbums(),
                getGenres(),
            ]);
            
            setArtists(artistList);
            setAlbums(albumList);
            setGenres(genreList);

            return { library: cached, artists: artistList, albums: albumList, genres: genreList };
        } catch (error) {
            console.error('Failed to load device songs:', error);
            return null;
        } finally {
            syncLock.current = false;
            setIsLoadingSongs(false);
            setSyncProgress({ current: 0, total: 0 });
        }
    }, []); // Removed isLoadingSongs dependency to prevent re-creation

    const savePlaybackState = useCallback(async (songId: string | number, pos: number) => {
        try {
            await Promise.all([
                AsyncStorage.setItem(STORAGE_KEYS.LAST_SONG_ID, songId.toString()),
                AsyncStorage.setItem(STORAGE_KEYS.LAST_POSITION, pos.toString()),
            ]);
            lastSaveTime.current = Date.now();
        } catch (e) {
            console.error('Failed to save playback state:', e);
        }
    }, []);

    const restorePlaybackState = useCallback(async (availableSongs: Song[]) => {
        try {
            const [savedId, savedPos] = await Promise.all([
                AsyncStorage.getItem(STORAGE_KEYS.LAST_SONG_ID),
                AsyncStorage.getItem(STORAGE_KEYS.LAST_POSITION),
            ]);

            if (savedId) {
                const songId = isNaN(Number(savedId)) ? savedId : Number(savedId);
                const song = availableSongs.find(s => s.id === songId);
                
                if (song) {
                    setCurrentSong(song);
                    if (savedPos) {
                        const pos = parseInt(savedPos, 10);
                        setPosition(pos);
                    }
                }
            }
        } catch (e) {
            console.error('Failed to restore playback state:', e);
        }
    }, []);

    // Initialize queue on mount or when shuffle changes
    useEffect(() => {
        const currentList = librarySongs.some(s => s.id === currentSong?.id) ? librarySongs : songs;

        if (currentSong) {
            const currentIndex = currentList.findIndex(s => s.id === currentSong.id);
            let upcoming = currentList.slice(currentIndex + 1);

            if (isShuffle) {
                upcoming = [...upcoming].sort(() => Math.random() - 0.5);
            }
            setQueue(upcoming);
        } else {
            setQueue(currentList);
        }
    }, [isShuffle, currentSong, librarySongs, songs]);

    useEffect(() => {
        return () => {
            if (sound) {
                sound.unloadAsync();
            }
        };
    }, []);

    useEffect(() => {
        if (isInitialized.current) return;

        const setupAudio = async () => {
            try {
                await Audio.setAudioModeAsync({
                    playsInSilentModeIOS: true,
                    staysActiveInBackground: true,
                    shouldDuckAndroid: true,
                });

                if (VolumeManager && typeof VolumeManager.getVolume === 'function') {
                    const initialVolume = await VolumeManager.getVolume();
                    const vol = typeof initialVolume === 'number' ? initialVolume : initialVolume.volume;
                    setVolumeState(vol);
                    if (typeof VolumeManager.showNativeVolumeUI === 'function') {
                        VolumeManager.showNativeVolumeUI({ enabled: false });
                    }
                }

                const { library } = await loadDeviceSongs() || { library: [] };
                const allAvailableSongs = [...songs, ...library];
                await restorePlaybackState(allAvailableSongs);

                isInitialized.current = true;
            } catch (error) {
                console.error('Error setting up audio:', error);
            }
        };

        setupAudio();
    }, [loadDeviceSongs, restorePlaybackState]);

    useEffect(() => {
        let volumeListener: any;
        if (VolumeManager && typeof VolumeManager.addVolumeListener === 'function') {
            volumeListener = VolumeManager.addVolumeListener((result: any) => {
                if (isInternalUpdate.current) {
                    isInternalUpdate.current = false;
                    return;
                }
                const newVolume = typeof result === 'number' ? result : result.volume;
                setVolumeState(newVolume);
            });
        }
        return () => {
            if (volumeListener?.remove) volumeListener.remove();
        };
    }, []);

    useEffect(() => {
        const appStateListener = AppState.addEventListener('change', async (nextAppState: AppStateStatus) => {
            if (nextAppState.match(/inactive|background/) && currentSong) {
                // Use a ref or simple variable to get latest position safely without effect dependencies
                await savePlaybackState(currentSong.id, position);
            }
        });
        return () => {
            appStateListener.remove();
        };
    }, [currentSong, position, savePlaybackState]);

    const toggleShuffle = useCallback(() => setIsShuffle(prev => !prev), []);
    const toggleAutoplay = useCallback(() => setIsAutoplay(prev => !prev), []);
    const toggleRepeatMode = useCallback(() => {
        const modes: ('off' | 'all' | 'one')[] = ['off', 'all', 'one'];
        setRepeatMode(prev => {
            const currentIndex = modes.indexOf(prev);
            return modes[(currentIndex + 1) % modes.length];
        });
    }, []);

    const playNextSong = useCallback(async () => {
        if (repeatMode === 'one') {
            if (sound) {
                await sound.setPositionAsync(0);
                await sound.playAsync();
                return;
            }
        }

        if (queue.length > 0) {
            const nextSong = queue[0];
            await playSound(nextSong);
        } else if (repeatMode === 'all' || isAutoplay) {
            // Restart from beginning if at the end and repeat 'all' or 'autoplay' is on
            const currentList = librarySongs.some(s => s.id === currentSong?.id) ? librarySongs : songs;
            if (currentList.length > 0) {
                await playSound(currentList[0]);
            }
        } else {
            setIsPlaying(false);
        }
    }, [queue, repeatMode, sound, currentSong, librarySongs, songs]);

    const onPlaybackStatusUpdate = useCallback(async (status: AVPlaybackStatus) => {
        if (!status.isLoaded) return;

        // Position update happens every frame (~16ms)
        setPosition(status.positionMillis);
        
        // Only update duration if it has actually changed to save renders
        if (status.durationMillis && status.durationMillis !== durationRef.current) {
            durationRef.current = status.durationMillis;
            setDuration(status.durationMillis);
        }

        // Only update isPlaying if the status has actually flipped
        if (status.isPlaying !== isPlayingRef.current) {
            isPlayingRef.current = status.isPlaying;
            setIsPlaying(status.isPlaying);
        }

        // --- PERIODIC SAVE (Every 10 seconds) ---
        if (status.isPlaying && currentSong) {
            const now = Date.now();
            if (now - lastSaveTime.current > 10000) {
                savePlaybackState(currentSong.id, status.positionMillis);
            }
        }

        // Check if the song has finished and isn't already loading the next song
        if (status.didJustFinish) {
            // Immediately stop progress updates
            isPlayingRef.current = false;
            setIsPlaying(false);
            console.log('Song finished, playing next song'); // Debug log
            await playNextSong();
        }
    }, [playNextSong, currentSong, savePlaybackState]);

    useEffect(() => {
        if (sound) {
            sound.setOnPlaybackStatusUpdate(onPlaybackStatusUpdate);
        }
    }, [onPlaybackStatusUpdate, sound]);

    const playSound = useCallback(async (song: Song) => {
        const audioUri = song.uri || song.mp4_link;

        if (!audioUri) {
            console.error('Song missing audio uri:', song.title);
            return;
        }

        const requestId = Math.random().toString(36).substring(7);
        loadingRequestRef.current = requestId;

        try {
            // ALWAYS clean up existing sound synchronously through ref to prevent race conditions
            if (soundRef.current) {
                const oldSound = soundRef.current;
                soundRef.current = null;
                setSound(null);
                await oldSound.unloadAsync();
            }

            // If another play request came in while we were unloading, abort this one
            if (loadingRequestRef.current !== requestId) return;

            const { sound: newSound } = await Audio.Sound.createAsync(
                { uri: audioUri },
                { shouldPlay: true, volume: volume },
                onPlaybackStatusUpdate
            );

            // Double check request ID again after the async create call
            if (loadingRequestRef.current !== requestId) {
                await newSound.unloadAsync();
                return;
            }

            soundRef.current = newSound;
            setSound(newSound);
            setCurrentSong(song);
            isPlayingRef.current = true;
            setIsPlaying(true);
            await newSound.playAsync();
        } catch (error) {
            console.error('Error playing sound:', error);
        }
    }, [volume, onPlaybackStatusUpdate]);

    const pauseSound = useCallback(async () => {
        if (sound) {
            // Optimistic UI update
            isPlayingRef.current = false;
            setIsPlaying(false);

            try {
                const status = await sound.getStatusAsync();
                if (status.isLoaded) {
                    await sound.pauseAsync();
                    
                    // SAVE IMMEDIATELY ON PAUSE
                    if (currentSong) {
                        savePlaybackState(currentSong.id, status.positionMillis);
                    }
                }
            } catch (e) {
                console.error('Error pausing:', e);
            }
        }
    }, [sound, currentSong, savePlaybackState]);

    const togglePlayPause = useCallback(async () => {
        if (!currentSong) return;

        // specific check for unloaded sound
        if (sound) {
            // Check if sound is actually playing using the REF (more reliable/instant than state)
            if (isPlayingRef.current) {
                // Optimistically set to False
                isPlayingRef.current = false;
                setIsPlaying(false);
                await sound.pauseAsync();
            } else {
                // Optimistically set to True
                isPlayingRef.current = true;
                setIsPlaying(true);
                await sound.playAsync();
            }
        } else {
            // If no sound object but we have currentSong, play it
            await playSound(currentSong);
        }
    }, [currentSong, sound, playSound]);

    const setVolume = useCallback(async (newVolume: number) => {
        isInternalUpdate.current = true;
        setVolumeState(newVolume);

        // Update device system volume safely
        if (VolumeManager && typeof VolumeManager.setVolume === 'function') {
            try {
                await VolumeManager.setVolume(newVolume);
            } catch (err) {
                console.warn('VolumeManager.setVolume failed:', err);
            }
        }

        if (sound) {
            try {
                const status = await sound.getStatusAsync();
                if (status.isLoaded) {
                    await sound.setVolumeAsync(newVolume);
                }
            } catch (err) {
                console.error('Error setting volume:', err);
            }
        }
    }, [sound]);

    const seekTo = useCallback(async (newPosition: number) => {
        if (sound) {
            try {
                const status = await sound.getStatusAsync();
                if (status.isLoaded) {
                    await sound.setPositionAsync(newPosition);
                    setPosition(newPosition);
                }
            } catch (err) {
                console.error('Error seeking:', err);
            }
        }
    }, [sound]);

    const playPreviousSong = useCallback(async () => {
        const currentList = librarySongs.some(s => s.id === currentSong?.id) ? librarySongs : songs;
        const currentIndex = currentList.findIndex(song => song.id === currentSong?.id);
        if (currentIndex === -1) return;

        const previousIndex = currentIndex === 0 ? currentList.length - 1 : currentIndex - 1;
        const previousSong = currentList[previousIndex];
        await playSound(previousSong);
    }, [currentSong, librarySongs, songs]);

    const libraryValue = useMemo(() => ({
        librarySongs,
        artists,
        albums,
        genres,
        syncProgress,
        loadDeviceSongs,
    }), [librarySongs, artists, albums, genres, syncProgress, loadDeviceSongs]);

    const statusValue = useMemo(() => ({
        sound,
        isPlaying,
        currentSong,
        repeatMode,
        isShuffle,
        isAutoplay,
        queue,
        volume,
    }), [
        sound, isPlaying, currentSong, repeatMode,
        isShuffle, isAutoplay, queue, volume
    ]);

    const controlValue = useMemo(() => ({
        setRepeatMode,
        setIsShuffle,
        setIsAutoplay,
        toggleShuffle,
        toggleAutoplay,
        toggleRepeatMode,
        playSound,
        pauseSound,
        togglePlayPause,
        playNextSong,
        playPreviousSong,
        setVolume,
        seekTo,
    }), [
        setRepeatMode, setIsShuffle, setIsAutoplay, toggleShuffle,
        toggleAutoplay, toggleRepeatMode, playSound, pauseSound,
        togglePlayPause, playNextSong, playPreviousSong, setVolume, seekTo
    ]);

    const progressValue = useMemo(() => ({
        position,
        duration,
    }), [position, duration]);

    return (
        <AudioLibraryContext.Provider value={libraryValue}>
            <AudioStatusContext.Provider value={statusValue}>
                <AudioControlContext.Provider value={controlValue}>
                    <AudioProgressContext.Provider value={progressValue}>
                        {children}
                    </AudioProgressContext.Provider>
                </AudioControlContext.Provider>
            </AudioStatusContext.Provider>
        </AudioLibraryContext.Provider>
    );
}

export function useAudioLibrary() {
    const context = useContext(AudioLibraryContext);
    if (context === undefined) {
        throw new Error('useAudioLibrary must be used within an AudioProvider');
    }
    return context;
}

export function useAudioControls() {
    const context = useContext(AudioControlContext);
    if (context === undefined) {
        throw new Error('useAudioControls must be used within an AudioProvider');
    }
    return context;
}

export function useAudioStatus() {
    const context = useContext(AudioStatusContext);
    if (context === undefined) {
        throw new Error('useAudioStatus must be used within an AudioProvider');
    }
    return context;
}

// Keep useAudioState for backward compatibility, returns Status + Controls
export function useAudioState() {
    const status = useAudioStatus();
    const controls = useAudioControls();
    return useMemo(() => ({ ...status, ...controls }), [status, controls]);
}

export function useAudioProgress() {
    const context = useContext(AudioProgressContext);
    if (context === undefined) {
        throw new Error('useAudioProgress must be used within an AudioProvider');
    }
    return context;
}

export function useAudio() {
    const library = useAudioLibrary();
    const playback = useAudioState();
    const progress = useAudioProgress();
    
    return useMemo(() => ({
        ...library,
        ...playback,
        ...progress,
        allSongs: songs,
    }), [library, playback, progress]);
}
