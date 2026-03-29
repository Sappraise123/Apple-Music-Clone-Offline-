import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TextInput,
    Pressable,
    FlatList,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AddSongsModal from '@/components/AddSongsModal';

export interface Playlist {
    id: string;
    name: string;
    createdAt: number;
    songIds: string[];
}

const STORAGE_KEY = '@user_playlists';

export const loadPlaylistsFromStorage = async (): Promise<Playlist[]> => {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Playlist[];
    // Migrate old playlists that don't have songIds
    return parsed.map(p => ({ ...p, songIds: p.songIds ?? [] }));
};

export const savePlaylistsToStorage = async (playlists: Playlist[]) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(playlists));
};

export default function NewScreen() {
    const [playlists, setPlaylists] = useState<Playlist[]>([]);
    const [name, setName] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [addingSongsTo, setAddingSongsTo] = useState<Playlist | null>(null);
    const router = useRouter();

    const loadPlaylists = useCallback(async () => {
        try {
            const loaded = await loadPlaylistsFromStorage();
            setPlaylists(loaded.sort((a, b) => b.createdAt - a.createdAt));
        } catch (error) {
            console.error('Error loading playlists', error);
        }
    }, []);

    useEffect(() => {
        loadPlaylists();
    }, [loadPlaylists]);

    const savePlaylists = async (next: Playlist[]) => {
        try {
            await savePlaylistsToStorage(next);
        } catch (error) {
            console.error('Error saving playlists', error);
        }
    };

    const handleCreate = async () => {
        const trimmed = name.trim();
        if (!trimmed || isSaving) return;

        setIsSaving(true);
        try {
            const playlist: Playlist = {
                id: `${Date.now()}`,
                name: trimmed,
                createdAt: Date.now(),
                songIds: [],
            };
            const next = [playlist, ...playlists];
            setPlaylists(next);
            setName('');
            await savePlaylists(next);
        } finally {
            setIsSaving(false);
        }
    };

    const handleSongsAdded = async (playlistId: string, selectedSongIds: string[]) => {
        const updated = playlists.map(p =>
            p.id === playlistId
                ? { ...p, songIds: Array.from(new Set([...p.songIds, ...selectedSongIds])) }
                : p
        );
        setPlaylists(updated);
        await savePlaylists(updated);
        setAddingSongsTo(null);
    };

    const renderPlaylistItem = ({ item }: { item: Playlist }) => (
        <Pressable
            style={styles.playlistItem}
            onPress={() => router.push({ pathname: '/playlist/[id]' as any, params: { id: item.id } })}
        >
            <View style={styles.playlistIcon}>
                <Ionicons name="musical-notes" size={18} color="#fff" />
            </View>
            <View style={styles.playlistInfo}>
                <Text numberOfLines={1} style={styles.playlistName}>
                    {item.name}
                </Text>
                <Text numberOfLines={1} style={styles.playlistMeta}>
                    {item.songIds.length} {item.songIds.length === 1 ? 'song' : 'songs'} · Created {new Date(item.createdAt).toLocaleDateString()}
                </Text>
            </View>
            <Pressable
                style={styles.addSongButton}
                onPress={() => setAddingSongsTo(item)}
                hitSlop={8}
            >
                <Ionicons name="add-circle-outline" size={24} color="#FA2D48" />
            </Pressable>
        </Pressable>
    );

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Your Playlists</Text>

            <View style={styles.inputRow}>
                <TextInput
                    style={styles.input}
                    placeholder="New playlist name"
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    value={name}
                    onChangeText={setName}
                    onSubmitEditing={handleCreate}
                    returnKeyType="done"
                />
                <Pressable
                    style={[
                        styles.addButton,
                        !name.trim() && styles.addButtonDisabled,
                    ]}
                    onPress={handleCreate}
                    disabled={!name.trim() || isSaving}
                >
                    <Ionicons name="add" size={22} color="#000" />
                </Pressable>
            </View>

            {playlists.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>
                        You don&apos;t have any playlists yet.
                    </Text>
                    <Text style={styles.emptyTextSecondary}>
                        Create one to start organizing your music.
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={playlists}
                    keyExtractor={(item) => item.id}
                    renderItem={renderPlaylistItem}
                    contentContainerStyle={styles.listContent}
                />
            )}

            {addingSongsTo && (
                <AddSongsModal
                    playlist={addingSongsTo}
                    onClose={() => setAddingSongsTo(null)}
                    onConfirm={(ids) => handleSongsAdded(addingSongsTo.id, ids)}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
        paddingHorizontal: 16,
        paddingTop: 70,
    },
    title: {
        color: '#fff',
        fontSize: 24,
        fontWeight: '700',
        marginBottom: 16,
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    input: {
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderRadius: 999,
        paddingHorizontal: 16,
        paddingVertical: 10,
        color: '#fff',
        marginRight: 8,
    },
    addButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#FA2D48',
        alignItems: 'center',
        justifyContent: 'center',
    },
    addButtonDisabled: {
        opacity: 0.4,
    },
    emptyContainer: {
        marginTop: 40,
        alignItems: 'center',
    },
    emptyText: {
        color: '#fff',
        fontSize: 14,
        marginBottom: 4,
    },
    emptyTextSecondary: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 13,
    },
    listContent: {
        paddingVertical: 8,
        paddingBottom: 100,
    },
    playlistItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(255,255,255,0.15)',
    },
    playlistIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#FA2D48',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    playlistInfo: {
        flex: 1,
    },
    playlistName: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    playlistMeta: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 12,
        marginTop: 2,
    },
    addSongButton: {
        padding: 4,
        marginLeft: 8,
    },
});
