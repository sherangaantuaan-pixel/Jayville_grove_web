const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** 4 → "four" (falls back to digits above twelve). */
export function numberWord(n: number) {
  return WORDS[n] ?? String(n);
}

/** 4 → "Four" */
export function NumberWord(n: number) {
  const w = numberWord(n);
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** 4 → "04" */
export function pad2(n: number) {
  return String(n).padStart(2, "0");
}
