import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api/client';
import { EqualizerView } from './components/EqualizerView';
import { LocalLibraryView } from './components/LocalLibraryView';
import { MiniPlayer } from './components/MiniPlayer';
import { OnlineSearchView } from './components/OnlineSearchView';
import { PlayerBar } from './components/PlayerBar';
import { PlaylistsView } from './components/PlaylistsView';
import { RightPanel } from './components/RightPanel';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import {
  AppSettings,
  DownloadTask,
  FolderItem,
  Language,
  LocalTrack,
  NavTab,
  OnlineTrack,
  PlayableTrack,
  PlaylistItem,
  RepeatMode,
  SortField,
  ViewMode,
  VisualizerMode,
} from './types/music';
import { audioEngine, EQ_PRESETS } from './utils/audioEngine';

declare global {
  interface Window {
    pywebview?: {
      api?: {
        set_mini_mode?: (enabled: boolean) => void;
      };
    };
  }
}

function localToPlayable(t: LocalTrack): PlayableTrack {
  return {
    uid: `local_${t.id}`,
    id: t.id,
    title: t.title,
    artist: t.artist,
    album: t.album,
    duration: t.duration,
    cover_url: t.cover_url,
    stream_url: api.buildLocalStreamUrl(t.id),
    is_online: false,
    is_favorite: t.is_favorite,
    format: t.format,
    lyrics: t.lyrics,
  };
}

function onlineToPlayable(t: OnlineTrack): PlayableTrack {
  return {
    uid: `online_${t.id}`,
    title: t.title,
    artist: t.artist,
    album: t.album || t.provider,
    duration: t.duration || 0,
    cover_url: t.cover_url,
    stream_url: api.buildProxyStreamUrl(t.stream_url, t.is_ytdlp),
    is_online: true,
    quality: t.quality,
    provider: t.provider,
  };
}

