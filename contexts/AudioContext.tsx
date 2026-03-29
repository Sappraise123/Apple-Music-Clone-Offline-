import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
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

interface AudioContextType {
    sound: Audio.Sound | null;
    isPlaying: boolean;
    currentSong: Song | null;
    allSongs: Song[];
    librarySongs: Song[];
    artists: any[];
    albums: any[];
    genres: any[];
    syncProgress: { current: number, total: number };
    loadDeviceSongs: (forceSync?: boolean) => Promise<void>;
    position: number;
    duration: number;
    repeatMode: 'off' | 'all' | 'one';
    isShuffle: boolean;
    queue: Song[];
    setRepeatMode: (mode: 'off' | 'all' | 'one') => void;
    setIsShuffle: (isShuffle: boolean) => void;
    toggleShuffle: () => void;
    toggleRepeatMode: () => void;
    isAutoplay: boolean;
    setIsAutoplay: (isAutoplay: boolean) => void;
    toggleAutoplay: () => void;
    playSound: (song: Song) => Promise<void>;
    pauseSound: () => Promise<void>;
    togglePlayPause: () => Promise<void>;
    playNextSong: () => Promise<void>;
    playPreviousSong: () => Promise<void>;
    volume: number;
    setVolume: (volume: number) => Promise<void>;
    seekTo: (position: number) => Promise<void>;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

export function AudioProvider({ children }: { children: React.ReactNode }) {
    const [sound, setSound] = useState<Audio.Sound | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentSong, setCurrentSong] = useState<Song | null>(null);
    const [position, setPosition] = useState(0);
    const [duration, setDuration] = useState(0);
    const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');
    const [isShuffle, setIsShuffle] = useState(false);
    const [isAutoplay, setIsAutoplay] = useState(true);
    const [queue, setQueue] = useState<Song[]>([]);
    const [volume, setVolumeState] = useState(0.7);
    const isInternalUpdate = useRef(false);

    const [librarySongs, setLibrarySongs] = useState<Song[]>([]);
    const [artists, setArtists] = useState<any[]>([]);
    const [albums, setAlbums] = useState<any[]>([]);
    const [genres, setGenres] = useState<any[]>([]);
    const [isLoadingSongs, setIsLoadingSongs] = useState(false);
    const [syncProgress, setSyncProgress] = useState({ current: 0, total: 0 });

    const loadDeviceSongs = async (forceSync = false) => {
        if (isLoadingSongs) return;

        setIsLoadingSongs(true);
        try {
            // ALWAYS initialize DB tables first before any query
            await initDB();

            // Fetch cached songs from SQLite immediately to reduce loading time
            let cached = await getCachedSongs();
            setLibrarySongs(cached);

            // Trigger sync if forced or if library is completely empty
            if (forceSync || cached.length === 0) {
                if (forceSync) {
                    // Wipe stale data so we don't keep "Unknown" entries from previous incomplete scans
                    await clearDB();
                }
                await syncDeviceSongs((count, total) => {
                    setSyncProgress({ current: count, total });
                });

                // Refetch after sync
                cached = await getCachedSongs();
                setLibrarySongs(cached);
            }

            // Fetch categorized data from the DB
            const [artistList, albumList, genreList] = await Promise.all([
                getArtists(),
                getAlbums(),
                getGenres(),
            ]);
            setArtists(artistList);
            setAlbums(albumList);
            setGenres(genreList);
        } catch (error) {
            console.error('Failed to load device songs:', error);
        } finally {
            setIsLoadingSongs(false);
            setSyncProgress({ current: 0, total: 0 });
        }
    };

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
        const setupAudio = async () => {
            try {
                await Audio.setAudioModeAsync({
                    playsInSilentModeIOS: true,
                    staysActiveInBackground: true,
                    shouldDuckAndroid: true,
                });

                // Get initial system volume safely
                if (VolumeManager && typeof VolumeManager.getVolume === 'function') {
                    const initialVolume = await VolumeManager.getVolume();
                    const vol = typeof initialVolume === 'number' ? initialVolume : initialVolume.volume;
                    setVolumeState(vol);

                    // Hide native volume HUD on iOS safely
                    if (typeof VolumeManager.showNativeVolumeUI === 'function') {
                        VolumeManager.showNativeVolumeUI({ enabled: false });
                    }
                }
            } catch (error) {
                console.error('Error setting up audio mode or volume:', error);
            }
        };

