import { useState } from 'react';
import { Brain, Gift, HeartPulse, Send, Sparkles, Store, X } from 'lucide-react';
import { ASSIGNABLE_JOBS, JOB_DEFS, TALENT_DEFS } from '../game/data';
import { getMentalState, getVillagerTradeOffers } from '../game/simulation';
import { CommodityId, JobId, Villager, WorldState } from '../game/types';

interface VillagerInspectorProps {
  state: WorldState;
  villager: Villager;
  onClose: () => void;
  onAssignJob: (villagerId: string, job: JobId) => void;
  onTreat: (villagerId: string) => void;
  onGift: (villagerId: string) => void;
  onTradeWithVillager: (villagerId: string, commodity: CommodityId, mode: 'buy' | 'sell', unitPrice: number, qty: number) => void;
  onDialogueUpdate: (
    villagerId: string,
    payload: {
      playerText: string;
      reply: string;
      thought: string;
      loyaltyDelta: number;
      stressDelta: number;
      mentalDelta: number;
      memory: string;
      timestamp: string;
    }
  ) => void;
}

function NeedBar({ label, value, stateText, inverted }: { label: string; value: number; stateText: string; inverted?: boolean }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const danger = inverted ? pct >= 68 : pct <= 32;
  const warn = inverted ? pct >= 45 && pct < 68 : pct > 32 && pct <= 55;
  const barColor = danger ? 'bg-[#c94a40]' : warn ? 'bg-[#d4a24c]' : 'bg-[#6ca068]';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#c7b79b]">{label}</span>
        <span className="tabular-nums text-[#efe3ca]">
          {pct}% · <span className={danger ? 'text-[#f08b82]' : warn ? 'text-[#e8c171]' : 'text-[#9ec999]'}>{stateText}</span>
        </span>
      </div>
      <div className="h-1.5 w-full bg-[#332a21] rounded-xs overflow-hidden">
        <div className={`h-full transition-all duration-200 ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function VillagerInspector({
  state,
  villager,
  onClose,
  onAssignJob,
  onTreat,
  onGift,
  onTradeWithVillager,
  onDialogueUpdate,
}: VillagerInspectorProps) {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const spouse = villager.spouseId ? state.villagers.find((v) => v.id === villager.spouseId) : undefined;
  const father = villager.fatherId ? state.villagers.find((v) => v.id === villager.fatherId) : undefined;
  const mother = villager.motherId ? state.villagers.find((v) => v.id === villager.motherId) : undefined;
  const tradeOffers = getVillagerTradeOffers(state, villager);

  async function handleSend(presetText?: string) {
    const trimmed = (presetText ?? message).trim();
    if (!trimmed || sending) return;
    setSending(true);
    setErrorMsg(null);

    try {
      const talentsPayload = (villager.talents ?? []).map((t) => ({
        tier: t.tier,
        label: TALENT_DEFS[t.id].label,
        summary: TALENT_DEFS[t.id].summary,
      }));
      const activeBuilds = state.buildings
        .filter((b) => !b.built)
        .map((b) => `${b.name} (${Math.round(b.buildProgress)}%)`);

      const res = await fetch('/api/npc/converse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          villager: {
            name: `${villager.name} ${villager.surname}`,
            surname: villager.surname,
            age: Math.floor(villager.age),
            lifeStage: villager.lifeStage,
            sex: villager.sex,
            job: JOB_DEFS[villager.job].label,
            skill: villager.skill,
            wage: villager.wage,
            trait: villager.trait,
            activity: villager.activity,
            wealth: Math.round(villager.wealth),
            hunger: villager.hunger,
            sleep: villager.sleep,
            stress: villager.stress,
            disease: villager.disease,
            health: villager.health,
            mentalState: getMentalState(villager.mentalHealth),
            mentalHealth: villager.mentalHealth,
            loyalty: villager.loyalty,
            spouseName: spouse ? `${spouse.name} ${spouse.surname}` : '',
            childrenCount: villager.childrenIds.length,
            lastMemory: villager.lastMemory,
            talents: talentsPayload,
            brain: villager.brain,
          },
          village: {
            year: state.year,
            season: state.season,
            day: state.day,
            weather: state.weather,
            temperature: `${state.temperatureC}°C`,
            treasury: state.treasury,
            debt: state.loans.reduce((s, l) => s + l.remaining, 0),
            food: state.commodities.grain.stock + state.commodities.bread.stock,
            landTax: state.taxes.landTax,
            marketTariff: state.taxes.marketTariff,
            unrest: state.unrest,
            raidActive: state.raiders.length > 0,
            recentDecree: state.lastDecree,
            craftedTools: state.craftedTools ?? 0,
            activeBuilds,
          },
          lord: {
            name: state.lord.name,
            age: state.lord.age,
            title: state.lord.title,
          },
          history: villager.chatHistory.slice(-6).map((h) => ({ role: h.role, text: h.text })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Could not reach the village speaker.');
        return;
      }

      onDialogueUpdate(villager.id, {
        playerText: trimmed,
        reply: data.reply,
        thought: data.thought,
        loyaltyDelta: data.loyaltyDelta,
        stressDelta: data.stressDelta,
        mentalDelta: data.mentalDelta,
        memory: data.memory,
        timestamp: `${state.season} ${state.day}, ${state.year}`,
      });
      setMessage('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error talking to villager.');
    } finally {
      setSending(false);
    }
  }

  return (
    <aside className="w-[348px] max-w-[92vw] h-full bg-[#1f1a15]/96 border-l border-[#5b4b38] flex flex-col z-30 shadow-[-12px_0_36px_rgba(0,0,0,0.45)] animate-panel-in select-text">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[#46392a] flex items-start justify-between gap-2">
        <div>
          <h2
            className="text-lg font-semibold text-[#f6ecd7] leading-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {villager.name} {villager.surname}
          </h2>
          <p className="mt-0.5 text-xs text-[#bfa986] tabular-nums">
            Age {Math.floor(villager.age)} · {villager.lifeStage} · {villager.trait}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#b8a589] hover:text-[#f6ecd7] cursor-pointer"
          aria-label="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4 text-xs">
        {/* Occupation & Family */}
        <div className="space-y-2.5 pb-3 border-b border-[#3a2f23]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#c7b79b]">Occupation</span>
            {villager.lifeStage === 'Child' ? (
              <span className="text-[#e6d7ba]">Child (starts work at 12)</span>
            ) : villager.isMercenary ? (
              <span className="text-[#e8c171] font-medium">Mercenary · {villager.wage}c/season</span>
            ) : (
              <select
                value={villager.job}
                onChange={(e) => onAssignJob(villager.id, e.target.value as JobId)}
                className="bg-[#2c241c] border border-[#564533] rounded-sm px-2 py-1 text-xs text-[#f2e5cb] focus:outline-none focus:border-[#d4a24c]"
              >
                {ASSIGNABLE_JOBS.map((j) => (
                  <option key={j} value={j}>
                    {JOB_DEFS[j].label} ({JOB_DEFS[j].baseWage}c)
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] tabular-nums">
            <span className="text-[#a9987e]">Activity: <span className="text-[#e7d8bc]">{villager.activity}</span></span>
            <span className="text-[#a9987e] text-right">Purse: <span className="text-[#f2d493]">{Math.round(villager.wealth)}c</span></span>
            <span className="text-[#a9987e]">Skill: <span className="text-[#e7d8bc]">Lvl {villager.skill}</span></span>
            <span className="text-[#a9987e] text-right">Loyalty: <span className="text-[#e7d8bc]">{Math.round(villager.loyalty)}/100</span></span>
          </div>

          {(spouse || father || mother || villager.childrenIds.length > 0) && (
            <div className="text-[11px] text-[#b9a789] pt-1">
              {spouse && <div>Spouse: <span className="text-[#e6d7ba]">{spouse.name} {spouse.surname}</span></div>}
              {(father || mother) && (
                <div>
                  Parents: <span className="text-[#e6d7ba]">{[father?.name, mother?.name].filter(Boolean).join(' & ')}</span>
                </div>
              )}
              {villager.childrenIds.length > 0 && (
                <div>Children: <span className="text-[#e6d7ba]">{villager.childrenIds.length}</span></div>
              )}
            </div>
          )}

          {/* Natural Talents */}
          {villager.talents && villager.talents.length > 0 && (
            <div className="pt-1.5 space-y-1">
              {villager.talents.map((t, idx) => {
                const def = TALENT_DEFS[t.id];
                const tierColor =
                  t.tier === 'Master' ? 'text-[#f6d07a]' : t.tier === 'Skilled' ? 'text-[#a8d6a3]' : 'text-[#cbbba0]';
                return (
                  <div key={idx} className="flex items-start gap-1.5 text-[11px]">
                    <Sparkles className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${tierColor}`} />
                    <div>
                      <span className={`font-medium ${tierColor}`}>{t.tier} {def.label}</span>
                      <span className="text-[#9e8e75]"> · {def.summary}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Real-Life Needs */}
        <div className="space-y-2.5 pb-3 border-b border-[#3a2f23]">
          <NeedBar
            label="Hunger & Nutrition"
            value={villager.hunger}
            stateText={villager.hunger > 65 ? 'Fed' : villager.hunger > 35 ? 'Peckish' : 'Starving'}
          />
          <NeedBar
            label="Sleep & Energy"
            value={villager.sleep}
            stateText={villager.sleep > 65 ? 'Rested' : villager.sleep > 35 ? 'Tired' : 'Exhausted'}
          />
          <NeedBar
            label="Stress Load"
            value={villager.stress}
            inverted
            stateText={villager.stress < 35 ? 'Calm' : villager.stress < 68 ? 'Strained' : 'Overwhelmed'}
          />
          <NeedBar
            label="Physical Health"
            value={villager.health}
            stateText={villager.disease}
          />
          <NeedBar
            label="Mental Health"
            value={villager.mentalHealth}
            stateText={getMentalState(villager.mentalHealth)}
          />
        </div>

        {/* Lord Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onTreat(villager.id)}
            className="flex-1 py-1.5 px-2.5 bg-[#2a3328] hover:bg-[#344032] border border-[#566b51] text-[#d9eed4] rounded-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span>Treat ({state.commodities.herbs.stock >= 2 ? '2 Herbs' : '12c'})</span>
          </button>
          <button
            type="button"
            onClick={() => onGift(villager.id)}
            className="flex-1 py-1.5 px-2.5 bg-[#332a1d] hover:bg-[#413525] border border-[#7c6137] text-[#f5dfb1] rounded-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Gift 15c</span>
          </button>
        </div>

        {/* Direct Trade with Villager */}
        {tradeOffers.length > 0 && (
          <div className="pt-2 border-t border-[#3a2f23] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 text-[#e9d8b8] font-semibold">
                <Store className="w-3.5 h-3.5 text-[#d4a24c]" />
                <span>Trade Wares</span>
              </div>
              <span className="text-[#a5947a] tabular-nums">Purse: {Math.round(villager.wealth)}c</span>
            </div>
            <div className="space-y-1.5">
              {tradeOffers.map((offer) => {
                const com = state.commodities[offer.commodity];
                const qty = 4;
                const cost = offer.unitPrice * qty;
                const canDo = offer.mode === 'buy' ? state.treasury >= cost : com.stock >= qty;
                return (
                  <div
                    key={offer.id}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 bg-[#262019] border border-[#3e3226] rounded-sm text-[11px] tabular-nums"
                  >
                    <div className="min-w-0">
                      <div className="text-[#f1e4c9] truncate">
                        {offer.mode === 'buy' ? 'Buy' : 'Sell'} {com.label} · {offer.unitPrice}c/ea
                      </div>
                      <div className="text-[10px] text-[#9f8f76] truncate">{offer.note}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!canDo}
                      onClick={() => onTradeWithVillager(villager.id, offer.commodity, offer.mode, offer.unitPrice, qty)}
                      className={`px-2 py-1 text-[10.5px] rounded-sm shrink-0 cursor-pointer disabled:opacity-40 ${
                        offer.mode === 'buy'
                          ? 'bg-[#362b1c] hover:bg-[#463825] border border-[#7c6137] text-[#f5dfb1]'
                          : 'bg-[#283326] hover:bg-[#334031] border border-[#52694f] text-[#d5ead0]'
                      }`}
                    >
                      {offer.mode === 'buy' ? `Buy ${qty} (${cost}c)` : `Sell ${qty} (+${cost}c)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* NPC Mind & Rolling Memory */}
        {villager.brain && (
          <div className="pt-2 border-t border-[#3a2f23] space-y-1.5 text-[11px]">
            <div className="flex items-center gap-1.5 text-[#e9d8b8] font-semibold">
              <Brain className="w-3.5 h-3.5 text-[#d4a24c]" />
              <span>Inner Mind</span>
              <span className="ml-auto font-normal text-[#c9b38c]">
                {villager.brain.mood} · {villager.brain.opinion} of Lord
              </span>
            </div>
            <div className="text-[#b8a589]">
              Goal: <span className="text-[#efe2c6]">{villager.brain.personalGoal}</span>
            </div>
            <div className="text-[#b8a589]">
              Gossip: <span className="italic text-[#dfd0b4]">“{villager.brain.gossipTopic}”</span>
            </div>
            {villager.brain.recentSocialPartner && (
              <div className="text-[#a5947a]">
                Last spoke with <span className="text-[#e6d6b8]">{villager.brain.recentSocialPartner}</span>
              </div>
            )}
            {villager.brain.memories.length > 0 && (
              <ul className="pt-1 space-y-0.5 text-[10.5px] text-[#9f8f76] list-disc list-inside">
                {villager.brain.memories.slice(0, 3).map((mem, i) => (
                  <li key={i} className="truncate" title={mem}>{mem}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Direct AI Conversation */}
        <div className="pt-2 border-t border-[#3a2f23] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#e9d8b8]">Speak with {villager.name}</h3>
            <span className="text-[11px] text-[#a59378]">Living NPC</span>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
            {villager.chatHistory.length === 0 ? (
              <p className="text-[11px] text-[#8d7d66]">
                Ask how they are faring, address taxes, offer reassurance, or inquire about village rumors.
              </p>
            ) : (
              villager.chatHistory.map((m, i) => (
                <div
                  key={i}
                  className={`p-2 rounded-sm text-xs leading-relaxed ${
                    m.role === 'lord'
                      ? 'bg-[#2c251c] border border-[#4e402f] text-[#f4e5c8]'
                      : 'bg-[#251f19] border border-[#3e3226] text-[#e1d2b7]'
                  }`}
                >
                  <div className="text-[10px] text-[#a79374] mb-0.5">
                    {m.role === 'lord' ? state.lord.name : villager.name} · {m.timestamp}
                  </div>
                  <p>{m.text}</p>
                  {m.thought && (
                    <p className="mt-1 text-[10.5px] italic text-[#c9ae7a]">Thought: {m.thought}</p>
                  )}
                </div>
              ))
            )}
          </div>

          {errorMsg && (
            <p className="text-[11px] text-[#f2958d] bg-[#361e1c] border border-[#723632] rounded-sm px-2.5 py-1.5">
              {errorMsg}
            </p>
          )}
        </div>
      </div>

      {/* Message Input Bar + Quick Lord Prompts */}
      <div className="p-3 border-t border-[#46392a] bg-[#1a1510] space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            'How are you coping?',
            'Praise your craft',
            'Any town gossip?',
            'Taxes & wages',
            'Urge the build',
          ].map((promptLabel) => (
            <button
              key={promptLabel}
              type="button"
              disabled={sending}
              onClick={() => void handleSend(promptLabel)}
              className="px-2 py-1 text-[10.5px] bg-[#2a221a] hover:bg-[#382e24] disabled:opacity-45 border border-[#4e3f2f] text-[#e3d2b5] rounded-sm cursor-pointer transition-colors"
            >
              {promptLabel}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSend();
            }}
            placeholder={`Address ${villager.name}...`}
            disabled={sending}
            className="flex-1 bg-[#26201a] border border-[#524231] focus:border-[#d4a24c] rounded-sm px-2.5 py-2 text-xs text-[#f5e8cf] placeholder:text-[#867761] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={sending || !message.trim()}
            className="p-2 bg-[#d4a24c] hover:bg-[#e3b562] disabled:opacity-45 text-[#1a140f] rounded-sm transition-colors cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