export function App() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [lang, setLang] = useState<Language>('fa');
  const [activeTab, setActiveTab] = useState<NavTab>('library');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [miniMode, setMiniMode] = useState(false);

  // Library state
  const [localTracks, setLocalTracks] = useState<LocalTrack[]>([]);
  const [favorites, setFavorites] = useState<LocalTrack[]>([]);
  const [loadingLocal, setLoadingLocal] = useState(true);
  const [localQuery, setLocalQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('added_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [isScanning, setIsScanning] = useState(false);

  // Online state
  const [onlineResults, setOnlineResults] = useState<OnlineTrack[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [hasSearchedOnline, setHasSearchedOnline] = useState(false);
  const [onlineSearchError, setOnlineSearchError] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<Record<string, DownloadTask>>({});

  // Audio & Queue state
  const [queue, setQueue] = useState<PlayableTrack[]>([]);
  const [currentTrack, setCurrentTrack] = useState<PlayableTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);

  // Settings & EQ
  const [settings, setSettings] = useState<AppSettings>({
    download_dir: '',
    language: 'fa',
    visualizer_enabled: true,
    visualizer_mode: 'bars',
    eq_preset: 'flat',
    eq_bands: [...EQ_PRESETS.flat],
  });

  // Sync RTL/LTR
  useEffect(() => {
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  const loadLibrary = useCallback(async () => {
    setLoadingLocal(true);
    try {
      const [tracksData, favData, foldersData, playlistsData] = await Promise.all([
        api.getTracks(localQuery, sortField, sortOrder),
        api.getFavorites(),
        api.getFolders(),
        api.getPlaylists(),
      ]);
      setLocalTracks(tracksData);
      setFavorites(favData);
      setFolders(foldersData);
      setPlaylists(playlistsData);
    } finally {
      setLoadingLocal(false);
    }
  }, [localQuery, sortField, sortOrder]);

  useEffect(() => {
    api.getSettings().then((s) => {
      setSettings(s);
      setLang(s.language);
      audioEngine.setBands(s.eq_bands);
    });
  }, []);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  // Playback core
  const playTrackItem = useCallback((item: PlayableTrack) => {
    const audio = audioRef.current;
    if (!audio) return;
    audioEngine.init(audio);
    audioEngine.resume();
    setCurrentTrack(item);
    audio.src = item.stream_url;
    audio.playbackRate = playbackRate;
    audio.volume = isMuted ? 0 : volume;
    void audio.play();
    setIsPlaying(true);
  }, [isMuted, playbackRate, volume]);

  const handlePlayLocal = (track: LocalTrack, list: LocalTrack[]) => {
    const playableList = list.map(localToPlayable);
    setQueue(playableList);
    playTrackItem(localToPlayable(track));
  };

  const handleStreamOnline = (track: OnlineTrack, list: OnlineTrack[]) => {
    const playableList = list.map(onlineToPlayable);
    setQueue(playableList);
    playTrackItem(onlineToPlayable(track));
  };

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    audioEngine.init(audio);
    if (audio.paused) {
      audioEngine.resume();
      void audio.play();
      setIsPlaying(true);
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const handleNext = useCallback(() => {
    if (queue.length === 0) return;
    if (shuffle) {
      const rand = queue[Math.floor(Math.random() * queue.length)];
      playTrackItem(rand);
      return;
    }
    const idx = queue.findIndex((q) => q.uid === currentTrack?.uid);
    const nextIdx = idx + 1;
    if (nextIdx < queue.length) {
      playTrackItem(queue[nextIdx]);
    } else if (repeatMode === 'all') {
      playTrackItem(queue[0]);
    } else {
      setIsPlaying(false);
    }
  }, [queue, shuffle, currentTrack, repeatMode, playTrackItem]);

  const handlePrev = useCallback(() => {
    if (queue.length === 0) return;
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const idx = queue.findIndex((q) => q.uid === currentTrack?.uid);
    const prevIdx = idx - 1 >= 0 ? idx - 1 : queue.length - 1;
    playTrackItem(queue[prevIdx]);
  }, [queue, currentTrack, playTrackItem]);

  // Audio events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        void audio.play();
      } else {
        handleNext();
      }
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnded);
    };
  }, [handleNext, repeatMode]);

  // Volume & speed sync
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Sleep timer
  useEffect(() => {
    if (!sleepTimerMinutes) return;
    const timer = setTimeout(() => {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      setSleepTimerMinutes(null);
    }, sleepTimerMinutes * 60 * 1000);
    return () => clearTimeout(timer);
  }, [sleepTimerMinutes]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight' && audioRef.current) {
        audioRef.current.currentTime = Math.min(
          audioRef.current.duration || 0,
          audioRef.current.currentTime + 5
        );
      } else if (e.code === 'ArrowLeft' && audioRef.current) {
        audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 5);
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay]);

  // Online search & download
  const handleOnlineSearch = async (q: string, fallback: boolean) => {
    setIsSearchingOnline(true);
    setHasSearchedOnline(true);
    setOnlineSearchError(null);
    try {
      const res = await api.searchOnline(q, fallback);
      setOnlineResults(res);
    } catch (err) {
      setOnlineResults([]);
      setOnlineSearchError(err instanceof Error ? err.message : 'Search failed or timed out');
    } finally {
      setIsSearchingOnline(false);
    }
  };

  const handleDownloadOnline = async (track: OnlineTrack) => {
    const task = await api.startDownload(track);
    setDownloads((prev) => ({ ...prev, [track.id]: task }));

    const interval = setInterval(async () => {
      try {
        const status = await api.getDownloadStatus(task.task_id);
        setDownloads((prev) => ({ ...prev, [track.id]: status }));
        if (status.status === 'completed' || status.status === 'error') {
          clearInterval(interval);
          if (status.status === 'completed') {
            void loadLibrary();
          }
        }
      } catch {
        clearInterval(interval);
      }
    }, 700);
  };

  // EQ & Settings handlers
  const handleChangeBand = (idx: number, val: number) => {
    const next = [...settings.eq_bands];
    next[idx] = val;
    audioEngine.setBands(next);
    setSettings((prev) => ({ ...prev, eq_bands: next, eq_preset: 'custom' }));
    void api.updateSettings({ eq_bands: next, eq_preset: 'custom' });
  };

  const handleSelectPreset = (preset: string) => {
    const bands = [...(EQ_PRESETS[preset] || EQ_PRESETS.flat)];
    audioEngine.setBands(bands);
    setSettings((prev) => ({ ...prev, eq_preset: preset, eq_bands: bands }));
    void api.updateSettings({ eq_preset: preset, eq_bands: bands });
  };

  const handleToggleMini = (enabled: boolean) => {
    setMiniMode(enabled);
    window.pywebview?.api?.set_mini_mode?.(enabled);
  };

  return (
    <>
      <audio ref={audioRef} crossOrigin="anonymous" preload="auto" />

      {miniMode ? (
        <MiniPlayer
          lang={lang}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          onNext={handleNext}
          onPrev={handlePrev}
          onExpand={() => handleToggleMini(false)}
        />
      ) : (
        <div className="h-screen w-screen p-3 flex flex-col gap-3 overflow-hidden">
          <div className="flex-1 flex gap-3 min-h-0">
            <Sidebar
              lang={lang}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              onToggleLanguage={() => {
                const next = lang === 'fa' ? 'en' : 'fa';
                setLang(next);
                void api.updateSettings({ language: next });
              }}
              folders={folders}
              onRescan={async () => {
                setIsScanning(true);
                await api.rescanFolders();
                await loadLibrary();
                setIsScanning(false);
              }}
              isScanning={isScanning}
              onEnterMiniMode={() => handleToggleMini(true)}
            />

            <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0">
              <TopBar
                lang={lang}
                activeTab={activeTab}
                localQuery={localQuery}
                onLocalQueryChange={setLocalQuery}
                sortField={sortField}
                onSortFieldChange={setSortField}
                sortOrder={sortOrder}
                onToggleSortOrder={() => setSortOrder((p) => (p === 'asc' ? 'desc' : 'asc'))}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                playbackRate={playbackRate}
                onPlaybackRateChange={setPlaybackRate}
                sleepTimerMinutes={sleepTimerMinutes}
                onSleepTimerChange={setSleepTimerMinutes}
                rightPanelOpen={rightPanelOpen}
                onToggleRightPanel={() => setRightPanelOpen((p) => !p)}
              />

              <main className="flex-1 glass-panel rounded-2xl p-5 overflow-y-auto min-h-0">
                {activeTab === 'library' && (
                  <LocalLibraryView
                    lang={lang}
                    tracks={localTracks}
                    loading={loadingLocal}
                    viewMode={viewMode}
                    currentTrackUid={currentTrack?.uid ?? null}
                    playlists={playlists}
                    onPlayTrack={handlePlayLocal}
                    onToggleFavorite={async (tid) => {
                      await api.toggleFavorite(tid);
                      void loadLibrary();
                    }}
                    onAddToQueue={(t) => setQueue((prev) => [...prev, localToPlayable(t)])}
                    onAddToPlaylist={async (pid, tid) => {
                      await api.addTrackToPlaylist(pid, tid);
                      void loadLibrary();
                    }}
                  />
                )}

                {activeTab === 'online' && (
                  <OnlineSearchView
                    lang={lang}
                    results={onlineResults}
                    isSearching={isSearchingOnline}
                    hasSearched={hasSearchedOnline}
                    searchError={onlineSearchError}
                    downloads={downloads}
                    onSearch={handleOnlineSearch}
                    onStream={handleStreamOnline}
                    onDownload={handleDownloadOnline}
                  />
                )}

                {activeTab === 'playlists' && (
                  <PlaylistsView
                    lang={lang}
                    playlists={playlists}
                    onCreatePlaylist={async (name) => {
                      await api.createPlaylist(name);
                      void loadLibrary();
                    }}
                    onDeletePlaylist={async (id) => {
                      await api.deletePlaylist(id);
                      void loadLibrary();
                    }}
                    onAddTrackToPlaylist={async (pid, tid) => {
                      await api.addTrackToPlaylist(pid, tid);
                      void loadLibrary();
                    }}
                    onPlayTrack={handlePlayLocal}
                  />
                )}

                {activeTab === 'favorites' && (
                  <LocalLibraryView
                    lang={lang}
                    tracks={favorites}
                    loading={loadingLocal}
                    viewMode={viewMode}
                    currentTrackUid={currentTrack?.uid ?? null}
                    playlists={playlists}
                    onPlayTrack={handlePlayLocal}
                    onToggleFavorite={async (tid) => {
                      await api.toggleFavorite(tid);
                      void loadLibrary();
                    }}
                    onAddToQueue={(t) => setQueue((prev) => [...prev, localToPlayable(t)])}
                    onAddToPlaylist={async (pid, tid) => {
                      await api.addTrackToPlaylist(pid, tid);
                      void loadLibrary();
                    }}
                  />
                )}

                {activeTab === 'equalizer' && (
                  <EqualizerView
                    lang={lang}
                    eqBands={settings.eq_bands}
                    eqPreset={settings.eq_preset}
                    onChangeBand={handleChangeBand}
                    onSelectPreset={handleSelectPreset}
                    visualizerEnabled={settings.visualizer_enabled}
                    visualizerMode={settings.visualizer_mode}
                    onToggleVisualizer={(enabled) => {
                      setSettings((p) => ({ ...p, visualizer_enabled: enabled }));
                      void api.updateSettings({ visualizer_enabled: enabled });
                    }}
                    onChangeVisualizerMode={(mode: VisualizerMode) => {
                      setSettings((p) => ({ ...p, visualizer_mode: mode }));
                      void api.updateSettings({ visualizer_mode: mode });
                    }}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsView
                    lang={lang}
                    settings={settings}
                    folders={folders}
                    onAddFolder={async (path) => {
                      await api.addFolder(path);
                      await loadLibrary();
                    }}
                    onDeleteFolder={async (id) => {
                      await api.deleteFolder(id);
                      await loadLibrary();
                    }}
                    onRescan={async () => {
                      await api.rescanFolders();
                      await loadLibrary();
                    }}
                    onUpdateSettings={async (updates) => {
                      const updated = await api.updateSettings(updates);
                      setSettings(updated);
                    }}
                  />
                )}
              </main>
            </div>

            {rightPanelOpen && (
              <RightPanel
                lang={lang}
                queue={queue}
                currentTrack={currentTrack}
                onPlayFromQueue={playTrackItem}
                onRemoveFromQueue={(uid) =>
                  setQueue((prev) => prev.filter((item) => item.uid !== uid))
                }
              />
            )}
          </div>

          <PlayerBar
            lang={lang}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            isMuted={isMuted}
            shuffle={shuffle}
            repeatMode={repeatMode}
            visualizerEnabled={settings.visualizer_enabled}
            visualizerMode={settings.visualizer_mode}
            onTogglePlay={handleTogglePlay}
            onNext={handleNext}
            onPrev={handlePrev}
            onSeek={(val) => {
              if (audioRef.current) {
                audioRef.current.currentTime = val;
                setCurrentTime(val);
              }
            }}
            onVolumeChange={(v) => {
              setIsMuted(false);
              setVolume(v);
            }}
            onToggleMute={() => setIsMuted((m) => !m)}
            onToggleShuffle={() => setShuffle((s) => !s)}
            onCycleRepeat={() =>
              setRepeatMode((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
            }
          />
        </div>
      )}
    </>
  );
}

export default App;
