import type { Metadata } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const switzer = localFont({
  src: [
    {
      path: "../../public/fonts/Switzer_Complete/Fonts/TTF/Switzer-Variable.ttf",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "../../public/fonts/Switzer_Complete/Fonts/TTF/Switzer-VariableItalic.ttf",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-switzer",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Northstar — your career, beautifully presented",
    template: "%s · Northstar",
  },
  description:
    "Northstar keeps every achievement, metric and project in one Career Vault, then composes the strongest resume for each role you apply to. Beautiful for humans, clean for parsers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${switzer.variable} h-full`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "try { if (localStorage.getItem('folio-theme') === 'dark') document.documentElement.dataset.theme = 'dark'; } catch {}",
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
