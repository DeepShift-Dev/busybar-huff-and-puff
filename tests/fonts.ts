// How wide a text comes out in a BUSY Bar font, from the font's own advances in busy-lib: for the tests.
import { readFileSync } from "node:fs";

export function widthIn(font: string, value: string): number {
  const path = `node_modules/@busy-app/busy-lib/dist/Utils/font/maps/${font}.json`;
  const map = JSON.parse(readFileSync(path, "utf8")).fonts[font];
  const advance = (code: number): number => {
    let last = map.firstCode;
    for (let i = 0; i < map.runs.length; i += 5) {
      const first = last + map.runs[i];
      last = first + map.runs[i + 1];
      if (code >= first && code <= last) return map.runs[i + 2];
    }
    return map.fallback[0];
  };
  let sum = 0;
  for (const letter of value) sum += advance(letter.charCodeAt(0));
  return value === "" ? 0 : sum - 1;
}
