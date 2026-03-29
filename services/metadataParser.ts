import * as FileSystem from 'expo-file-system';

// We import jsmediatags to parse ID3 metadata
let jsmediatags: any = null;
try {
    jsmediatags = require('jsmediatags');
} catch (e) {
    console.warn('jsmediatags not found', e);
}

export interface ParsedMetadata {
    title?: string;
    artist?: string;
    album?: string;
    genre?: string;
    trackNumber?: number;
    artwork?: string; // base64 data URI
}

/**
 * Reads a local file as a Uint8Array via base64, then feeds it to jsmediatags
 * using a custom NodeBuffer reader. This is the only reliable way to parse
 * ID3 tags from Android content:// (or file://) URIs in React Native.
 */
export const extractMetadata = async (fileUri: string): Promise<ParsedMetadata> => {
    if (!jsmediatags) return {};

    try {
        // Read the first 512KB of the file as base64 — enough for ID3 tags
        // Reading the whole file is slow so we cap it. ID3v2 tags are at the start.
        const MAX_BYTES = 512 * 1024; // 512 KB

        // Use FileSystem to read the file as base64
        let base64Data: string;
        try {
            const info = await FileSystem.getInfoAsync(fileUri);
            if (!info.exists) return {};

            base64Data = await FileSystem.readAsStringAsync(fileUri, {
                encoding: FileSystem.EncodingType.Base64,
                length: MAX_BYTES,
                position: 0,
            });
        } catch (e) {
            // Some URIs (content://) can't be read directly — skip
            return {};
        }

        // Decode base64 to a Uint8Array
        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        return new Promise<ParsedMetadata>((resolve) => {
            // jsmediatags supports a custom reader with `type: 'NodeBuffer'`
            jsmediatags.read(bytes.buffer, {
                onSuccess: (tag: any) => {
                    const tags = tag.tags ?? {};
                    let artworkDataUri = '';

                    // Encode album artwork to base64 data URI
                    // Buffer is not available in React Native — use btoa() + charCodeAt instead
                    if (tags.picture) {
                        try {
                            const { data, format } = tags.picture;
                            // data is a plain byte array (number[]) from jsmediatags
                            let binaryStr = '';
                            const chunkSize = 8192; // process in chunks to avoid stack overflow
                            for (let i = 0; i < data.length; i += chunkSize) {
                                const chunk = data.slice(i, i + chunkSize);
                                binaryStr += String.fromCharCode(...chunk);
                            }
                            artworkDataUri = `data:${format};base64,${btoa(binaryStr)}`;
                        } catch {
                            // Artwork encoding failed - skip
                        }
                    }

                    // Parse track number (often "4/12" format)
                    let trackNum = 0;
                    if (tags.track) {
                        const split = String(tags.track).split('/');
                        trackNum = parseInt(split[0], 10) || 0;
                    }

                    resolve({
                        title: tags.title || undefined,
                        artist: tags.artist || undefined,
                        album: tags.album || undefined,
                        genre: tags.genre || undefined,
                        trackNumber: trackNum,
                        artwork: artworkDataUri || undefined,
                    });
                },
                onError: () => {
                    resolve({});
                },
            });
        });
    } catch (e) {
        return {};
    }
};

/**
 * Derive a best-guess title and artist from a filename.
 * Handles patterns like: "Artist - Title.mp3" or "01. Title.mp3".
 */
export const parseFilenameMetadata = (filename: string): { title: string; artist?: string } => {
    // Strip extension
    let base = filename;
    const dotIndex = base.lastIndexOf('.');
    if (dotIndex > -1) base = base.substring(0, dotIndex);

    // Strip leading track numbers like "01 " or "01. "
    base = base.replace(/^\d+[\s.-]+/, '').trim();

    // Check for "Artist - Title" pattern
    const dashParts = base.split(' - ');
    if (dashParts.length >= 2) {
        return {
            artist: dashParts[0].trim(),
            title: dashParts.slice(1).join(' - ').trim(),
        };
    }

    return { title: base };
};
