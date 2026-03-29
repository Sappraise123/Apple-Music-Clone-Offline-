import { View, StyleSheet, Image, Pressable } from 'react-native';
import React from 'react';
import { ThemedText } from '@/components/ThemedText';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Ionicons } from '@expo/vector-icons';

type AlbumCardProps = {
    title: string;
    artist: string;
    imageUrl?: string;
    onPress?: () => void;
};

export function AlbumCard({ title, artist, imageUrl, onPress }: AlbumCardProps) {
    const colorScheme = useColorScheme();
    const hasImage = !!(imageUrl && imageUrl.length > 4);

    return (
        <Pressable onPress={onPress} style={styles.container}>
            {hasImage ? (
                <Image source={{ uri: imageUrl }} style={styles.image} />
            ) : (
                <View style={[styles.image, styles.placeholder]}>
                    <Ionicons name="musical-notes" size={48} color="#888" />
                </View>
            )}
            <ThemedText numberOfLines={1} style={styles.title}>
                {title}
            </ThemedText>
            <ThemedText numberOfLines={1} style={[styles.artist, { color: colorScheme === 'dark' ? '#aaa' : '#666' }]}>
                {artist}
            </ThemedText>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        width: 140,
        marginRight: 16,
    },
    image: {
        width: 140,
        height: 140,
        borderRadius: 8,
        marginBottom: 8,
    },
    placeholder: {
        backgroundColor: '#2a2a3a',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 14,
        fontWeight: '500',
        marginBottom: 2,
    },
    artist: {
        fontSize: 13,
    },
});

