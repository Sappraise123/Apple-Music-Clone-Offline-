import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';

// Safe import for VolumeManager to prevent crashes in Expo Go
let VolumeManager: any = null;
try {
    const VolMgr = require('react-native-volume-manager');
    VolumeManager = VolMgr.VolumeManager || VolMgr;
} catch (e) {
    console.warn('VolumeManager not found for Bluetooth detection');
}

export function useBluetoothDevice() {
    const [deviceName, setDeviceName] = useState(Platform.OS === 'ios' ? 'iPhone' : 'Speaker');

    const updateDeviceName = useCallback(async () => {
        if (!VolumeManager) return;

        try {
            // Check for modern Audio Route API in VolumeManager
            if (typeof VolumeManager.getAudioRoute === 'function') {
                const route = await VolumeManager.getAudioRoute();
                const outputs = route.outputs || [];
                
                // Prioritize Bluetooth/Headphone names
                const bluetoothOutput = outputs.find((o: any) => 
                    o.type === 'BluetoothA2DP' || 
                    o.type === 'BluetoothLE' || 
                    o.type === 'BluetoothHFP' ||
                    o.type === 'Headphones' ||
                    o.type === 'AirPlay'
                );

                if (bluetoothOutput && bluetoothOutput.name) {
                    setDeviceName(bluetoothOutput.name);
                    return;
                }
                
                // Fallback to specific built-in names if provided
                const builtInOutput = outputs.find((o: any) => o.type === 'BuiltInReceiver' || o.type === 'BuiltInSpeaker');
                if (builtInOutput) {
                    setDeviceName(Platform.OS === 'ios' ? 'iPhone' : 'Speaker');
                    return;
                }
            }

            // Legacy check fallback
            if (typeof VolumeManager.isBluetoothConnected === 'function') {
                const isConnected = await VolumeManager.isBluetoothConnected();
                if (isConnected) {
                    setDeviceName('Bluetooth Audio');
                    return;
                }
            }

            // Default fallback
            setDeviceName(Platform.OS === 'ios' ? 'iPhone' : 'Speaker');
        } catch (error) {
            console.warn('Error fetching audio route:', error);
        }
    }, []);

    useEffect(() => {
        let isMounted = true;

        // Initial check
        updateDeviceName();

        // Listen for Route Changes (instant update when headphones connect/disconnect)
        let routeSubscription: any;
        if (VolumeManager && typeof VolumeManager.addAudioRouteChangeListener === 'function') {
            try {
                routeSubscription = VolumeManager.addAudioRouteChangeListener(() => {
                    if (isMounted) updateDeviceName();
                });
            } catch (err) {
                console.warn('Could not add AudioRouteChangeListener:', err);
            }
        }

        // Keep volume listener as secondary backup if route listener fails
        let volumeSubscription: any;
        if (!routeSubscription && VolumeManager && typeof VolumeManager.addVolumeListener === 'function') {
            volumeSubscription = VolumeManager.addVolumeListener(() => {
                if (isMounted) updateDeviceName();
            });
        }

        return () => {
            isMounted = false;
            if (routeSubscription && typeof routeSubscription.remove === 'function') {
                routeSubscription.remove();
            }
            if (volumeSubscription && typeof volumeSubscription.remove === 'function') {
                volumeSubscription.remove();
            }
        };
    }, [updateDeviceName]);

    return deviceName;
}
