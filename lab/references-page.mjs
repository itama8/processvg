// The machines beside the manual pages that they are drawn from. A page lights up the parts that it supports.
import { EQUIPMENT, assetDrawings, assetSheet, esc } from "../src/index.mjs";
import { $, fit, fitted, here, main, quietly } from "./page.mjs";
import { CITED, COPY, PAGES, SOURCES, readAt } from "./references.mjs";

const ids = Object.keys(EQUIPMENT);
const partsOf = (id) => { const { parts, pieces } = assetSheet(id); return [...parts, ...pieces]; };
const names = (parts) => parts.map(({ name }) => esc(name)).join(", ");
const drawing = (id) => quietly(fitted(here(assetDrawings(id, { annotated: false, parts: true })[0].svg)));

function plate(id, index) {
  const { name } = assetSheet(id), { line, pages } = CITED[id], parts = partsOf(id), assumed = parts.filter(({ source }) => !source);
  const cites = pages.map(([key, where, what, handles]) => {
    const { source, page } = PAGES[key], own = parts.filter((part) => handles.includes(part.source)), link = readAt(key);
    return `<li data-source="${source}"><button type="button" aria-pressed="false" data-lights="${own.map(({ number }) => number).join(" ")}"${own.length ? "" : " disabled"}><b>${esc(where)}</b><span>${esc(what)}</span>${own.length ? `<small>${names(own)}</small>` : ""}</button><p class="quiet">${esc(SOURCES[source].short)} ${SOURCES[source].year}, p. ${page}${link ? ` <a href="${link}" target="_blank" rel="noopener">Read the page</a>` : ""}</p></li>`;
  }).join("");
  return `<article class="plate" id="plate-${id}" data-sources="${[...new Set(pages.map(([key]) => PAGES[key].source))].join(" ")}"><a class="picture art" href="#/machines/${id}" data-plate="${id}" aria-label="Open ${esc(name)}"></a>
    <div class="caption"><p class="quiet count">${index + 1} of ${ids.length}</p><h2>${esc(name)}</h2><p>${esc(line)}</p><ul class="cites">${cites}${assumed.length ? `<li data-source="none"><button type="button" aria-pressed="false" data-lights="${assumed.map(({ number }) => number).join(" ")}"><b>Assumed</b><span>${assumed.length} of ${parts.length} parts. ${esc(COPY.assumed)}</span><small>${names(assumed)}</small></button></li>` : ""}</ul><a class="open" href="#/machines/${id}">Open the machine</a></div></article>`;
}

/** The whole page. `id` names a machine to go to. */
export function referencesPage(id) {
  const cited = new Set(ids.flatMap((one) => CITED[one].pages.map(([key]) => key))), sources = Object.keys(SOURCES);
  main.innerHTML = `<div class="references"><header class="lead"><a class="back" href="#/">All drawings</a><h1>${esc(COPY.title)}</h1><p>${esc(COPY.lead)}</p><p class="quiet">${esc(COPY.how)}</p>
      <div class="sources" role="group" aria-label="Source"><button type="button" data-only="" aria-pressed="true">All sources</button>${sources.map((key) => `<button type="button" data-only="${key}" aria-pressed="false">${esc(SOURCES[key].short)}</button>`).join("")}</div></header>
    ${ids.map(plate).join("")}
    <section class="books"><h2>Sources</h2><dl>${sources.map((key) => `<div><dt>${esc(SOURCES[key].name)}</dt><dd>${esc(SOURCES[key].by)}, ${SOURCES[key].year}. ${[...cited].filter((page) => PAGES[page].source === key).length} pages cited.</dd></div>`).join("")}</dl><p class="quiet">The manual pages are cited, not reproduced. The CPHEEO links open public copies on other sites.</p></section></div>`;
  const near = new IntersectionObserver((entries) => { for (const { isIntersecting, target } of entries) if (isIntersecting) { near.unobserve(target); target.innerHTML = drawing(target.dataset.plate); fit(target, 6); light(target.closest(".plate")); } }, { rootMargin: "700px" });
  for (const picture of main.querySelectorAll("[data-plate]")) near.observe(picture);
  /** Lights the parts of the pages that are pressed in a plate. */
  function light(plate) {
    const svg = $("svg", plate);
    if (!svg) return;
    const numbers = [...plate.querySelectorAll('[data-lights][aria-pressed="true"]')].flatMap((one) => one.dataset.lights.split(" "));
    let found = 0;
    for (const one of svg.querySelectorAll("path, circle")) { const on = Boolean(one.dataset.partNumber) && numbers.includes(one.dataset.partNumber); one.classList.toggle("on", on); found += on; }
    svg.dataset.picked = found ? "one" : "";
  }
  main.firstElementChild.onclick = (event) => {
    const only = event.target.closest("[data-only]"), one = event.target.closest("[data-lights]");
    if (one) {
      const plate = one.closest(".plate"), on = one.getAttribute("aria-pressed") !== "true";
      for (const each of plate.querySelectorAll("[data-lights]")) each.setAttribute("aria-pressed", each === one && on);
      light(plate);
    }
    if (only) {
      const source = only.dataset.only;
      for (const each of main.querySelectorAll("[data-only]")) each.setAttribute("aria-pressed", each === only);
      for (const plate of main.querySelectorAll(".plate")) {
        plate.hidden = Boolean(source) && !plate.dataset.sources.split(" ").includes(source);
        for (const each of plate.querySelectorAll("[data-lights]")) each.setAttribute("aria-pressed", Boolean(source) && !each.disabled && each.closest("li").dataset.source === source);
        light(plate);
      }
    }
  };
  document.title = `${COPY.title} · processvg`;
  if (CITED[id]) { const to = document.getElementById(`plate-${id}`); to.scrollIntoView(); $(".open", to).focus({ preventScroll: true }); }
}
