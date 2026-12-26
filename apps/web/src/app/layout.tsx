import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

export const metadata: Metadata = {
  title: "Krikbuzz Live — Real-Time Cricket Match Centre",
  description:
    "Live ball-by-ball cricket scores, AI commentary, analytics, over predictions, fan chat, and match assistant.",
  manifest: "/manifest.json"
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('krikbuzz:theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[#f2f5f7] text-slate-900 antialiased selection:bg-[#009270]/25 selection:text-[#00694f] dark:bg-[#0b1015] dark:text-slate-100 dark:selection:bg-[#009270]/40 dark:selection:text-white">
        <RegisterSW />
        {children}
      </body>
    </html>
  );
}
