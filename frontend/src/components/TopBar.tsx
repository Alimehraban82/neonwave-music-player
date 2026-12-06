import React from 'react';
import {
  ArrowUpDown,
  Clock,
  Gauge,
  LayoutGrid,
  List,
  PanelRightClose,
  PanelRightOpen,
  Search,
} from 'lucide-react';
import { Language, NavTab, SortField, ViewMode } from '../types/music';
import { translations } from '../i18n/translations';

interface TopBarProps {
  lang: Language;
  activeTab: NavTab;
  localQuery: string;
  onLocalQueryChange: (q: string) => void;
  sortField: SortField;
  onSortFieldChange: (s: SortField) => void;
  sortOrder: 'asc' | 'desc';
  onToggleSortOrder: () => void;
  viewMode: ViewMode;
  onViewModeChange: (v: ViewMode) => void;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  sleepTimerMinutes: number | null;
  onSleepTimerChange: (mins: number | null) => void;
  rightPanelOpen: boolean;
  onToggleRightPanel: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  activeTab,
  localQuery,
  onLocalQueryChange,
  sortField,
  onSortFieldChange,
  sortOrder,
  onToggleSortOrder,
  viewMode,
  onViewModeChange,
  playbackRate,
  onPlaybackRateChange,
  sleepTimerMinutes,
  onSleepTimerChange,
  rightPanelOpen,
  onToggleRightPanel,
}) => {
  const t = translations[lang];

  return (
    <header className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      {/* Search or Tab Title */}
      <div className="flex items-center gap-3 flex-1 min-w-[220px]">
        {activeTab === 'library' ? (
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => onLocalQueryChange(e.target.value)}
              placeholder={t.searchLocalPlaceholder}
              className="w-full bg-white/5 border border-white/10 focus:border-[#00f5d4]/60 rounded-xl ps-9 pe-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none transition"
            />
          </div>
        ) : (
          <div className="text-sm font-semibold text-zinc-200 px-1">
            {activeTab === 'online' && t.navOnline}
            {activeTab === 'playlists' && t.navPlaylists}
            {activeTab === 'favorites' && t.navFavorites}
            {activeTab === 'equalizer' && t.navEqualizer}
            {activeTab === 'settings' && t.navSettings}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2 flex-wrap">
        {activeTab === 'library' && (
          <>
            <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl px-2 py-1">
              <select
                value={sortField}
                onChange={(e) => onSortFieldChange(e.target.value as SortField)}
                className="bg-transparent text-xs text-zinc-200 outline-none cursor-pointer"
              >
                <option value="added_at" className="bg-[#121218]">{t.sortAdded}</option>
                <option value="artist" className="bg-[#121218]">{t.sortArtist}</option>
                <option value="title" className="bg-[#121218]">{t.sortTitle}</option>
                <option value="duration" className="bg-[#121218]">{t.sortDuration}</option>
              </select>
              <button
                onClick={onToggleSortOrder}
                className="p-1 text-zinc-400 hover:text-[#00f5d4] transition"
                title={sortOrder.toUpperCase()}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center bg-white/5 border border-white/10 rounded-xl p-0.5">
              <button
                onClick={() => onViewModeChange('grid')}
                title={t.gridView}
                className={`p-1.5 rounded-lg transition ${
                  viewMode === 'grid' ? 'bg-[#00f5d4]/20 text-[#00f5d4]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => onViewModeChange('list')}
                title={t.listView}
                className={`p-1.5 rounded-lg transition ${
                  viewMode === 'list' ? 'bg-[#00f5d4]/20 text-[#00f5d4]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </>
        )}

        {/* Playback Speed */}
        <div
          className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5"
          title={t.playbackSpeed}
        >
          <Gauge className="w-3.5 h-3.5 text-[#9b5de5]" />
          <select
            value={playbackRate}
            onChange={(e) => onPlaybackRateChange(parseFloat(e.target.value))}
            className="bg-transparent text-xs text-zinc-200 outline-none cursor-pointer"
          >
            {[0.75, 1, 1.15, 1.25, 1.5].map((r) => (
              <option key={r} value={r} className="bg-[#121218]">
                {r}x
              </option>
            ))}
          </select>
        </div>

        {/* Sleep Timer */}
        <div
          className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5"
          title={t.sleepTimer}
        >
          <Clock className={`w-3.5 h-3.5 ${sleepTimerMinutes ? 'text-[#00f5d4]' : 'text-zinc-400'}`} />
          <select
            value={sleepTimerMinutes ?? ''}
            onChange={(e) => onSleepTimerChange(e.target.value ? Number(e.target.value) : null)}
            className="bg-transparent text-xs text-zinc-200 outline-none cursor-pointer"
          >
            <option value="" className="bg-[#121218]">{t.timerOff}</option>
            {[15, 30, 45, 60].map((m) => (
              <option key={m} value={m} className="bg-[#121218]">
                {m} {t.minutes}
              </option>
            ))}
          </select>
        </div>

        {/* Right Panel Toggle */}
        <button
          onClick={onToggleRightPanel}
          className="p-2 rounded-xl bg-white/5 border border-white/10 text-zinc-300 hover:text-[#00f5d4] transition"
        >
          {rightPanelOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
