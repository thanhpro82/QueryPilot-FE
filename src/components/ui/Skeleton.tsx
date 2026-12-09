/** Khối chờ (skeleton) dùng chung: chỉ trang trí, trình đọc màn hình bỏ qua; vùng chứa tự đặt aria-busy. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-md bg-line ${className}`} />;
}
