import * as MediaLibrary from 'expo-media-library';
import { extractMetadata, parseFilenameMetadata, ensureArtworkDir } from './metadataParser';
import { insertParsedSongsBatch, getAllSongs, getExistingSongIds, SongInsertData } from '../database/queries';
import { initDB } from '../database/db';
import { Platform } from 'react-native';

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
const BATCH_SIZE = 20; // Insert 20 songs at a time
const CONCURRENCY_LIMIT = 5; // Process 5 songs in parallel for metadata extraction

/**
 * Sweeps the entire device storage for audio files, extracts their metadata,
 * and inserts them into the local SQLite database.
 */
export const syncDeviceSongs = async (onProgress?: (count: number, total: number) => void) => {
    try {
        await initDB();
        await ensureArtworkDir();

        const permission = await MediaLibrary.requestPermissionsAsync();
        if (permission.status !== 'granted') {
            throw new Error('Media Library permission denied');
        }

        // 1. Fetch all audio assets from device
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

        // 3. Fetch existing song IDs and identify those needing "refurbishment"
        const existingSongs = await getAllSongs();
        const existingIds = new Set(existingSongs.map(s => s.id));
        
        // Songs with missing info or old base64 artwork that need a deep re-scan
        const songsToRefurbish = existingSongs.filter(s => 
            !s.artwork || 
            s.artist === 'Unknown Artist' || 
            s.album === 'Unknown Album' ||
            s.title === 'Unknown Title' ||
            s.artwork.startsWith('data:') // Move old base64 artwork to files
        );

        const assetsToProcess = [
            ...audioAssets.filter(asset => !existingIds.has(asset.id)),
            ...audioAssets.filter(asset => songsToRefurbish.some(s => s.id === asset.id))
        ];

        // Deduplicate assets to process
        const uniqueAssetsToProcess = Array.from(new Map(assetsToProcess.map(a => [a.id, a])).values());

        if (uniqueAssetsToProcess.length === 0) {
            console.log('[MusicSync] No new or incomplete songs found.');
            if (onProgress) onProgress(audioAssets.length, audioAssets.length);
            return;
        }

        // 4. Fetch MediaStore album info for backup
        let albumsMap: Map<string, { title: string; artist?: string }> = new Map();
        try {
            const mediaAlbums = await MediaLibrary.getAlbumsAsync();
            for (const album of mediaAlbums) {
                albumsMap.set(album.id, { title: album.title });
            }
        } catch (e) {
            console.warn('Failed to fetch MediaLibrary albums:', e);
        }

        let processedCount = audioAssets.length - uniqueAssetsToProcess.length;
        const totalCount = audioAssets.length;

        // Cache for folder-based metadata hints
        const folderMetadataCache = new Map<string, { artist?: string; album?: string }>();

        // 5. Process assets in chunks to extraction metadata in parallel
        for (let i = 0; i < uniqueAssetsToProcess.length; i += BATCH_SIZE) {
            const chunk = uniqueAssetsToProcess.slice(i, i + BATCH_SIZE);
            const parsedSongs: SongInsertData[] = [];

            // Process within chunk with a concurrency limit
            for (let j = 0; j < chunk.length; j += CONCURRENCY_LIMIT) {
                const subChunk = chunk.slice(j, j + CONCURRENCY_LIMIT);
                
                const results = await Promise.all(subChunk.map(async (asset) => {
                    try {
                        // 0. Get deep info about the asset (contains albumId on Android)
                        const assetInfo = await MediaLibrary.getAssetInfoAsync(asset.id);
                        const albumId = (assetInfo as any).albumId || (asset as any).albumId;

                        // Determine folder path for hints (if file URI)
                        let folderPath = '';
                        if (asset.uri.startsWith('file://')) {
                            folderPath = asset.uri.substring(0, asset.uri.lastIndexOf('/'));
                        }

                        // 1. Try reading embedded tags (MP3 or M4A)
                        let metadata = await extractMetadata(asset.uri, asset.id);

                        // 2. Fallback for Artwork (Android MediaStore)
                        if (!metadata.artwork && Platform.OS === 'android' && albumId) {
                            // Android can often serve album art from this internal URI
                            metadata.artwork = `content://media/external/audio/albums/${albumId}/albumart`;
                        }

                        // 3. Fallback to folder-based cache
                        if (folderPath && folderMetadataCache.has(folderPath)) {
                            const cached = folderMetadataCache.get(folderPath)!;
                            if (!metadata.artist) metadata.artist = cached.artist;
                            if (!metadata.album) metadata.album = cached.album;
                        }

                        // 4. Fallback to filename parsing
                        if (!metadata.title || !metadata.artist) {
                            const fromFilename = parseFilenameMetadata(asset.filename);
                            if (!metadata.title) metadata.title = fromFilename.title;
                            if (!metadata.artist) metadata.artist = fromFilename.artist;
                        }

                        // Update folder cache if we found good metadata
                        if (folderPath && (metadata.artist || metadata.album)) {
                            const current = folderMetadataCache.get(folderPath) || {};
                            folderMetadataCache.set(folderPath, {
                                artist: metadata.artist || current.artist,
                                album: metadata.album || current.album,
                            });
                        }

                        return {
                            id: asset.id,
                            title: metadata.title || asset.filename.replace(/\.[^/.]+$/, ""),
                            artistName: metadata.artist || 'Unknown Artist',
                            albumName: metadata.album || 'Unknown Album',
                            genreName: metadata.genre || 'Unknown Genre',
                            trackNumber: metadata.trackNumber,
                            duration: asset.duration * 1000,
                            artwork: metadata.artwork,
                            filePath: asset.uri
                        } as SongInsertData;
                    } catch (err) {
                        console.error(`Failed to process ${asset.filename}:`, err);
                        return null;
                    }
                }));

                parsedSongs.push(...results.filter((s): s is SongInsertData => s !== null));
                
                processedCount += subChunk.length;
                if (onProgress) {
                    onProgress(processedCount, totalCount);
                }
            }

            // 6. Batch insert the chunk into DB
            await insertParsedSongsBatch(parsedSongs);
        }

        console.log(`[MusicSync] Completed. Processed ${uniqueAssetsToProcess.length} songs.`);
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
