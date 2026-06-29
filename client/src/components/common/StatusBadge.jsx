const styles = {
  DRAFT: 'bg-amber/15 text-amber-700',
  PUBLISHED: 'bg-leaf/15 text-moss',
  DEPRECATED: 'bg-slate-200 text-slate-600',
  UNPUBLISHED: 'bg-orange-100 text-orange-700',
  ARCHIVED: 'bg-slate-200 text-slate-600',
  SUBMITTED: 'bg-leaf/15 text-moss',
  UPDATED: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-amber/15 text-amber-700',
};

export function StatusBadge({ value }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${styles[value] || 'bg-slate-100'}`}>
      {value}
    </span>
  );
}
