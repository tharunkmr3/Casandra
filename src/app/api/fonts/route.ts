import { NextResponse } from "next/server";

type GoogleFont = { family: string; category: string };

const FALLBACK_FONTS: GoogleFont[] = [
  { family: "DM Sans", category: "Sans Serif" },
  { family: "IBM Plex Sans", category: "Sans Serif" },
  { family: "Lato", category: "Sans Serif" },
  { family: "Libre Baskerville", category: "Serif" },
  { family: "Merriweather", category: "Serif" },
  { family: "Montserrat", category: "Sans Serif" },
  { family: "Noto Sans", category: "Sans Serif" },
  { family: "Open Sans", category: "Sans Serif" },
  { family: "Playfair Display", category: "Serif" },
  { family: "Roboto", category: "Sans Serif" },
  { family: "Roboto Mono", category: "Monospace" },
  { family: "Source Sans 3", category: "Sans Serif" },
];

export async function GET() {
  try {
    const response = await fetch("https://fonts.google.com/metadata/fonts", {
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Google Fonts responded ${response.status}`);

    const payload = (await response.json()) as {
      familyMetadataList?: Array<{ family?: string; category?: string }>;
    };
    const fonts = (payload.familyMetadataList ?? [])
      .filter((font): font is { family: string; category?: string } => Boolean(font.family))
      .map((font) => ({ family: font.family, category: font.category ?? "Google Font" }))
      .sort((a, b) => a.family.localeCompare(b.family));
    if (!fonts.length) throw new Error("Google Fonts catalog was empty");

    return NextResponse.json({ fonts, source: "google" }, {
      headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch {
    return NextResponse.json({ fonts: FALLBACK_FONTS, source: "fallback" }, {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  }
}
