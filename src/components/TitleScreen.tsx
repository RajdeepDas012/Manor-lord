import type { User } from 'firebase/auth';
import { HardDrive } from 'lucide-react';
import { ART_ASSETS } from '../game/data';

interface TitleScreenProps {
  hasSave: boolean;
  user: User | null;
  localSaveCount: number;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenAccount: () => void;
}

export function TitleScreen({
  hasSave,
  user,
  localSaveCount,
  onStartNew,
  onContinue,
  onOpenAccount,
}: TitleScreenProps) {
  return (
    <div className="relative w-full h-full overflow-hidden bg-[#181410]">
      {/* Animated painterly village backdrop */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={ART_ASSETS.titleBackdrop}
          alt="Golden hour view over the river valley and manor of Aldervale"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover animate-title-pan"
        />
        {/* Left-third contrast scrim for clean title legibility */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(96deg, rgba(20,16,12,0.88) 0%, rgba(22,17,13,0.68) 36%, rgba(20,16,12,0.18) 68%, rgba(20,16,12,0.12) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(20,16,12,0.28) 0%, rgba(20,16,12,0) 35%, rgba(20,16,12,0.58) 100%)',
          }}
        />
      </div>

      {/* Top-right Google Sign-In / Device Saves */}
      <div className="absolute top-6 right-6 md:right-10 z-20">
        <button
          type="button"
          onClick={onOpenAccount}
          className="px-3.5 py-2 bg-[#1c1611]/85 hover:bg-[#2a2119] border border-[#6c573c]/80 text-[#f1e4cb] text-xs font-medium rounded-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-4.5 h-4.5 rounded-full object-cover"
            />
          ) : (
            <HardDrive className="w-3.5 h-3.5 text-[#d4a24c]" />
          )}
          <span>
            {user
              ? `${user.displayName?.split(' ')[0] || 'Account'} · ${localSaveCount} Device ${localSaveCount === 1 ? 'Save' : 'Saves'}`
              : 'Account & Device Saves'}
          </span>
        </button>
      </div>

      {/* Left-aligned Heraldic Lockup */}
      <div className="relative z-10 h-full flex flex-col justify-center px-10 md:px-16 lg:px-24 max-w-2xl">
        {/* Bespoke inline SVG crest */}
        <svg
          width="58"
          height="66"
          viewBox="0 0 58 66"
          fill="none"
          aria-hidden="true"
          className="mb-5 drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
        >
          <path
            d="M29 3L53 11V31C53 45.8 42.3 56.5 29 63C15.7 56.5 5 45.8 5 31V11L29 3Z"
            fill="#241D16"
            stroke="#D4A24C"
            strokeWidth="2.5"
          />
          <path
            d="M29 9L47 15V31C47 42.2 38.9 50.8 29 56C19.1 50.8 11 42.2 11 31V15L29 9Z"
            stroke="#D4A24C"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <path d="M29 18L34 25H24L29 18Z" fill="#D4A24C" />
          <path d="M22 25H36V40L29 45L22 40V25Z" stroke="#E8C984" strokeWidth="1.6" />
          <path d="M29 29V41M25 34H33" stroke="#E8C984" strokeWidth="1.5" strokeLinecap="round" />
        </svg>

        <h1
          className="text-5xl md:text-6xl lg:text-7xl font-semibold tracking-tight text-[#f6ecd7] leading-[1.04]"
          style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
        >
          Aldervale Manor
        </h1>

        <p className="mt-4 text-base md:text-lg text-[#e0d2b8]/90 max-w-md leading-relaxed">
          Rule a living valley across generations—taxes, trade, banking, weather, daily needs, mercenaries, and the voices of your people.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onStartNew}
            className="px-7 py-3 text-sm font-semibold tracking-wide text-[#1a140f] bg-[#d4a24c] hover:bg-[#e3b562] rounded-sm transition-colors shadow-[0_6px_22px_rgba(0,0,0,0.4)] cursor-pointer whitespace-nowrap"
          >
            {hasSave ? 'New Dynasty' : 'Begin Reign'}
          </button>

          {hasSave && (
            <button
              type="button"
              onClick={onContinue}
              className="px-6 py-3 text-sm font-medium text-[#f1e6d0] bg-[#2a231b]/85 hover:bg-[#382f25] border border-[#d4a24c]/50 rounded-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Continue Saved Dynasty
            </button>
          )}
        </div>
      </div>

      {/* Single flat bottom control hint */}
      <div className="relative z-10 absolute bottom-6 left-10 md:left-16 lg:left-24 right-10">
        <p className="text-xs text-[#e0d2b8]/75 tracking-wide">
          Drag Orbit · WASD Pan · Scroll Zoom · Click Villager to Inspect &amp; Converse · Space Pause · 1–3 Speed
        </p>
      </div>
    </div>
  );
}
