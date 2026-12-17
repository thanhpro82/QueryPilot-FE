import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";

type Props = {
  index: number;
  count: number;
  size: number;
  start: number;
  end: number;
  loaded: number;
  hasMore: boolean;
  busy: boolean;
  loading: boolean;
  onNavigate: (index: number) => void;
  onResize: (size: number) => void;
};

export function LogPagination({
  index, count, size, start, end, loaded, hasMore, busy, loading, onNavigate, onResize,
}: Props) {
  const first = Math.max(0, Math.min(index - 2, count - 5));
  const compactFirst = Math.max(0, Math.min(index - 1, count - 3));
  const control = "size-10 shrink-0 items-center justify-center rounded-full text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-link";
  const normal = control + " hover:bg-accent-soft hover:text-accent-text disabled:pointer-events-none disabled:opacity-35";
  const arrow = (label: string, Icon: typeof ChevronLeft, target: number, disabled: boolean, compact = false) => (
    <button type="button" aria-label={label} title={label} disabled={busy || disabled}
      className={normal + (compact ? " hidden @sm:inline-flex" : " inline-flex")}
      onClick={() => onNavigate(target)}>
      {loading && target === count ? <Spinner /> : <Icon size={19} aria-hidden="true" />}
    </button>
  );

  return (
    <nav aria-label="Phân trang nhật ký" aria-busy={busy} className="@container py-3 tabular-nums">
      <div className="flex items-center justify-center gap-1">
        {arrow("Trang đầu", ChevronsLeft, 0, index === 0, true)}
        {arrow("Trang trước", ChevronLeft, index - 1, index === 0)}
        {Array.from({ length: Math.min(5, count) }, (_, i) => {
          const page = first + i;
          const active = page === index;
          const hide = page < compactFirst || page >= compactFirst + 3;
          return (
            <button key={page} type="button" aria-label={`Trang ${page + 1}`}
              aria-current={active ? "page" : undefined} disabled={busy}
              onClick={() => onNavigate(page)}
              className={(active ? control + " bg-accent text-on-accent" : normal)
                + (hide ? " hidden @sm:inline-flex" : " inline-flex")}>
              {page + 1}
            </button>
          );
        })}
        {arrow("Trang sau", ChevronRight, index + 1, !hasMore && index === count - 1)}
        {arrow("Trang cuối", ChevronsRight, count - 1, hasMore || index === count - 1, true)}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted">
        <span aria-live="polite" aria-atomic="true">
          <span className="sr-only">Trang {index + 1}</span>
          <span>{start + 1}–{end} trên {loaded} dòng{hasMore ? " đã tải" : ""}</span>
        </span>
        <label className="flex items-center gap-2">
          Số dòng mỗi trang
          <select className="rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-ink"
            disabled={busy} value={size} onChange={(event) => onResize(Number(event.target.value))}>
            {[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
    </nav>
  );
}
