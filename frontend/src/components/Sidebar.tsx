import React from 'react';
import {
  Disc3,
  FolderOpen,
  Globe,
  Heart,
  Languages,
  ListMusic,
  Minimize2,
  Music2,
  RefreshCw,
  Settings,
  Sliders,
} from 'lucide-react';
import { FolderItem, Language, NavTab } from '../types/music';
import { translations } from '../i18n/translations';

interface SidebarProps {
  lang: Language;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onToggleLanguage: () => void;
  folders: FolderItem[];
  onRescan: () => void;
  isScanning: boolean;
  onEnterMiniMode: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  lang,
  activeTab,
  onSelectTab,
  onToggleLanguage,
  folders,
  onRescan,
  isScanning,
  onEnterMiniMode,
}) => {
  const t = translations[lang];

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'library', label: t.navLibrary, icon: <Music2 className="w-4 h-4" /> },
    { id: 'online', label: t.navOnline, icon: <Globe className="w-4 h-4" /> },
    { id: 'playlists', label: t.navPlaylists, icon: <ListMusic className="w-4 h-4" /> },
    { id: 'favorites', label: t.navFavorites, icon: <Heart className="w-4 h-4" /> },
    { id: 'equalizer', label: t.navEqualizer, icon: <Sliders className="w-4 h-4" /> },
    { id: 'settings', label: t.navSettings, icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <aside className="w-64 shrink-0 glass-panel rounded-2xl p-4 flex flex-col justify-between h-full">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00f5d4] to-[#9b5de5] flex items-center justify-center shadow-neon-cyan">
              <Disc3 className="w-5 h-5 text-zinc-950 animate-spin-slow" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">{t.appName}</h1>
              <p className="text-[11px] text-zinc-400">{t.tagline}</p>
            </div>
          </div>
          <button
            onClick={onEnterMiniMode}
            title={t.miniPlayer}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-[#00f5d4] hover:bg-white/5 transition"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#00f5d4]/15 to-[#9b5de5]/15 text-[#00f5d4] border border-[#00f5d4]/30 shadow-neon-cyan'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Watched Folders */}
        <div className="pt-2 border-t border-white/10">
          <div className="flex items-center justify-between mb-2 px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {t.watchedFolders}
            </span>
            <button
              onClick={onRescan}
              disabled={isScanning}
              title={t.rescan}
              className="p-1 rounded-md text-zinc-400 hover:text-[#00f5d4] hover:bg-white/5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin text-[#00f5d4]' : ''}`} />
            </button>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {folders.map((folder) => (
              <div
                key={folder.id}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/5 text-xs text-zinc-300"
                title={folder.path}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="w-3.5 h-3.5 text-[#9b5de5] shrink-0" />
                  <span className="truncate" dir="ltr">
                    {folder.path.split(/[\\/]/).filter(Boolean).pop() || folder.path}
                  </span>
                </div>
                <span className="text-[10px] text-zinc-500 shrink-0 ms-2">{folder.track_count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Language Toggle */}
      <div className="pt-3 border-t border-white/10">
        <button
          onClick={onToggleLanguage}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 transition"
        >
          <span className="flex items-center gap-2">
            <Languages className="w-4 h-4 text-[#00f5d4]" />
            {lang === 'fa' ? 'فارسی (RTL)' : 'English (LTR)'}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#9b5de5]/20 text-[#9b5de5] font-semibold">
            {lang === 'fa' ? 'EN' : 'FA'}
          </span>
        </button>
      </div>
    </aside>
  );
};
