import { Skeleton } from "@/components/ui/Skeleton";

/** Khung chờ khi đang kiểm tra phiên: không render nội dung trang để tránh nháy. */
export function AppSkeleton() {
  return (
    <div className="flex flex-1 flex-col" aria-busy="true" aria-label="Đang kiểm tra phiên đăng nhập">
      <div className="flex h-16 items-center gap-4 border-b border-line bg-surface px-4 md:px-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="hidden h-8 w-24 md:block" />
        <Skeleton className="ml-auto h-8 w-40" />
      </div>
      <div className="mx-auto flex w-full max-w-[880px] flex-col gap-4 px-4 py-8 md:px-6">
        <Skeleton className="h-7 w-1/3" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    </div>
  );
}
