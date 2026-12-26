// Stands in for node:fs in the browser. The library reads one data file when it loads, so that file is fetched first.
const data = new URL("../src/data/family-09-final-models.json", import.meta.url);
const files = new Map([[data.href, await (await fetch(data)).text()]]);
export const readFileSync = (url) => {
  if (!files.has(String(url))) throw new Error(`${url} is not in the gallery`);
  return files.get(String(url));
};
