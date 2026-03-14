const MOJIBAKE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/â€™/g, "’"],
  [/â€˜/g, "‘"],
  [/â€œ/g, "“"],
  [/â€/g, "”"],
  [/â€“/g, "–"],
  [/â€”/g, "—"],
  [/â€¦/g, "…"],
  [/Ã¨/g, "è"],
  [/Ã©/g, "é"],
  [/Ãª/g, "ê"],
  [/Ã«/g, "ë"],
  [/Ã®/g, "î"],
  [/Ã¯/g, "ï"],
  [/Ã´/g, "ô"],
  [/Ã¶/g, "ö"],
  [/Ã¹/g, "ù"],
  [/Ã»/g, "û"],
  [/Ã¼/g, "ü"],
  [/Ã€/g, "À"],
  [/Ã‡/g, "Ç"],
  [/Ãœ/g, "Ü"],
  [/ÃŸ/g, "ß"],
  [/Ã /g, "à"],
  [/Ã¢/g, "â"],
  [/Ã§/g, "ç"],
];

export function normalizeBookText(text: string): string {
  let normalized = text;

  for (const [pattern, replacement] of MOJIBAKE_REPLACEMENTS) {
    normalized = normalized.replace(pattern, replacement);
  }

  return normalized;
}
