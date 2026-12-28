import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Coins,
  Crown,
  FastForward,
  Flame,
  HardDrive,
  Heart,
  Pause,
  Play,
  Save,
  Shield,
  Sun,
  ThumbsUp,
  Users,
  Volume2,
  VolumeX,
  Wheat,
} from 'lucide-react';
import { CHARTER_RANKS } from '../game/data';
import { getHousingCapacity, getLivingVillagers, getTotalFood, getVillageMorale } from '../game/simulation';
import { WorldState } from '../game/types';

interface TopBarProps {
  state: WorldState;
  muted: boolean;
  user: User | null;
  onSetSpeed: (speed: 0 | 1 | 2 | 4) => void;
  onSkipSeason: () => void;
  onToggleRally: () => void;
  onToggleMute: () => void;
  onSave: () => void;
  onOpenAccount: () => void;
  onOpenPause: () => void;
}

function WeatherGlyph({ weather }: { weather: WorldState['weather'] }) {
  if (weather === 'Rain') return <CloudRain className="w-3.5 h-3.5 text-[#8cc2d9]" />;
  if (weather === 'Storm') return <CloudLightning className="w-3.5 h-3.5 text-[#f2c15d]" />;
  if (weather === 'Snow' || weather === 'Frost') return <CloudSnow className="w-3.5 h-3.5 text-[#d6e4ee]" />;
  if (weather === 'Overcast') return <Cloud className="w-3.5 h-3.5 text-[#b8b3a8]" />;
  return <Sun className="w-3.5 h-3.5 text-[#e5b557]" />;
}

