import React, { useEffect, useState, useMemo } from 'react';
import {
    Modal,
    View,
    Text,
    TextInput,
    FlatList,
    Pressable,
    StyleSheet,
    TouchableOpacity,
    Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getCachedSongs } from '@/services/mediaScanner';
import { Playlist } from '@/app/(tabs)/new';

interface Props {
    playlist: Playlist;
    onClose: () => void;
    onConfirm: (selectedSongIds: string[]) => void;
}

export default function AddSongsModal({ playlist, onClose, onConfirm }: Props) {
    const [allSongs, setAllSongs] = useState<any[]>([]);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<Set<string>>(new Set(playlist.songIds));

    useEffect(() => {
        getCachedSongs().then(setAllSongs).catch(console.error);
    }, []);

    const filtered = useMemo(() => {
        const q = query.toLowerCase().trim();
        if (!q) return allSongs;
        return allSongs.filter(
            s =>
                s.title?.toLowerCase().includes(q) ||
                s.artist?.toLowerCase().includes(q)
        );
    }, [allSongs, query]);

    const toggleSong = (id: string) => {
        setSelected(prev => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const newlySelected = useMemo(
        () => [...selected].filter(id => !playlist.songIds.includes(id)),
        [selected, playlist.songIds]
    );

    const renderItem = ({ item }: { item: any }) => {
        const isChecked = selected.has(item.id);
        return (
            <TouchableOpacity
                style={styles.songRow}
                onPress={() => toggleSong(item.id)}
                activeOpacity={0.7}
            >
                {item.artwork ? (
                    <Image source={{ uri: item.artwork }} style={styles.artwork} />
                ) : (
                    <View style={[styles.artwork, styles.artworkPlaceholder]}>
                        <Ionicons name="musical-note" size={14} color="rgba(255,255,255,0.5)" />
                    </View>
                )}
                <View style={styles.songInfo}>
                    <Text style={styles.songTitle} numberOfLines={1}>
                        {item.title}
                    </Text>
                    {item.artist ? (
                        <Text style={styles.songArtist} numberOfLines={1}>
                            {item.artist}
                        </Text>
                    ) : null}
                </View>
                <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
                    {isChecked && <Ionicons name="checkmark" size={14} color="#000" />}
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <Pressable onPress={onClose} style={styles.headerBtn}>
                        <Text style={styles.headerBtnText}>Cancel</Text>
                    </Pressable>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        Add to "{playlist.name}"
                    </Text>
                    <Pressable
                        onPress={() => onConfirm([...selected])}
                        style={styles.headerBtn}
                        disabled={newlySelected.length === 0}
                    >
                        <Text style={[styles.headerBtnText, styles.doneText, newlySelected.length === 0 && styles.disabledText]}>
                            Done{newlySelected.length > 0 ? ` (${newlySelected.length})` : ''}
                        </Text>
                    </Pressable>
                </View>

                {/* Search */}
                <View style={styles.searchBar}>
                    <Ionicons name="search" size={16} color="rgba(255,255,255,0.5)" style={{ marginRight: 8 }} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search songs or artists…"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={query}
                        onChangeText={setQuery}
                        clearButtonMode="while-editing"
                        autoCorrect={false}
                    />
                    {query.length > 0 && (
                        <Pressable onPress={() => setQuery('')}>
                            <Ionicons name="close-circle" size={16} color="rgba(255,255,255,0.5)" />
                        </Pressable>
                    )}
                </View>

                {/* Song list */}
                <FlatList
                    data={filtered}
                    keyExtractor={item => item.id}
                    renderItem={renderItem}
                    contentContainerStyle={styles.list}
                    keyboardShouldPersistTaps="handled"
                    ListEmptyComponent={
                        <View style={styles.empty}>
                            <Text style={styles.emptyText}>
                                {allSongs.length === 0
                                    ? 'No songs found in library.'
                                    : 'No results for your search.'}
                            </Text>
                        </View>
                    }
                />
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#111',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: 20,
        paddingBottom: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(255,255,255,0.15)',
    },
    headerTitle: {
        flex: 1,
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'center',
        marginHorizontal: 8,
    },
    headerBtn: {
        minWidth: 60,
    },
    headerBtnText: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 16,
    },
    doneText: {
        color: '#FA2D48',
        fontWeight: '600',
        textAlign: 'right',
    },
    disabledText: {
        opacity: 0.4,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderRadius: 12,
        marginHorizontal: 16,
        marginVertical: 12,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    searchInput: {
        flex: 1,
        color: '#fff',
        fontSize: 15,
    },
    list: {
        paddingBottom: 40,
    },
    songRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(255,255,255,0.08)',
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
        marginRight: 12,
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
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.4)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxChecked: {
        backgroundColor: '#FA2D48',
        borderColor: '#FA2D48',
    },
    empty: {
        padding: 40,
        alignItems: 'center',
    },
    emptyText: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 14,
    },
});
