# 🎵 Melodify — Offline Music Player

A premium **offline music player** for Android built with React Native & Expo, featuring a high-fidelity UI inspired by Apple Music's iconic design language — fluid gestures, immersive full-screen playback, and a polished mini-player experience, all backed by your local library.

> 🍎 *Melodify brings the feel of Apple Music to your offline world — no subscription, no internet, just your music.*

---

## ✨ Key Features

- 🎵 **Full-Screen Player** — iOS-style sheet presentation with smooth gesture controls and elastic dismissal
- 🔄 **Root-Scaling Animations** — Premium app-wide UI feedback as the player expands, just like Apple Music
- 💾 **Offline Library** — Local SQLite database for instant, zero-latency music browsing
- 🔍 **Media Scanner** — Scans device storage and auto-extracts metadata (ID3 / M4A tags)
- 🎛️ **System Controls** — Android notification and lock screen playback controls
- 🎧 **Device Awareness** — Dynamic UI updates when Bluetooth devices connect or disconnect
- 📱 **Sticky Mini-Player** — Persistent, interactive mini-player across all navigation tabs

---

## 📚 Documentation

For a deep dive into the architecture, services, and data model:

👉 [Full Project Documentation](https://github.com/Sappraise123/Apple-Music-Clone-Offline-/blob/master/DOCUMENTATION.md)

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- Android device or emulator

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Sappraise123/Apple-Music-Clone-Offline-.git
cd Apple-Music-Clone-Offline-

# 2. Install dependencies
npm install
```

### Running the App

```bash
# Start the Expo dev server
npx expo start
```

> ⚠️ **Android Builds:** This project uses `react-native-track-player` for system-level media controls. A **Development Build** is required — Expo Go will not work.

```bash
npx expo run:android
```

---

## 🛠️ Tech Stack

| Technology | Role |
|---|---|
| [Expo](https://expo.dev/) | React Native development platform |
| [Expo Router](https://docs.expo.dev/router/introduction) | File-based navigation & tab routing |
| [Reanimated](https://docs.swmansion.com/react-native-reanimated/) | Worklet-based animations (player sheet, scaling) |
| [SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/) | Local metadata caching & library indexing |
| [react-native-track-player](https://react-native-track-player.js.org/) | Android media notifications & lock screen controls |

---

## 📂 Project Structure

```
app/               # Navigation routes — Tabs & Music Player screens
components/        # UI components & overlay sheet system
contexts/          # Centralized Audio, Theme, and UI state
database/          # SQLite schema and SQL query logic
services/          # Background tasks, ID3 parsing, media scanner
hooks/             # Custom React hooks for global state access
```

---

## 👤 Author

**Praise** — [@Sappraise123](https://github.com/Sappraise123)

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
