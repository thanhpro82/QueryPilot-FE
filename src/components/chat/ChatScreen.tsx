"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { STATUS_LABEL_VI } from "@/lib/admin-ui";
import { MOCK_SCENARIOS } from "@/lib/api/mock/scenarios";
import { clearDraft, readDraft, registerDraftSource } from "@/lib/auth/draft";
import { isMockMode } from "@/lib/config";
import { inputLockedReason, REAL_SAMPLE_QUESTIONS } from "@/lib/turn-ui";
import { useConversation, type ConversationController } from "@/hooks/useConversation";
import { ChatInput } from "./ChatInput";
import { ConversationSidebar } from "./ConversationSidebar";
import { TurnView } from "./TurnView";

/** Lấy conversation_id từ URL /chat/<id>; /chat → null. */
function conversationIdFromPath(pathname: string): string | null {
  const match = /^\/chat\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

interface SampleQuestion {
  code: string | null;
  question: string;
}

/** Mock: đủ các câu của bộ mock (spec FE §9) kèm mã; real: câu "an toàn" từ business_glossary §7. */
const SAMPLE_QUESTIONS: readonly SampleQuestion[] = isMockMode
  ? MOCK_SCENARIOS.map((s) => ({ code: s.id, question: s.question }))
  : REAL_SAMPLE_QUESTIONS.map((question) => ({ code: null, question }));

function EmptyState({ onPick }: { onPick: (question: string) => void }) {
  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-6 py-10">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold">Bạn muốn xem số liệu gì?</h2>
        <p className="text-sm text-muted">
          Hỏi bằng tiếng Việt. QueryPilot chỉ đọc dữ liệu, truy vấn lớn sẽ cần bạn xác nhận trước khi chạy.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-muted">
          {isMockMode ? "Câu hỏi mẫu của bộ mock (bấm để điền vào ô nhập)" : "Câu hỏi mẫu (bấm để điền vào ô nhập)"}
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SAMPLE_QUESTIONS.map((sample) => (
            <li key={`${sample.code ?? ""}-${sample.question}`}>
              <button
                type="button"
                onClick={() => onPick(sample.question)}
                className="flex h-full min-h-11 w-full items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left text-sm text-ink transition-colors duration-150 hover:border-accent hover:bg-accent-soft"
              >
                {sample.code && (
                  <span className="mt-0.5 shrink-0 rounded border border-line bg-surface-2 px-1.5 font-mono text-xs text-muted">
                    {sample.code}
                  </span>
                )}
                <span>{sample.question}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function TurnList({ conversation }: { conversation: ConversationController }) {
  const endRef = useRef<HTMLDivElement>(null);
  const { turns } = conversation;
  const lastStatus = turns[turns.length - 1]?.snapshot.status;

  // Cuộn xuống cuối khi có lượt mới hoặc lượt cuối đổi trạng thái.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, lastStatus]);

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-10 py-6">
      {/* Thông báo trạng thái lượt mới nhất cho trình đọc màn hình (vùng tin nhắn mới, aria-live polite). */}
      <p className="sr-only" aria-live="polite">
        {lastStatus ? `Trạng thái lượt mới nhất: ${STATUS_LABEL_VI[lastStatus]}` : ""}
      </p>
      {turns.map((turn, i) => (
        <TurnView key={turn.queryId} conversation={conversation} turn={turn} isLast={i === turns.length - 1} />
      ))}
      <div ref={endRef} />
    </div>
  );
}

/**
 * Màn hỏi đáp (US-03, US-04, US-28): thanh lịch sử bên trái (ngăn kéo trên màn hẹp),
 * các lượt hỏi đáp ở giữa, ô nhập ở đáy.
 */
export function ChatScreen({ userId }: { userId: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const routeId = conversationIdFromPath(pathname);
  const [sidebarRefresh, setSidebarRefresh] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const onConversationCreated = useCallback(
    (id: string) => {
      // Đổi URL trong cùng layout: không mất trạng thái, không ngắt SSE.
      router.replace(`/chat/${encodeURIComponent(id)}`);
      setSidebarRefresh((n) => n + 1);
    },
    [router],
  );
  const conversation = useConversation({ onConversationCreated });

  // URL → hội thoại. Chỉ chạy khi URL đổi (chọn ở sidebar, Back/Forward, gõ thẳng URL).
  const conversationRef = useRef(conversation);
  useEffect(() => {
    conversationRef.current = conversation;
  });
  useEffect(() => {
    const current = conversationRef.current;
    if (routeId === null) {
      if (current.conversationId !== null) current.reset();
    } else if (routeId !== current.conversationId) {
      void current.load(routeId);
    }
  }, [routeId]);

  // Câu đang gõ: khôi phục sau khi phiên hết hạn, chỉ cho đúng người dùng (B2, US-01 AC3).
  const [text, setText] = useState(() => readDraft(userId));
  const [restored, setRestored] = useState(() => text !== "");
  const textRef = useRef(text);
  useEffect(() => registerDraftSource(() => textRef.current), []);

  function onTextChange(value: string) {
    textRef.current = value;
    setText(value);
    clearDraft(); // bản lưu đã nằm trong ô nhập, không cần giữ
  }

  function startNew() {
    setDrawerOpen(false);
    conversation.reset();
    if (routeId !== null) router.push("/chat");
  }

  function openConversation(id: string) {
    setDrawerOpen(false);
    if (id === conversation.conversationId && routeId === id) return;
    router.push(`/chat/${encodeURIComponent(id)}`);
  }

  async function submit(question: string) {
    setRestored(false);
    return conversation.ask(question);
  }

  const { chatError, loadState, turns, lastTurn } = conversation;
  const lockedReason = loadState === "loading" ? "Đang tải hội thoại…" : inputLockedReason(lastTurn?.snapshot.status ?? null);
  const title =
    conversation.conversationId === null ? "Hội thoại mới" : (turns[0]?.snapshot.question ?? "Hội thoại");

  const sidebar = (
    <ConversationSidebar
      activeId={conversation.conversationId}
      refreshKey={sidebarRefresh}
      onSelect={openConversation}
      onNew={startNew}
    />
  );

  return (
    <div className="flex h-full min-h-0">
      {/* Sidebar cố định trên màn rộng */}
      <aside className="hidden min-h-0 w-72 shrink-0 overflow-y-auto border-r border-line bg-surface md:flex md:flex-col">{sidebar}</aside>

      {/* Ngăn kéo trên màn hẹp */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Lịch sử hội thoại">
          <button
            type="button"
            aria-label="Đóng lịch sử"
            className="absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col bg-surface shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}

      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex min-h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 py-2 md:px-6">
          <Button size="sm" variant="secondary" className="md:hidden" onClick={() => setDrawerOpen(true)}>
            Lịch sử
          </Button>
          <h1 className="truncate text-lg font-semibold" title={title}>
            {title}
          </h1>
        </div>

        <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-canvas px-4 md:px-6">
          {loadState === "loading" && (
            <div className="mx-auto flex w-full max-w-[880px] flex-col gap-4 py-6" aria-busy="true">
              <p className="flex items-center gap-2 text-sm text-muted">
                <Spinner label="Đang tải hội thoại" /> Đang tải hội thoại…
              </p>
              <Skeleton className="ml-auto h-11 w-1/2" />
              <Skeleton className="h-40" />
            </div>
          )}
          {loadState === "error" && chatError && (
            <div className="mx-auto flex w-full max-w-[880px] flex-col gap-3 py-6">
              <Alert tone="danger">{chatError.message}</Alert>
              <div className="flex flex-wrap gap-2">
                {!chatError.notFound && routeId !== null && (
                  <Button variant="secondary" onClick={() => void conversation.load(routeId)}>
                    Thử lại
                  </Button>
                )}
                <Button onClick={startNew}>Bắt đầu hội thoại mới</Button>
              </div>
            </div>
          )}
          {loadState !== "loading" && loadState !== "error" && turns.length === 0 && (
            <EmptyState onPick={(q) => onTextChange(q)} />
          )}
          {turns.length > 0 && <TurnList conversation={conversation} />}
        </div>

        <div className="shrink-0 border-t border-line bg-surface px-4 py-3 md:px-6">
          <div className="mx-auto flex w-full max-w-[880px] flex-col gap-2">
            {restored && <Alert tone="info">Đã khôi phục câu hỏi bạn đang gõ trước khi phiên hết hạn.</Alert>}
            {chatError && loadState !== "error" && <Alert tone="warning">{chatError.message}</Alert>}
            <ChatInput
              value={text}
              onChange={onTextChange}
              onSubmit={submit}
              sending={conversation.sending}
              lockedReason={lockedReason}
              retryAt={chatError?.retryAt ?? null}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
