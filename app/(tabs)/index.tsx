import { Text, Image, View, StyleSheet, Platform, Pressable, FlatList, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useState, useMemo, useEffect } from 'react';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';

import ParallaxScrollView from '@/components/ParallaxScrollView';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useAudioLibrary, useAudioStatus, useAudioControls } from '@/contexts/AudioContext';
import { MusicVisualizer } from '@/components/MusicVisualizer';
import { useColorScheme } from '@/hooks/useColorScheme';
import { TopBarOverlay } from '@/components/Overlay/TopBarOverlay';
import { SectionHeader } from '@/components/SectionHeader';
import { ArtistCard } from '@/components/ArtistCard';
import { AlbumCard } from '@/components/AlbumCard';
import { CategoryCard } from '@/components/CategoryCard';

interface Song {
  id: number | string;
  title: string;
  artist?: string;
  artwork?: string;
}

// Genre background colors for visual variety
const GENRE_COLORS = ['#f83046', '#6b8ce9', '#e46689', '#8e75d8', '#dd4a82', '#3cbb7d', '#ddb71e', '#29a5c9', '#db6646', '#34b799'];

export default function HomeScreen() {
  const router = useRouter();
  const { librarySongs, artists, albums, genres: dbGenres, loadDeviceSongs } = useAudioLibrary();
  const { currentSong, isPlaying } = useAudioStatus();
  const { playSound } = useAudioControls();
  const colorScheme = useColorScheme();

  useEffect(() => {
    // Sync library on mount, but don't force a full DB wipe every time
    loadDeviceSongs();
  }, []);

  // Format albums from db for the AlbumCard (needs a songData for playback)
  const formattedAlbums = useMemo(() => {
    return albums.map(album => ({
      ...album,
      imageUrl: album.imageUrl || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?ixlib=rb-4.0.3&auto=format&fit=crop&w=256&q=80',
      songData: librarySongs.find(s => s.artist === album.artist) || librarySongs[0]
    })).filter(a => !!a.songData);
  }, [albums, librarySongs]);

  const handlePlayFirst = () => {
    if (librarySongs.length > 0) playSound(librarySongs[0]);
  };

  const handleShuffle = () => {
    if (librarySongs.length > 0) {
      const randomSong = librarySongs[Math.floor(Math.random() * librarySongs.length)];
      playSound(randomSong);
    }
  };

  const renderSongItem = ({ item }: { item: Song }) => (
    <Pressable
      onPress={() => {
        playSound(item as any);
      }}
      style={styles.songItem}
    >
      <View style={styles.artworkContainer}>
        <Image
          source={{ uri: item.artwork || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?ixlib=rb-4.0.3&auto=format&fit=crop&w=100&q=80' }}
          style={styles.songArtwork}
        />
        {item.id === currentSong?.id && (
          <MusicVisualizer isPlaying={isPlaying} />
        )}
      </View>

      <ThemedView
        style={[
          styles.songInfoContainer,
          { borderBottomColor: colorScheme === 'light' ? '#ababab' : '#535353' },
        ]}
      >
        <ThemedView style={styles.songInfo}>
          <ThemedText type="defaultSemiBold" numberOfLines={1} style={styles.songTitle}>
            {item.title}
          </ThemedText>
          <ThemedView style={styles.artistRow}>
            {item.id === currentSong?.id && (
              <Ionicons name="musical-note" size={12} color="#FA2D48" />
            )}
            <ThemedText type="subtitle" numberOfLines={1} style={styles.songArtist}>
              {item.artist || 'Unknown Artist'}
            </ThemedText>
          </ThemedView>
        </ThemedView>
        <Pressable style={styles.moreButton}>
          <MaterialIcons name="more-horiz" size={20} color={colorScheme === 'light' ? '#222222' : '#ffffff'} />
        </Pressable>
      </ThemedView>
    </Pressable>
  );

  return (
    <ThemedView style={styles.container}>
      <ParallaxScrollView
        headerBackgroundColor={{ light: '#f57a8a', dark: '#FA2D48' }}
        headerImage={
          <ThemedView style={{
            flex: 1, width: '100%', height: '100%', position: 'absolute', top: 0, left: 0,
            alignItems: 'center',

          }}>
            <Image
              source={{
                uri: 'https://9to5mac.com/wp-content/uploads/sites/6/2021/08/apple-music-logo-2021-9to5mac.jpg?quality=82&strip=all&w=1024'
              }}
              style={{
                position: 'absolute',
                width: '100%',
                height: '100%'
              }}
            />
            <Text style={{
              fontSize: 18,
              letterSpacing: -0.5,
              alignSelf: 'center',
              position: 'absolute',
              top: 80,
              color: '#fff',
              fontWeight: '600'
            }}>
              Apple Music Offline
            </Text>

            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
              <View style={styles.headerButtons}>
                <Pressable
                  style={styles.headerButton}
                  onPress={handlePlayFirst}
                >
                  <Ionicons name="play" size={24} color="#fff" />
                  <Text style={styles.headerButtonText}>Play</Text>
                </Pressable>
                <Pressable
                  style={styles.headerButton}
                  onPress={handleShuffle}
                >
                  <Ionicons name="shuffle" size={24} color="#fff" />
                  <Text style={styles.headerButtonText}>Shuffle</Text>
                </Pressable>
              </View>

            </View>

          </ThemedView>
        }
        contentContainerStyle={styles.scrollView}
      >
        <View style={styles.contentContainer}>
          {/* Artists Section */}
          <SectionHeader title="Top Artists" onPress={() => { }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            {artists.map((artist) => (
              <ArtistCard
                key={artist.id}
                name={artist.name}
                imageUrl={artist.imageUrl}
                onPress={() => { }}
              />
            ))}
          </ScrollView>

          {/* Albums Section */}
          <SectionHeader title="Trending Albums" onPress={() => { }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            {formattedAlbums.map((album) => (
              <AlbumCard
                key={album.id}
                title={album.title}
                artist={album.artist}
                imageUrl={album.imageUrl}
                onPress={() => album.songData && playSound(album.songData)}
              />
            ))}
          </ScrollView>

          {/* Genres Section - driven by actual genres in device music */}
          <SectionHeader title="Browse by Genre" onPress={() => router.push('/search')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            {dbGenres.map((genre, index) => (
              <View key={genre.id ?? index} style={{ width: 160, marginRight: 12 }}>
                <CategoryCard
                  title={genre.name || genre.title || 'Unknown'}
                  backgroundColor={GENRE_COLORS[index % GENRE_COLORS.length]}
                  imageUrl={genre.imageUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?ixlib=rb-4.0.3&auto=format&fit=crop&w=256&q=80'}
                />
              </View>
            ))}
          </ScrollView>

          {/* Tracks Section */}
          <SectionHeader title="Top Tracks" onPress={() => { }} />
          <View style={styles.tracksContainer}>
            {librarySongs.map((song) => (
              <View key={song.id}>
                {renderSongItem({ item: song as any })}
              </View>
            ))}
          </View>
        </View>
      </ParallaxScrollView>
      <TopBarOverlay />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    paddingBottom: 100,
  },
  contentContainer: {
    paddingBottom: 20,
  },
  horizontalList: {
    paddingHorizontal: 16,
  },
  tracksContainer: {
    marginTop: 8,
  },
  headerButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    position: 'absolute',
    bottom: 30,
    marginHorizontal: 20,
  },
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 8,
    flex: 1,
    justifyContent: 'center',
  },
  headerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  songItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 12,
    paddingLeft: 16
  },
  artworkContainer: {
    position: 'relative',
    width: 50,
    height: 50,
  },
  songArtwork: {
    width: '100%',
    height: '100%',
    borderRadius: 4,
  },
  songInfoContainer: {
    flex: 1,
    gap: 4,
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 14,
    paddingRight: 14
  },
  songInfo: {
    flex: 1,
    gap: 4,
    backgroundColor: 'transparent'
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'transparent'
  },
  songTitle: {
    fontSize: 15,
    fontWeight: '400',
  },
  songArtist: {
    fontSize: 14,
    fontWeight: '400',
    opacity: 0.6,
    marginTop: -4
  },
  moreButton: {
    padding: 8,
  },
});
