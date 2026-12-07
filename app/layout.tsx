import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "@fontsource-variable/big-shoulders-display";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MNB · Acuan Harga", template: "%s · MNB" },
  description: "Acuan harga galangan PT Meranti Nusa Bahari: estimasi docking, HPP dengan parameter yang dapat diubah, consumable dari Accurate, dan harga jual terbit.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#091119" },
    { media: "(prefers-color-scheme: light)", color: "#e8e4d8" },
  ],
};

const themeScript = `try{var t=localStorage.getItem('mnb-theme');document.documentElement.dataset.theme=t||'light'}catch(e){document.documentElement.dataset.theme='light'}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh font-sans">
        {children}
        <Toaster position="bottom-right" richColors closeButton toastOptions={{ style: { borderRadius: 2, fontFamily: "var(--font-sans)" } }} />
      </body>
    </html>
  );
}
