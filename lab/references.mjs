// The manual pages that the machines are drawn from. Which part a page supports is not written here: a part names its source in the library,
// and `handles` are the names that a page answers to. The pages themselves are not reproduced.
export const COPY = {
  "title": "Machines and manual sources",
  "lead": "Twelve processvg machines alongside the manual figures and clauses they cite. Drawings follow how parts are arranged and are not traced; any part without a source is assumed.",
  "how": "Pick a source to highlight the parts it supports. Open a machine to move it, take it apart or zoom in.",
  "assumed": "Drawn from common practice; not shown in any cited manual."
};

/** `short` is for tight places. */
export const SOURCES = {
  "SEW-2013-A": { short: "CPHEEO Sewerage", name: "Manual on Sewerage and Sewage Treatment Systems, Part A: Engineering", by: "CPHEEO, Government of India", year: 2013 },
  "WS-2024-A": { short: "CPHEEO Water Supply A", name: "Manual on Water Supply and Treatment Systems, Part A: Engineering", by: "CPHEEO, Government of India", year: 2024 },
  "WS-2024-B": { short: "CPHEEO Water Supply B", name: "Manual on Water Supply and Treatment Systems, Part B: Operation and Maintenance", by: "CPHEEO, Government of India", year: 2024 },
  "ME-2003": { short: "Metcalf & Eddy", name: "Wastewater Engineering: Treatment and Reuse, 4th edition", by: "Metcalf & Eddy", year: 2003 },
};

/** Each cited page: its source and the number printed on it. */
export const PAGES = {
  ME1109: { source: "ME-2003", page: "1082" },
  ME1111: { source: "ME-2003", page: "1084" },
  ME1131: { source: "ME-2003", page: "1104" },
  ME1136: { source: "ME-2003", page: "1109" },
  ME1137: { source: "ME-2003", page: "1110" },
  ME1139: { source: "ME-2003", page: "1112" },
  ME1177: { source: "ME-2003", page: "1150" },
  ME1178: { source: "ME-2003", page: "1151" },
  ME1369: { source: "ME-2003", page: "353" },
  ME1413: { source: "ME-2003", page: "397" },
  ME1415: { source: "ME-2003", page: "399" },
  ME1417: { source: "ME-2003", page: "401" },
  ME1419: { source: "ME-2003", page: "403" },
  ME1449: { source: "ME-2003", page: "433" },
  ME1588: { source: "ME-2003", page: "1561" },
  ME1589: { source: "ME-2003", page: "1562" },
  ME1591: { source: "ME-2003", page: "1564" },
  ME1592: { source: "ME-2003", page: "1565" },
  ME1595: { source: "ME-2003", page: "1568" },
  ME1596: { source: "ME-2003", page: "1569" },
  ME862: { source: "ME-2003", page: "835" },
  SEW360: { source: "SEW-2013-A", page: "5-56" },
  SEW361: { source: "SEW-2013-A", page: "5-57" },
  SEW375: { source: "SEW-2013-A", page: "5-71" },
  SEW438: { source: "SEW-2013-A", page: "5-134" },
  SEW496: { source: "SEW-2013-A", page: "5-192" },
  SEW588: { source: "SEW-2013-A", page: "6-65" },
  SEW589: { source: "SEW-2013-A", page: "6-66" },
  WSA1205: { source: "WS-2024-A", page: "1119" },
  WSA316: { source: "WS-2024-A", page: "231" },
  WSA504: { source: "WS-2024-A", page: "419" },
  WSB222: { source: "WS-2024-B", page: "155" },
};

