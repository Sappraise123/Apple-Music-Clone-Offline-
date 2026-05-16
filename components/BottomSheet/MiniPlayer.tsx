import { StyleSheet, Pressable, Image, Platform, View } from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { useState, useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useAudioState } from '@/contexts/AudioContext';

export function MiniPlayer({ onPress, song, isPlaying, onPlayPause }: MiniPlayerProps) {
    const insets = useSafeAreaInsets();
    const colorScheme = useColorScheme();

    // Calculate bottom position considering tab bar height
    const bottomPosition = Platform.OS === 'ios' ? insets.bottom + 68 : 70;

    return (
        <Pressable onPress={onPress} style={[
            styles.container,
            { bottom: bottomPosition }
        ]}>
            {Platform.OS === 'ios' ? (
                <BlurView
                    tint={colorScheme === 'dark' ? 'systemThickMaterialDark' : 'systemThickMaterialLight'}
                    intensity={80}
                    style={[styles.content, styles.blurContainer]}>
                    <MiniPlayerContent song={song} isPlaying={isPlaying} onPlayPause={onPlayPause} />
                </BlurView>
            ) : (
                <ThemedView style={[styles.content, styles.androidContainer]}>
                    <MiniPlayerContent song={song} isPlaying={isPlaying} onPlayPause={onPlayPause} />
                </ThemedView>
            )}
        </Pressable>
    );
}

// Extract the content into a separate component for reusability
function MiniPlayerContent({ song, isPlaying, onPlayPause }: {
    song: any;
    isPlaying: boolean;
    onPlayPause: () => void;
}) {
    const colorScheme = useColorScheme();
    const { playNextSong } = useAudioState();

    return (
        <ThemedView style={[styles.miniPlayerContent, { backgroundColor: colorScheme === 'light' ? '#ffffffa4' : 'transparent' }]}>
            {song.artwork ? (
                <Image
                    source={{ uri: song.artwork }}
                    style={styles.artwork}
                />
            ) : (
                <View style={[styles.artwork, { backgroundColor: '#2a2a3a', alignItems: 'center', justifyContent: 'center' }]}>
                    <Ionicons name="musical-note" size={20} color="#888" />
                </View>
            )}
            <ThemedView style={styles.textContainer}>
                <ThemedText style={styles.title}>{song.title}</ThemedText>
            </ThemedView>
            <ThemedView style={styles.controls}>
                <Pressable style={styles.controlButton} onPress={onPlayPause}>
                    <Ionicons name={isPlaying ? "pause" : "play"} size={24} color={colorScheme === 'light' ? '#000' : '#fff'} />
                </Pressable>
                <Pressable style={styles.controlButton} onPress={playNextSong}>
                    <Ionicons name="play-forward" size={24} color={colorScheme === 'light' ? '#000' : '#fff'} />
                </Pressable>
            </ThemedView>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        left: 0,
        right: 0,
        height: 75,
        zIndex: 1000,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 5,

    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        //height: 40,
        marginHorizontal: 10,
        borderRadius: 12,
        overflow: 'hidden',
        zIndex: 1000,
        flex: 1,
        paddingVertical: 0,


    },
    miniPlayerContent: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        height: '100%',
        paddingHorizontal: 10,
        // backgroundColor: '#ffffffa4',

    },
    blurContainer: {
        // backgroundColor: '#00000000',
    },
    androidContainer: {

    },
    title: {
        fontWeight: '500',
    },
    artwork: {
        width: 40,
        height: 40,
        borderRadius: 8,
    },
    textContainer: {
        flex: 1,
        marginLeft: 12,
        backgroundColor: 'transparent',
    },
    controls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginRight: 4,
        backgroundColor: 'transparent',
    },
    controlButton: {
        padding: 8,
    },
});

interface MiniPlayerProps {
    onPress: () => void;
    song: any;
    sound?: Audio.Sound | null;
    isPlaying: boolean;
    onPlayPause: () => void;
}
