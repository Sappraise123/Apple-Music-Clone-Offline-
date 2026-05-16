# Apple Music Offline - Project Documentation

## 1. Project Overview
**Apple Music Offline** is a high-fidelity React Native application built with Expo that replicates the iconic Apple Music user interface while providing robust offline music playback capabilities. It features smooth sheet transitions, root-scaling animations, and a comprehensive local media management system.

## 2. Architecture & Tech Stack

### Core Technologies
- **Framework**: [Expo](https://expo.dev) (SDK 51) with [React Native](https://reactnative.dev/).
- **Navigation**: [Expo Router](https://docs.dev/router/introduction) (File-based routing).
- **Animations**: [React Native Reanimated](https://docs.swmansion.com/react-native-reanimated/) & [React Native Gesture Handler](https://docs.swmansion.com/react-native-gesture-handler/).
- **Database**: [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) for local metadata storage.
- **Audio Engine**: [expo-av](https://docs.expo.dev/versions/latest/sdk/av/) for playback.
- **Media Controls**: [react-native-track-player](https://react-native-track-player.js.org/) (Metadata-only mode for Android notification/lock-screen support).

### System Design
The app follow a service-oriented architecture where UI components interact with a centralized `AudioContext` which orchestrates playback and state synchronization across the database and system media controls.

---

## 3. Data Model (Local SQLite)

The application uses a relational database to cache song metadata, allowing for instant library browsing without re-scanning the device.

### Schema Overview
- **Artists**: `id (PK)`, `name (Unique)`.
- **Albums**: `id (PK)`, `name`, `artist_id (FK)`, `artwork (URI)`.
- **Genres**: `id (PK)`, `name (Unique)`.
- **Songs**: `id (PK)`, `title`, `artist_id (FK)`, `album_id (FK)`, `genre_id (FK)`, `trackNumber`, `duration`, `artwork (URI)`, `filePath`.

> [!IMPORTANT]
> The database uses **WAL (Write-Ahead Logging)** mode for performance and **Foreign Key** constraints with `ON DELETE CASCADE` to maintain data integrity.

---

## 4. Key Services

### [Media Scanner](file:///c:/Users/Praise/Documents/apple-music-sheet-ui-main/apple-music-sheet-ui-main/services/mediaScanner.ts)
Responsible for:
- Requesting media permissions via `expo-media-library`.
- Scanning the local filesystem for supported audio formats (`.mp3`, `.m4a`, `.wav`, etc.).
- Coordinating metadata extraction.
- **Batch Processing**: Inserts extracted data into SQLite in chunks to prevent UI blocking.

### [Metadata Parser](file:///c:/Users/Praise/Documents/apple-music-sheet-ui-main/apple-music-sheet-ui-main/services/metadataParser.ts)
A custom, pure-JavaScript implementation for reading embedded audio tags:
- **ID3v2 Support**: Parses standard MP3 tags (Title, Artist, Album, Artwork).
- **M4A (MP4 Atom) Support**: Parses AAC/Apple Lossless metadata.
- **Artwork Management**: Extracts embedded images and saves them to a local cache directory to avoid repeated extraction overhead.
- **Filename Fallback**: Parses patterns like `Artist - Title.mp3` if tags are missing.

### [Track Player Service](file:///c:/Users/Praise/Documents/apple-music-sheet-ui-main/apple-music-sheet-ui-main/services/TrackPlayerService.ts)
A headless task that bridges system-level remote control events (Play, Pause, Next, Prev) from the Android notification tray to the React `AudioContext`.

---

## 5. UI & UX Features

### Sheet Overlay System
- **Context-Driven**: All sheet states (expanded, collapsed, progress) are managed via `OverlayContext`.
- **Interactive Gestures**: Smooth pan-to-dismiss and pan-to-expand gestures.
- **Root Scaling**: When the player expands, the background content (tabs) scales down and gains rounded corners, mimicking the native iOS Apple Music behavior.

### Bluetooth & Device Detection
The app monitors the active audio output device and dynamically updates the player UI (e.g., showing "AirPods" or "Default Output") to provide a premium integrated feel.

---

## 6. Directory Structure
```text
app/                 # Expo Router file-based navigation
├── (tabs)/          # Main tab screens (Library, Search, Radio)
├── music/           # Player routes and layouts
├── _layout.tsx      # Root provider orchestration
components/          # Reusable UI components
├── Overlay/         # Complex sheet animation components
contexts/            # Audio, Theme, and UI state (Context API)
database/            # SQLite schema and query logic
services/            # Media scanning, ID3 parsing, Background tasks
hooks/               # Custom hooks for audio state and theme usage
```

---

## 7. Setup & Development
1. Install dependencies: `npm install`.
2. Start Expo: `npx expo start`.
3. **Android Build**: requires `eas build` or a development build because of `react-native-track-player`.
