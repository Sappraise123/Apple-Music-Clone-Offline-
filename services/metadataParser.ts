import * as FileSystem from 'expo-file-system';

export interface ParsedMetadata {
    title?: string;
    artist?: string;
    album?: string;
    genre?: string;
    trackNumber?: number;
    artwork?: string; // local file URI
}

const ARTWORK_CACHE_DIR = `${FileSystem.cacheDirectory}artwork/`;

/**
 * Ensures the artwork cache directory exists.
 */
export const ensureArtworkDir = async () => {
    const info = await FileSystem.getInfoAsync(ARTWORK_CACHE_DIR);
    if (!info.exists) {
        await FileSystem.makeDirectoryAsync(ARTWORK_CACHE_DIR, { intermediates: true });
    }
};

/**
 * Base64 → Uint8Array (React Native safe, no Buffer needed).
 */
const base64ToUint8Array = (base64: string): Uint8Array => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
};

// ─── ID3 Helpers ─────────────────────────────────────────────────────────────

function readSyncSafeInt(b: Uint8Array, o: number): number {
    return ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
}

function readUint32BE(b: Uint8Array, o: number): number {
    return (b[o] << 24 | b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3]) >>> 0;
}

function decodeString(bytes: Uint8Array, start: number, end: number): string {
    const enc = bytes[start];
    const content = bytes.slice(start + 1, end);
    try {
        if (enc === 0 || enc === 3) {
            // Latin-1 / UTF-8
            let str = '';
            for (let i = 0; i < content.length; i++) {
                if (content[i] === 0) break;
                str += String.fromCharCode(content[i]);
            }
            return str.trim();
        } else if (enc === 1 || enc === 2) {
            // UTF-16: skip BOM, read pairs
            let i = (content[0] === 0xff && content[1] === 0xfe) || (content[0] === 0xfe && content[1] === 0xff) ? 2 : 0;
            let str = '';
            while (i + 1 < content.length) {
                const lo = content[i], hi = content[i + 1];
                if (lo === 0 && hi === 0) break;
                str += String.fromCharCode((hi << 8) | lo);
                i += 2;
            }
            return str.trim();
        }
    } catch (_) {}
    return '';
}

interface MetaResult {
    title?: string;
    artist?: string;
    album?: string;
    genre?: string;
    trackNumber?: number;
    pictureData?: { data: number[]; format: string };
}

// ─── ID3v2 Parser ────────────────────────────────────────────────────────────

function parseID3v2(bytes: Uint8Array): MetaResult {
    const result: MetaResult = {};
    if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return result;

    const version = bytes[3];
    const tagSize = readSyncSafeInt(bytes, 6);
    let offset = 10;
    const end = Math.min(offset + tagSize, bytes.length);

    while (offset < end - 10) {
        let frameId: string;
        let frameSize: number;
        let headerSize: number;

        if (version === 2) {
            frameId = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2]);
            frameSize = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
            headerSize = 6;
        } else {
            frameId = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
            frameSize = version === 4 ? readSyncSafeInt(bytes, offset + 4) : readUint32BE(bytes, offset + 4);
            headerSize = 10;
        }

        if (frameSize <= 0 || frameId === '\0\0\0\0') break;

        const fs = offset + headerSize;
        const fe = fs + frameSize;
        if (fe > bytes.length) break;

        if      (frameId === 'TIT2' || frameId === 'TT2') result.title  = decodeString(bytes, fs, fe);
        else if (frameId === 'TPE1' || frameId === 'TP1') result.artist = decodeString(bytes, fs, fe);
        else if (frameId === 'TALB' || frameId === 'TAL') result.album  = decodeString(bytes, fs, fe);
        else if (frameId === 'TCON' || frameId === 'TCO') result.genre  = decodeString(bytes, fs, fe).replace(/^\(\d+\)/, '').trim();
        else if (frameId === 'TRCK' || frameId === 'TRK') result.trackNumber = parseInt(decodeString(bytes, fs, fe).split('/')[0], 10) || 0;
        else if ((frameId === 'APIC' || frameId === 'PIC') && !result.pictureData) {
            try {
                let i = fs;
                const enc = bytes[i++];
                let mime = '';
                while (i < fe && bytes[i] !== 0) mime += String.fromCharCode(bytes[i++]);
                i++; // skip null
                i++; // skip picture type
                // skip description
                if (enc === 1 || enc === 2) {
                    while (i + 1 < fe && !(bytes[i] === 0 && bytes[i + 1] === 0)) i += 2;
                    i += 2;
                } else {
                    while (i < fe && bytes[i] !== 0) i++;
                    i++;
                }
                if (i < fe) {
                    result.pictureData = { data: Array.from(bytes.slice(i, fe)), format: mime || 'image/jpeg' };
                }
            } catch (_) {}
        }
        offset = fe;
    }
    return result;
}

// ─── M4A (MP4 Atom) Parser ───────────────────────────────────────────────────

