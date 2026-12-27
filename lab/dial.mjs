// A dial: the top of a large wheel that a thumb rolls from side to side. To the right is more. A movement that goes round has no ends.
const TRAVEL = 280, HIGH = 64;

/**
 * `onTurn(value)` is called while it is moved, by hand, by the wheel of a mouse or from the keyboard. `set(dial)` gives it something else to change:
 * `{ name, min, max, step, value, loop, text(value) }`.
 */
export function dial(onTurn) {
  const root = document.createElement("div");
  root.className = "dial";
  root.tabIndex = 0;
  root.setAttribute("role", "slider");
  root.innerHTML = `<svg aria-hidden="true"><path class="rim" /><path class="ticks" /><path class="gone" /><path class="needle" /></svg><output></output>`;
  const svg = root.firstElementChild, [rim, ticks, gone, needle] = svg.children, out = root.lastElementChild;
  let now, value = 0, held, wide = 0;
  const keep = (to) => now.loop ? ((to % now.loop) + now.loop) % now.loop : Math.min(now.max, Math.max(now.min, to));
  const snap = (to) => { const at = Number((now.min + Math.round((to - now.min) / now.step) * now.step).toFixed(4)); return keep(at); };
  const travel = () => Math.min(TRAVEL, wide * 0.72), top = () => now.loop || now.max;
  function draw() {
    if (!now || !wide) return;
    const R = Math.max(300, wide * 0.8), cx = wide / 2, cy = R + 8, span = top() - now.min, long = travel(), part = (value - now.min) / span;
    const at = (away, r) => { const a = away / R; return `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`; };
    const count = Math.max(1, Math.min(40, Math.round(span / now.step))), reach = wide / 2 - 4, marks = ["", ""];
    const [from, to] = now.loop ? [-count, 2 * count] : [0, count];
    for (let i = from; i <= to; i++) {
      const away = (part - i / count) * long;
      if (Math.abs(away) > reach) continue;
      marks[!now.loop && away >= -0.01 ? 1 : 0] += `M${at(away, R)}L${at(away, R - (i % 5 ? 9 : 16))}`;
    }
    const [low, high] = now.loop ? [-reach, reach] : [Math.max(-reach, (part - 1) * long), Math.min(reach, part * long)];
    rim.setAttribute("d", `M${at(low, R)}A${R} ${R} 0 0 1 ${at(high, R)}`);
    ticks.setAttribute("d", marks[0]);
    gone.setAttribute("d", marks[1]);
    needle.setAttribute("d", `M${cx} 1V30`);
    svg.setAttribute("viewBox", `0 0 ${wide} ${HIGH}`);
    const text = now.text(value);
    out.textContent = text;
    root.setAttribute("aria-valuenow", Number(value.toFixed(2)));
    root.setAttribute("aria-valuetext", text);
  }
  const turn = (to) => { if (to !== value) { value = to; draw(); onTurn(value); } };
  root.onpointerdown = (event) => { if (event.button || held) return; held = { x: event.clientX, from: value, pointer: event.pointerId }; root.setPointerCapture(event.pointerId); root.classList.add("held"); onTurn(value, true); };
  root.onpointermove = (event) => { if (held?.pointer === event.pointerId) turn(snap(held.from + (event.clientX - held.x) / travel() * (top() - now.min))); };
  root.onpointerup = root.onpointercancel = root.onlostpointercapture = (event) => { if (held?.pointer === event.pointerId) { held = undefined; root.classList.remove("held"); } };
  root.onkeydown = (event) => {
    const far = Math.max(now.step, (top() - now.min) / 10), by = { ArrowRight: now.step, ArrowUp: now.step, ArrowLeft: -now.step, ArrowDown: -now.step, PageUp: far, PageDown: -far }[event.key];
    const to = by !== undefined ? snap(value + by) : event.key === "Home" ? now.min : event.key === "End" ? snap(top() - (now.loop ? now.step : 0)) : undefined;
    if (to === undefined) return;
    event.preventDefault();
    onTurn(value, true);
    turn(to);
  };
  new ResizeObserver(([{ contentRect }]) => { wide = contentRect.width; draw(); }).observe(root);
  return {
    root,
    set(to) {
      now = to; value = to.value;
      root.setAttribute("aria-label", now.name);
      root.setAttribute("aria-valuemin", now.min);
      root.setAttribute("aria-valuemax", top());
      draw();
    },
    /** Moves the wheel along with something else that moves the value. */
    show(to) { value = to; draw(); },
  };
}
