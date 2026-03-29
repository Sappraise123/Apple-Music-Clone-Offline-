import { useLocalSearchParams, Stack } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';

export default function CategoryScreen() {
    const { id } = useLocalSearchParams();

    return (
        <ThemedView style={styles.container}>
            <Stack.Screen options={{ title: typeof id === 'string' ? id.charAt(0).toUpperCase() + id.slice(1) : 'Category' }} />
            <ThemedText type="title">Category: {id}</ThemedText>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
});
