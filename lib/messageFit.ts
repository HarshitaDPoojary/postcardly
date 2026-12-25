// How much text fits the message column on the back of the card (see BACK in lib/lob.ts).
// At 9pt the column holds about 28 characters of a wide font per line and 20 lines,
// leaving room for the signature. Shared by the editor and by checkout.
const CHARS_PER_LINE = 28;
export const MAX_MESSAGE_LINES = 18;

export function estimateMessageLines(message: string): number {
  return message
    .split("\n")
    .reduce((lines, paragraph) => lines + Math.max(1, Math.ceil(paragraph.length / CHARS_PER_LINE)), 0);
}
