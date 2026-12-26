/** The known word most like the one that was written, if any is like it. */
export function closest(word, known) {
  const distance = (a, b) => {
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (const [i, one] of [...a].entries()) {
      const next = [i + 1];
      for (let j = 0; j < b.length; j++) next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (one === b[j] ? 0 : 1)));
      row = next;
    }
    return row.at(-1);
  };
  const parts = (text) => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)), asked = parts(word);
  const scored = known.map((one) => [distance(word.toLowerCase(), one.toLowerCase()) - 3 * [...parts(one)].filter((part) => asked.has(part)).length, one]).sort((a, b) => a[0] - b[0]);
  return scored.length && scored[0][0] <= Math.max(2, word.length / 3) ? scored[0][1] : undefined;
}
