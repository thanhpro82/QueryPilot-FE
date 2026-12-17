"use client";

import {
  CircleDollarSign,
  Lightbulb,
  PackageSearch,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { STATUS_LABEL_VI } from "@/lib/admin-ui";
import { MOCK_SCENARIOS } from "@/lib/api/mock/scenarios";
import { useAuth } from "@/lib/auth/auth-context";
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
  /** Nhãn nhóm hiện trên thẻ (real: theo chủ đề câu hỏi; mock: không có). */
  topic: string | null;
  Icon: LucideIcon | null;
  question: string;
}

/** Nhóm + biểu tượng cho 4 câu mẫu real (cùng thứ tự REAL_SAMPLE_QUESTIONS trong lib/turn-ui.ts). */
const REAL_TOPICS: readonly { topic: string; Icon: LucideIcon }[] = [
  { topic: "Doanh thu", Icon: TrendingUp },
  { topic: "GMV", Icon: CircleDollarSign },
  { topic: "Tồn kho", Icon: PackageSearch },
  { topic: "Hoàn trả", Icon: RotateCcw },
];

/** Mock: đủ các câu của bộ mock (spec FE §9) kèm mã; real: câu "an toàn" từ business_glossary §7. */
const SAMPLE_QUESTIONS: readonly SampleQuestion[] = isMockMode
  ? MOCK_SCENARIOS.map((s) => ({ code: s.id, topic: null, Icon: null, question: s.question }))
  : REAL_SAMPLE_QUESTIONS.map((question, i) => ({
      code: null,
      topic: REAL_TOPICS[i]?.topic ?? "Gợi ý",
      Icon: REAL_TOPICS[i]?.Icon ?? Lightbulb,
      question,
    }));

/**
 * Màn trống /chat (mockup 09/12): quả cầu, lời chào, thẻ gợi ý ĐẶT TRÊN ô nhập (Hân: để dưới dễ bị khuất),
 * rồi ô nhập ở giữa màn. Bấm thẻ chỉ điền câu vào ô nhập, người dùng vẫn tự bấm Gửi.
 */
