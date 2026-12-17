import type { Metadata } from "next";
import { Be_Vietnam_Pro, IBM_Plex_Mono } from "next/font/google";
import { THEME_INIT_SCRIPT } from "@/components/theme/theme-script";
import { AuthProvider } from "@/lib/auth/auth-context";
import "./globals.css";

// Chữ thường: Be Vietnam Pro (thiết kế cho dấu tiếng Việt). SQL/tên cột: IBM Plex Mono. Cả hai có subset vietnamese.
const beVietnam = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "QueryPilot",
  description: "Hỏi số liệu bằng tiếng Việt trên dữ liệu doanh nghiệp",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: script chống nháy đặt data-theme / style trên <html> trước khi React hydrate.
    <html
      lang="vi"
      className={`${beVietnam.variable} ${plexMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
