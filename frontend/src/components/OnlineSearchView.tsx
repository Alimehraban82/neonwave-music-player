import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Download, Globe, Loader2, Music, Play, Search } from 'lucide-react';
import { DownloadTask, Language, OnlineTrack } from '../types/music';
import { translations } from '../i18n/translations';

interface OnlineSearchViewProps {
  lang: Language;
  results: OnlineTrack[];
  isSearching: boolean;
  hasSearched: boolean;
  searchError: string | null;
  downloads: Record<string, DownloadTask>;
  onSearch: (query: string, includeFallback: boolean) => void;
  onStream: (track: OnlineTrack, allResults: OnlineTrack[]) => void;
  onDownload: (track: OnlineTrack) => void;
}

export const OnlineSearchView: React.FC<OnlineSearchViewProps> = ({
  lang,
  results,
  isSearching,
  hasSearched,
  searchError,
  downloads,
  onSearch,
  onStream,
  onDownload,
}) => {
  const t = translations[lang];
  const [query, setQuery] = useState('');
  const [includeFallback, setIncludeFallback] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim() && !isSearching) {
      onSearch(query.trim(), includeFallback);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Box */}
      <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-4 space-y-3">
        <p className="text-xs text-zinc-400">{t.onlineIntro}</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchOnlinePlaceholder}
              className="w-full bg-white/5 border border-white/10 focus:border-[#00f5d4]/60 rounded-xl ps-10 pe-4 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none transition"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#00f5d4] to-[#9b5de5] text-zinc-950 font-semibold text-sm hover:opacity-90 transition flex items-center justify-center gap-2 shadow-neon-cyan disabled:opacity-60"
          >
            {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
            {t.searchBtn}
          </button>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeFallback}
            onChange={(e) => setIncludeFallback(e.target.checked)}
            className="accent-[#00f5d4] rounded"
          />
          {t.includeFallback}
        </label>
      </form>

      {/* Error Banner */}
      {searchError && (
        <div className="glass-panel rounded-2xl p-4 border-rose-500/40 bg-rose-500/10 flex items-center gap-3 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Skeleton Loaders */}
      {isSearching && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="glass-card rounded-2xl p-3.5 flex gap-3.5 animate-pulse">
              <div className="w-20 h-20 rounded-xl bg-white/10 shrink-0" />
              <div className="flex-1 space-y-2.5 py-1">
                <div className="h-3.5 bg-white/10 rounded w-3/4" />
                <div className="h-3 bg-white/5 rounded w-1/2" />
                <div className="h-7 bg-white/10 rounded w-full mt-2" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Results */}
      {!isSearching && hasSearched && !searchError && results.length === 0 && (
        <div className="text-center py-12 text-sm text-zinc-400">{t.noOnlineResults}</div>
      )}

      {!isSearching && results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {results.map((track, idx) => {
            const dl = downloads[track.id];
            return (
              <motion.div
                key={track.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.25) }}
                className="glass-card rounded-2xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="flex gap-3.5">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-zinc-900 shrink-0 flex items-center justify-center">
                    {track.cover_url ? (
                      <img src={track.cover_url} alt={track.title} className="w-full h-full object-cover" />
                    ) : (
                      <Music className="w-7 h-7 text-zinc-500" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-white truncate">{track.title}</h3>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{track.artist}</p>
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-[#9b5de5]/20 text-[#c79bff] text-[10px] font-medium">
                        {track.provider}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#00f5d4]/15 text-[#00f5d4] text-[10px] font-medium">
                        {track.quality}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Download Progress */}
                {dl && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-zinc-300">
                      <span>
                        {dl.status === 'downloading' && t.downloading}
                        {dl.status === 'tagging' && t.tagging}
                        {dl.status === 'completed' && t.downloaded}
                        {dl.status === 'error' && `${t.downloadError}: ${dl.error || ''}`}
                      </span>
                      <span>{Math.round(dl.progress)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#00f5d4] to-[#9b5de5] transition-all duration-200"
                        style={{ width: `${dl.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onStream(track, results)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#00f5d4]/15 hover:bg-[#00f5d4]/25 border border-[#00f5d4]/30 text-[#00f5d4] text-xs font-semibold transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {t.stream}
                  </button>
                  <button
                    onClick={() => onDownload(track)}
                    disabled={dl?.status === 'downloading' || dl?.status === 'tagging'}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 text-xs font-semibold transition disabled:opacity-60"
                  >
                    {dl?.status === 'completed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#00f5d4]" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-[#9b5de5]" />
                    )}
                    {dl?.status === 'completed' ? t.downloaded : t.download}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