/** What each machine cites, in the order of its sheet: `[page, where on it, what it shows, handles]`. */
export const CITED = {
  "pump-submersible": {
    line: "Motor and pump form one block. It slides down two rails and seals against a foot fixed in the well.",
    pages: [
      ["WSA316", "Figure 5.9", "(a) Submerged pump set with auto coupling", ["WS-2024-A:F5.9"]],
      ["SEW438", "Clause 5.12.3.18", "Parts of a submersible sewage pump", ["SEW-2013-A:5.12.3.18"]],
    ],
  },
  "diffuser-disc": {
    line: "Air lifts a rubber membrane off its disc and escapes through hundreds of slits. When air stops, the membrane drops flat and seals them shut.",
    pages: [
      ["ME1449", "Figure 5-56", "Porous diffusers: (d) the disc, (c) how it attaches to the pipe", ["ME-2003:F5-56"]],
      ["SEW375", "Clause 5.8.1.7.5.4", "Diffused aeration", ["SEW-2013-A:5.8.1.7.5.4"]],
    ],
  },
  "mixer-top-entry": {
    line: "A gear motor on the bridge turns a long shaft slowly, driving four pitched blades that push water down and keep solids in motion.",
    pages: [
      ["ME1369", "Figure 5-15 and Table 5-11", "Mixing impellers; (b) shows the pitched blade drawn here", ["ME-2003:F5-15", "ME-2003:T5-11"]],
    ],
  },
  "scraper-flight": {
    line: "Two endless chains drag boards along a rectangular tank floor, pushing sludge to the hopper before returning overhead.",
    pages: [
      ["ME1413", "Section 5-7", "Rectangular tanks: chains, flights and their 3 m spacing", ["ME-2003:5-7/1"]],
      ["ME1415", "Figure 5-40", "Rectangular primary tank in plan and section", ["ME-2003:5-7/1"]],
      ["ME862", "Figure 8-41", "(a) Chain and flight collector", []],
      ["SEW360", "Clause 5.7.4.2.6.3", "Chain speed and floor slope", ["SEW-2013-A:5.7.4.2.6.3"]],
    ],
  },
  "scraper-rotary": {
    line: "Two arms turn once or twice an hour just above a round tank floor. Angled ploughs work the sludge towards the hopper.",
    pages: [
      ["ME1417", "Figures 5-41 and 5-42", "Circular primary tanks", ["ME-2003:F5-42", "ME-2003:5-7/1"]],
      ["ME1419", "Figure 5-44", "Scraper arms in section and in an empty tank", ["ME-2003:5-7/1"]],
      ["SEW360", "Clause 5.7.4.2.6.3", "Ploughs, bridge and drive", ["SEW-2013-A:5.7.4.2.6.3"]],
      ["SEW361", "Clause 5.7.4.2.6.3 and Figure 5.36", "Speeds", ["SEW-2013-A:5.7.4.2.6.3"]],
    ],
  },
  "decanter-floating": {
    line: "A draw tube hangs beneath a float, following the level down to draw water from just below the surface while keeping scum and sludge out.",
    pages: [
      ["SEW496", "Figure 5.78", "Types of decanters; second panel shows the hydraulic float arrangement", ["SEW-2013-A:F5.78", "SEW-2013-A:5.18.12.1"]],
    ],
  },
  "pressure-sand-filter": {
    line: "Water is pushed down through sand in a closed steel vessel. Turning four valves sends clean water back up through the sand to wash solids out.",
    pages: [
      ["WSB222", "Figure 5.11", "Vertical filter above, horizontal filter below", ["WS-2024-B:F5.11"]],
      ["ME1109", "Figure 11-21", "Pressure filter cut open", ["ME-2003:F11-21"]],
      ["ME1111", "Section 11-4", "The largest vessel", ["ME-2003:11-4"]],
      ["WSA504", "Clause 8.7.7", "Pressure filters", ["WS-2024-A:8.7.7"]],
      ["WSA1205", "Annexure 8.5", "Depth of sand and gravel", ["WS-2024-A:AN8.5"]],
    ],
  },
  "activated-carbon-filter": {
    line: "A deep carbon bed inside a closed vessel strips dissolved matter from filtered water. Once spent, the carbon is washed out and replaced.",
    pages: [
      ["ME1178", "Figure 11-57", "Carbon contactor in a pressure vessel", ["ME-2003:11-7/5"]],
      ["ME1177", "Figure 11-56", "Ways to arrange contactors", ["ME-2003:F11-56", "ME-2003:11-7/5"]],
      ["ME1109", "Figure 11-21", "Vessel fittings", ["ME-2003:F11-21"]],
      ["WSA504", "Clause 8.7.7", "Pressure filters", ["WS-2024-A:8.7.7"]],
    ],
  },
  "ultrafiltration-skid": {
    line: "Each module packs hollow fibres inside a tube. Feed rises through them, clear water leaves through their walls, and what is held back exits the top.",
    pages: [
      ["ME1136", "Figure 11-35", "Membrane elements and modules; (e) shows flow from inside the fibres to outside", ["ME-2003:F11-35"]],
      ["ME1137", "Figure 11-35", "Membrane elements and modules, continued", ["ME-2003:F11-35"]],
      ["ME1139", "Figure 11-37", "How feed, permeate and reject flow", ["ME-2003:F11-37"]],
      ["ME1131", "Figure 11-32", "The wall of a fibre", ["ME-2003:F11-32"]],
    ],
  },
  "dewatering-centrifuge": {
    line: "The bowl spins fast, settling solids on its wall. A slower scroll pushes them up the cone and out, while liquid overflows a weir at the other end.",
    pages: [
      ["ME1589", "Figure 14-40", "Solid-bowl centrifuges; (a), countercurrent, is drawn here", ["ME-2003:F14-40"]],
      ["ME1588", "Section 14-13 and Figure 14-39", "Solid-bowl centrifuge and an installed machine", ["ME-2003:14-13/1"]],
    ],
  },
  "filter-press": {
    line: "Hollowed plates press together to form chambers. Sludge pumps in, water leaves through the cloths, and the cake drops out when the plates pull apart.",
    pages: [
      ["ME1596", "Figures 14-43 and 14-44", "Fixed-volume, recessed-plate filter press; one variable-volume chamber", ["ME-2003:14-13/3"]],
      ["ME1592", "Section 14-13", "Filter presses", ["ME-2003:14-13/3"]],
      ["ME1595", "Section 14-13", "How a press works through its cycle", ["ME-2003:14-13/3"]],
      ["SEW589", "Clause 6.7.8", "Filter press", ["SEW-2013-A:6.7.8"]],
    ],
  },
  "belt-press": {
    line: "Sludge drains by its own weight on a moving belt. A second belt closes over it, and progressively smaller rollers squeeze the water out.",
    pages: [
      ["SEW588", "Clause 6.7.7 and Figure 6.17", "Belt press dewatering machine", ["SEW-2013-A:F6.17", "SEW-2013-A:6.7.7"]],
      ["ME1591", "Figure 14-41", "The three stages and an installed press", ["ME-2003:F14-41"]],
    ],
  },
};

