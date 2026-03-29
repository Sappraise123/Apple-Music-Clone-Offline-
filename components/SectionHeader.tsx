import { View, StyleSheet, Pressable } from 'react-native';
import React from 'react';
import { ThemedText } from '@/components/ThemedText';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Ionicons } from '@expo/vector-icons';

type SectionHeaderProps = {
    title: string;
    onPress?: () => void;
};

export function SectionHeader({ title, onPress }: SectionHeaderProps) {
    const colorScheme = useColorScheme();

    return (
        <View style={styles.container}>
            <ThemedText style={styles.title} type="title">
                {title}
            </ThemedText>
            {onPress && (
                <Pressable onPress={onPress} style={styles.seeAllContainer}>
                    <ThemedText style={styles.seeAllText}>See All</ThemedText>
                    <Ionicons name="chevron-forward" size={16} color="#FA2D48" />
                </Pressable>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        marginTop: 24,
        marginBottom: 12,
    },
    title: {
        fontSize: 22,
        fontWeight: 'bold',
    },
    seeAllContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    seeAllText: {
        color: '#FA2D48',
        fontSize: 15,
        fontWeight: '500',
    },
});
