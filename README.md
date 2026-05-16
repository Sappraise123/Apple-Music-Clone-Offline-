# Apple Music Offline - Project Documentation

This project implements a high-fidelity Apple Music player UI in React Native using Expo, featuring a complex offline music playback system, local media scanning, and premium animations.

![Demo](assets/gifs/demo1.gif)

## 🌟 Key Features

- **🎵 Full-Screen Player**: iOS-style sheet presentation with smooth gesture controls.
- **🔄 Root-Scaling Animations**: Premium UI feedback as the player expands.
- **💾 Offline Library**: Local SQLite database for instant music browsing.
- **🔍 Media Scanner**: Scans device storage and extracts metadata (ID3/M4A).
- **🎛️ System Controls**: Android notification and lock screen music controls.
- **🎧 Device Awareness**: Dynamic UI updates for connected Bluetooth devices.
- **📱 Sticky Mini-Player**: Consistent navigation with interactive mini-player.

## 📚 Detailed Documentation

For a deep dive into the project's architecture, services, and data model, please see:

👉 **[PROJECT DOCUMENTATION](DOCUMENTATION.md)**

---

## 🚀 Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start the development server**:
   ```bash
   npx expo start
   ```

3. **Android Builds**:
   Since this project uses `react-native-track-player` for system controls, a **Development Build** is required for Android:
   ```bash
   npx expo run:android
   ```

## 🛠️ Tech Stack

- **[Expo](https://expo.dev)** - React Native development platform.
- **[Expo Router](https://docs.expo.dev/router/introduction)** - File-based routing.
- **[Reanimated](https://docs.swmansion.com/react-native-reanimated/)** - Smooth worklet-based animations.
- **[SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)** - Local metadata caching.
- **[Track Player](https://react-native-track-player.js.org/)** - Android media notifications.

---

## 📂 Project Structure

```text
app/                 # Navigation routes (Tabs & Music Player)
components/          # UI Components & Overlay Sheet System
contexts/            # Centralized Audio, Theme, and UI state
database/            # SQLite schema and SQL query logic
services/            # Background tasks, ID3 parsing, Media scanner
hooks/               # Custom React hooks for global state access
```

## 📝 License

This project is open source and available under the MIT License.
