import { ART_ASSETS } from '../game/data';
import { StoryChoice, StoryEvent } from '../game/types';

interface StoryEventModalProps {
  event: StoryEvent;
  onChoose: (choice: StoryChoice) => void;
}

export function StoryEventModal({ event, onChoose }: StoryEventModalProps) {
  const artSrc = ART_ASSETS[event.artKey] || ART_ASSETS.feast;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-xl bg-[#1f1914] border border-[#735c3f] rounded-sm overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.7)] animate-modal-rise">
        <div className="relative h-44 w-full overflow-hidden bg-[#2b221a]">
          <img
            src={artSrc}
            alt={event.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(180deg, rgba(20,16,12,0.12) 0%, rgba(31,25,20,0.92) 100%)',
            }}
          />
          <div className="absolute bottom-3 left-5 right-5">
            <p className="text-xs text-[#e0bd79]">{event.speaker}</p>
            <h2
              className="text-2xl font-semibold text-[#f7ecd6] leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {event.title}
            </h2>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#e3d5bc] leading-relaxed">{event.description}</p>

          <div className="space-y-2.5">
            {event.choices.map((c, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onChoose(c)}
                className="w-full text-left px-4 py-3 bg-[#2a221b] hover:bg-[#362c22] border border-[#564533] hover:border-[#d4a24c] rounded-sm transition-colors cursor-pointer group"
              >
                <div className="text-sm font-medium text-[#f5e8cf] group-hover:text-[#ffd88a]">
                  {c.label}
                </div>
                <div className="mt-0.5 text-xs text-[#c2af90] tabular-nums">{c.effectText}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
