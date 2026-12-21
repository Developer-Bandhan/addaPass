import { Icon } from "@/components/ui/icon";
import { inputClass } from "@/components/ui/field";
import { MAX_EXTRA_REWARDS, type RewardStep } from "@/lib/rewards";
import { RewardPicture } from "./reward-picture";
import { MAX_VISITS, MIN_VISITS } from "./visit-stepper";

const MAX_REWARDS = MAX_EXTRA_REWARDS + 1;

interface Props {
  /** All rewards, fewest visits first. The last one empties the card. */
  rewards: RewardStep[];
  error?: string;
  onChange: (rewards: RewardStep[]) => void;
  /** True while a reward picture uploads */
  onBusy: (isBusy: boolean) => void;
}

/**
 * Where a new reward goes: after the last one, with the same gap as before (5, 10, 15 …).
 * When the last one is already at the most visits, in the widest gap before it.
 */
function placeForNew(rewards: RewardStep[]) {
  const end = rewards.at(-1)!.visits;
  if (end < MAX_VISITS) {
    const gap = rewards.length > 1 ? end - rewards.at(-2)!.visits : end;
    return { at: rewards.length, visits: Math.min(MAX_VISITS, end + gap) };
  }
  let best = { at: -1, visits: 0, room: 1 };
  rewards.forEach((reward, i) => {
    const before = i === 0 ? 0 : rewards[i - 1].visits;
    const room = reward.visits - before;
    if (room > best.room) best = { at: i, visits: before + Math.floor(room / 2), room };
  });
  return best.at < 0 ? null : best;
}

/** Several rewards on one card, like 1 Plate Momo at visit 5, another at 10, and so on. */
export function RewardList({ rewards, error, onChange, onBusy }: Props) {
  const last = rewards.length - 1;
  const change = (index: number, reward: RewardStep) =>
    onChange(rewards.map((old, i) => (i === index ? reward : old)));
  const place = rewards.length < MAX_REWARDS ? placeForNew(rewards) : null;

  return (
    <div>
      <ol>
        {rewards.map((reward, i) => {
          // Rewards keep their order: each one stays between its neighbours.
          const min = i === 0 ? (i === last ? MIN_VISITS : 1) : rewards[i - 1].visits + 1;
          const max = i === last ? MAX_VISITS : rewards[i + 1].visits - 1;
          const isLast = i === last;
          return (
            <li key={i} className="animate-rise relative flex gap-3 pb-5 last:pb-0">
              {/* The line to the next reward */}
              {!isLast && (
                <span aria-hidden="true" className="absolute top-9 bottom-1 left-[15px] w-px bg-stone-200" />
              )}
              <span
                aria-hidden="true"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  isLast ? "bg-[#2d2521] text-white" : "border border-stone-300 bg-white text-stone-600"
                }`}
              >
                <Icon name="gift" className="h-4 w-4" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex h-8 items-center gap-2">
                  <p className="flex-1 text-sm font-semibold tabular-nums text-stone-900">
                    Visit {reward.visits}
                  </p>
                  <div className="flex h-8 items-center overflow-hidden rounded-lg border border-stone-200 bg-white">
                    <SmallStep
                      label={`Reward ${i + 1} one visit earlier`}
                      disabled={reward.visits <= min}
                      onClick={() => change(i, { ...reward, visits: reward.visits - 1 })}
                      path="M5 10h10"
                    />
                    <span aria-hidden="true" className="h-4 w-px bg-stone-200" />
                    <SmallStep
                      label={`Reward ${i + 1} one visit later`}
                      disabled={reward.visits >= max}
                      onClick={() => change(i, { ...reward, visits: reward.visits + 1 })}
                      path="M5 10h10M10 5v10"
                    />
                  </div>
                  {rewards.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove reward ${i + 1}`}
                      onClick={() => onChange(rewards.filter((_, j) => j !== i))}
                      className="-mr-1.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
                        <path strokeLinecap="round" d="m5.5 5.5 9 9m0-9-9 9" />
                      </svg>
                    </button>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <RewardPicture
                    url={reward.imageUrl}
                    label={`reward ${i + 1}`}
                    onChange={(imageUrl) => change(i, { ...reward, imageUrl })}
                    onBusy={onBusy}
                  />
                  <input
                    aria-label={`Reward ${i + 1}`}
                    placeholder="Example: 1 Plate Momo"
                    maxLength={60}
                    value={reward.text}
                    onChange={(e) => change(i, { ...reward, text: e.target.value })}
                    className={`${inputClass} min-w-0 flex-1`}
                  />
                </div>
                {isLast && (
                  <p className="mt-1.5 text-xs text-stone-500">After this one, the card starts again.</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {place && (
        <button
          type="button"
          onClick={() =>
            onChange([
              ...rewards.slice(0, place.at),
              { visits: place.visits, text: "" },
              ...rewards.slice(place.at),
            ])
          }
          className="mt-4 flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 text-[13px] font-semibold text-stone-700 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
            <path strokeLinecap="round" d="M5 10h10M10 5v10" />
          </svg>
          Add a reward
        </button>
      )}

      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

interface SmallStepProps {
  label: string;
  disabled: boolean;
  onClick: () => void;
  path: string;
}

const SmallStep = ({ label, disabled, onClick, path }: SmallStepProps) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="flex h-8 w-9 cursor-pointer items-center justify-center text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand active:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
  >
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden="true">
      <path strokeLinecap="round" d={path} />
    </svg>
  </button>
);
