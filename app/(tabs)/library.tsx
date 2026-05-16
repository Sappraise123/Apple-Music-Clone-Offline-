import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import React, { useEffect, useCallback } from 'react';
import { useAudioLibrary, useAudioControls } from '@/contexts/AudioContext';
import { useThemeColor } from '@/hooks/useThemeColor';

const SongListItem = React.memo(({ 
    item, 
    onPress, 
    textColor 
}: { 
    item: any, 
    onPress: (item: any) => void, 
    textColor: string 
}) => {
    const formatDuration = (ms: number | undefined) => {
        if (!ms) return '0:00';
        const totalSeconds = Math.floor(ms / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    return (
        <TouchableOpacity
            style={[styles.songItem, { borderBottomColor: textColor + '20' }]}
            onPress={() => onPress(item)}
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
});

export default function LibraryScreen() {
    const { librarySongs, loadDeviceSongs } = useAudioLibrary();
    const { playSound } = useAudioControls();
    const backgroundColor = useThemeColor({}, 'background');
    const textColor = useThemeColor({}, 'text');

    useEffect(() => {
        loadDeviceSongs();
    }, []);

    const renderItem = useCallback(({ item }: { item: any }) => (
        <SongListItem 
            item={item} 
            onPress={playSound} 
            textColor={textColor} 
        />
    ), [playSound, textColor]);

    return (
        <View style={[{ flex: 1, backgroundColor }]}>
            <FlatList
                data={librarySongs}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderItem}
                onEndReached={() => loadDeviceSongs(true)}
                onEndReachedThreshold={0.5}
                // Optimization props
                getItemLayout={(_, index) => ({
                    length: 64, // approximate height of songItem
                    offset: 64 * index,
                    index,
                })}
                initialNumToRender={15}
                maxToRenderPerBatch={10}
                windowSize={10}
                removeClippedSubviews={true}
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
        height: 64, // Explicit height for getItemLayout consistency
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