export function TopBar({
  state,
  muted,
  user,
  onSetSpeed,
  onSkipSeason,
  onToggleRally,
  onToggleMute,
  onSave,
  onOpenAccount,
  onOpenPause,
}: TopBarProps) {
  const living = getLivingVillagers(state).length;
  const cap = getHousingCapacity(state);
  const food = getTotalFood(state);
  const morale = getVillageMorale(state);
  const approval = Math.round(state.approval ?? 64);
  const firewood = Math.round(state.commodities.firewood?.stock ?? 0);
  const regionalWealth = Math.round(state.regionalWealth ?? 85);
  const influence = Math.round(state.influence ?? 60);
  const rankName = CHARTER_RANKS[state.rankIndex]?.name ?? 'Hamlet';
  const totalDebt = state.loans.reduce((s, l) => s + l.remaining, 0);

  const hh = Math.floor(state.hour) % 24;
  const mm = Math.floor((state.hour - Math.floor(state.hour)) * 60);
  const clockStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const isNight = state.hour >= 18.0 || state.hour < 6.0;

  return (
    <header className="h-12 w-full bg-[#1b1611]/95 border-b border-[#594936]/75 px-4 flex items-center justify-between gap-4 text-xs z-20 shrink-0">
      {/* Left: Date, Time, Weather & Rank */}
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="text-sm font-semibold text-[#f3e7d0] whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {rankName}
        </span>
        <span className="text-[#6d5b46]" aria-hidden="true">·</span>
        <span className="tabular-nums text-[#e6d7ba] whitespace-nowrap shrink-0">
          {state.season} {state.day}, {state.year}
        </span>
        <span className="text-[#6d5b46]" aria-hidden="true">·</span>
        <span className="tabular-nums text-[#f0cf86] whitespace-nowrap shrink-0" title="15 real minutes per Day and 15 real minutes per Night at 1x speed">
          {clockStr} {isNight ? 'Night' : 'Day'}
        </span>
        <span className="text-[#6d5b46]" aria-hidden="true">·</span>
        <span className="flex items-center gap-1.5 text-[#d7c8ac] whitespace-nowrap shrink-0">
          <WeatherGlyph weather={state.weather} />
          <span>{state.weather}</span>
          <span className="tabular-nums text-[#a99b82]">{state.temperatureC}°C</span>
        </span>
      </div>

      {/* Center: Core Estate Readouts (unboxed, zero pills) */}
      <div className="hidden lg:flex items-center gap-4 tabular-nums">
        <div className="flex items-center gap-1.5 whitespace-nowrap" title="Lord's Treasury Crowns">
          <Coins className="w-3.5 h-3.5 text-[#d4a24c]" />
          <span className={state.treasury < 0 ? 'text-[#f0766d] font-semibold' : 'text-[#f5e3ba] font-medium'}>
            {Math.round(state.treasury)}c
          </span>
          {totalDebt > 0 && (
            <span className="text-[#d9876d] text-[11px]">(debt {Math.round(totalDebt)}c)</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap" title="Regional Wealth & Shire Influence">
          <Crown className="w-3.5 h-3.5 text-[#c8b282]" />
          <span className="text-[#e2d2b4]">
            {regionalWealth}w · {influence} inf
          </span>
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap" title="Total Grain, Bread, Meat & Berries">
          <Wheat className="w-3.5 h-3.5 text-[#b9a556]" />
          <span className={food < living * 2 ? 'text-[#f0766d] font-semibold' : 'text-[#e8d9bc]'}>
            {food}
          </span>
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap" title="Firewood Fuel Reserve">
          <Flame className="w-3.5 h-3.5 text-[#de8a4e]" />
          <span className={firewood < 6 ? 'text-[#f0766d] font-semibold' : 'text-[#e8d9bc]'}>
            {firewood}
          </span>
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap" title="Living Population / Burgage Housing Capacity">
          <Users className="w-3.5 h-3.5 text-[#9eb59c]" />
          <span className="text-[#e8d9bc]">
            {living}/{cap}
          </span>
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap" title="Settlement Approval (>=50% attracts new families)">
          <ThumbsUp className="w-3.5 h-3.5 text-[#87ba7c]" />
          <span className={approval < 50 ? 'text-[#f08b6d] font-semibold' : 'text-[#bde0b4]'}>
            {approval}%
          </span>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 whitespace-nowrap" title="Average Village Morale">
          <Heart className="w-3.5 h-3.5 text-[#cf7f73]" />
          <span className={morale < 45 ? 'text-[#f0766d] font-semibold' : 'text-[#e8d9bc]'}>
            {morale}%
          </span>
        </div>

        {state.raiders.length > 0 && (
          <div className="flex items-center gap-1.5 text-[#f87171] font-semibold whitespace-nowrap">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Raid ({state.raiders.length})</span>
          </div>
        )}
      </div>

      {/* Right: Simulation Speed & Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center bg-[#282019] border border-[#4f4030] rounded-sm p-0.5">
          {([0, 1, 2, 4] as const).map((sp) => {
            const active = state.speed === sp;
            return (
              <button
                key={sp}
                type="button"
                onClick={() => onSetSpeed(sp)}
                title={sp === 0 ? 'Pause (Space)' : `Speed ${sp}x`}
                className={`px-2 py-1 text-[11px] font-medium tabular-nums rounded-sm transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                  active ? 'bg-[#d4a24c] text-[#1a140f]' : 'text-[#c9b99e] hover:text-[#f6ecd7]'
                }`}
              >
                {sp === 0 ? <Pause className="w-3 h-3" /> : sp === 1 ? <Play className="w-3 h-3" /> : null}
                {sp === 0 ? '' : `${sp}x`}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleRally}
          title="Rally or Stand Down Town Militia"
          className={`px-2.5 py-1.5 border rounded-sm transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
            state.militiaStance === 'rally'
              ? 'bg-[#6e2d26] border-[#c46055] text-[#ffe1dc]'
              : 'bg-[#282019] hover:bg-[#362c22] border-[#4f4030] text-[#e5d5b7]'
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-[#d4a24c]" />
          <span className="hidden sm:inline">{state.militiaStance === 'rally' ? 'Rallied' : 'Rally'}</span>
        </button>

        <button
          type="button"
          onClick={onSkipSeason}
          title="Advance quickly to next season"
          className="px-2.5 py-1.5 bg-[#282019] hover:bg-[#362c22] border border-[#4f4030] text-[#e5d5b7] rounded-sm transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
        >
          <FastForward className="w-3.5 h-3.5 text-[#d4a24c]" />
          <span className="hidden sm:inline">Season</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? 'Unmute Audio' : 'Mute Audio'}
          className="p-1.5 text-[#c9b99e] hover:text-[#f6ecd7] cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onSave}
          title="Save Dynasty to Device Storage"
          className="p-1.5 text-[#c9b99e] hover:text-[#f6ecd7] cursor-pointer"
        >
          <Save className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          title={user ? `${user.email || user.displayName} — Device Save Files` : 'Account & Save Files (PC / Mobile)'}
          className="px-2 py-1 bg-[#282019] hover:bg-[#362c22] border border-[#4f4030] text-[#e5d5b7] rounded-sm cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-4 h-4 rounded-full object-cover"
            />
          ) : (
            <HardDrive className={`w-3.5 h-3.5 ${user ? 'text-[#89c497]' : 'text-[#d4a24c]'}`} />
          )}
          <span className="hidden md:inline max-w-[96px] truncate">
            {user ? user.displayName?.split(' ')[0] || 'Saves' : 'Saves'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenPause}
          className="px-2.5 py-1 text-[#d7c8ac] hover:text-[#f6ecd7] border border-[#4f4030] rounded-sm cursor-pointer whitespace-nowrap"
        >
          Menu
        </button>
      </div>
    </header>
  );
}
