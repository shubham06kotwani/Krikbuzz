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
    } else {
      document.documentElement.classList.remove('dark');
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
      <body className="min-h-screen bg-[#f4f6fb] text-slate-900 antialiased selection:bg-orange-500/20 selection:text-orange-700 dark:bg-[#070b14] dark:text-slate-100 dark:selection:bg-orange-500/35 dark:selection:text-white">
        <RegisterSW />
        {children}
      </body>
    </html>
  );
}