const ARCHIVE = "https://web.archive.org/web/";
/** Where a page can be read. CPHEEO's manuals are public, and these copies were checked to have the page at that place. Metcalf & Eddy is a book in print. */
export function readAt(key) {
  const { source, page } = PAGES[key], [chapter, within] = page.split("-");
  if (source === "SEW-2013-A") return `${ARCHIVE}${chapter === "5" ? "20220303094300" : "20181024132015"}/http://cpheeo.gov.in/upload/uploadfiles/files/engineering_chapter${chapter}.pdf#page=${within}`;
  // The number in a key is the page's place in the file, which the front matter puts ahead of the number printed on it.
  if (source === "WS-2024-A") return `https://aprwsea.org/aprwsea/assets/files/handbook/CPHEEO%20MAnuals/Part-A%20Manual%20on%20Drinking%20water%20treatment_compressed.pdf#page=${key.slice(3)}`;
  if (source === "WS-2024-B") return `https://www.ihs.org.in/lab/pdf/2024MnlOnWaterSupTreatSysPart-B.pdf#page=${key.slice(3)}`;
  return undefined;
}
/** What a part's source says in words, for a machine: `{ text, link }`. */
export function citeOf(id, handle) {
  const found = CITED[id].pages.find(([, , , handles]) => handles.includes(handle));
  if (!found) return { text: handle };
  const [key, where] = found, { source, page } = PAGES[key];
  return { text: `${SOURCES[source].short} ${SOURCES[source].year}, ${where.replace(/^\w/, (first) => first.toLowerCase())}, p. ${page}`, link: readAt(key) };
}
