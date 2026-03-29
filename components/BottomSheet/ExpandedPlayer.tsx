import { View as ThemedView, StyleSheet, Image, Pressable, Dimensions, ScrollView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ThemedText } from '@/components/ThemedText';
// import { ThemedView } from '@/components/ThemedView';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useAudio } from '@/contexts/AudioContext';
import { useBluetoothDevice } from '@/hooks/useBluetoothDevice';

// Safe import for Slider
let Slider: any = null;
try {
    Slider = require('@react-native-community/slider').default;
} catch (e) {
    console.warn('Slider native module not found.');
}
const { width } = Dimensions.get('window');
import {
    useSafeAreaInsets,
} from 'react-native-safe-area-context';

function shadeColor(color: string, percent: number): string {
    const R = parseInt(color.substring(1, 3), 16);
    const G = parseInt(color.substring(3, 5), 16);
    const B = parseInt(color.substring(5, 7), 16);

    let newR = Math.round((R * (100 + percent)) / 100);
    let newG = Math.round((G * (100 + percent)) / 100);
    let newB = Math.round((B * (100 + percent)) / 100);

    newR = newR < 255 ? newR : 255;
    newG = newG < 255 ? newG : 255;
    newB = newB < 255 ? newB : 255;

    const RR = ((newR.toString(16).length === 1) ? "0" + newR.toString(16) : newR.toString(16));
    const GG = ((newG.toString(16).length === 1) ? "0" + newG.toString(16) : newG.toString(16));
    const BB = ((newB.toString(16).length === 1) ? "0" + newB.toString(16) : newB.toString(16));

    return "#" + RR + GG + BB;
}

interface ExpandedPlayerProps {
    scrollComponent?: (props: any) => React.ReactElement;
}