function parseM4A(bytes: Uint8Array): MetaResult {
    const result: MetaResult = {};
    let offset = 0;

    function findAtom(target: string, end: number): number {
        while (offset < end - 8) {
            const size = readUint32BE(bytes, offset);
            const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
            if (type === target) return size;
            if (size <= 0) break;
            offset += size;
        }
        return -1;
    }

    const moovSize = findAtom('moov', bytes.length);
    if (moovSize === -1) return result;
    const moovEnd = offset + moovSize;
    offset += 8;

    const udtaSize = findAtom('udta', moovEnd);
    if (udtaSize === -1) return result;
    const udtaEnd = offset + udtaSize;
    offset += 8;

    const metaSize = findAtom('meta', udtaEnd);
    if (metaSize === -1) return result;
    const metaEnd = offset + metaSize;
    offset += 12; // meta has a 4-byte version/flags after size/type

    const ilstSize = findAtom('ilst', metaEnd);
    if (ilstSize === -1) return result;
    const ilstEnd = offset + ilstSize;
    offset += 8;

    while (offset < ilstEnd - 8) {
        const atomSize = readUint32BE(bytes, offset);
        const atomType = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
        const dataOffset = offset + 8;
        const dataEnd = offset + atomSize;

        if (atomSize <= 0) break;

        // ilst atoms have a 'data' child atom
        let subOffset = dataOffset;
        let foundData = false;
        while (subOffset < dataEnd - 8) {
            const subSize = readUint32BE(bytes, subOffset);
            const subType = String.fromCharCode(bytes[subOffset + 4], bytes[subOffset + 5], bytes[subOffset + 6], bytes[subOffset + 7]);
            if (subType === 'data') {
                const typeCode = bytes[subOffset + 8] << 16 | bytes[subOffset + 9] << 8 | bytes[subOffset + 10];
                const contentStart = subOffset + 16;
                const contentEnd = subOffset + subSize;

                if (atomType === '\u00A9nam') result.title = String.fromCharCode(...bytes.slice(contentStart, contentEnd)).trim();
                else if (atomType === '\u00A9ART') result.artist = String.fromCharCode(...bytes.slice(contentStart, contentEnd)).trim();
                else if (atomType === '\u00A9alb') result.album = String.fromCharCode(...bytes.slice(contentStart, contentEnd)).trim();
                else if (atomType === '\u00A9gen') result.genre = String.fromCharCode(...bytes.slice(contentStart, contentEnd)).trim();
                else if (atomType === 'trkn') {
                    result.trackNumber = bytes[contentStart + 3];
                }
                else if (atomType === 'covr' && !result.pictureData) {
                    result.pictureData = {
                        data: Array.from(bytes.slice(contentStart, contentEnd)),
                        format: typeCode === 13 ? 'image/jpeg' : 'image/png'
                    };
                }
                foundData = true;
                break;
            }
            subOffset += subSize;
        }
        offset += atomSize;
    }

    return result;
}

// ─── Public API ──────────────────────────────────────────────────────────────

export const extractMetadata = async (fileUri: string, songId?: string): Promise<ParsedMetadata> => {
    try {
        const info = await FileSystem.getInfoAsync(fileUri);
        if (!info.exists || info.isDirectory) return {};

        // Read first 5 MB for modern files (M4A headers can be large)
        const START_BYTES = 5 * 1024 * 1024;
        let startBase64 = '';
        try {
            startBase64 = await FileSystem.readAsStringAsync(fileUri, {
                encoding: FileSystem.EncodingType.Base64,
                length: Math.min(info.size, START_BYTES),
                position: 0,
            });
        } catch (e) {
            // Fallback for URIs that don't support partial reads (read entire file if small)
            if (info.size < 10 * 1024 * 1024) {
                startBase64 = await FileSystem.readAsStringAsync(fileUri, { encoding: FileSystem.EncodingType.Base64 });
            }
        }

        let metadata: ParsedMetadata = {};
        if (startBase64) {
            const bytes = base64ToUint8Array(startBase64);
            let result: MetaResult;

            if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
                result = parseID3v2(bytes);
            } else if (String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp') {
                result = parseM4A(bytes);
            } else {
                result = {};
            }

            // Cache artwork
            let artworkUri: string | undefined;
            if (result.pictureData) {
                try {
                    await ensureArtworkDir();
                    const artworkName = songId ? songId.replace(/[^a-z0-9]/gi, '_') : 'art_' + Date.now();
                    const destPath = `${ARTWORK_CACHE_DIR}${artworkName.toLowerCase()}.jpg`;

                    const arr = result.pictureData.data;
                    let binaryStr = '';
                    for (let k = 0; k < arr.length; k += 8192) {
                        binaryStr += String.fromCharCode(...arr.slice(k, k + 8192));
                    }
                    await FileSystem.writeAsStringAsync(destPath, btoa(binaryStr), {
                        encoding: FileSystem.EncodingType.Base64,
                    });
                    artworkUri = destPath;
                } catch (err) {
                    console.warn('Artwork write failed:', err);
                }
            }

            metadata = {
                title: result.title,
                artist: result.artist,
                album: result.album,
                genre: result.genre,
                trackNumber: result.trackNumber,
                artwork: artworkUri,
            };
        }

        // Final legacy fallback
        if (!metadata.title) {
            const base = fileUri.split('/').pop() || '';
            const fromFilename = parseFilenameMetadata(base);
            metadata.title = metadata.title || fromFilename.title;
            metadata.artist = metadata.artist || fromFilename.artist;
        }

        return metadata;
    } catch (e) {
        console.error('Metadata extraction failed:', e);
        return {};
    }
};

export const parseFilenameMetadata = (filename: string): { title: string; artist?: string } => {
    let base = filename.replace(/\.[^/.]+$/, '');
    const parts = base.split(' - ').map(p => p.trim());
    if (parts.length >= 2) return { artist: parts[0], title: parts[1] };
    base = base.replace(/^\d+[\s.-]+/, '').trim();
    return { title: base };
};
