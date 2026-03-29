import { View, StyleSheet, Image, Pressable } from 'react-native';
import React from 'react';
import { ThemedText } from '@/components/ThemedText';
import { Ionicons } from '@expo/vector-icons';

type ArtistCardProps = {
    name: string;
    imageUrl?: string;
    onPress?: () => void;
};

export function ArtistCard({ name, imageUrl, onPress }: ArtistCardProps) {
    const hasImage = !!(imageUrl && imageUrl.length > 4);
    return (
        <Pressable onPress={onPress} style={styles.container}>
            {hasImage ? (
                <Image source={{ uri: imageUrl }} style={styles.image} />
            ) : (
                <View style={[styles.image, styles.placeholder]}>
                    <Ionicons name="person" size={40} color="#888" />
                </View>
            )}
            <ThemedText numberOfLines={1} style={styles.name}>
                {name}
            </ThemedText>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        width: 100,
        marginRight: 16,
    },
    image: {
        width: 100,
        height: 100,
        borderRadius: 50,
        marginBottom: 8,
    },
    placeholder: {
        backgroundColor: '#2a2a3a',
        alignItems: 'center',
        justifyContent: 'center',
    },
    name: {
        fontSize: 14,
        fontWeight: '500',
        textAlign: 'center',
    },
});

