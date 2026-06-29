import { GitBranch } from 'lucide-react';

export function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-moss text-white">
        <GitBranch size={20} />
      </span>
      {!compact && (
        <div>
          <div className="font-display text-xl font-bold leading-none">FormFlow</div>
          <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-ink/45">
            Versioned forms
          </div>
        </div>
      )}
    </div>
  );
}
