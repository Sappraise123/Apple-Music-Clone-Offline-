import { DeviceEventEmitter } from 'react-native';
import TrackPlayer, { Event } from 'react-native-track-player';

/**
 * TrackPlayerService - RNTP Headless Task
 *
 * This runs in a background JS context. It listens for remote control
 * events (from the notification bar / lock screen) and emits them via
 * DeviceEventEmitter so the foreground React layer can handle them
 * through the existing AudioContext controls.
 */
module.exports = async function () {
    TrackPlayer.addEventListener(Event.RemotePlay, () => {
        DeviceEventEmitter.emit('REMOTE_PLAY');
    });

    TrackPlayer.addEventListener(Event.RemotePause, () => {
        DeviceEventEmitter.emit('REMOTE_PAUSE');
    });

    TrackPlayer.addEventListener(Event.RemoteNext, () => {
        DeviceEventEmitter.emit('REMOTE_NEXT');
    });

    TrackPlayer.addEventListener(Event.RemotePrevious, () => {
        DeviceEventEmitter.emit('REMOTE_PREVIOUS');
    });

    TrackPlayer.addEventListener(Event.RemoteStop, () => {
        DeviceEventEmitter.emit('REMOTE_STOP');
    });
};
