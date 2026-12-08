import type { ReactNode } from "react";
import { Spinner } from "@/components/ui/Spinner";

/** Bong bóng tiến trình của Agent (analyzing, generating_sql, ready, executing — user_journey §2). */
export function StatusBubble({ text, spinning = true, children }: { text: string; spinning?: boolean; children?: ReactNode }) {
  return (
    <div className="flex w-fit max-w-full flex-col gap-2 rounded-2xl rounded-bl-sm bg-zinc-100 px-4 py-2 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
      <p className="flex items-center gap-2" aria-live="polite">
        {spinning && <Spinner label={text} />}
        <span>{text}</span>
      </p>
      {children}
    </div>
  );
}
