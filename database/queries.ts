import { getDB, DatabaseSong, DatabaseArtist, DatabaseAlbum, DatabaseGenre } from './db';
import * as SQLite from 'expo-sqlite';

// Serializes database write operations to prevent concurrent transaction errors
let dbWriteLock = Promise.resolve();

// Extract or create artist
export const getOrCreateArtist = async (name: string): Promise<number> => {
    const db = await getDB();
    const artist = await db.getFirstAsync<{ id: number }>('SELECT id FROM Artists WHERE name = ?', [name]);
    if (artist) return artist.id;

    await db.runAsync('INSERT OR IGNORE INTO Artists (name) VALUES (?)', [name]);
    const result = await db.getFirstAsync<{ id: number }>('SELECT id FROM Artists WHERE name = ?', [name]);
    return result?.id || 0;
};

// Extract or create album
export const getOrCreateAlbum = async (name: string, artistId: number, artwork: string = ''): Promise<number> => {
    const db = await getDB();
    const album = await db.getFirstAsync<{ id: number }>('SELECT id FROM Albums WHERE name = ? AND artist_id = ?', [name, artistId]);
    if (album) return album.id;

    await db.runAsync('INSERT OR IGNORE INTO Albums (name, artist_id, artwork) VALUES (?, ?, ?)', [name, artistId, artwork]);
    const result = await db.getFirstAsync<{ id: number }>('SELECT id FROM Albums WHERE name = ? AND artist_id = ?', [name, artistId]);
    return result?.id || 0;
};

// Extract or create genre
export const getOrCreateGenre = async (name: string): Promise<number> => {
    const db = await getDB();
    const genre = await db.getFirstAsync<{ id: number }>('SELECT id FROM Genres WHERE name = ?', [name]);
    if (genre) return genre.id;

    await db.runAsync('INSERT OR IGNORE INTO Genres (name) VALUES (?)', [name]);
    const result = await db.getFirstAsync<{ id: number }>('SELECT id FROM Genres WHERE name = ?', [name]);
    return result?.id || 0;
};

export interface SongInsertData {
    id: string;
    title: string;
    artistName: string;
    albumName: string;
    genreName: string;
    trackNumber?: number;
    duration?: number;
    artwork?: string;
    filePath: string;
}

