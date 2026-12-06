import React, { useState } from 'react';
import { FolderPlus, Keyboard, RefreshCw, Save, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { translations } from '../i18n/translations';
import { AppSettings, FolderItem, Language } from '../types/music';

interface SettingsViewProps {
  lang: Language;
  settings: AppSettings;
  folders: FolderItem[];
  onAddFolder: (path: string) => Promise<void>;
  onDeleteFolder: (id: number) => Promise<void>;
  onRescan: () => Promise<void>;
  onUpdateSettings: (updates: Partial<AppSettings>) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  settings,
  folders,
  onAddFolder,
  onDeleteFolder,
  onRescan,
  onUpdateSettings,
}) => {
  const t = translations[lang];
  const [folderInput, setFolderInput] = useState('');
  const [downloadDir, setDownloadDir] = useState(settings.download_dir);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleBrowseFolder = async () => {
    const res = await api.pickFolder();
    if (res.path) {
      await onAddFolder(res.path);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderInput.trim()) return;
    await onAddFolder(folderInput.trim());
    setFolderInput('');
  };

  const handleSave = async () => {
    await onUpdateSettings({ download_dir: downloadDir });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Folders Management */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">{t.watchedFolders}</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBrowseFolder}
              className="px-3.5 py-1.5 rounded-xl bg-[#00f5d4]/15 border border-[#00f5d4]/30 text-[#00f5d4] text-xs font-semibold hover:bg-[#00f5d4]/25 transition"
            >
              {t.browse}
            </button>
            <button
              onClick={onRescan}
              className="px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-zinc-200 text-xs font-semibold hover:bg-white/10 transition flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t.rescan}
            </button>
          </div>
        </div>

        <form onSubmit={handleAddManual} className="flex gap-2">
          <input
            type="text"
            dir="ltr"
            value={folderInput}
            onChange={(e) => setFolderInput(e.target.value)}
            placeholder={t.enterFolderPath}
            className="flex-1 bg-white/5 border border-white/10 focus:border-[#00f5d4]/60 rounded-xl px-3.5 py-2 text-sm text-white outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#9b5de5] text-white text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition"
          >
            <FolderPlus className="w-4 h-4" />
            {t.addFolder}
          </button>
        </form>

        <div className="space-y-2">
          {folders.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10"
            >
              <div className="min-w-0">
                <p className="text-xs text-zinc-200 truncate" dir="ltr">
                  {f.path}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {f.track_count} {t.tracksCount}
                </p>
              </div>
              <button
                onClick={() => onDeleteFolder(f.id)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-white/5 transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Download Path & Language */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-bold text-white">{t.settingsTitle}</h2>

        <div className="space-y-1.5">
          <label className="text-xs text-zinc-400">{t.downloadPathLabel}</label>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={downloadDir}
              onChange={(e) => setDownloadDir(e.target.value)}
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white outline-none"
            />
            <button
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-[#00f5d4] text-zinc-950 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition"
            >
              <Save className="w-4 h-4" />
              {savedNotice ? '✓' : t.saveSettings}
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-xs text-zinc-400">
          <Keyboard className="w-4 h-4 text-[#9b5de5]" />
          <span>{t.shortcutsHint}</span>
        </div>
      </div>
    </div>
  );
};