export function ExpandedPlayer({ scrollComponent }: ExpandedPlayerProps) {
    const ScrollComponentToUse = scrollComponent || ScrollView;

    const {
        isPlaying,
        position,
        duration,
        togglePlayPause,
        sound,
        currentSong,
        allSongs,
        playSound,
        playNextSong,
        playPreviousSong,
        isShuffle,
        repeatMode,
        isAutoplay,
        queue,
        toggleShuffle,
        toggleRepeatMode,
        toggleAutoplay,
        volume,
        setVolume,
        seekTo
    } = useAudio();
    const bluetoothDevice = useBluetoothDevice();
    const insets = useSafeAreaInsets();
    const [showQueue, setShowQueue] = useState(false);
    const [isSeeking, setIsSeeking] = useState(false);
    const [seekPosition, setSeekPosition] = useState(0);

    const colorToUse = currentSong?.artwork_bg_color || "#000000";
    const colors = [colorToUse, shadeColor(colorToUse, -50)];

    const handleSkipForward = async () => {
        if (sound) {
            await sound.setPositionAsync(Math.min(duration, position + 10000));
        }
    };

    const handleSkipBackward = async () => {
        if (sound) {
            await sound.setPositionAsync(Math.max(0, position - 10000));
        }
    };

    const formatTime = (millis: number) => {
        const minutes = Math.floor(millis / 60000);
        const seconds = ((millis % 60000) / 1000).toFixed(0);
        return `${minutes}:${Number(seconds) < 10 ? '0' : ''}${seconds}`;
    };

    const progressMillis = isSeeking ? seekPosition : position;
    const progressPercent = duration > 0 ? (progressMillis / duration) * 100 : 0;

    // Add sample lyrics (you should get this from your song data)
    const lyrics = [
        "",
        
    ];

    return (
        <LinearGradient
            colors={colors}
            style={[styles.rootContainer, { paddingTop: insets.top }]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
        >


            <ThemedView style={styles.contentContainer}>
                {!showQueue ? (
                    <ScrollComponentToUse
                        style={styles.scrollView}
                        showsVerticalScrollIndicator={false}
                    >
                        <ThemedView style={styles.artworkContainer}>
                            {currentSong?.artwork ? (
                                <Image
                                    source={{ uri: currentSong.artwork }}
                                    style={styles.artwork}
                                />
                            ) : (
                                <View style={[styles.artwork, { backgroundColor: '#1a1a2a', alignItems: 'center', justifyContent: 'center' }]}>
                                    <Ionicons name="musical-notes" size={80} color="rgba(255,255,255,0.2)" />
                                </View>
                            )}
                        </ThemedView>

                        <ThemedView style={styles.titleInfoContainer}>
                            <ThemedView style={styles.titleRow}>
                                <ThemedView style={styles.titleMain}>
                                    <ThemedText type="title" style={styles.title}>
                                        {currentSong?.title}
                                    </ThemedText>
                                    <ThemedText style={styles.artist}>
                                        {currentSong?.artist}
                                    </ThemedText>
                                </ThemedView>
                                <ThemedView style={styles.titleIcons}>
                                    <Pressable style={styles.iconButton}>
                                        <Ionicons name="star-outline" size={18} color="#fff" />
                                    </Pressable>
                                    <Pressable style={styles.iconButton}>
                                        <Ionicons name="ellipsis-horizontal" size={18} color="#fff" />
                                    </Pressable>
                                </ThemedView>
                            </ThemedView>
                        </ThemedView>

                        {/* Lyrics section */}
                        <ThemedView style={styles.lyricsContainer}>
                            {lyrics.map((line, index) => (
                                <ThemedText
                                    key={index}
                                    style={[
                                        styles.lyricsText,
                                        line === "" && styles.lyricsSpacing
                                    ]}
                                >
                                    {line}
                                </ThemedText>
                            ))}
                        </ThemedView>
                    </ScrollComponentToUse>
                ) : (
                    <ThemedView style={styles.queueWrapper}>
                        {/* Top Mini-Header */}
                        <ThemedView style={styles.miniHeader}>
                            {currentSong?.artwork ? (
                                <Image source={{ uri: currentSong.artwork }} style={styles.miniArtwork} />
                            ) : (
                                <View style={[styles.miniArtwork, { backgroundColor: '#2a2a3a', alignItems: 'center', justifyContent: 'center' }]}>
                                    <Ionicons name="musical-note" size={22} color="#888" />
                                </View>
                            )}
                            <ThemedView style={styles.miniInfo}>
                                <ThemedText numberOfLines={1} style={styles.miniTitle}>{currentSong?.title}</ThemedText>
                                <ThemedText numberOfLines={1} style={styles.miniArtist}>{currentSong?.artist}</ThemedText>
                            </ThemedView>
                            <ThemedView style={styles.miniIcons}>
                                <Pressable style={styles.miniIconButton}>
                                    <Ionicons name="star" size={16} color="#fff" />
                                </Pressable>
                                <Pressable style={[styles.miniIconButton, { marginLeft: 10 }]}>
                                    <Ionicons name="ellipsis-horizontal" size={16} color="#fff" />
                                </Pressable>
                            </ThemedView>
                        </ThemedView>

                        <ScrollComponentToUse
                            style={styles.queueScrollView}
                            showsVerticalScrollIndicator={false}
                        >
                            <ThemedView style={styles.queueHeader}>
                                <ThemedView>
                                    <ThemedText style={styles.queueTitle}>Playing Next</ThemedText>
                                    <ThemedText style={styles.queueSubtitle}>From Your Library</ThemedText>
                                </ThemedView>
                                <ThemedView style={styles.queueHeaderButtons}>
                                    <Pressable
                                        style={[styles.queueHeaderButton, isShuffle && styles.activeQueueHeaderButton]}
                                        onPress={toggleShuffle}
                                    >
                                        <Ionicons name="shuffle" size={18} color={isShuffle ? "#222" : "#fff"} />
                                    </Pressable>
                                    <Pressable
                                        style={[styles.queueHeaderButton, repeatMode !== 'off' && styles.activeQueueHeaderButton]}
                                        onPress={toggleRepeatMode}
                                    >
                                        <Ionicons
                                            name={repeatMode === 'one' ? "repeat-outline" : "repeat"}
                                            size={18}
                                            color={repeatMode !== 'off' ? "#222" : "#fff"}
                                        />
                                        {repeatMode === 'one' && (
                                            <ThemedText style={{ position: 'absolute', fontSize: 8, fontWeight: '800', color: '#222', bottom: 10 }}>1</ThemedText>
                                        )}
                                    </Pressable>
                                    <Pressable
                                        style={[styles.queueHeaderButton, isAutoplay && styles.activeQueueHeaderButton]}
                                        onPress={toggleAutoplay}
                                    >
                                        <Ionicons name="infinite" size={18} color={isAutoplay ? "#222" : "#fff"} />
                                    </Pressable>
                                </ThemedView>
                            </ThemedView>

                            <ThemedView style={styles.queueList}>
                                {queue.map((song) => (
                                    <Pressable
                                        key={song.id}
                                        style={styles.queueItem}
                                        onPress={() => playSound(song)}
                                    >
                                        {song.artwork ? (
                                            <Image source={{ uri: song.artwork }} style={styles.queueArtwork} />
                                        ) : (
                                            <View style={[styles.queueArtwork, { backgroundColor: '#2a2a3a', alignItems: 'center', justifyContent: 'center' }]}>
                                                <Ionicons name="musical-note" size={22} color="#888" />
                                            </View>
                                        )}
                                        <ThemedView style={styles.queueInfo}>
                                            <ThemedText numberOfLines={1} style={styles.queueSongTitle}>
                                                {song.title}
                                            </ThemedText>
                                            <ThemedText numberOfLines={1} style={styles.queueSongArtist}>{song.artist}</ThemedText>
                                        </ThemedView>
                                        <Ionicons name="reorder-two-outline" size={24} color="rgba(255,255,255,0.3)" />
                                    </Pressable>
                                ))}
                            </ThemedView>
                        </ScrollComponentToUse>
                    </ThemedView>
                )}
            </ThemedView>

            {/* Bottom Section - Fixed Controls */}
            <ThemedView style={styles.bottomSection}>
                <ThemedView style={styles.progressBarContainer}>
                    {Slider ? (
                        <Slider
                            style={styles.progressSlider}
                            minimumValue={0}
                            maximumValue={duration}
                            value={isSeeking ? seekPosition : position}
                            onSlidingStart={() => setIsSeeking(true)}
                            onValueChange={(val: number) => setSeekPosition(val)}
                            onSlidingComplete={async (val: number) => {
                                await seekTo(val);
                                setIsSeeking(false);
                            }}
                            minimumTrackTintColor="#fff"
                            maximumTrackTintColor="rgba(255, 255, 255, 0.2)"
                            thumbTintColor="#fff"
                        />
                    ) : (
                        <ThemedView style={styles.progressBar}>
                            <ThemedView
                                style={[
                                    styles.progress,
                                    { width: `${progressPercent}%` }
                                ]}
                            />
                        </ThemedView>
                    )}
                    <ThemedView style={styles.timeContainer}>
                        <ThemedText style={styles.timeText}>
                            {formatTime(isSeeking ? seekPosition : position)}
                        </ThemedText>
                        <ThemedText style={styles.timeText}>
                            -{formatTime(Math.max(0, duration - (isSeeking ? seekPosition : position)))}
                        </ThemedText>
                    </ThemedView>
                </ThemedView>

                <ThemedView style={styles.playbackControls}>
                    <Pressable style={styles.button} onPress={playPreviousSong}>
                        <Ionicons name="play-skip-back" size={35} color="#fff" />
                    </Pressable>
                    <Pressable style={[styles.button, styles.playButton]} onPress={togglePlayPause}>
                        <Ionicons name={isPlaying ? "pause" : "play"} size={45} color="#fff" />
                    </Pressable>
                    <Pressable style={styles.button} onPress={playNextSong}>
                        <Ionicons name="play-skip-forward" size={35} color="#fff" />
                    </Pressable>
                </ThemedView>

                <ThemedView style={styles.volumeControl}>
                    <Ionicons name="volume-off" size={20} color="rgba(255,255,255,0.5)" />
                    {Slider ? (
                        <Slider
                            style={styles.volumeSlider}
                            minimumValue={0}
                            maximumValue={1}
                            value={volume}
                            onValueChange={setVolume}
                            minimumTrackTintColor="#fff"
                            maximumTrackTintColor="rgba(255, 255, 255, 0.2)"
                            thumbTintColor="#fff"
                        />
                    ) : (
                        <ThemedView style={[styles.volumeSlider, { backgroundColor: 'rgba(255,255,255,0.1)', height: 4, borderRadius: 2, marginVertical: 18 }]} />
                    )}
                    <Ionicons name="volume-high" size={20} color="rgba(255,255,255,0.5)" />
                </ThemedView>

                <ThemedView style={styles.footerControls}>
                    <Pressable style={styles.footerButton}>
                        <Ionicons name="chatbubble-outline" size={24} color="#fff" />
                    </Pressable>
                    <Pressable style={styles.footerButton}>
                        <ThemedView style={styles.airplayContainer}>
                            <Ionicons name="radio-outline" size={24} color="#fff" />
                            <ThemedText style={styles.airplayText}>{bluetoothDevice}</ThemedText>
                        </ThemedView>
                    </Pressable>
                    <Pressable
                        style={styles.footerButton}
                        onPress={() => setShowQueue(!showQueue)}
                    >
                        <Ionicons
                            name="list-outline"
                            size={24}
                            color={showQueue ? "#ff2d55" : "rgba(255, 255, 255, 0.5)"}
                        />
                    </Pressable>
                </ThemedView>
            </ThemedView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    rootContainer: {
        flex: 1,
        height: '100%',
        width: '100%',
    },
    dragHandle: {
        width: 40,
        height: 5,
        backgroundColor: 'rgba(255, 255, 255, 0.445)',
        borderRadius: 5,
        alignSelf: 'center',
        marginTop: 10,
    },
    contentContainer: {
        flex: 1,
        width: '100%',
    },
    scrollView: {
        flex: 1,
        width: '100%',
    },
    artworkContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 40,
        marginBottom: 40,
        paddingHorizontal: 20,
    },
    artwork: {
        width: width - 80,
        height: width - 80,
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        marginTop: 40,
        shadowRadius: 20,
    },
    titleInfoContainer: {
        width: '100%',
        paddingHorizontal: 30,
        marginBottom: 20,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
    },
    titleMain: {
        flex: 1,
        marginTop: -4,
    },
    titleIcons: {
        flexDirection: 'row',
        gap: 15,
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
        color: '#fff',
        marginBottom: 1,
    },
    artist: {
        fontSize: 20,
        marginBottom: 10,
        color: 'rgba(255, 255, 255, 0.6)',
        fontWeight: '500',
    },
    bottomSection: {
        width: '100%',
        paddingHorizontal: 30,
        paddingBottom: 40,
    },
    progressBarContainer: {
        width: '100%',
        marginBottom: 20,
    },
    progressSlider: {
        width: 370,
        height: 35,
        marginLeft: -10, // Shifting further to the right
        marginRight: -140 // Balancing the extension
    },
    progressBar: {
        height: 30, // Thicker fallback
        width: '100%',
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        borderRadius: 3,
        marginBottom: 10,
        marginTop: 18,
    },
    progress: {
        height: '100%',
        backgroundColor: '#fff',
        borderRadius: 2,
    },
    timeContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    timeText: {
        fontSize: 12,
        color: 'rgba(255, 255, 255, 0.5)',
        fontWeight: '600',
    },
    playbackControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 10,
        marginBottom: 30,
    },
    button: {
        padding: 10,
    },
    playButton: {
        transform: [{ scale: 1.2 }],
    },
    volumeControl: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 30,
    },
    volumeSlider: {
        flex: 1,
        height: 40,
        marginHorizontal: 15,
    },
    footerControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    footerButton: {
        padding: 5,
    },
    airplayContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    airplayText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600',
    },
    iconButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },

    // Queue Styles
    queueWrapper: {
        flex: 1,
    },
    miniHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 25,
        paddingTop: 35, // Increased from 10 to 45 to avoid overlap
        paddingBottom: 20,
    },
    miniArtwork: {
        width: 48,
        height: 48,
        borderRadius: 8,
    },
    miniInfo: {
        flex: 1,
        marginLeft: 15,
    },
    miniTitle: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    miniArtist: {
        color: 'rgba(255, 255, 255, 0.6)',
        fontSize: 14,
    },
    miniIcons: {
        flexDirection: 'row',
        gap: 12,
    },
    miniIconButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    queueScrollView: {
        flex: 1,
    },
    queueHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 25,
        marginBottom: 20,
    },
    queueTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: '#fff',
    },
    queueSubtitle: {
        fontSize: 13,
        color: 'rgba(255, 255, 255, 0.5)',
        fontWeight: '600',
    },
    queueHeaderButtons: {
        flexDirection: 'row',
        gap: 10,
    },
    queueHeaderButton: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    activeQueueHeaderButton: {
        backgroundColor: '#fff',
    },
    queueList: {
        paddingHorizontal: 15,
    },
    queueItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRadius: 12,
    },
    queueArtwork: {
        width: 54,
        height: 54,
        borderRadius: 6,
        marginRight: 15,
    },
    queueInfo: {
        flex: 1,
    },
    queueSongTitle: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '600',
    },
    queueSongArtist: {
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 15,
    },
    lyricsContainer: {
        paddingHorizontal: 30,
        paddingBottom: 40,
    },
    lyricsText: {
        fontSize: 28,
        fontWeight: '800',
        color: '#fff',
        lineHeight: 38,
        marginBottom: 25,
        opacity: 0.4,
    },
    lyricsSpacing: {
        height: 30,
    },
});
