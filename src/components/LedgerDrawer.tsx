import { useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  Coins,
  Crown,
  Flame,
  Hammer,
  Landmark,
  RefreshCw,
  ScrollText,
  Shield,
  Sparkles,
  Sprout,
  Store,
  Swords,
  Truck,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  ART_ASSETS,
  ASSIGNABLE_JOBS,
  BUILDING_BLUEPRINTS,
  BURGAGE_EXTENSION_DEFS,
  CHARTER_RANKS,
  CRAFTING_RECIPES,
  DEV_PERKS,
  JOB_DEFS,
  MANOR_POLICIES,
  SETTLEMENT_LEVEL_NAMES,
  TALENT_DEFS,
} from '../game/data';
import {
  getDepositYieldRate,
  getEffectiveLoanRate,
  getFarmStageLabel,
  getGuardCount,
  getLivingVillagers,
  getMarketFulfillment,
  getMentalState,
  getVillagerTradeOffers,
} from '../game/simulation';
import {
  BuildingType,
  BurgageExtension,
  CommodityId,
  DevBranch,
  DevPerkId,
  JobId,
  MilitiaStance,
  PolicyId,
  StoryEvent,
  TaxPolicy,
  WorldState,
} from '../game/types';

export type LedgerTab = 'people' | 'recruit' | 'town' | 'economy' | 'manor' | 'dynasty';

interface LedgerDrawerProps {
  tab: LedgerTab;
  state: WorldState;
  onChangeTab: (tab: LedgerTab) => void;
  onClose: () => void;
  onSelectVillager: (id: string) => void;
  onAssignJob: (villagerId: string, job: JobId) => void;
  onUpdateTax: (patch: Partial<TaxPolicy>) => void;
  onTrade: (id: CommodityId, mode: 'buy' | 'sell', qty: number) => void;
  onTradeWithVillager: (villagerId: string, commodity: CommodityId, mode: 'buy' | 'sell', unitPrice: number, qty: number) => void;
  onCaravanTrade: (offerId: string, qty: number) => void;
  onSummonCaravan: () => void;
  onTakeLoan: (amount: number, seasons: number) => void;
  onRepayLoan: (loanId: string, amount: number) => void;
  onBankReserve: (mode: 'deposit' | 'withdraw', amount: number) => void;
  onHostFestival: () => void;
  onHireGuard: (isMerc: boolean) => void;
  onRecruit: (recruitId: string) => void;
  onRefreshRecruits: () => void;
  onCraft: (recipeId: string) => void;
  onRushBuild: (buildingId: string) => void;
  onUpgradeBuild: (buildingId: string) => void;
  onStartBuild: (type: BuildingType | null) => void;
  onPetitionGenerated: (event: StoryEvent) => void;
  onUnlockPerk: (perkId: DevPerkId) => void;
  onTogglePolicy: (policyId: PolicyId) => void;
  onInstallBurgageExt: (buildingId: string, ext: BurgageExtension) => void;
  onBuyLivestock: (kind: 'oxen' | 'sheep' | 'horses') => void;
  onUnlockTradeRoute: (routeId: string) => void;
  onTaxRegionalWealth: () => void;
  onSetMilitiaStance: (stance: MilitiaStance) => void;
  onUpgradeRetinue: () => void;
  onRaidBanditCamp: (campId: string) => void;
  onClaimInfluence: () => void;
}

