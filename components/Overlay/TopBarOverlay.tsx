import React from 'react';
import { StyleSheet, Dimensions, Platform, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/useColorScheme';

const { width } = Dimensions.get('window');

export const TopBarOverlay = () => {
    const insets = useSafeAreaInsets();
    const colorScheme = useColorScheme();

    // We want the BlurView to cover the status bar area
    const height = insets.top;

    if (height === 0) return null;

    return (
        <View
            style={[
                styles.container,
                {
                    height,
                    backgroundColor: colorScheme === 'dark' ? 'rgba(0,0,0,0.8)' : 'rgba(0,0,0,0.5)'
                }
            ]}
        >
            <View
                style={[
                    styles.separator,
                    { backgroundColor: 'rgba(255,255,255,0.1)' }
                ]}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        width,
        zIndex: 1000,
        overflow: 'hidden',
    },
    separator: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: StyleSheet.hairlineWidth,
    }
});