function EmptyState({ onPick, input }: { onPick: (question: string) => void; input: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col items-center gap-7 py-10 md:py-14">
      <div aria-hidden className="qp-orb h-16 w-16 rounded-full md:h-[76px] md:w-[76px]" />
      <div className="flex flex-col gap-2.5 text-center">
        <h1 className="text-2xl font-bold tracking-tight md:text-[2rem] md:leading-[1.2]">
          Chào bạn, hôm nay bạn muốn xem số liệu gì?
        </h1>
        <p className="mx-auto max-w-[560px] text-base text-muted">
          Hỏi bằng tiếng Việt. QueryPilot viết SQL, kiểm tra an toàn và ước tính chi phí trước khi chạy trên BigQuery.
        </p>
      </div>

      <div role="group" aria-labelledby="sample-heading" className="flex w-full flex-col gap-2.5">
        <h2 id="sample-heading" className="flex items-center gap-2 text-xs font-semibold text-muted">
          <Lightbulb aria-hidden className="h-4 w-4 text-accent-link" />
          {isMockMode ? "Câu hỏi mẫu của bộ mock: bấm một thẻ để điền câu hỏi" : "Gợi ý để bắt đầu: bấm một thẻ để điền câu hỏi"}
        </h2>
        <ul className={`grid gap-3 sm:grid-cols-2 ${isMockMode ? "max-h-72 overflow-y-auto pr-1" : ""}`}>
          {SAMPLE_QUESTIONS.map((sample) => (
            <li key={`${sample.code ?? ""}-${sample.question}`}>
              <button
                type="button"
                onClick={() => onPick(sample.question)}
                className="flex h-full min-h-11 w-full items-start gap-3 rounded-[14px] border border-line bg-surface px-4 py-3.5 text-left text-ink transition duration-200 hover:-translate-y-0.5 hover:border-accent hover:shadow-card"
              >
                {sample.Icon && (
                  <span
                    aria-hidden
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent-link"
                  >
                    <sample.Icon className="h-[18px] w-[18px]" />
                  </span>
                )}
                {sample.code && (
                  <span className="mt-0.5 shrink-0 rounded border border-line bg-surface-2 px-1.5 font-mono text-xs text-muted">
                    {sample.code}
                  </span>
                )}
                <span className="flex min-w-0 flex-col gap-0.5">
                  {sample.topic && <span className="text-xs font-semibold text-accent-link">{sample.topic}</span>}
                  <span className="text-[0.9375rem] leading-snug">{sample.question}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="w-full">{input}</div>

      <p className="flex items-center gap-2 text-center text-xs text-muted">
        <ShieldCheck aria-hidden className="h-4 w-4 shrink-0 text-success" />
        Mọi truy vấn chỉ đọc, được ước tính chi phí trước khi chạy và ghi vào nhật ký.
      </p>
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
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-10 py-8">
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
  const { state: authState } = useAuth();
  const isAdmin = authState.status === "authenticated" && authState.me.role === "admin";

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

  // Câu đang gõ: ưu tiên câu gợi ý từ ?q= (chuông tồn kho), sau đó mới khôi phục bản nháp (B2, US-01 AC3).
  const [text, setText] = useState(() => {
    if (typeof window !== "undefined") {
      const preset = new URLSearchParams(window.location.search).get("q")?.trim();
      if (preset) return preset;
    }
    return readDraft(userId);
  });
  const [restored, setRestored] = useState(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("q")?.trim()) {
      return false;
    }
    return readDraft(userId) !== "";
  });
  const textRef = useRef(text);
  useEffect(() => registerDraftSource(() => textRef.current), []);

  // Làm sạch ?q= trên URL sau khi đã điền và nhận sự kiện điền nhanh khi đang đứng sẵn ở /chat.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).has("q")) {
      clearDraft();
      router.replace(pathname);
    }
    function onPrefill(e: Event) {
      const preset = (e as CustomEvent<string>).detail?.trim();
      if (!preset) return;
      textRef.current = preset;
      setText(preset);
      setRestored(false);
      clearDraft();
    }
    window.addEventListener("querypilot:prefill", onPrefill);
    return () => window.removeEventListener("querypilot:prefill", onPrefill);
  }, [pathname, router]);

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
  const lockedReason = loadState === "loading" ? "Đang tải hội thoại…" : inputLockedReason(lastTurn?.snapshot.status ?? null, isAdmin);
  const title =
    conversation.conversationId === null ? "Hội thoại mới" : (turns[0]?.snapshot.question ?? "Hội thoại");
  // Màn trống: ô nhập nằm giữa màn (dưới thẻ gợi ý); có lượt hỏi → ô nhập về đáy.
  const isEmpty = loadState !== "loading" && loadState !== "error" && turns.length === 0;

  const inputBlock = (
    <div className="flex w-full flex-col gap-2">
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
  );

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
        {/* Thanh tiêu đề: ẩn ở màn trống trên màn rộng (lời chào là h1); màn hẹp vẫn giữ nút Lịch sử. */}
        <div
          className={`flex min-h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 py-2 md:px-6 ${
            isEmpty ? "md:hidden" : ""
          }`}
        >
          <Button size="sm" variant="secondary" className="md:hidden" onClick={() => setDrawerOpen(true)}>
            Lịch sử
          </Button>
          {!isEmpty && (
            <h1 className="truncate text-lg font-semibold" title={title}>
              {title}
            </h1>
          )}
        </div>

        <div className="qp-mesh relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 md:px-6">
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
          {isEmpty && <EmptyState onPick={(q) => onTextChange(q)} input={inputBlock} />}
          {turns.length > 0 && <TurnList conversation={conversation} />}
        </div>

        {!isEmpty && (
          <div className="shrink-0 border-t border-line bg-canvas px-4 py-3 md:px-6">
            <div className="mx-auto w-full max-w-[880px]">{inputBlock}</div>
          </div>
        )}
      </section>
    </div>
  );
}
