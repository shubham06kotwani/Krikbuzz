import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

export const metadata: Metadata = {
  title: "Krikbuzz Live",
  description: "Real-time cricket match centre",
  manifest: "/manifest.json"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-zinc-950 text-zinc-100 antialiased">
        <RegisterSW />
        {children}
      </body>
    </html>
  );
}