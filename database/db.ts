import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

export interface DatabaseSong {
    id: string;
    title: string;
    artist_id: number;
    album_id: number;
    genre_id: number;
    trackNumber: number;
    duration: number;
    artwork: string;
    filePath: string;
}

export interface DatabaseArtist {
    id: number;
    name: string;
}

export interface DatabaseAlbum {
    id: number;
    name: string;
    artist_id: number;
    artwork: string;
}

export interface DatabaseGenre {
    id: number;
    name: string;
}

// Function to open the database
export const getDB = async () => {
    // expo-sqlite uses asynchronous API in latest versions
    return await SQLite.openDatabaseAsync('musiclibrary.db');
};

// Initialize the database schema
export const initDB = async () => {
    try {
        const db = await getDB();
        await db.execAsync(`
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS Artists (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE
            );

            CREATE TABLE IF NOT EXISTS Albums (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                artist_id INTEGER,
                artwork TEXT,
                FOREIGN KEY(artist_id) REFERENCES Artists(id) ON DELETE CASCADE,
                UNIQUE(name, artist_id)
            );

            CREATE TABLE IF NOT EXISTS Genres (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE
            );

            CREATE TABLE IF NOT EXISTS Songs (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                artist_id INTEGER,
                album_id INTEGER,
                genre_id INTEGER,
                trackNumber INTEGER DEFAULT 0,
                duration INTEGER DEFAULT 0,
                artwork TEXT,
                filePath TEXT NOT NULL,
                FOREIGN KEY(artist_id) REFERENCES Artists(id) ON DELETE CASCADE,
                FOREIGN KEY(album_id) REFERENCES Albums(id) ON DELETE CASCADE,
                FOREIGN KEY(genre_id) REFERENCES Genres(id) ON DELETE CASCADE
            );
        `);
        console.log('Database initialized successfully');
    } catch (error) {
        console.error('Failed to initialize local database:', error);
    }
};

/**
 * Clears all data from the database tables without dropping them.
 * Use before a forced resync to ensure stale "Unknown" entries are replaced.
 */
export const clearDB = async () => {
    try {
        const db = await getDB();
        // Disable FK constraints temporarily to allow truncation
        await db.execAsync(`
            PRAGMA foreign_keys = OFF;
            DELETE FROM Songs;
            DELETE FROM Albums;
            DELETE FROM Artists;
            DELETE FROM Genres;
            PRAGMA foreign_keys = ON;
        `);
        console.log('[MusicDB] Database cleared.');
    } catch (error) {
        console.error('[MusicDB] Failed to clear database:', error);
    }
};
