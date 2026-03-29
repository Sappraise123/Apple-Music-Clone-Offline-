import * as MediaLibrary from 'expo-media-library';
import { extractMetadata, parseFilenameMetadata } from './metadataParser';
import { insertParsedSong, getAllSongs } from '../database/queries';
import { initDB } from '../database/db';

export interface LocalSong {
    id: string;
    title: string;
    artist?: string;
    filename: string;
    uri: string;
    duration: number;
    artwork?: string;
}

const SUPPORTED_EXTENSIONS = ['.mp3', '.m4a', '.wav', '.aac', '.flac'];

/**
 * Sweeps the entire device storage for audio files, extracts their metadata,
 * and inserts them into the local SQLite database.
 * 
 * Strategy:
 * 1. Fetch all OS-level album info from Android MediaStore (real album names)
 * 2. For each asset, attempt ID3 tag extraction via jsmediatags + FileSystem
 * 3. Fall back to filename pattern parsing ("Artist - Title.mp3") if ID3 fails
 */
export const syncDeviceSongs = async (onProgress?: (count: number, total: number) => void) => {
    try {
        await initDB();

        const permission = await MediaLibrary.requestPermissionsAsync();
        if (permission.status !== 'granted') {
            throw new Error('Media Library permission denied');
        }

        // 1. Fetch all audio assets
        let allAssets: MediaLibrary.Asset[] = [];
        let hasNextPage = true;
        let endCursor: string | undefined = undefined;

        while (hasNextPage) {
            const mediaPage = await MediaLibrary.getAssetsAsync({
                mediaType: MediaLibrary.MediaType.audio,
                first: 100,
                after: endCursor,
            });
            allAssets = [...allAssets, ...mediaPage.assets];
            hasNextPage = mediaPage.hasNextPage;
            endCursor = mediaPage.endCursor;
        }

        // 2. Filter to supported audio formats
        const audioAssets = allAssets.filter((asset) => {
            const extension = asset.filename.slice(asset.filename.lastIndexOf('.')).toLowerCase();
            return SUPPORTED_EXTENSIONS.includes(extension);
        });

        // 3. Fetch MediaStore album info - Android reads actual ID3 album tags
        let albumsMap: Map<string, { title: string; artist?: string }> = new Map();
        try {
            const mediaAlbums = await MediaLibrary.getAlbumsAsync();
            for (const album of mediaAlbums) {
                albumsMap.set(album.id, { title: album.title });
            }
        } catch (e) {
            console.warn('Failed to fetch MediaLibrary albums:', e);
        }

        let processedCount = 0;
        const totalCount = audioAssets.length;

        for (const asset of audioAssets) {
            // 4. Try reading ID3 tags via the file buffer approach
            let metadata = await extractMetadata(asset.uri);

            // 5. If ID3 failed, parse artist/title from filename
            if (!metadata.title || !metadata.artist) {
                const fromFilename = parseFilenameMetadata(asset.filename);
                if (!metadata.title) metadata.title = fromFilename.title;
                if (!metadata.artist) metadata.artist = fromFilename.artist;
            }

            // 6. Try to get album name from MediaStore album map if ID3 album is missing
            if (!metadata.album) {
                const assetAlbumId = (asset as any).albumId || (asset as any).album?.id;
                if (assetAlbumId && albumsMap.has(assetAlbumId)) {
                    metadata.album = albumsMap.get(assetAlbumId)!.title;
                }
            }

            // 7. Insert into DB
            await insertParsedSong({
                id: asset.id,
                title: metadata.title || (() => {
                    let t = asset.filename;
                    const ext = t.lastIndexOf('.');
                    return ext > -1 ? t.substring(0, ext) : t;
                })(),
                artistName: metadata.artist || 'Unknown Artist',
                albumName: metadata.album || 'Unknown Album',
                genreName: metadata.genre || 'Unknown Genre',
                trackNumber: metadata.trackNumber,
                duration: asset.duration * 1000,
                artwork: metadata.artwork,
                filePath: asset.uri
            });

            processedCount++;
            if (onProgress) {
                onProgress(processedCount, totalCount);
            }
        }

        console.log(`[MusicSync] Synced ${processedCount} songs into internal database.`);
    } catch (e) {
        console.error('Error syncing device songs:', e);
    }
};

/**
 * Returns the fully cached songs from the SQLite database.
 */
export const getCachedSongs = async () => {
    return await getAllSongs();
};
