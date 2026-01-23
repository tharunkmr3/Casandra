import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { SmoothScrollProvider } from "@/components/providers/smooth-scroll";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Casandra - AI-Powered User Research Platform",
  description:
    "Streamline your user research with AI-powered insights. Create studies, collect feedback, and analyze user behavior effortlessly.",
  keywords: [
    "user research",
    "UX research",
    "AI research",
    "user testing",
    "feedback collection",
    "product research",
  ],
  authors: [{ name: "Casandra" }],
  openGraph: {
    title: "Casandra - AI-Powered User Research Platform",
    description:
      "Streamline your user research with AI-powered insights. Create studies, collect feedback, and analyze user behavior effortlessly.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Casandra - AI-Powered User Research Platform",
    description:
      "Streamline your user research with AI-powered insights.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <SmoothScrollProvider>{children}</SmoothScrollProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
