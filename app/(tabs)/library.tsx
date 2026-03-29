import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import React, { useEffect } from 'react';
import { useAudio } from '@/contexts/AudioContext';
import { useThemeColor } from '@/hooks/useThemeColor';

export default function LibraryScreen() {
    const { librarySongs, loadDeviceSongs, playSound } = useAudio();
    const backgroundColor = useThemeColor({}, 'background');
    const textColor = useThemeColor({}, 'text');

    useEffect(() => {
        loadDeviceSongs();
    }, []);

    const formatDuration = (ms: number | undefined) => {
        if (!ms) return '0:00';
        const totalSeconds = Math.floor(ms / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    const renderItem = ({ item }: { item: any }) => (
        <TouchableOpacity
            style={[styles.songItem, { borderBottomColor: textColor + '20' }]}
            onPress={() => playSound(item)}
        >
            <View style={styles.songInfo}>
                <Text style={[styles.title, { color: textColor }]} numberOfLines={1}>
                    {item.title}
                </Text>
                {item.artist && (
                    <Text style={[styles.artist, { color: textColor + '80' }]} numberOfLines={1}>
                        {item.artist}
                    </Text>
                )}
            </View>
            <Text style={[styles.duration, { color: textColor + '80' }]}>
                {formatDuration(item.duration)}
            </Text>
        </TouchableOpacity>
    );

    return (
        <View style={[{ flex: 1, backgroundColor }]}>
            <FlatList
                data={librarySongs}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderItem}
                onEndReached={() => loadDeviceSongs(true)}
                onEndReachedThreshold={0.5}
                ListHeaderComponent={
                    <View style={styles.header}>
                        <Text style={[styles.headerText, { color: textColor }]}>Local Music</Text>
                    </View>
                }
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Text style={[styles.emptyText, { color: textColor }]}>No local music found.</Text>
                    </View>
                }
                contentContainerStyle={styles.listContent}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 20,
    },
    headerText: {
        fontSize: 32,
        fontWeight: 'bold',
    },
    songItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    songInfo: {
        flex: 1,
        marginRight: 10,
    },
    title: {
        fontSize: 16,
        fontWeight: '500',
        marginBottom: 4,
    },
    artist: {
        fontSize: 14,
    },
    duration: {
        fontSize: 14,
    },
    emptyContainer: {
        padding: 40,
        alignItems: 'center',
    },
    emptyText: {
        fontSize: 16,
        opacity: 0.7,
    },
    listContent: {
        paddingBottom: 100, // padding for mini player
    }
});