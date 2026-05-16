import * as SQLite from 'expo-sqlite';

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

// ─── Singleton DB connection ─────────────────────────────────────────────────
// Calling openDatabaseAsync() multiple times creates separate connections.
// When the old one is GC'd mid-query it causes NullPointerException on Android.
// We keep one open connection for the lifetime of the app.

let _db: SQLite.SQLiteDatabase | null = null;
let _dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export const getDB = async (): Promise<SQLite.SQLiteDatabase> => {
    if (_db) return _db;

    // Prevent multiple parallel opens racing each other
    if (_dbPromise) return _dbPromise;

    _dbPromise = SQLite.openDatabaseAsync('musiclibrary.db').then(db => {
        _db = db;
        _dbPromise = null;
        return db;
    });

    return _dbPromise;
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
 * Reuses the existing singleton connection — does NOT close/reopen it.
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