        setupAudio();

        // Subscribe to volume changes safely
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
            if (volumeListener && typeof volumeListener.remove === 'function') {
                volumeListener.remove();
            }
            if (VolumeManager && typeof VolumeManager.showNativeVolumeUI === 'function') {
                VolumeManager.showNativeVolumeUI({ enabled: true });
            }
        };
    }, []);

    const toggleShuffle = () => setIsShuffle(!isShuffle);
    const toggleAutoplay = () => setIsAutoplay(!isAutoplay);
    const toggleRepeatMode = () => {
        const modes: ('off' | 'all' | 'one')[] = ['off', 'all', 'one'];
        const currentIndex = modes.indexOf(repeatMode);
        setRepeatMode(modes[(currentIndex + 1) % modes.length]);
    };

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

        setPosition(status.positionMillis);
        setDuration(status.durationMillis || 0);
        setIsPlaying(status.isPlaying);

        // Check if the song has finished and isn't already loading the next song
        if (status.didJustFinish && !status.isPlaying) {
            console.log('Song finished, playing next song'); // Debug log
            await playNextSong();
        }
    }, [playNextSong]);

    useEffect(() => {
        if (sound) {
            sound.setOnPlaybackStatusUpdate(onPlaybackStatusUpdate);
        }
    }, [onPlaybackStatusUpdate, sound]);

    const playSound = async (song: Song) => {
        const audioUri = song.uri || song.mp4_link;

        if (!audioUri) {
            console.error('Song missing audio uri:', song.title);
            return;
        }

        try {
            // If there's already a sound playing, stop it
            if (sound) {
                await sound.unloadAsync();
                setSound(null); // Clear previous sound immediately
            }

            const { sound: newSound } = await Audio.Sound.createAsync(
                { uri: audioUri },
                { shouldPlay: true, volume: volume },
                onPlaybackStatusUpdate
            );

            setSound(newSound);
            setCurrentSong(song);
            setIsPlaying(true);
            await newSound.playAsync();
        } catch (error) {
            console.error('Error playing sound:', error);
        }
    };

    const pauseSound = async () => {
        if (sound) {
            const status = await sound.getStatusAsync();
            if (status.isLoaded) {
                await sound.pauseAsync();
                setIsPlaying(false);
            }
        }
    };

    const togglePlayPause = async () => {
        if (!currentSong) return;

        // specific check for unloaded sound
        if (sound) {
            const status = await sound.getStatusAsync();
            if (!status.isLoaded) {
                // If sound exists but is not loaded, try to reload/play the current song
                await playSound(currentSong);
                return;
            }
        } else {
            // If no sound object but we have currentSong, play it
            await playSound(currentSong);
            return;
        }

        if (isPlaying) {
            await pauseSound();
        } else {
            await sound.playAsync();
            setIsPlaying(true);
        }
    };

    const setVolume = async (newVolume: number) => {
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
    };

    const seekTo = async (newPosition: number) => {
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
    };

    const playPreviousSong = useCallback(async () => {
        const currentList = librarySongs.some(s => s.id === currentSong?.id) ? librarySongs : songs;
        const currentIndex = currentList.findIndex(song => song.id === currentSong?.id);
        if (currentIndex === -1) return;

        const previousIndex = currentIndex === 0 ? currentList.length - 1 : currentIndex - 1;
        const previousSong = currentList[previousIndex];
        await playSound(previousSong);
    }, [currentSong, librarySongs, songs]);

    return (
        <AudioContext.Provider value={{
            sound,
            isPlaying,
            currentSong,
            allSongs: songs,
            librarySongs,
            artists,
            albums,
            genres,
            syncProgress,
            loadDeviceSongs,
            position,
            duration,
            repeatMode,
            isShuffle,
            isAutoplay,
            queue,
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
            volume,
            setVolume,
            seekTo,
        }}>
            {children}
        </AudioContext.Provider>
    );
}

export function useAudio() {
    const context = useContext(AudioContext);
    if (context === undefined) {
        throw new Error('useAudio must be used within an AudioProvider');
    }
    return context;
}
