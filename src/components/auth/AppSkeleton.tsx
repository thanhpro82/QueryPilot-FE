/** Khung chờ khi đang kiểm tra phiên: không render nội dung trang để tránh nháy. */
export function AppSkeleton() {
  return (
    <div className="flex flex-1 flex-col" aria-busy="true" aria-label="Đang kiểm tra phiên đăng nhập">
      <div className="h-14 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-8">
        <div className="h-6 w-1/3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </div>
  );
}
