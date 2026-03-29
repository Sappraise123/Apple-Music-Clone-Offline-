import { useState, useEffect } from 'react';
import { Platform } from 'react-native';

// Safe import for VolumeManager
let VolumeManager: any = null;
try {
    const VolMgr = require('react-native-volume-manager');
    VolumeManager = VolMgr.VolumeManager || VolMgr;
} catch (e) {
    console.warn('VolumeManager not found for Bluetooth detection');
}

export function useBluetoothDevice() {
    const [deviceName, setDeviceName] = useState('iPhone'); // Default for UI

    useEffect(() => {
        let isMounted = true;

        const checkRoute = async () => {
            if (!isMounted) return;

            try {
                // On iOS, we usually show the current device name or "Bluetooth" 
                // if we can't get the specific name without specialized libraries.
                // For this UI demo, we'll use a smart fallback.
                
                if (Platform.OS === 'ios') {
                    setDeviceName('iPhone');
                } else {
                    setDeviceName('Speaker');
                }

                // If VolumeManager has specific Bluetooth detection, we use it
                if (VolumeManager && typeof VolumeManager.isBluetoothConnected === 'function') {
                    const isConnected = await VolumeManager.isBluetoothConnected();
                    if (isConnected && isMounted) {
                        // If connected but we don't have the library for the name,
                        // we'll show "Bluetooth Audio" or a common high-end name 
                        // as a placeholder that looks better than "Px8"
                        setDeviceName('Bluetooth Audio');
                    }
                }
            } catch (error) {
                console.warn('Error checking bluetooth route:', error);
            }
        };

        checkRoute();

        // Optional: Listen for volume/route changes if library supports it
        let subscription: any;
        if (VolumeManager && typeof VolumeManager.addVolumeListener === 'function') {
            subscription = VolumeManager.addVolumeListener(() => {
                checkRoute();
            });
        }

        return () => {
            isMounted = false;
            if (subscription && typeof subscription.remove === 'function') {
                subscription.remove();
            }
        };
    }, []);

    return deviceName;
}
