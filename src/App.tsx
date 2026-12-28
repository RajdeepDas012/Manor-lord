/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Landmark, ScrollText, Shield, Users } from 'lucide-react';
import { LedgerDrawer, LedgerTab } from './components/LedgerDrawer';
import { StoryEventModal } from './components/StoryEventModal';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { VillagerInspector } from './components/VillagerInspector';
import { soundEngine } from './game/audio';
import { BUILDING_BLUEPRINTS } from './game/data';
import {
  assignJob,
  bankReserveAction,
  clearSavedGame,
  createInitialState,
  getMentalState,
  grantBonus,
  hasSavedGame,
  hireGuard,
  hostFestival,
  loadSavedGame,
  repayLoan,
  resolveStoryChoice,
  saveGame,
  skipToNextSeason,
  takeLoan,
  tradeCommodity,
  treatVillager,
} from './game/simulation';
import { SpeechOverlayItem, VillageEngine3D } from './game/three/VillageEngine3D';
import { BuildingType, CommodityId, JobId, StoryChoice, StoryEvent, TaxPolicy, WorldState } from './game/types';

export default function App() {
  const worldRef = useRef<WorldState>(createInitialState());
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VillageEngine3D | null>(null);

  const [, setUiTick] = useState(0);
  const bumpUi = useCallback(() => setUiTick((n) => n + 1), []);

  const [hasSave, setHasSave] = useState(() => hasSavedGame());
  const [ledgerTab, setLedgerTab] = useState<LedgerTab | null>(null);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [speechBubbles, setSpeechBubbles] = useState<SpeechOverlayItem[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Mount isolated 3D Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new VillageEngine3D(container, worldRef, {
      onSelectVillager: (id) => {
        worldRef.current.selectedVillagerId = id;
        bumpUi();
      },
      onBuildResult: (ok, reason) => {
        if (!ok && reason) showToast(reason);
        else showToast('3D Structure constructed.');
        bumpUi();
      },
      onUiTick: () => bumpUi(),
      onSpeechUpdate: (items) => setSpeechBubbles(items),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [bumpUi, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const st = worldRef.current;

      if (st.screen !== 'PLAYING') {
        if (st.screen === 'TITLE' && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          soundEngine.unlock();
          st.screen = 'PLAYING';
          bumpUi();
        }
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        st.speed = st.speed === 0 ? 1 : 0;
        bumpUi();
      } else if (e.key === '1') {
        st.speed = 1;
        bumpUi();
      } else if (e.key === '2') {
        st.speed = 2;
        bumpUi();
      } else if (e.key === '3') {
        st.speed = 4;
        bumpUi();
      } else if (e.key === 'r' || e.key === 'R') {
        engineRef.current?.resetCamera();
      } else if (e.key === 'Escape') {
        if (st.buildModeType) {
          st.buildModeType = null;
          bumpUi();
        } else if (st.selectedVillagerId) {
          st.selectedVillagerId = null;
          bumpUi();
        } else if (ledgerTab) {
          setLedgerTab(null);
        } else {
          st.screen = 'PAUSED';
          bumpUi();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bumpUi, ledgerTab]);

  // Game actions
  const startNewGame = () => {
    soundEngine.unlock();
    const fresh = createInitialState();
    fresh.screen = 'PLAYING';
    worldRef.current = fresh;
    engineRef.current?.resetCamera();
    setLedgerTab(null);
    soundEngine.playBell();
    bumpUi();
  };

  const continueGame = () => {
    soundEngine.unlock();
    const saved = loadSavedGame();
    if (saved) {
      worldRef.current = saved;
      engineRef.current?.resetCamera();
      showToast('Dynasty restored.');
      bumpUi();
    } else {
      startNewGame();
    }
  };

  const handleSave = () => {
    saveGame(worldRef.current);
    setHasSave(true);
    soundEngine.playSelect();
    showToast('Dynasty saved to browser storage.');
  };

  const st = worldRef.current;
  const selectedVillager = st.selectedVillagerId
    ? st.villagers.find((v) => v.id === st.selectedVillagerId && v.alive) ?? null
    : null;

  const railItems: { id: LedgerTab; label: string; icon: typeof Users }[] = [
    { id: 'people', label: 'People', icon: Users },
    { id: 'economy', label: 'Economy', icon: Landmark },
    { id: 'dynasty', label: 'Dynasty', icon: ScrollText },
    { id: 'defense', label: 'Guard & Build', icon: Shield },
  ];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#181410]">
      {/* Isolated Full-Viewport 3D Three.js Canvas Mount */}
      <div
        ref={mountRef}
        className={`absolute inset-0 w-full h-full ${st.buildModeType ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
      />

      {/* Projected 3D Villager Speech Bubbles */}
      {st.screen === 'PLAYING' && speechBubbles.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {speechBubbles.map((b) => (
            <div
              key={b.id}
              style={{ transform: `translate(${b.x}px, ${b.y}px) translate(-50%, -100%)` }}
              className="absolute px-2.5 py-1 bg-[#1b1611]/92 border border-[#d4a24c]/55 text-[#f4e7ce] text-[11px] rounded-sm shadow-md whitespace-nowrap max-w-[210px] truncate"
            >
              {b.text}
            </div>
          ))}
        </div>
      )}

      {/* TITLE SCREEN OVERLAY */}
      {st.screen === 'TITLE' && (
        <div className="absolute inset-0 z-40">
          <TitleScreen hasSave={hasSave} onStartNew={startNewGame} onContinue={continueGame} />
        </div>
      )}

      {/* ACTIVE PLAY HUD */}
      {st.screen !== 'TITLE' && (
        <div className="relative z-20 w-full h-full flex flex-col pointer-events-none">
          <div className="pointer-events-auto">
            <TopBar
              state={st}
              muted={muted}
              onSetSpeed={(sp) => {
                st.speed = sp;
                bumpUi();
              }}
              onSkipSeason={() => {
                skipToNextSeason(st);
                bumpUi();
              }}
              onToggleMute={() => {
                const next = !muted;
                setMuted(next);
                soundEngine.muted = next;
              }}
              onSave={handleSave}
              onOpenPause={() => {
                st.screen = 'PAUSED';
                bumpUi();
              }}
            />
          </div>

          <div className="relative flex-1 flex overflow-hidden">
            {/* Slim Left Icon Rail */}
            <nav
              aria-label="Estate ledgers"
              className="pointer-events-auto w-14 bg-[#1a1510]/92 border-r border-[#4d3f2f]/80 flex flex-col items-center py-3 gap-2 z-20 shrink-0"
            >
              {railItems.map((item) => {
                const Icon = item.icon;
                const active = ledgerTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLedgerTab(active ? null : item.id)}
                    title={item.label}
                    className={`w-10 h-10 rounded-sm flex items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#d4a24c] text-[#1a140f]'
                        : 'text-[#cdbca0] hover:bg-[#2c241c] hover:text-[#f6ecd7]'
                    }`}
                  >
                    <Icon className="w-4.5 h-4.5" />
                  </button>
                );
              })}

              <div className="mt-auto">
                <button
                  type="button"
                  onClick={() => engineRef.current?.resetCamera()}
                  title="Reset 3D Camera (R)"
                  className="w-10 h-10 rounded-sm flex items-center justify-center text-[#cdbca0] hover:bg-[#2c241c] hover:text-[#f6ecd7] cursor-pointer"
                >
                  <Compass className="w-4.5 h-4.5" />
                </button>
              </div>
            </nav>

            {/* Left Slide-Out Ledger Drawer */}
            {ledgerTab && (
              <div className="pointer-events-auto h-full">
                <LedgerDrawer
                  tab={ledgerTab}
                  state={st}
                  onChangeTab={setLedgerTab}
                  onClose={() => setLedgerTab(null)}
                  onSelectVillager={(id) => {
                    st.selectedVillagerId = id;
                    engineRef.current?.focusVillager(id);
                    soundEngine.playSelect();
                    bumpUi();
                  }}
                  onAssignJob={(vid, job: JobId) => {
                    assignJob(st, vid, job);
                    bumpUi();
                  }}
                  onUpdateTax={(patch: Partial<TaxPolicy>) => {
                    st.taxes = { ...st.taxes, ...patch };
                    st.lastDecree = `Adjusted taxes (Land ${st.taxes.landTax}%, Tariff ${st.taxes.marketTariff}%, Hearth ${st.taxes.hearthTax}c).`;
                    bumpUi();
                  }}
                  onTrade={(id: CommodityId, mode, qty) => {
                    const res = tradeCommodity(st, id, mode, qty);
                    if (!res.ok && res.reason) showToast(res.reason);
                    bumpUi();
                  }}
                  onTakeLoan={(amt, seas) => {
                    const res = takeLoan(st, amt, seas);
                    if (!res.ok && res.reason) showToast(res.reason);
                    else showToast(`Borrowed ${amt} crowns.`);
                    bumpUi();
                  }}
                  onRepayLoan={(lid, amt) => {
                    const res = repayLoan(st, lid, amt);
                    if (!res.ok && res.reason) showToast(res.reason);
                    bumpUi();
                  }}
                  onBankReserve={(mode, amt) => {
                    const res = bankReserveAction(st, mode, amt);
                    if (!res.ok && res.reason) showToast(res.reason);
                    bumpUi();
                  }}
                  onHostFestival={() => {
                    const res = hostFestival(st);
                    if (!res.ok && res.reason) showToast(res.reason);
                    else showToast('Lantern festival warmed every hearth!');
                    bumpUi();
                  }}
                  onHireGuard={(isMerc) => {
                    const res = hireGuard(st, isMerc);
                    if (!res.ok && res.reason) showToast(res.reason);
                    else showToast(isMerc ? 'Mercenary hired.' : 'Village guard enlisted.');
                    bumpUi();
                  }}
                  onStartBuild={(type: BuildingType | null) => {
                    st.buildModeType = type;
                    if (type) {
                      showToast(`Click a golden ring plot in the 3D valley to build ${BUILDING_BLUEPRINTS[type].label}.`);
                    }
                    bumpUi();
                  }}
                  onPetitionGenerated={(ev: StoryEvent) => {
                    st.activeEvent = ev;
                    st.speed = 0;
                    bumpUi();
                  }}
                />
              </div>
            )}

            {/* Center transparent playfield */}
            <div className="flex-1 relative">
              {st.raidBannerText && st.raiders.length > 0 && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#471c19]/95 border border-[#b8463e] text-[#ffd4cf] text-xs font-medium rounded-sm shadow-lg whitespace-nowrap">
                  {st.raidBannerText}
                </div>
              )}

              {st.buildModeType && (
                <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#1f1914]/95 border border-[#d4a24c] text-[#f5e7ca] text-xs rounded-sm shadow-lg flex items-center gap-3 whitespace-nowrap">
                  <span>Placing {BUILDING_BLUEPRINTS[st.buildModeType].label} — click a golden ring plot</span>
                  <button
                    type="button"
                    onClick={() => {
                      st.buildModeType = null;
                      bumpUi();
                    }}
                    className="text-[#e8b861] hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {toast && (
                <div className="absolute top-12 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#231d17]/95 border border-[#92764a] text-[#f5e8cf] text-xs rounded-sm shadow-lg whitespace-nowrap">
                  {toast}
                </div>
              )}
            </div>

            {/* Right Villager Inspector & AI Chat Panel */}
            {selectedVillager && (
              <div className="pointer-events-auto h-full">
                <VillagerInspector
                  state={st}
                  villager={selectedVillager}
                  onClose={() => {
                    st.selectedVillagerId = null;
                    bumpUi();
                  }}
                  onAssignJob={(vid, job) => {
                    assignJob(st, vid, job);
                    bumpUi();
                  }}
                  onTreat={(vid) => {
                    const res = treatVillager(st, vid);
                    if (!res.ok && res.reason) showToast(res.reason);
                    else showToast('Treatment applied.');
                    bumpUi();
                  }}
                  onGift={(vid) => {
                    const res = grantBonus(st, vid);
                    if (!res.ok && res.reason) showToast(res.reason);
                    bumpUi();
                  }}
                  onDialogueUpdate={(vid, payload) => {
                    const v = st.villagers.find((x) => x.id === vid);
                    if (!v) return;
                    v.chatHistory.push(
                      { role: 'lord', text: payload.playerText, timestamp: payload.timestamp },
                      {
                        role: 'villager',
                        text: payload.reply,
                        thought: payload.thought,
                        timestamp: payload.timestamp,
                      }
                    );
                    if (v.chatHistory.length > 20) v.chatHistory = v.chatHistory.slice(-20);
                    v.loyalty = Math.max(0, Math.min(100, v.loyalty + payload.loyaltyDelta));
                    v.stress = Math.max(0, Math.min(100, v.stress + payload.stressDelta));
                    v.mentalHealth = Math.max(0, Math.min(100, v.mentalHealth + payload.mentalDelta));
                    v.mentalState = getMentalState(v.mentalHealth);
                    v.lastMemory = payload.memory;
                    v.speechBubble = payload.reply.slice(0, 62) + (payload.reply.length > 62 ? '…' : '');
                    v.speechTimer = 4.8;
                    soundEngine.playSelect();
                    bumpUi();
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* SEASONAL / AI STORY EVENT MODAL */}
      {st.activeEvent && st.screen === 'PLAYING' && (
        <StoryEventModal
          event={st.activeEvent}
          onChoose={(choice: StoryChoice) => {
            resolveStoryChoice(st, choice);
            showToast(choice.outcome.slice(0, 88) + (choice.outcome.length > 88 ? '…' : ''));
            bumpUi();
          }}
        />
      )}

      {/* PAUSE MENU */}
      {st.screen === 'PAUSED' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm bg-[#1f1914] border border-[#6c573c] rounded-sm p-6 text-center space-y-5 shadow-2xl animate-modal-rise">
            <h2
              className="text-2xl font-semibold text-[#f6ecd7]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Estate Paused
            </h2>
            <p className="text-xs text-[#bfa986] tabular-nums">
              Year {st.year} · {st.season} {st.day} · {st.lord.name}
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  st.screen = 'PLAYING';
                  bumpUi();
                }}
                className="w-full py-2.5 bg-[#d4a24c] hover:bg-[#e3b562] text-[#1a140f] font-semibold text-sm rounded-sm cursor-pointer"
              >
                Resume Reign
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="w-full py-2.5 bg-[#2a221b] hover:bg-[#362c22] border border-[#564533] text-[#efe0c2] text-sm rounded-sm cursor-pointer"
              >
                Save Dynasty
              </button>
              <button
                type="button"
                onClick={() => {
                  clearSavedGame();
                  setHasSave(false);
                  startNewGame();
                }}
                className="w-full py-2 text-xs text-[#d19089] hover:text-[#f5aba2] cursor-pointer"
              >
                Restart Fresh Village
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {st.screen === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md bg-[#1f1914] border border-[#8e473f] rounded-sm p-6 text-center space-y-4 shadow-2xl animate-modal-rise">
            <h2
              className="text-3xl font-semibold text-[#f7ecd6]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Chronicle Closed
            </h2>
            <p className="text-sm text-[#e0ccb0]">{st.gameOverReason}</p>
            <div className="text-xs text-[#bda887] tabular-nums space-y-1 py-2 border-y border-[#3a2f23]">
              <div>Years Ruled: {st.year - 1242} · Generations: {st.lord.generation}</div>
              <div>Births: {st.totalBirths} · Deaths: {st.totalDeaths} · Raids Repelled: {st.raidsRepelled}</div>
              <div className="text-[#f0c76f] font-semibold">Final Estate Score: {st.score}</div>
            </div>
            <button
              type="button"
              onClick={startNewGame}
              className="w-full py-2.5 bg-[#d4a24c] hover:bg-[#e3b562] text-[#1a140f] font-semibold text-sm rounded-sm cursor-pointer"
            >
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