export function LedgerDrawer({
  tab,
  state,
  onChangeTab,
  onClose,
  onSelectVillager,
  onAssignJob,
  onUpdateTax,
  onTrade,
  onTradeWithVillager,
  onCaravanTrade,
  onSummonCaravan,
  onTakeLoan,
  onRepayLoan,
  onBankReserve,
  onHostFestival,
  onHireGuard,
  onRecruit,
  onRefreshRecruits,
  onCraft,
  onRushBuild,
  onUpgradeBuild,
  onStartBuild,
  onPetitionGenerated,
  onUnlockPerk,
  onTogglePolicy,
  onInstallBurgageExt,
  onBuyLivestock,
  onUnlockTradeRoute,
  onTaxRegionalWealth,
  onSetMilitiaStance,
  onUpgradeRetinue,
  onRaidBanditCamp,
  onClaimInfluence,
}: LedgerDrawerProps) {
  const [peopleFilter, setPeopleFilter] = useState<'living' | 'memorial'>('living');
  const [economyView, setEconomyView] = useState<'market' | 'caravan'>('market');
  const [petitionLoading, setPetitionLoading] = useState(false);
  const [petitionError, setPetitionError] = useState<string | null>(null);

  const living = getLivingVillagers(state);
  const departed = state.villagers.filter((v) => !v.alive);
  const { guards, mercenaries, totalPower } = getGuardCount(state);
  const loanRate = Math.round(getEffectiveLoanRate(state) * 100);
  const yieldRate = Math.round(getDepositYieldRate(state) * 100);
  const rank = CHARTER_RANKS[state.rankIndex];
  const nextRank = CHARTER_RANKS[state.rankIndex + 1];
  const fulfillment = getMarketFulfillment(state);
  const settlementName = SETTLEMENT_LEVEL_NAMES[Math.max(0, Math.min(SETTLEMENT_LEVEL_NAMES.length - 1, (state.settlementLevel ?? 1) - 1))];
  const hasTradingPost = state.buildings.some((b) => b.built && b.type === 'trading_post');

  async function handleRequestPetition() {
    if (petitionLoading) return;
    setPetitionLoading(true);
    setPetitionError(null);
    try {
      const res = await fetch('/api/council/petition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year: state.year,
          season: state.season,
          weather: state.weather,
          population: living.length,
          treasury: state.treasury,
          debt: state.loans.reduce((s, l) => s + l.remaining, 0),
          food: Math.round(state.commodities.grain.stock + state.commodities.bread.stock),
          sickCount: living.filter((v) => v.disease !== 'Healthy').length,
          unrest: state.unrest,
          landTax: state.taxes.landTax,
          guards: guards + mercenaries,
          lordName: state.lord.name,
          lordAge: state.lord.age,
          rank: rank.name,
          recentEvent: state.chronicle[0]?.text || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPetitionError(data?.error || 'Could not summon a petition.');
        return;
      }
      onPetitionGenerated({
        id: `ai_ev_${Date.now()}`,
        title: data.title,
        speaker: data.speaker,
        description: data.description,
        artKey: data.artKey || 'caravan',
        choices: data.choices,
      });
    } catch (err: unknown) {
      setPetitionError(err instanceof Error ? err.message : 'Network error requesting petition.');
    } finally {
      setPetitionLoading(false);
    }
  }

  const tabs: { id: LedgerTab; label: string; icon: typeof Users }[] = [
    { id: 'people', label: 'People', icon: Users },
    { id: 'recruit', label: 'Recruit', icon: UserPlus },
    { id: 'town', label: 'Town & Craft', icon: Hammer },
    { id: 'economy', label: 'Economy', icon: Landmark },
    { id: 'manor', label: 'Manor & Tech', icon: Crown },
    { id: 'dynasty', label: 'Dynasty', icon: ScrollText },
  ];

  return (
    <aside className="w-[460px] max-w-[94vw] h-full bg-[#1e1914]/96 border-r border-[#5b4b38] flex flex-col z-30 shadow-[12px_0_36px_rgba(0,0,0,0.45)] animate-panel-in select-text">
      {/* Header + Segmented Tabs */}
      <div className="px-4 pt-3 pb-2.5 border-b border-[#46392a] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  active ? 'bg-[#d4a24c] text-[#1a140f]' : 'text-[#c9b99e] hover:bg-[#2c241c] hover:text-[#f6ecd7]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#b8a589] hover:text-[#f6ecd7] cursor-pointer shrink-0"
          aria-label="Close ledger"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* ================= PEOPLE & JOBS ================= */}
        {tab === 'people' && (
          <>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 bg-[#29221b] p-0.5 rounded-sm border border-[#4a3d2e]">
                <button
                  type="button"
                  onClick={() => setPeopleFilter('living')}
                  className={`px-2.5 py-1 text-[11px] rounded-sm cursor-pointer ${
                    peopleFilter === 'living' ? 'bg-[#3d3328] text-[#f5e7cb]' : 'text-[#a8977d]'
                  }`}
                >
                  Living ({living.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPeopleFilter('memorial')}
                  className={`px-2.5 py-1 text-[11px] rounded-sm cursor-pointer ${
                    peopleFilter === 'memorial' ? 'bg-[#3d3328] text-[#f5e7cb]' : 'text-[#a8977d]'
                  }`}
                >
                  Memorial ({departed.length})
                </button>
              </div>
              <span className="text-[11px] text-[#a9987e] tabular-nums">
                Births: {state.totalBirths} · Deaths: {state.totalDeaths}
              </span>
            </div>

            {peopleFilter === 'living' ? (
              <div className="divide-y divide-[#332a20]">
                {living.map((v) => (
                  <div key={v.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectVillager(v.id)}
                        className="text-left font-medium text-[#f2e5cb] hover:text-[#f0c76f] cursor-pointer truncate block"
                      >
                        {v.name} {v.surname}
                      </button>
                      <div className="text-[11px] text-[#ab9a7f] tabular-nums">
                        Age {Math.floor(v.age)} · {v.lifeStage} · {v.disease !== 'Healthy' ? (
                          <span className="text-[#ef7c72]">{v.disease}</span>
                        ) : (
                          getMentalState(v.mentalHealth)
                        )} · H:{Math.round(v.hunger)} S:{Math.round(v.stress)}
                      </div>
                      {v.talents && v.talents.length > 0 && (
                        <div className="text-[10.5px] text-[#d6b877] truncate">
                          {v.talents.map((t) => `${t.tier} ${TALENT_DEFS[t.id].label}`).join(' · ')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {v.lifeStage === 'Child' ? (
                        <span className="text-[11px] text-[#9b8c74]">Child</span>
                      ) : v.isMercenary ? (
                        <span className="text-[11px] text-[#e6c06f]">Mercenary</span>
                      ) : (
                        <select
                          value={v.job}
                          onChange={(e) => onAssignJob(v.id, e.target.value as JobId)}
                          className="bg-[#29211a] border border-[#4d3f2f] rounded-sm px-1.5 py-1 text-[11px] text-[#ece0c5] focus:outline-none focus:border-[#d4a24c]"
                        >
                          {ASSIGNABLE_JOBS.map((j) => (
                            <option key={j} value={j}>{JOB_DEFS[j].label}</option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectVillager(v.id)}
                        className="px-2 py-1 text-[11px] bg-[#2e261e] hover:bg-[#3c3227] border border-[#544432] text-[#e8d9bc] rounded-sm cursor-pointer"
                      >
                        Talk
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : departed.length === 0 ? (
              <p className="text-[#9e8e75] py-6 text-center">No villagers have passed away yet.</p>
            ) : (
              <div className="divide-y divide-[#332a20]">
                {departed.map((v) => (
                  <div key={v.id} className="py-2.5">
                    <div className="font-medium text-[#d8cbb2]">
                      {v.name} {v.surname} <span className="text-[#9e8e75] tabular-nums">({v.birthYear}–{v.deathYear})</span>
                    </div>
                    <div className="text-[11px] text-[#a59378]">
                      Age {Math.floor(v.age)} · {v.deathCause}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ================= ECONOMY, TAX, CARAVAN & BANK ================= */}
        {tab === 'economy' && (
          <>
            <div className="flex items-center gap-1 bg-[#29221b] p-0.5 rounded-sm border border-[#4a3d2e]">
              <button
                type="button"
                onClick={() => setEconomyView('market')}
                className={`flex-1 px-2.5 py-1.5 text-[11px] rounded-sm cursor-pointer transition-colors ${
                  economyView === 'market' ? 'bg-[#d4a24c] text-[#1a140f] font-semibold' : 'text-[#c9b99e] hover:text-[#f6ecd7]'
                }`}
              >
                Market, Taxes &amp; Bank
              </button>
              <button
                type="button"
                onClick={() => setEconomyView('caravan')}
                className={`flex-1 px-2.5 py-1.5 text-[11px] rounded-sm cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                  economyView === 'caravan' ? 'bg-[#d4a24c] text-[#1a140f] font-semibold' : 'text-[#c9b99e] hover:text-[#f6ecd7]'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Caravan &amp; Traders</span>
              </button>
            </div>

            {economyView === 'caravan' && (
              <>
                {/* Travelling Merchant Caravan */}
                <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#f3e6cc] flex items-center gap-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                        <Truck className="w-4 h-4 text-[#d4a24c]" />
                        <span>Travelling Merchant</span>
                      </h3>
                      <p className="text-[11px] text-[#a9987d]">
                        {state.travellingMerchant?.active
                          ? `${state.travellingMerchant.name} of ${state.travellingMerchant.origin} · Departs in ${state.travellingMerchant.daysLeft}d`
                          : 'Road caravan is currently away between market towns.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onSummonCaravan}
                      disabled={state.treasury < 15}
                      className="px-2.5 py-1.5 text-[11px] bg-[#2a221a] hover:bg-[#382e24] disabled:opacity-40 border border-[#544432] text-[#ebd9b8] rounded-sm cursor-pointer shrink-0"
                    >
                      Summon (15c)
                    </button>
                  </div>

                  {state.travellingMerchant?.active ? (
                    <div className="space-y-2">
                      <p className="text-[11px] italic text-[#d8c7a7] bg-[#251f19] border border-[#3e3226] px-2.5 py-1.5 rounded-sm">
                        “{state.travellingMerchant.quote}”
                      </p>
                      <div className="divide-y divide-[#332a20]">
                        {state.travellingMerchant.offers.map((offer) => {
                          const com = state.commodities[offer.commodity];
                          const qty = Math.min(4, offer.remainingQty);
                          const cost = offer.unitPrice * qty;
                          const canDo =
                            offer.remainingQty > 0 &&
                            (offer.mode === 'buy' ? state.treasury >= cost : com.stock >= qty);
                          return (
                            <div key={offer.id} className="py-2 flex items-center justify-between gap-2 tabular-nums">
                              <div className="min-w-0">
                                <div className="text-[#f1e4c9] font-medium">
                                  {offer.mode === 'buy' ? 'Buy' : 'Sell'} {com.label} · {offer.unitPrice}c/ea
                                </div>
                                <div className="text-[10.5px] text-[#a6957b]">
                                  {offer.note} · {offer.remainingQty}/{offer.maxQty} left
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={!canDo}
                                onClick={() => onCaravanTrade(offer.id, qty)}
                                className={`px-2.5 py-1 text-[11px] rounded-sm shrink-0 cursor-pointer disabled:opacity-40 ${
                                  offer.mode === 'buy'
                                    ? 'bg-[#362b1c] hover:bg-[#463825] border border-[#7c6137] text-[#f5dfb1]'
                                    : 'bg-[#283326] hover:bg-[#334031] border border-[#52694f] text-[#d5ead0]'
                                }`}
                              >
                                {offer.remainingQty <= 0
                                  ? 'Sold Out'
                                  : offer.mode === 'buy'
                                    ? `Buy ${qty} (${cost}c)`
                                    : `Sell ${qty} (+${cost}c)`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#9e8e75] py-2">
                      Send a courier for 15c or wait for the next merchant wagon to cross the stone bridge.
                    </p>
                  )}
                </section>

                {/* Permanent Trade Routes (Trading Post) */}
                <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#f3e6cc] flex items-center gap-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                        <Store className="w-4 h-4 text-[#d4a24c]" />
                        <span>Permanent Trade Routes</span>
                      </h3>
                      <p className="text-[11px] text-[#a9987d]">
                        {hasTradingPost
                          ? 'Trading Post active: established routes exchange wares automatically each dawn.'
                          : 'Build a Trading Post to open automated regional trade routes.'}
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-[#332a20]">
                    {(state.tradeRoutes ?? []).map((route) => {
                      const label = state.commodities[route.commodity]?.label ?? route.commodity;
                      const canOpen = hasTradingPost && !route.unlocked && (state.regionalWealth ?? 0) >= route.unlockCost;
                      return (
                        <div key={route.id} className="py-2 flex items-center justify-between gap-2 tabular-nums">
                          <div className="min-w-0">
                            <div className="text-[#f1e4c9] font-medium">
                              {route.mode === 'export' ? 'Export' : 'Import'} {label} ({route.town})
                            </div>
                            <div className="text-[10.5px] text-[#a6957b]">
                              {route.dailyVolume}/day @ {route.unitPrice}c/ea · {route.unlocked ? 'Active Route' : `Charter ${route.unlockCost}w`}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={route.unlocked || !canOpen}
                            onClick={() => onUnlockTradeRoute(route.id)}
                            className={`px-2.5 py-1 text-[11px] rounded-sm shrink-0 cursor-pointer disabled:opacity-40 ${
                              route.unlocked
                                ? 'bg-[#253324] border border-[#4e6d4b] text-[#cce6c8]'
                                : 'bg-[#362b1c] hover:bg-[#463825] border border-[#7c6137] text-[#f5dfb1]'
                            }`}
                          >
                            {route.unlocked ? 'Open' : `Charter (${route.unlockCost}w)`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Direct Trade with Townspeople (Farmers, Fishers, Woodcutters, Miners, Merchants...) */}
                <section className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-[#f3e6cc] flex items-center gap-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                    <Store className="w-4 h-4 text-[#d4a24c]" />
                    <span>Trade with Townspeople</span>
                  </h3>
                  <p className="text-[11px] text-[#a9987d]">
                    Deal directly with your farmers, fishers, woodcutters, quarry miners, bakers, and merchants.
                  </p>
                  <div className="space-y-2.5">
                    {living
                      .filter((v) => v.lifeStage !== 'Child' && getVillagerTradeOffers(state, v).length > 0)
                      .slice(0, 12)
                      .map((v) => {
                        const offers = getVillagerTradeOffers(state, v);
                        return (
                          <div key={v.id} className="p-2.5 bg-[#262019] border border-[#403428] rounded-sm space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <button
                                type="button"
                                onClick={() => onSelectVillager(v.id)}
                                className="font-semibold text-[#f5e7cb] hover:text-[#f0c76f] cursor-pointer"
                              >
                                {v.name} {v.surname}
                              </button>
                              <span className="text-[#b8a589] tabular-nums">
                                {JOB_DEFS[v.job].label} · Purse {Math.round(v.wealth)}c
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {offers.map((offer) => {
                                const com = state.commodities[offer.commodity];
                                const qty = 4;
                                const cost = offer.unitPrice * qty;
                                const canDo = offer.mode === 'buy' ? state.treasury >= cost : com.stock >= qty;
                                return (
                                  <button
                                    key={offer.id}
                                    type="button"
                                    disabled={!canDo}
                                    onClick={() => onTradeWithVillager(v.id, offer.commodity, offer.mode, offer.unitPrice, qty)}
                                    className={`px-2 py-1 text-[10.5px] rounded-sm cursor-pointer disabled:opacity-40 tabular-nums ${
                                      offer.mode === 'buy'
                                        ? 'bg-[#33291b] hover:bg-[#423523] border border-[#6e5838] text-[#f4dfb0]'
                                        : 'bg-[#263124] hover:bg-[#313f2f] border border-[#4d634a] text-[#d5ead0]'
                                    }`}
                                  >
                                    {offer.mode === 'buy'
                                      ? `Buy ${qty} ${com.label} (${cost}c)`
                                      : `Sell ${qty} ${com.label} (+${cost}c)`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </section>
              </>
            )}

            {economyView === 'market' && (
              <>
            {/* Regional Wealth & Manor Tithe + Livestock Herd */}
            <section className="space-y-3 pb-4 border-b border-[#3a2f23]">
              <div className="flex items-center justify-between gap-2 bg-[#262019] border border-[#473a2c] p-2.5 rounded-sm tabular-nums">
                <div>
                  <div className="text-[11px] text-[#b4a183]">Settlement Regional Wealth</div>
                  <div className="text-base font-semibold text-[#f5e3ba]">{Math.round(state.regionalWealth ?? 85)}w</div>
                </div>
                <button
                  type="button"
                  disabled={(state.regionalWealth ?? 0) < 25}
                  onClick={onTaxRegionalWealth}
                  className="px-2.5 py-1.5 text-[11px] bg-[#362b1c] hover:bg-[#463825] disabled:opacity-40 border border-[#7c6137] text-[#f5dfb1] rounded-sm cursor-pointer"
                >
                  Collect 35% Manor Tithe
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#c7b79b] tabular-nums">
                  <span className="font-semibold text-[#f0e1c4]">Estate Livestock Herd</span>
                  <span>Oxen speed builds &amp; plows · Sheep yield wool</span>
                </div>
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <button
                    type="button"
                    disabled={state.treasury < 28}
                    onClick={() => onBuyLivestock('oxen')}
                    className="p-2 bg-[#282119] hover:bg-[#342b21] disabled:opacity-40 border border-[#524332] rounded-sm text-left cursor-pointer"
                  >
                    <div className="text-[#f3e6cc] font-semibold">Oxen: {state.livestock?.oxen ?? 0}</div>
                    <div className="text-[10.5px] text-[#d4a24c]">Buy Ox (28c)</div>
                  </button>
                  <button
                    type="button"
                    disabled={state.treasury < 18}
                    onClick={() => onBuyLivestock('sheep')}
                    className="p-2 bg-[#282119] hover:bg-[#342b21] disabled:opacity-40 border border-[#524332] rounded-sm text-left cursor-pointer"
                  >
                    <div className="text-[#f3e6cc] font-semibold">Sheep: {state.livestock?.sheep ?? 0}</div>
                    <div className="text-[10.5px] text-[#d4a24c]">Buy Sheep (18c)</div>
                  </button>
                  <button
                    type="button"
                    disabled={state.treasury < 36}
                    onClick={() => onBuyLivestock('horses')}
                    className="p-2 bg-[#282119] hover:bg-[#342b21] disabled:opacity-40 border border-[#524332] rounded-sm text-left cursor-pointer"
                  >
                    <div className="text-[#f3e6cc] font-semibold">Horses: {state.livestock?.horses ?? 0}</div>
                    <div className="text-[10.5px] text-[#d4a24c]">Buy Horse (36c)</div>
                  </button>
                </div>
              </div>
            </section>

            {/* Tax Policies */}
            <section className="space-y-3 pb-4 border-b border-[#3a2f23]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                  Taxation &amp; Rations
                </h3>
                <span className="text-[11px] text-[#b8a589] tabular-nums">
                  Unrest: <strong className={state.unrest > 55 ? 'text-[#f0766d]' : 'text-[#e8d9bc]'}>{Math.round(state.unrest)}%</strong>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[#c7b79b] tabular-nums">
                    <span>Land Tax</span>
                    <span>{state.taxes.landTax}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    value={state.taxes.landTax}
                    onChange={(e) => onUpdateTax({ landTax: Number(e.target.value) })}
                    className="w-full accent-[#d4a24c]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[#c7b79b] tabular-nums">
                    <span>Market Tariff</span>
                    <span>{state.taxes.marketTariff}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    value={state.taxes.marketTariff}
                    onChange={(e) => onUpdateTax({ marketTariff: Number(e.target.value) })}
                    className="w-full accent-[#d4a24c]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[#c7b79b] tabular-nums">
                    <span>Hearth Tax</span>
                    <span>{state.taxes.hearthTax}c</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    value={state.taxes.hearthTax}
                    onChange={(e) => onUpdateTax({ hearthTax: Number(e.target.value) })}
                    className="w-full accent-[#d4a24c]"
                  />
                </label>

                <div className="space-y-1">
                  <div className="text-[11px] text-[#c7b79b]">Ration Allowance</div>
                  <select
                    value={state.taxes.rationAllowance}
                    onChange={(e) => onUpdateTax({ rationAllowance: e.target.value as TaxPolicy['rationAllowance'] })}
                    className="w-full bg-[#2a221a] border border-[#524231] rounded-sm px-2 py-1 text-xs text-[#f2e5cb]"
                  >
                    <option value="Scant">Scant (-28% food)</option>
                    <option value="Standard">Standard</option>
                    <option value="Generous">Generous (+25% food)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#b4a285] tabular-nums pt-1">
                <span>Last Season Taxes: +{Math.round(state.seasonalTaxRevenue)}c</span>
                <span>Wages Paid: -{Math.round(state.seasonalWagesPaid)}c</span>
              </div>
            </section>

            {/* Dynamic Market Trade */}
            <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
              <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                Dynamic Market Trade
              </h3>
              <div className="divide-y divide-[#332a20]">
                {(Object.keys(state.commodities) as CommodityId[]).map((id) => {
                  const c = state.commodities[id];
                  return (
                    <div key={id} className="py-1.5 flex items-center justify-between gap-2 tabular-nums">
                      <div className="min-w-0">
                        <span className="text-[#f1e4c9] font-medium">{c.label}</span>
                        <span className="ml-2 text-[11px] text-[#aa9a80]">Stock {Math.round(c.stock)}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-[#e5d4b2] w-14 text-right">
                          {c.price}c{' '}
                          <span className={c.trend > 0 ? 'text-[#f08b82]' : c.trend < 0 ? 'text-[#8ec989]' : 'text-[#8c7e68]'}>
                            {c.trend > 0 ? '↑' : c.trend < 0 ? '↓' : '–'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onTrade(id, 'buy', 10)}
                          className="px-2 py-0.5 text-[11px] bg-[#2c241c] hover:bg-[#3b3025] border border-[#544432] text-[#f0dfb8] rounded-sm cursor-pointer"
                        >
                          Buy 10
                        </button>
                        <button
                          type="button"
                          onClick={() => onTrade(id, 'sell', 10)}
                          className="px-2 py-0.5 text-[11px] bg-[#282f25] hover:bg-[#323b2e] border border-[#51634c] text-[#d5ead0] rounded-sm cursor-pointer"
                        >
                          Sell 10
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Royal Charter Bank */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                  Royal Charter Bank
                </h3>
                <span className="text-[11px] text-[#c7b79b] tabular-nums">
                  Credit Rating: <strong className="text-[#f0d082]">{Math.round(state.creditRating)}</strong>
                </span>
              </div>

              <div className="flex items-center justify-between bg-[#262019] border border-[#473a2c] p-3 rounded-sm tabular-nums">
                <div>
                  <div className="text-[11px] text-[#b4a183]">Reserve Deposit ({yieldRate}% / season)</div>
                  <div className="text-base font-semibold text-[#f5e3ba]">{Math.round(state.bankDeposit)}c</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onBankReserve('deposit', 50)}
                    className="px-2.5 py-1 text-[11px] bg-[#362c21] hover:bg-[#443729] border border-[#6e593d] text-[#f4e2bc] rounded-sm cursor-pointer"
                  >
                    +50c
                  </button>
                  <button
                    type="button"
                    onClick={() => onBankReserve('withdraw', 50)}
                    className="px-2.5 py-1 text-[11px] bg-[#2c251e] hover:bg-[#3a3127] border border-[#524333] text-[#e1d2b7] rounded-sm cursor-pointer"
                  >
                    -50c
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] text-[#b8a589] tabular-nums">
                  New Loan Terms: {loanRate}% interest per season
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTakeLoan(100, 6)}
                    className="flex-1 py-1.5 bg-[#2f261b] hover:bg-[#3e3223] border border-[#6e5838] text-[#f5dfb1] rounded-sm cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Coins className="w-3.5 h-3.5 text-[#d4a24c]" />
                    <span>Borrow 100c (6 seas.)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTakeLoan(250, 10)}
                    className="flex-1 py-1.5 bg-[#2f261b] hover:bg-[#3e3223] border border-[#6e5838] text-[#f5dfb1] rounded-sm cursor-pointer"
                  >
                    Borrow 250c (10 seas.)
                  </button>
                </div>
              </div>

              {state.loans.length > 0 && (
                <div className="divide-y divide-[#332a20] pt-1">
                  {state.loans.map((l) => (
                    <div key={l.id} className="py-2 flex items-center justify-between gap-2 tabular-nums">
                      <div>
                        <div className="text-[#f0e1c4] font-medium">{l.lender}</div>
                        <div className="text-[11px] text-[#b5a284]">
                          Owed: <span className="text-[#f08b82]">{Math.round(l.remaining)}c</span> · {l.seasonsRemaining} seasons left · {Math.round(l.interestRatePerSeason * 100)}%/seas
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRepayLoan(l.id, 50)}
                        className="px-2.5 py-1 text-[11px] bg-[#2a3328] hover:bg-[#354032] border border-[#54684f] text-[#d5ead0] rounded-sm cursor-pointer"
                      >
                        Pay 50c
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
              </>
            )}
          </>
        )}

        {/* ================= MANOR LORDS: APPROVAL, TECH TREE, POLICIES & MILITIA ================= */}
        {tab === 'manor' && (
          <>
            {/* Settlement Level, Approval & Market Fulfillment */}
            <section className="space-y-3 pb-4 border-b border-[#3a2f23]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#f3e6cc] flex items-center gap-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                    <Crown className="w-4 h-4 text-[#d4a24c]" />
                    <span>{settlementName} · Lv.{state.settlementLevel ?? 1}</span>
                  </h3>
                  <p className="text-[11px] text-[#a9987d]">
                    {(state.approval ?? 64) >= 50
                      ? 'Approval >= 50%: New settler families immigrate every 5 days.'
                      : 'Approval below 50%: Fulfill market needs or cut taxes to attract settlers.'}
                  </p>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className={`text-base font-semibold ${(state.approval ?? 64) >= 50 ? 'text-[#9bd48e]' : 'text-[#f08b6d]'}`}>
                    {Math.round(state.approval ?? 64)}%
                  </div>
                  <div className="text-[10px] text-[#a9987d]">Approval</div>
                </div>
              </div>

              {/* Market Fulfillment Breakdown */}
              <div className="grid grid-cols-2 gap-1.5 bg-[#251f18] border border-[#3e3226] p-2.5 rounded-sm text-[11px] tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-[#c7b79b]">Food Variety</span>
                  <span className={fulfillment.foodVariety >= 2 ? 'text-[#9bd48e]' : 'text-[#e5c16c]'}>{fulfillment.foodVariety}/4 types</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#c7b79b]">Firewood Fuel</span>
                  <span className={fulfillment.hasFirewood ? 'text-[#9bd48e]' : 'text-[#f08b6d]'}>{fulfillment.hasFirewood ? 'Supplied' : 'Low'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#c7b79b]">Clothing</span>
                  <span className={fulfillment.hasClothing ? 'text-[#9bd48e]' : 'text-[#a6957b]'}>{fulfillment.hasClothing ? 'Supplied' : 'Scarce'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#c7b79b]">Church &amp; Tavern</span>
                  <span className={fulfillment.hasChapel && fulfillment.hasTavern ? 'text-[#9bd48e]' : 'text-[#e5c16c]'}>
                    {fulfillment.hasChapel ? 'Church' : '–'} / {fulfillment.hasTavern ? 'Tavern' : '–'}
                  </span>
                </div>
              </div>

              {/* Shire Influence */}
              <div className="flex items-center justify-between gap-2 bg-[#262019] border border-[#473a2c] p-2.5 rounded-sm tabular-nums">
                <div>
                  <div className="text-[11px] text-[#b4a183]">Shire Influence</div>
                  <div className="text-sm font-semibold text-[#f5e3ba]">{Math.round(state.influence ?? 60)} Influence</div>
                </div>
                <button
                  type="button"
                  disabled={(state.influence ?? 0) < 100}
                  onClick={onClaimInfluence}
                  className="px-2.5 py-1.5 text-[11px] bg-[#362b1c] hover:bg-[#463825] disabled:opacity-40 border border-[#7c6137] text-[#f5dfb1] rounded-sm cursor-pointer"
                >
                  Claim Shire Honor (100 Inf)
                </button>
              </div>
            </section>

            {/* 4-Branch Settlement Development Tree */}
            <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                  Development Tree
                </h3>
                <span className="text-[11px] font-semibold text-[#e6be6c] tabular-nums">
                  Available Points: {state.devPoints ?? 0}
                </span>
              </div>

              {(['Farming', 'Forestry', 'Trade', 'Manor'] as DevBranch[]).map((branch) => {
                const perks = DEV_PERKS.filter((p) => p.branch === branch);
                return (
                  <div key={branch} className="space-y-1.5 bg-[#241e18] border border-[#3d3125] p-2.5 rounded-sm">
                    <div className="text-[11px] font-semibold text-[#d4a24c] uppercase tracking-wider">{branch}</div>
                    <div className="space-y-1.5">
                      {perks.map((perk) => {
                        const unlocked = (state.unlockedPerks ?? []).includes(perk.id);
                        const prereqMet = !perk.requires || (state.unlockedPerks ?? []).includes(perk.requires);
                        const canUnlock = !unlocked && prereqMet && (state.devPoints ?? 0) >= 1;
                        return (
                          <div key={perk.id} className="flex items-center justify-between gap-2 pt-1 border-t border-[#32281e] first:border-t-0 first:pt-0">
                            <div className="min-w-0">
                              <div className="text-[#f1e4c9] font-medium flex items-center gap-1">
                                {unlocked && <Check className="w-3 h-3 text-[#8fd182]" />}
                                <span>{perk.label}</span>
                              </div>
                              <div className="text-[10.5px] text-[#a9987d]">{perk.summary}</div>
                            </div>
                            <button
                              type="button"
                              disabled={!canUnlock}
                              onClick={() => onUnlockPerk(perk.id)}
                              className={`px-2 py-1 text-[10.5px] rounded-sm shrink-0 cursor-pointer disabled:opacity-40 ${
                                unlocked
                                  ? 'bg-[#253324] border border-[#4d6b4a] text-[#cde8c9]'
                                  : 'bg-[#d4a24c] hover:bg-[#e3b562] text-[#1a140f] font-semibold'
                              }`}
                            >
                              {unlocked ? 'Learned' : prereqMet ? 'Learn (1pt)' : 'Locked'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Manor Charter Policies */}
            <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
              <h3 className="text-sm font-semibold text-[#f3e6cc] flex items-center gap-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                <Flame className="w-4 h-4 text-[#d4a24c]" />
                <span>Manor Charter Policies</span>
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {MANOR_POLICIES.map((pol) => {
                  const active = (state.policies ?? []).includes(pol.id);
                  return (
                    <div key={pol.id} className="p-2.5 bg-[#251f18] border border-[#403428] rounded-sm flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-[#f2e5cb]">{pol.label}</div>
                        <div className="text-[10.5px] text-[#a9987d]">{pol.summary}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTogglePolicy(pol.id)}
                        className={`px-2.5 py-1 text-[11px] rounded-sm shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#d4a24c] text-[#1a140f] font-semibold'
                            : 'bg-[#2e261e] hover:bg-[#3a3026] border border-[#564533] text-[#e5d5b7]'
                        }`}
                      >
                        {active ? 'Active' : 'Enact'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Militia Rally, Retinue Armor & Bandit Camps */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f3e6cc] flex items-center gap-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                  <Shield className="w-4 h-4 text-[#d4a24c]" />
                  <span>Militia, Retinue &amp; Bandit Camps</span>
                </h3>
                <span className="text-[11px] text-[#d9bd83] tabular-nums">Power {totalPower}</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['work', 'rally', 'patrol'] as MilitiaStance[]).map((stance) => {
                  const active = (state.militiaStance ?? 'work') === stance;
                  return (
                    <button
                      key={stance}
                      type="button"
                      onClick={() => onSetMilitiaStance(stance)}
                      className={`py-1.5 text-[11px] rounded-sm cursor-pointer capitalize ${
                        active
                          ? 'bg-[#d4a24c] text-[#1a140f] font-semibold'
                          : 'bg-[#282119] hover:bg-[#342b21] border border-[#4e4031] text-[#dfd0b3]'
                      }`}
                    >
                      {stance === 'work' ? 'Stand Down' : stance === 'rally' ? 'Rally Square' : 'Border Patrol'}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 bg-[#262019] border border-[#473a2c] p-2.5 rounded-sm tabular-nums">
                <div>
                  <div className="text-[#f1e4c9] font-medium">Lord&apos;s Retinue Armor · Tier {state.retinueTier ?? 1}/3</div>
                  <div className="text-[10.5px] text-[#a9987d]">Boosts guard &amp; mercenary combat power across the valley</div>
                </div>
                <button
                  type="button"
                  disabled={(state.retinueTier ?? 1) >= 3 || state.treasury < ((state.retinueTier ?? 1) * 55)}
                  onClick={onUpgradeRetinue}
                  className="px-2.5 py-1 text-[11px] bg-[#362b1c] hover:bg-[#463825] disabled:opacity-40 border border-[#7c6137] text-[#f5dfb1] rounded-sm cursor-pointer shrink-0"
                >
                  {(state.retinueTier ?? 1) >= 3 ? 'Maxed' : `Forge (${(state.retinueTier ?? 1) * 55}c)`}
                </button>
              </div>

              <div className="space-y-1.5">
                {(state.banditCamps ?? []).length === 0 ? (
                  <p className="text-[11px] text-[#a9987d] bg-[#241e18] border border-[#3d3125] p-2.5 rounded-sm">
                    All nearby bandit camps have been cleared from the shire.
                  </p>
                ) : (
                  (state.banditCamps ?? []).map((camp) => (
                    <div key={camp.id} className="p-2.5 bg-[#261d1b] border border-[#5a3531] rounded-sm flex items-center justify-between gap-2 tabular-nums">
                      <div className="min-w-0">
                        <div className="text-[#f4dcd8] font-medium flex items-center gap-1">
                          <Swords className="w-3.5 h-3.5 text-[#e37b72]" />
                          <span>{camp.name}</span>
                        </div>
                        <div className="text-[10.5px] text-[#c7a19c]">
                          Strength {camp.strength} · Raid in {camp.daysUntilRaid}d · {camp.lootGold}c &amp; {camp.influenceReward} Inf
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={totalPower <= 0}
                        onClick={() => onRaidBanditCamp(camp.id)}
                        className="px-2.5 py-1 text-[11px] bg-[#662c27] hover:bg-[#7d3630] disabled:opacity-40 border border-[#a8554d] text-[#ffe1dd] rounded-sm cursor-pointer shrink-0"
                      >
                        Raid Camp
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}

        {/* ================= DYNASTY & CHRONICLE ================= */}
        {tab === 'dynasty' && (
          <>
            <section className="flex items-start gap-3.5 pb-4 border-b border-[#3a2f23]">
              <img
                src={ART_ASSETS.lordPortrait}
                alt={state.lord.name}
                referrerPolicy="no-referrer"
                className="w-20 h-20 object-cover rounded-sm border border-[#725b3e] shrink-0 bg-[#2b221a]"
              />
              <div className="space-y-1 min-w-0">
                <h3
                  className="text-lg font-semibold text-[#f7ecd6] leading-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {state.lord.name}
                </h3>
                <div className="text-[11px] text-[#d8b878]">
                  Generation {state.lord.generation} · {state.lord.title}
                </div>
                <div className="text-[11px] text-[#b8a589] tabular-nums">
                  Age {state.lord.age} · Spouse: {state.lord.spouseName} · Heir: {state.lord.heirName} (age {state.lord.heirAge})
                </div>
                <div className="text-[11px] text-[#e1d2b7] tabular-nums pt-0.5">
                  Prestige: {Math.round(state.prestige)} {nextRank ? `/ ${nextRank.prestigeRequired} for ${nextRank.name}` : '(Highest Rank)'}
                </div>
              </div>
            </section>

            {/* Lord Actions */}
            <div className="flex items-center gap-2 pb-3 border-b border-[#3a2f23]">
              <button
                type="button"
                onClick={onHostFestival}
                disabled={state.festivalCooldown > 0}
                className="flex-1 py-2 px-3 bg-[#362b1c] hover:bg-[#463825] disabled:opacity-50 border border-[#81653b] text-[#f6e2b3] rounded-sm cursor-pointer"
              >
                {state.festivalCooldown > 0 ? `Feast (${state.festivalCooldown}d)` : 'Host Lantern Feast (40c)'}
              </button>
              <button
                type="button"
                onClick={() => void handleRequestPetition()}
                disabled={petitionLoading}
                className="flex-1 py-2 px-3 bg-[#28221c] hover:bg-[#352d24] disabled:opacity-50 border border-[#61503c] text-[#f2e4c7] rounded-sm cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#d4a24c]" />
                <span>{petitionLoading ? 'Summoning...' : 'Hear Council Petition'}</span>
              </button>
            </div>
            {petitionError && (
              <p className="text-[11px] text-[#f2958d] bg-[#361e1c] border border-[#723632] rounded-sm px-2.5 py-1.5">
                {petitionError}
              </p>
            )}

            {/* Past Dynasty Lineage */}
            {state.dynastyHistory.length > 0 && (
              <section className="space-y-2 pb-3 border-b border-[#3a2f23]">
                <h4 className="text-xs font-semibold text-[#e8d7b6]">Lineage History</h4>
                {state.dynastyHistory.map((d) => (
                  <div key={d.id} className="text-[11px] text-[#b9a789] tabular-nums">
                    Gen {d.generation}: <span className="text-[#f0e1c4]">{d.name}</span> ({d.reignStartYear}–{d.reignEndYear}) · {d.causeOfDeath}
                  </div>
                ))}
              </section>
            )}

            {/* Chronicle Log */}
            <section className="space-y-2">
              <h4 className="text-xs font-semibold text-[#e8d7b6]">Estate Chronicle</h4>
              <div className="space-y-2">
                {state.chronicle.slice(0, 22).map((c) => (
                  <div key={c.id} className="text-[11px] leading-relaxed border-b border-[#2e261d] pb-1.5">
                    <span className="text-[#a89578] tabular-nums mr-1.5">
                      [{c.season.slice(0, 3)} {c.day}, {c.year}]
                    </span>
                    <span className="text-[#dfd0b4]">{c.text}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* ================= RECRUITMENT BOARD & WATCH ================= */}
        {tab === 'recruit' && (
          <>
            <section className="space-y-3 pb-4 border-b border-[#3a2f23]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                    Town Recruitment Board
                  </h3>
                  <p className="text-[11px] text-[#a9987d]">
                    Hire skilled builders, artisans, scholars, and sellswords with unique talents.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRefreshRecruits}
                  className="px-2.5 py-1.5 text-[11px] bg-[#2a221a] hover:bg-[#382e24] border border-[#544432] text-[#ebd9b8] rounded-sm cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Seek ({state.recruitRefreshCost ?? 12}c)</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {(state.recruits ?? []).length === 0 ? (
                  <p className="text-[11px] text-[#9e8e75] py-4 text-center">
                    No travelers waiting at the square. Send riders for new applicants or wait for next season.
                  </p>
                ) : (
                  (state.recruits ?? []).map((cand) => {
                    const tDef = TALENT_DEFS[cand.talent.id];
                    const canAfford = state.treasury >= cand.signOnFee;
                    return (
                      <div key={cand.id} className="p-3 bg-[#262019] border border-[#473a2c] rounded-sm space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-[#f5e7cb]">
                              {cand.name} {cand.surname}{' '}
                              <span className="font-normal text-[#b7a485] text-[11px]">
                                · Age {cand.age} · {JOB_DEFS[cand.job].label}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#d6b877] flex items-center gap-1 mt-0.5">
                              <Sparkles className="w-3 h-3 shrink-0" />
                              <span>{cand.talent.tier} {tDef.label}</span>
                              <span className="text-[#9e8e75]">· {tDef.summary}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onRecruit(cand.id)}
                            className="px-2.5 py-1.5 text-[11px] bg-[#d4a24c] hover:bg-[#e3b562] disabled:opacity-40 text-[#1a140f] font-semibold rounded-sm cursor-pointer shrink-0"
                          >
                            Hire {cand.signOnFee}c
                          </button>
                        </div>
                        <p className="text-[11px] italic text-[#cbb99b]">“{cand.quote}”</p>
                        <div className="text-[10.5px] text-[#a6957b] tabular-nums flex items-center justify-between">
                          <span>Trait: {cand.trait} · Skill {cand.skill} · Combat {cand.combatSkill}</span>
                          <span>Wage: {cand.expectedWage}c/seas</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                  Quick Garrison Enlistment
                </h3>
                <span className="text-[11px] text-[#d9bd83] tabular-nums">Combat Power: {totalPower}</span>
              </div>
              <div className="text-[11px] text-[#b8a589] tabular-nums">
                Militia Guards: {guards} (7c/seas) · Mercenaries: {mercenaries} (14c/seas) · Raids Repelled: {state.raidsRepelled}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onHireGuard(false)}
                  className="flex-1 py-2 px-3 bg-[#28313b] hover:bg-[#323e4a] border border-[#4e6175] text-[#dbe8f5] rounded-sm cursor-pointer"
                >
                  Enlist Guard (28c)
                </button>
                <button
                  type="button"
                  onClick={() => onHireGuard(true)}
                  className="flex-1 py-2 px-3 bg-[#3c2623] hover:bg-[#4a2f2b] border border-[#7c4841] text-[#f5d8d4] rounded-sm cursor-pointer"
                >
                  Hire Mercenary (55c)
                </button>
              </div>
            </section>
          </>
        )}

        {/* ================= TOWN CONSTRUCTION, CRAFTING & UPGRADES ================= */}
        {tab === 'town' && (
          <>
            {/* Live Farm Lifecycle Progress */}
            {state.buildings.some((b) => b.built && b.type === 'farm') && (
              <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
                <h3 className="text-sm font-semibold text-[#f3e6cc] flex items-center gap-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                  <Sprout className="w-4 h-4 text-[#8dc464]" />
                  <span>Farm Field Cycles</span>
                </h3>
                <div className="space-y-2">
                  {state.buildings
                    .filter((b) => b.built && b.type === 'farm')
                    .map((b) => {
                      const pct = Math.min(100, Math.round((b.cropGrowth ?? 0) * 100));
                      const stageLabel = getFarmStageLabel(b.farmStage);
                      const barCol =
                        b.farmStage === 'harvesting' || b.farmStage === 'ripening'
                          ? 'bg-[#e3b549]'
                          : b.farmStage === 'fallow'
                            ? 'bg-[#8ea5b3]'
                            : b.farmStage === 'plowing'
                              ? 'bg-[#8e6742]'
                              : 'bg-[#6ca652]';
                      return (
                        <div key={b.id} className="p-2.5 bg-[#262019] border border-[#443728] rounded-sm space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className="font-medium text-[#f4e6ca]">{b.name}</span>
                            <span className="text-[#d6be86]">{stageLabel} · {pct}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-[#332a21] rounded-xs overflow-hidden">
                            <div className={`h-full transition-all duration-300 ${barCol}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            )}

            {/* Active Construction Sites */}
            {state.buildings.some((b) => !b.built) && (
              <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
                <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                  Active Construction Sites
                </h3>
                <div className="space-y-2">
                  {state.buildings
                    .filter((b) => !b.built)
                    .map((b) => {
                      const pct = Math.min(100, Math.round(b.buildProgress));
                      return (
                        <div key={b.id} className="p-2.5 bg-[#262019] border border-[#6e5838] rounded-sm space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#f4e6ca]">{b.name}</span>
                            <button
                              type="button"
                              onClick={() => onRushBuild(b.id)}
                              disabled={state.treasury < 25}
                              className="px-2 py-0.5 text-[10.5px] bg-[#362b1c] hover:bg-[#463825] disabled:opacity-40 border border-[#81653b] text-[#f6e2b3] rounded-sm cursor-pointer"
                            >
                              Rush (25c)
                            </button>
                          </div>
                          <div className="h-1.5 w-full bg-[#332a21] rounded-xs overflow-hidden">
                            <div className="h-full bg-[#d4a24c] transition-all duration-300" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="text-[10.5px] text-[#b4a183] tabular-nums">
                            {pct}% built · Builders &amp; Laborers automatically walk here to hammer beams.
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            )}

            {/* Town Crafting Workshop */}
            <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f3e6cc] flex items-center gap-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                  <Wrench className="w-3.5 h-3.5 text-[#d4a24c]" />
                  <span>Town Workshop Crafting</span>
                </h3>
                <span className="text-[11px] text-[#d6b877] tabular-nums">
                  Iron Tools: {state.craftedTools ?? 0}
                </span>
              </div>
              <div className="divide-y divide-[#332a20]">
                {CRAFTING_RECIPES.map((r) => {
                  const missingBld =
                    r.requiresBuilding &&
                    !state.buildings.some((b) => b.built && b.type === r.requiresBuilding);
                  const canAfford =
                    !missingBld &&
                    state.treasury >= r.goldCost &&
                    (Object.entries(r.inputs) as [CommodityId, number][]).every(
                      ([k, qty]) => state.commodities[k].stock >= qty
                    );
                  const costStr = [
                    r.goldCost > 0 ? `${r.goldCost}c` : '',
                    ...(Object.entries(r.inputs) as [CommodityId, number][]).map(
                      ([k, qty]) => `${qty} ${state.commodities[k].label}`
                    ),
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-[#f2e5cb]">{r.label}</div>
                        <div className="text-[10.5px] text-[#a9987d]">{r.summary}</div>
                        <div className="text-[10.5px] text-[#d3b679] tabular-nums mt-0.5">
                          {costStr}
                          {missingBld && r.requiresBuilding && (
                            <span className="text-[#f08b82]"> · Needs {BUILDING_BLUEPRINTS[r.requiresBuilding].label}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onCraft(r.id)}
                        className="px-2.5 py-1 text-[11px] bg-[#2a3328] hover:bg-[#344032] disabled:opacity-40 border border-[#54684f] text-[#d5ead0] rounded-sm cursor-pointer shrink-0"
                      >
                        Craft
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Construct New Town Buildings */}
            <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                  Construct Buildings
                </h3>
                {state.buildModeType && (
                  <button
                    type="button"
                    onClick={() => onStartBuild(null)}
                    className="text-[11px] text-[#f08b82] hover:underline cursor-pointer"
                  >
                    Cancel Placement
                  </button>
                )}
              </div>

              <div className="text-[11px] text-[#b8a589] tabular-nums">
                {Math.round(state.commodities.timber.stock)} Timber · {Math.round(state.commodities.stone.stock)} Stone · {Math.round(state.treasury)}c Gold
              </div>

              <div className="divide-y divide-[#332a20]">
                {Object.values(BUILDING_BLUEPRINTS)
                  .filter((bp) => bp.buildable)
                  .map((bp) => {
                    const active = state.buildModeType === bp.type;
                    const canAfford =
                      state.treasury >= bp.costGold &&
                      state.commodities.timber.stock >= bp.costTimber &&
                      state.commodities.stone.stock >= bp.costStone;
                    return (
                      <div key={bp.type} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-[#f2e5cb]">{bp.label}</div>
                          <div className="text-[11px] text-[#a9987d]">{bp.summary}</div>
                          <div className="text-[10.5px] text-[#d3b679] tabular-nums mt-0.5">
                            {bp.costGold}c · {bp.costTimber} Timber · {bp.costStone} Stone
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onStartBuild(active ? null : bp.type)}
                          disabled={!canAfford}
                          className={`px-2.5 py-1.5 text-[11px] rounded-sm shrink-0 cursor-pointer flex items-center gap-1 transition-colors disabled:opacity-40 ${
                            active
                              ? 'bg-[#d4a24c] text-[#1a140f] font-semibold'
                              : 'bg-[#2c241c] hover:bg-[#3a3026] border border-[#564533] text-[#efe0c2]'
                          }`}
                        >
                          <Hammer className="w-3 h-3" />
                          <span>{active ? 'Click Plot' : 'Place'}</span>
                        </button>
                      </div>
                    );
                  })}
              </div>
            </section>

            {/* Burgage Plots & Backyard Extensions */}
            {state.buildings.some((b) => b.built && b.type === 'cottage') && (
              <section className="space-y-2.5 pb-4 border-b border-[#3a2f23]">
                <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                  Burgage Plots &amp; Backyard Extensions
                </h3>
                <p className="text-[11px] text-[#a9987d]">
                  Outfit each Burgage Plot backyard with gardens, coops, goats, or artisan workshops.
                </p>
                <div className="divide-y divide-[#332a20]">
                  {state.buildings
                    .filter((b) => b.built && b.type === 'cottage')
                    .map((b) => {
                      const currentExt = b.burgageExtension ?? 'none';
                      return (
                        <div key={b.id} className="py-2 flex items-center justify-between gap-2 tabular-nums">
                          <div className="min-w-0">
                            <div className="text-[#f1e4c9] font-medium">
                              {b.name} <span className="text-[11px] text-[#d6b877]">Lv.{b.level}</span>
                            </div>
                            <div className="text-[10.5px] text-[#a6957b]">
                              {BURGAGE_EXTENSION_DEFS[currentExt].summary}
                            </div>
                          </div>
                          <select
                            value={currentExt}
                            onChange={(e) => onInstallBurgageExt(b.id, e.target.value as BurgageExtension)}
                            className="bg-[#29211a] border border-[#4d3f2f] rounded-sm px-1.5 py-1 text-[11px] text-[#ece0c5] focus:outline-none focus:border-[#d4a24c] shrink-0"
                          >
                            {(Object.keys(BURGAGE_EXTENSION_DEFS) as BurgageExtension[]).map((extKey) => {
                              const def = BURGAGE_EXTENSION_DEFS[extKey];
                              return (
                                <option key={extKey} value={extKey}>
                                  {def.label}{def.costWealth > 0 ? ` (${def.costWealth}w)` : ''}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      );
                    })}
                </div>
              </section>
            )}

            {/* Upgrade Built Town Buildings */}
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[#f3e6cc]" style={{ fontFamily: 'var(--font-display)' }}>
                Upgrade Existing Structures
              </h3>
              <div className="divide-y divide-[#332a20]">
                {state.buildings
                  .filter((b) => b.built && b.type !== 'manor')
                  .map((b) => {
                    const bp = BUILDING_BLUEPRINTS[b.type];
                    const goldCost = Math.round((bp.costGold || 60) * 0.75 * b.level);
                    const timberCost = Math.round((bp.costTimber || 14) * 0.65 * b.level);
                    const stoneCost = Math.round((bp.costStone || 12) * 0.65 * b.level);
                    const max = b.level >= 3;
                    const needsChurch = b.type === 'cottage' && b.level === 1 && !fulfillment.hasChapel;
                    const needsTavern = b.type === 'cottage' && b.level === 2 && !fulfillment.hasTavern;
                    const canUp =
                      !max &&
                      !needsChurch &&
                      !needsTavern &&
                      state.treasury >= goldCost &&
                      state.commodities.timber.stock >= timberCost &&
                      state.commodities.stone.stock >= stoneCost;
                    return (
                      <div key={b.id} className="py-2 flex items-center justify-between gap-2 tabular-nums">
                        <div className="min-w-0">
                          <div className="text-[#f1e4c9] font-medium">
                            {b.name} <span className="text-[11px] text-[#d6b877]">Lv.{b.level}</span>
                          </div>
                          {!max && (
                            <div className="text-[10.5px] text-[#aa9a80]">
                              {needsChurch
                                ? 'Needs Village Chapel to reach Lv.2'
                                : needsTavern
                                  ? 'Needs Village Tavern to reach Lv.3'
                                  : `${goldCost}c · ${timberCost} Timber · ${stoneCost} Stone (+output & slots)`}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={!canUp}
                          onClick={() => onUpgradeBuild(b.id)}
                          className="px-2.5 py-1 text-[11px] bg-[#2c241c] hover:bg-[#3a3026] disabled:opacity-40 border border-[#564533] text-[#f0dfb8] rounded-sm cursor-pointer flex items-center gap-1 shrink-0"
                        >
                          <ArrowUpCircle className="w-3 h-3" />
                          <span>{max ? 'Max' : 'Upgrade'}</span>
                        </button>
                      </div>
                    );
                  })}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
