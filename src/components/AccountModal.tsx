import type { User } from 'firebase/auth';
import {
  Download,
  FolderOpen,
  HardDrive,
  LogOut,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { LOCAL_SLOT_IDS, LocalSaveSummary, LocalSlotId } from '../game/localSave';

interface AccountModalProps {
  user: User | null;
  authReady: boolean;
  saves: LocalSaveSummary[];
  busy: boolean;
  error: string | null;
  canSaveCurrent: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onExportFile: () => void;
  onImportFile: (file: File) => void;
  onSaveSlot: (slotId: LocalSlotId) => void;
  onLoadSlot: (slotId: LocalSlotId) => void;
  onExportSlot: (slotId: LocalSlotId) => void;
  onDeleteSlot: (slotId: LocalSlotId) => void;
}

function GoogleMark() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.5 7.4l3.2 2.4C7.6 7.9 9.6 6.5 12 6.5c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.5 4.9z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.6 0 4.8-.9 6.4-2.3l-3-2.5c-.8.6-1.9 1-3.4 1-3.8 0-5.1-2.5-5.4-3.7l-3.2 2.5c1.6 3 4.8 5 8.6 5z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.2-1 2.2-2.1 2.9l3 2.5c1.7-1.6 2.7-4 2.7-7.7z"
      />
    </svg>
  );
}

function formatSavedTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function AccountModal({
  user,
  authReady,
  saves,
  busy,
  error,
  canSaveCurrent,
  onClose,
  onSignIn,
  onSignOut,
  onExportFile,
  onImportFile,
  onSaveSlot,
  onLoadSlot,
  onExportSlot,
  onDeleteSlot,
}: AccountModalProps) {
  const [confirmDelete, setConfirmDelete] = useState<LocalSlotId | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const slotMap = new Map<LocalSlotId, LocalSaveSummary>();
  for (const s of saves) slotMap.set(s.slotId, s);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#1f1914] border border-[#6c573c] rounded-sm shadow-2xl animate-modal-rise">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#443627] flex items-center justify-between sticky top-0 bg-[#1f1914] z-10">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-[#d4a24c]" />
            <h2
              className="text-xl font-semibold text-[#f6ecd7]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Account &amp; Device Saves
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-[#b8a384] hover:text-[#f6ecd7] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="px-3.5 py-2.5 bg-[#471c19]/85 border border-[#a8443d] text-[#ffd4cf] text-xs rounded-sm">
              {error}
            </div>
          )}

          {/* Google / Gmail Account Section */}
          <div className="p-3.5 bg-[#261f18] border border-[#4a3c2d] rounded-sm">
            {!authReady ? (
              <p className="text-xs text-[#bfa986] text-center py-1">Checking Google session…</p>
            ) : !user ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[#f3e5c9]">Google / Gmail Profile</div>
                  <p className="text-[11px] text-[#b49f80]">
                    Optional login to organize your local save files by account. Nothing is uploaded to the cloud.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSignIn}
                  className="px-3.5 py-2 bg-[#f7f2e8] hover:bg-white disabled:opacity-60 text-[#221c16] font-semibold text-xs rounded-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <GoogleMark />
                  <span>{busy ? 'Signing in…' : 'Sign in'}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full border border-[#6c573c] object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#362b20] border border-[#6c573c] flex items-center justify-center text-xs font-semibold text-[#f0cf86] shrink-0">
                      {(user.displayName || user.email || 'L').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f5e8cf] truncate">
                      {user.displayName || 'Village Lord'}
                    </div>
                    <div className="text-[11px] text-[#b8a384] truncate">{user.email}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSignOut}
                  className="px-2.5 py-1.5 text-[11px] text-[#d6c2a2] hover:text-[#f6ecd7] border border-[#4f4030] hover:border-[#786145] rounded-sm flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>

          {/* Mobile / PC Storage File Export & Import */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-[#c9b493]">
              Phone / PC Storage File (.json)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canSaveCurrent}
                onClick={onExportFile}
                className="px-3.5 py-2.5 bg-[#d4a24c] hover:bg-[#e3b562] disabled:opacity-45 disabled:cursor-not-allowed text-[#1a140f] text-xs font-semibold rounded-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Save File to Device</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2.5 bg-[#362c22] hover:bg-[#46382b] border border-[#6b563c] text-[#f1e2c5] text-xs font-medium rounded-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <FolderOpen className="w-4 h-4 text-[#d4a24c]" />
                <span>Load File from Device</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onImportFile(file);
                }}
              />
            </div>
            <p className="text-[11px] text-[#9e8c72]">
              Saves a portable `.json` file straight to your phone&apos;s Files/Downloads or PC folder so you can back it up or move it anywhere.
            </p>
          </div>

          {/* Quick Device Browser Slots */}
          <div className="space-y-2.5 pt-2 border-t border-[#3a2f23]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#c9b493] font-medium">
                {user ? `Quick Slots (${user.email})` : 'Quick Slots (This Device)'}
              </span>
              <span className="text-[11px] text-[#8f7d64]">Stored locally</span>
            </div>

            {LOCAL_SLOT_IDS.map((slotId, index) => {
              const save = slotMap.get(slotId);
              const slotNumber = index + 1;

              return (
                <div
                  key={slotId}
                  className="p-3 bg-[#272019] border border-[#4a3c2d] rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-[#f3e5c9] truncate">
                      Slot {slotNumber} · {save ? save.label : 'Empty'}
                    </div>
                    {save ? (
                      <div className="text-[11px] text-[#bfa986] tabular-nums">
                        {save.lordName} · {save.season} {save.day}, {save.year} · Pop {save.population} · {Math.round(save.treasury)}c
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#8d7c63]">No dynasty stored in this slot.</div>
                    )}
                    {save && (
                      <div className="text-[10px] text-[#96846a] tabular-nums">
                        Score {save.score} · Saved {formatSavedTime(save.savedAtMs)}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {save && (
                      <button
                        type="button"
                        onClick={() => onLoadSlot(slotId)}
                        className="px-2.5 py-1.5 bg-[#d4a24c] hover:bg-[#e3b562] text-[#1a140f] text-[11px] font-semibold rounded-sm cursor-pointer"
                      >
                        Load
                      </button>
                    )}

                    {canSaveCurrent && (
                      <button
                        type="button"
                        onClick={() => onSaveSlot(slotId)}
                        className="px-2.5 py-1.5 bg-[#362c22] hover:bg-[#46382b] border border-[#6b563c] text-[#f1e2c5] text-[11px] font-medium rounded-sm flex items-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        <span>{save ? 'Overwrite' : 'Save'}</span>
                      </button>
                    )}

                    {save && (
                      <button
                        type="button"
                        onClick={() => onExportSlot(slotId)}
                        title="Download this slot to phone / PC storage"
                        className="p-1.5 text-[#c8b290] hover:text-[#f6ecd7] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {save && (
                      confirmDelete === slotId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDelete(null);
                            onDeleteSlot(slotId);
                          }}
                          className="px-2 py-1.5 bg-[#6b2622] hover:bg-[#84302b] text-[#ffd7d2] text-[11px] rounded-sm cursor-pointer"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(slotId)}
                          title="Delete local slot"
                          className="p-1.5 text-[#a78680] hover:text-[#f08b82] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
