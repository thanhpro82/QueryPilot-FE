import type { ReactNode } from "react";
import { Spinner } from "@/components/ui/Spinner";

/** Bong bóng tiến trình của Agent (analyzing, generating_sql, ready, executing — user_journey §2): spinner + chữ. */
export function StatusBubble({ text, spinning = true, children }: { text: string; spinning?: boolean; children?: ReactNode }) {
  return (
    <div className="flex w-fit max-w-full flex-col gap-3 rounded-lg border border-line bg-surface-2 px-4 py-3 text-sm text-ink">
      <p className="flex items-center gap-2.5" aria-live="polite">
        {spinning && (
          <span className="text-accent-link">
            <Spinner label={text} />
          </span>
        )}
        <span>{text}</span>
      </p>
      {children}
    </div>
  );
}
