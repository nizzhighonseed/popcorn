import type { Metadata } from "next";
import "./globals.css";
import { MotionProvider } from "@/components/motion/motion-provider";

export const metadata: Metadata = {
  title: {
    default: "POPCORN",
    template: "%s · POPCORN",
  },
  description:
    "Small bites. Big breakthroughs. Practice code, understand your mistakes, and grow one challenge at a time.",
};

const themeScript = `(function(){try{var t=localStorage.getItem('pc-theme');var d=t?t==='dark':true;if(d)document.documentElement.classList.add('dark');else document.documentElement.classList.remove('dark');}catch(e){document.documentElement.classList.add('dark');}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-surface text-content antialiased">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
