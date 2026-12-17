"use client";

import { CircleHelp } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { isPeriodClarification, PERIOD_CHIPS } from "@/lib/turn-ui";
import { StatePanel } from "./StatePanel";

interface ClarificationCardProps {
  question: string;
  /** false: lượt cũ (chỉ đọc) hoặc đang gửi. */
  interactive: boolean;
  /** Gửi câu trả lời như lượt plan mới cùng conversation_id (api_spec). */
  onAnswer: (answer: string) => Promise<boolean>;
}

/**
 * Câu hỏi làm rõ (US-05, US-06). Ô nhập tự do luôn có; chip kỳ báo cáo chỉ hiện khi câu làm rõ hỏi về kỳ.
 * KT-01 (BE #18 chốt 08/12): gợi ý 2–3 phương án nằm trong `question` → hiển thị nguyên văn, không tách nút;
 * chip kỳ nhận biết bằng từ khóa (`isPeriodClarification`). FE không đếm số vòng hỏi lại.
 */
export function ClarificationCard({ question, interactive, onAnswer }: ClarificationCardProps) {
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const showChips = isPeriodClarification(question);
  const disabled = !interactive || submitting;

  async function send(text: string) {
    if (disabled || text.trim() === "") return;
    setSubmitting(true);
    try {
      if (await onAnswer(text)) setAnswer("");
    } finally {
      setSubmitting(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(answer);
  }

  return (
    <StatePanel
      tone="warning"
      icon={<CircleHelp className="h-5 w-5" />}
      title="Cần bạn làm rõ thêm"
      tryTitle={interactive ? "Trả lời để tiếp tục" : "Đã xử lý"}
      tryContent={
        interactive ? (
          <>
            {showChips && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Gợi ý kỳ báo cáo">
                {PERIOD_CHIPS.map((chip) => (
                  <Button key={chip} size="sm" variant="secondary" disabled={disabled} onClick={() => void send(chip)}>
                    {chip}
                  </Button>
                ))}
              </div>
            )}
            <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor={`clar-${question.length}`} className="sr-only">
                Câu trả lời của bạn
              </label>
              <input
                id={`clar-${question.length}`}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                disabled={disabled}
                placeholder="Nhập câu trả lời của bạn…"
                className="min-h-11 flex-1 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-muted disabled:bg-surface-2 disabled:text-muted"
              />
              <Button type="submit" disabled={disabled || answer.trim() === ""}>
                {submitting ? (
                  <>
                    <Spinner label="Đang gửi" /> Đang gửi…
                  </>
                ) : (
                  "Trả lời"
                )}
              </Button>
            </form>
          </>
        ) : (
          <p className="text-muted">Câu hỏi làm rõ đã được trả lời ở lượt sau hoặc đang xử lý.</p>
        )
      }
    >
      <p className="max-w-[70ch] whitespace-pre-wrap break-words">{question}</p>
    </StatePanel>
  );
}
