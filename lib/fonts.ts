// Fonts the message editor offers. The printed card may only use these:
// lib/messageHtml.ts drops any other font-family, and lib/lob.ts loads them from Google Fonts.
export const MESSAGE_FONTS = [
  "Special Elite",
  "Cutive",
  "Kalam",
  "Lora",
  "Dancing Script",
  "Pacifico",
  "Caveat",
  "Shadows Into Light",
  "Satisfy",
  "Indie Flower",
  "Cinzel",
  "Great Vibes",
  "Permanent Marker",
  "Yellowtail",
  "Parisienne",
  "Oleo Script",
  "Lobster Two",
  "Courgette",
  "Comic Neue",
  "Delius",
  "Sacramento",
  "Zeyada",
  "Allura",
  "Caveat Brush",
  "Cookie",
  "Tangerine",
  "Homemade Apple",
  "Handlee",
  "Italianno",
  "Alex Brush",
  "Reenie Beanie",
  "Nothing You Could Do",
  "Playball",
  "Leckerli One",
  "Gochi Hand",
  "La Belle Aurore",
] as const;

export const DEFAULT_FONT = "Special Elite";

const byLowerName = new Map(MESSAGE_FONTS.map((f) => [f.toLowerCase(), f]));

// Returns the canonical font name for a CSS font-family value, or null if it is not offered.
// Accepts quoted names and fallback lists such as `"Dancing Script", cursive`.
export function knownFont(value: string | null | undefined): string | null {
  if (!value) return null;
  const first = value.split(",")[0].trim().replace(/^["']|["']$/g, "");
  return byLowerName.get(first.toLowerCase()) ?? null;
}