// Insert a fully parsed song into the database
export const insertParsedSong = async (data: SongInsertData) => {
    const db = await getDB();

    // Check if song already exists to avoid redundant inserts
    const existing = await db.getFirstAsync('SELECT id FROM Songs WHERE id = ?', [data.id]);
    if (existing) return;

    // Use the write lock for single song insertion as well
    await (dbWriteLock = dbWriteLock.then(async () => {
        try {
            const artistId = await getOrCreateArtist(data.artistName || 'Unknown Artist');
            const albumId = await getOrCreateAlbum(data.albumName || 'Unknown Album', artistId, data.artwork || '');
            const genreId = await getOrCreateGenre(data.genreName || 'Unknown Genre');

            await db.runAsync(`
                INSERT OR IGNORE INTO Songs (id, title, artist_id, album_id, genre_id, trackNumber, duration, artwork, filePath)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                data.id,
                data.title || 'Unknown Title',
                artistId,
                albumId,
                genreId,
                data.trackNumber || 0,
                data.duration || 0,
                data.artwork || '',
                data.filePath
            ]);
        } catch (err) {
            console.error('Error inserting parsed song:', err, data.title);
        }
    }).catch(e => console.error('Write lock error:', e)));
};

/**
 * Optimized batch insertion for songs.
 * Wraps multiple inserts in a single transaction for maximum performance.
 * Serialized via dbWriteLock to prevent concurrent transaction issues.
 */
export const insertParsedSongsBatch = async (songs: SongInsertData[]) => {
    if (songs.length === 0) return;

    const db = await getDB();

    // Serialize all batch operations
    return (dbWriteLock = dbWriteLock.then(async () => {
        // In-memory cache for the duration of this batch to avoid redundant DB lookups
        const artistCache = new Map<string, number>();
        const albumCache = new Map<string, number>();
        const genreCache = new Map<string, number>();

        try {
            await db.withTransactionAsync(async () => {
                for (const data of songs) {
                    const artistName = data.artistName || 'Unknown Artist';
                    const albumName = data.albumName || 'Unknown Album';
                    const genreName = data.genreName || 'Unknown Genre';

                    // 1. Get or create Artist
                    let artistId = artistCache.get(artistName);
                    if (artistId === undefined) {
                        const artist = await db.getFirstAsync<{ id: number }>('SELECT id FROM Artists WHERE name = ?', [artistName]);
                        if (artist) {
                            artistId = artist.id;
                        } else {
                            await db.runAsync('INSERT OR IGNORE INTO Artists (name) VALUES (?)', [artistName]);
                            const newArtist = await db.getFirstAsync<{ id: number }>('SELECT id FROM Artists WHERE name = ?', [artistName]);
                            artistId = newArtist?.id || 0;
                        }
                        artistCache.set(artistName, artistId);
                    }

                    // 2. Get or create Album
                    const albumKey = `${albumName}|${artistId}`;
                    let albumId = albumCache.get(albumKey);
                    if (albumId === undefined) {
                        const album = await db.getFirstAsync<{ id: number, artwork: string }>('SELECT id, artwork FROM Albums WHERE name = ? AND artist_id = ?', [albumName, artistId]);
                        if (album) {
                            albumId = album.id;
                            // If existing album has no artwork but current song has it, update the album
                            if (!album.artwork && data.artwork) {
                                await db.runAsync('UPDATE Albums SET artwork = ? WHERE id = ?', [data.artwork, albumId]);
                            }
                        } else {
                            await db.runAsync('INSERT OR IGNORE INTO Albums (name, artist_id, artwork) VALUES (?, ?, ?)', [albumName, artistId, data.artwork || '']);
                            const newAlbum = await db.getFirstAsync<{ id: number }>('SELECT id FROM Albums WHERE name = ? AND artist_id = ?', [albumName, artistId]);
                            albumId = newAlbum?.id || 0;
                        }
                        albumCache.set(albumKey, albumId);
                    }

                    // 3. Get or create Genre
                    let genreId = genreCache.get(genreName);
                    if (genreId === undefined) {
                        const genre = await db.getFirstAsync<{ id: number }>('SELECT id FROM Genres WHERE name = ?', [genreName]);
                        if (genre) {
                            genreId = genre.id;
                        } else {
                            await db.runAsync('INSERT OR IGNORE INTO Genres (name) VALUES (?)', [genreName]);
                            const newGenre = await db.getFirstAsync<{ id: number }>('SELECT id FROM Genres WHERE name = ?', [genreName]);
                            genreId = newGenre?.id || 0;
                        }
                        genreCache.set(genreName, genreId);
                    }

                    // 4. Insert or Update Song
                    await db.runAsync(`
                        INSERT OR REPLACE INTO Songs (id, title, artist_id, album_id, genre_id, trackNumber, duration, artwork, filePath)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `, [
                        data.id,
                        data.title || 'Unknown Title',
                        artistId,
                        albumId,
                        genreId,
                        data.trackNumber || 0,
                        data.duration || 0,
                        data.artwork || '',
                        data.filePath
                    ]);
                }
            });
        } catch (err) {
            console.error('Error in batch song insertion:', err);
        }
    }).catch(e => console.error('Write lock batch error:', e)));
};

/**
 * Fetches all song IDs currently in the database.
 * Used to filter out existing songs during scanning.
 */
export const getExistingSongIds = async (): Promise<Set<string>> => {
    const db = await getDB();
    try {
        const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM Songs');
        return new Set(rows.map(r => r.id));
    } catch (err) {
        console.error('Error fetching existing song IDs:', err);
        return new Set();
    }
};

// --- DATA ACCESS METHODS ---

export const getAllSongs = async (): Promise<any[]> => {
    const db = await getDB();
    // Join to get full artist/album text for the UI
    const songs = await db.getAllAsync(`
        SELECT 
            s.id, s.title, s.duration, s.artwork, s.filePath as uri, s.trackNumber,
            a.name as artist, 
            al.name as album,
            g.name as genre
        FROM Songs s
        LEFT JOIN Artists a ON s.artist_id = a.id
        LEFT JOIN Albums al ON s.album_id = al.id
        LEFT JOIN Genres g ON s.genre_id = g.id
        ORDER BY s.title ASC
    `);
    return songs;
};

export const getArtists = async (): Promise<any[]> => {
    const db = await getDB();
    // Get artists with a fallback image (from one of their albums/songs)
    return await db.getAllAsync(`
        SELECT 
            a.id, 
            a.name,
            (SELECT artwork FROM Songs WHERE artist_id = a.id AND artwork != '' LIMIT 1) as imageUrl
        FROM Artists a
        ORDER BY a.name ASC
    `);
};

export const getAlbums = async (): Promise<any[]> => {
    const db = await getDB();
    return await db.getAllAsync(`
        SELECT 
            al.id, 
            al.name as title, 
            a.name as artist, 
            al.artwork as imageUrl
        FROM Albums al
        LEFT JOIN Artists a ON al.artist_id = a.id
        ORDER BY al.name ASC
    `);
};

export const getGenres = async (): Promise<any[]> => {
    const db = await getDB();
    return await db.getAllAsync(`
        SELECT id, name as title FROM Genres ORDER BY name ASC
    `);
};

export const getSongsByArtist = async (artistId: number): Promise<any[]> => {
    const db = await getDB();
    return await db.getAllAsync(`
        SELECT 
            s.id, s.title, s.duration, s.artwork, s.filePath as uri,
            a.name as artist, 
            al.name as album
        FROM Songs s
        LEFT JOIN Artists a ON s.artist_id = a.id
        LEFT JOIN Albums al ON s.album_id = al.id
        WHERE s.artist_id = ?
        ORDER BY s.title ASC
    `, [artistId]);
};

export const getSongsByAlbum = async (albumId: number): Promise<any[]> => {
    const db = await getDB();
    return await db.getAllAsync(`
        SELECT 
            s.id, s.title, s.duration, s.artwork, s.filePath as uri, s.trackNumber,
            a.name as artist, 
            al.name as album
        FROM Songs s
        LEFT JOIN Artists a ON s.artist_id = a.id
        LEFT JOIN Albums al ON s.album_id = al.id
        WHERE s.album_id = ?
        ORDER BY s.trackNumber ASC, s.title ASC
    `, [albumId]);
};
