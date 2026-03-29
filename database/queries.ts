import { getDB, DatabaseSong, DatabaseArtist, DatabaseAlbum, DatabaseGenre } from './db';

// Extract or create artist
export const getOrCreateArtist = async (name: string): Promise<number> => {
    const db = await getDB();
    const artist = await db.getFirstAsync<{ id: number }>('SELECT id FROM Artists WHERE name = ?', [name]);
    if (artist) return artist.id;

    const result = await db.runAsync('INSERT INTO Artists (name) VALUES (?)', [name]);
    return result.lastInsertRowId;
};

// Extract or create album
export const getOrCreateAlbum = async (name: string, artistId: number, artwork: string = ''): Promise<number> => {
    const db = await getDB();
    const album = await db.getFirstAsync<{ id: number }>('SELECT id FROM Albums WHERE name = ? AND artist_id = ?', [name, artistId]);
    if (album) return album.id;

    const result = await db.runAsync('INSERT INTO Albums (name, artist_id, artwork) VALUES (?, ?, ?)', [name, artistId, artwork]);
    return result.lastInsertRowId;
};

// Extract or create genre
export const getOrCreateGenre = async (name: string): Promise<number> => {
    const db = await getDB();
    const genre = await db.getFirstAsync<{ id: number }>('SELECT id FROM Genres WHERE name = ?', [name]);
    if (genre) return genre.id;

    const result = await db.runAsync('INSERT INTO Genres (name) VALUES (?)', [name]);
    return result.lastInsertRowId;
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

    try {
        const artistId = await getOrCreateArtist(data.artistName || 'Unknown Artist');
        const albumId = await getOrCreateAlbum(data.albumName || 'Unknown Album', artistId, data.artwork || '');
        const genreId = await getOrCreateGenre(data.genreName || 'Unknown Genre');

        await db.runAsync(`
            INSERT INTO Songs (id, title, artist_id, album_id, genre_id, trackNumber, duration, artwork, filePath)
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
