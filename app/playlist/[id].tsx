import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    Pressable,
    Image,
    TouchableOpacity,
    Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getCachedSongs } from '@/services/mediaScanner';
import { loadPlaylistsFromStorage, savePlaylistsToStorage, Playlist } from '@/app/(tabs)/new';
import { useAudioControls } from '@/contexts/AudioContext';
import AddSongsModal from '@/components/AddSongsModal';

const formatDuration = (ms: number | undefined) => {
    if (!ms) return '0:00';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

export default function PlaylistDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const { playSound } = useAudioControls();

    const [playlist, setPlaylist] = useState<Playlist | null>(null);
    const [songs, setSongs] = useState<any[]>([]);
    const [showAddModal, setShowAddModal] = useState(false);

    const loadData = useCallback(async () => {
        const playlists = await loadPlaylistsFromStorage();
        const found = playlists.find(p => p.id === id) ?? null;
        setPlaylist(found);

        if (found && found.songIds.length > 0) {
            const allSongs = await getCachedSongs();
            const inPlaylist = found.songIds
                .map(sid => allSongs.find((s: any) => s.id === sid))
                .filter(Boolean);
            setSongs(inPlaylist);
        } else {
            setSongs([]);
        }
    }, [id]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleRemoveSong = async (songId: string) => {
        if (!playlist) return;
        Alert.alert('Remove Song', 'Remove this song from the playlist?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Remove',
                style: 'destructive',
                onPress: async () => {
                    const playlists = await loadPlaylistsFromStorage();
                    const updated = playlists.map(p =>
                        p.id === playlist.id
                            ? { ...p, songIds: p.songIds.filter(sid => sid !== songId) }
                            : p
                    );
                    await savePlaylistsToStorage(updated);
                    await loadData();
                },
            },
        ]);
    };

    const handleSongsAdded = async (selectedIds: string[]) => {
        if (!playlist) return;
        const playlists = await loadPlaylistsFromStorage();
        const updated = playlists.map(p =>
            p.id === playlist.id
                ? { ...p, songIds: Array.from(new Set([...p.songIds, ...selectedIds])) }
                : p
        );
        await savePlaylistsToStorage(updated);
        setShowAddModal(false);
        await loadData();
    };

    const renderSong = ({ item, index }: { item: any; index: number }) => (
        <TouchableOpacity
            style={styles.songRow}
            onPress={() => playSound(item)}
            activeOpacity={0.7}
        >
            <Text style={styles.trackNum}>{index + 1}</Text>
            {item.artwork ? (
                <Image source={{ uri: item.artwork }} style={styles.artwork} />
            ) : (
                <View style={[styles.artwork, styles.artworkPlaceholder]}>
                    <Ionicons name="musical-note" size={14} color="rgba(255,255,255,0.4)" />
                </View>
            )}
            <View style={styles.songInfo}>
                <Text style={styles.songTitle} numberOfLines={1}>{item.title}</Text>
                {item.artist ? (
                    <Text style={styles.songArtist} numberOfLines={1}>{item.artist}</Text>
                ) : null}
            </View>
            <Text style={styles.duration}>{formatDuration(item.duration)}</Text>
            <Pressable
                style={styles.removeBtn}
                onPress={() => handleRemoveSong(item.id)}
                hitSlop={8}
            >
                <Ionicons name="remove-circle-outline" size={20} color="rgba(255,255,255,0.4)" />
            </Pressable>
        </TouchableOpacity>
    );

    if (!playlist) {
        return (
            <View style={styles.centered}>
                <Text style={styles.notFound}>Playlist not found.</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            {/* Back + title header */}
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="chevron-back" size={26} color="#fff" />
                </Pressable>
                <View style={styles.headerCenter}>
                    <Text style={styles.headerTitle} numberOfLines={1}>{playlist.name}</Text>
                    <Text style={styles.headerMeta}>
                        {songs.length} {songs.length === 1 ? 'song' : 'songs'}
                    </Text>
                </View>
                <Pressable style={styles.addBtn} onPress={() => setShowAddModal(true)}>
                    <Ionicons name="add" size={22} color="#000" />
                </Pressable>
            </View>

            {songs.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Ionicons name="musical-notes-outline" size={54} color="rgba(255,255,255,0.2)" />
                    <Text style={styles.emptyText}>No songs yet</Text>
                    <Text style={styles.emptyTextSub}>Tap + above to add songs to this playlist.</Text>
                </View>
            ) : (
                <FlatList
                    data={songs}
                    keyExtractor={item => item.id}
                    renderItem={renderSong}
                    contentContainerStyle={styles.list}
                />
            )}

            {showAddModal && playlist && (
                <AddSongsModal
                    playlist={playlist}
                    onClose={() => setShowAddModal(false)}
                    onConfirm={handleSongsAdded}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    centered: {
        flex: 1,
        backgroundColor: '#000',
        alignItems: 'center',
        justifyContent: 'center',
    },
    notFound: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: 16,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingTop: 60,
        paddingBottom: 16,
        paddingHorizontal: 16,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(255,255,255,0.15)',
    },
    backBtn: {
        marginRight: 8,
    },
    headerCenter: {
        flex: 1,
    },
    headerTitle: {
        color: '#fff',
        fontSize: 20,
        fontWeight: '700',
    },
    headerMeta: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 13,
        marginTop: 2,
    },
    addBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#FA2D48',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 8,
    },
    list: {
        paddingBottom: 100,
    },
    songRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(255,255,255,0.08)',
    },
    trackNum: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 13,
        width: 22,
        textAlign: 'right',
        marginRight: 12,
    },
    artwork: {
        width: 42,
        height: 42,
        borderRadius: 6,
        marginRight: 12,
    },
    artworkPlaceholder: {
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    songInfo: {
        flex: 1,
        marginRight: 8,
    },
    songTitle: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '500',
    },
    songArtist: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: 13,
        marginTop: 2,
    },
    duration: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 13,
        marginRight: 8,
    },
    removeBtn: {
        padding: 2,
    },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 32,
    },
    emptyText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
        marginTop: 16,
    },
    emptyTextSub: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 14,
        marginTop: 8,
        textAlign: 'center',
    },
});
