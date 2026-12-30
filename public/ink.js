// Changing theme spills ink from the switch. The browser holds a picture of both
// themes (View Transitions); this draws the wet edge between them. theme.js falls
// back to a short fade when this is unavailable or reduced motion is on.
(() => {
  const root = document.documentElement;
  if (!document.startViewTransition || !CSS.supports("clip-path", 'path("M0 0")')) return;

  const TAU = Math.PI * 2;
  const random = (from, to) => from + Math.random() * (to - from);
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const easeOut = (t, power = 3) => 1 - (1 - clamp(t)) ** power;

  const sheet = document.head.appendChild(document.createElement("style")).sheet;
  sheet.insertRule('[data-ink]::view-transition-new(root){clip-path:path("M0 0")}');
  const reveal = sheet.cssRules[0].style;

  // Rounded lobes of uneven width around the main splash, as a lookup by angle.
  function lobes() {
    const size = 720;
    let edge = new Float32Array(size);
    for (const [narrow, wide, height] of [[.11, .25, 1], [.05, .1, .22]]) {
      const start = random(0, TAU);
      for (let at = 0; at < TAU;) {
        const half = random(narrow, wide);
        const lift = height * random(.3, 1);
        at += half * 1.55;
        for (let i = Math.floor((at - half) / TAU * size); i <= (at + half) / TAU * size; i++) {
          const offset = (i / size * TAU - at) / half;
          if (Math.abs(offset) >= 1) continue;
          const slot = ((i + Math.round(start / TAU * size)) % size + size) % size;
          edge[slot] = Math.max(edge[slot], lift * Math.sqrt(1 - offset * offset));
        }
      }
    }
    for (let pass = 0; pass < 3; pass++) {
      edge = edge.map((value, i) => (edge.at(i - 1) + value * 2 + edge[(i + 1) % size]) / 4);
    }
    return edge;
  }

  // Returns a function that outlines the ink at any moment from 0 to 1.
  function spill(x, y, width, height) {
    const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
    const scale = Math.min(1.25, Math.max(.7, width / 1150));
    const cell = width > 900 ? 9 : 6;
    const goo = 30 * scale;
    // One extra ring of cells keeps every outline closed just outside the screen.
    const cols = Math.ceil(width / cell) + 3;
    const rows = Math.ceil(height / cell) + 3;
    const count = cols * rows;
    const field = new Float32Array(count);
    const distance = new Float32Array(count);
    const angle = new Uint16Array(count);
    const next = new Int32Array(count * 2).fill(-1);
    const edge = lobes();
    const radius = new Float32Array(edge.length);
    for (let row = 0, i = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++, i++) {
        const dx = (col - 1) * cell - x;
        const dy = (row - 1) * cell - y;
        distance[i] = Math.hypot(dx, dy);
        angle[i] = Math.floor((Math.atan2(dy, dx) / TAU + 1) % 1 * edge.length);
      }
    }

    // Beads ride the rim and give it heavy, uneven drips.
    const beads = Array.from({ length: 17 }, (_, i) => ({
      turn: (i + random(-.3, .3)) / 17 * TAU,
      lean: random(.93, 1.09),
      size: random(.055, .13),
    }));
    const total = Math.round(28 * scale);
    const drops = Array.from({ length: total }, (_, i) => {
      const far = (i + 1) / total;
      return {
        turn: (i * .618034 + random(-.06, .06)) * TAU,
        travel: (58 + 540 * far ** 1.8) * scale * random(.85, 1.15),
        size: random(6, 14) * scale * (i % 5 === 2 ? 1.9 : 1),
        delay: far * .13 * random(.4, 1),
        flight: random(.26, .4),
      };
    });

    // Smooth minimum: shapes closer than `goo` pull together.
    function add(turn, away, r, goo) {
      const cx = x + Math.cos(turn) * away;
      const cy = y + Math.sin(turn) * away;
      const near = r + goo;
      const left = Math.max(1, Math.floor((cx - near) / cell) + 1);
      const right = Math.min(cols - 2, Math.ceil((cx + near) / cell) + 1);
      const top = Math.max(1, Math.floor((cy - near) / cell) + 1);
      const bottom = Math.min(rows - 2, Math.ceil((cy + near) / cell) + 1);
      for (let row = top; row <= bottom; row++) {
        for (let col = left; col <= right; col++) {
          const i = row * cols + col;
          const d = Math.hypot((col - 1) * cell - cx, (row - 1) * cell - cy) - r;
          const blend = Math.max(goo - Math.abs(field[i] - d), 0) / goo;
          field[i] = Math.min(field[i], d) - blend * blend * goo * .25;
        }
      }
    }

    return (time) => {
      // A quick first drop, then the body of ink rolls outward.
      const drop = 46 * scale * easeOut(time / .16);
      const roll = reach * 1.18 * clamp((time - .04) / .96) ** 1.66;
      const body = drop + roll;
      const ripple = .24 - .09 * clamp(time * 1.6);
      for (let i = 0; i < edge.length; i++) radius[i] = body * (1 - ripple + ripple * edge[i]);
      for (let i = 0; i < count; i++) field[i] = distance[i] - radius[angle[i]];

      const settled = clamp((time - .12) / .16);
      if (settled) for (const { turn, lean, size } of beads) {
        const r = Math.min(body, 620 * scale) * size * settled;
        add(turn, body * (1 - ripple * .5) * lean, r, r * .8);
      }
      for (const { turn, travel, size, delay, flight } of drops) {
        const t = (time - delay) / flight;
        if (t <= 0) continue;
        add(turn, travel * easeOut(t, 3.4),
          size * easeOut(t * 2.2) * (1 + .22 * Math.sin(clamp(t * 1.5) * Math.PI)), goo);
      }
      for (let col = 0; col < cols; col++) field[col] = field[count - 1 - col] = 1;
      for (let row = 0; row < rows; row++) field[row * cols] = field[row * cols + cols - 1] = 1;
      return outline();
    };

    // Marching squares, keeping the ink on the left so every loop closes.
    function outline() {
      const starts = [];
      const link = (from, to) => { next[from] = to; starts.push(from); };
      for (let row = 0; row < rows - 1; row++) {
        for (let col = 0; col < cols - 1; col++) {
          const i = row * cols + col;
          const a = field[i], b = field[i + 1], c = field[i + cols + 1], d = field[i + cols];
          const code = (a < 0 ? 1 : 0) | (b < 0 ? 2 : 0) | (c < 0 ? 4 : 0) | (d < 0 ? 8 : 0);
          if (code === 0 || code === 15) continue;
          const T = i, B = i + cols, L = count + i, R = count + i + 1;
          const joined = a + b + c + d < 0;
          switch (code) {
            case 1: link(L, T); break;
            case 2: link(T, R); break;
            case 3: link(L, R); break;
            case 4: link(R, B); break;
            case 5: if (joined) { link(R, T); link(L, B); } else { link(L, T); link(R, B); } break;
            case 6: link(T, B); break;
            case 7: link(L, B); break;
            case 8: link(B, L); break;
            case 9: link(B, T); break;
            case 10: if (joined) { link(T, L); link(B, R); } else { link(T, R); link(B, L); } break;
            case 11: link(B, R); break;
            case 12: link(R, L); break;
            case 13: link(R, T); break;
            case 14: link(T, L); break;
          }
        }
      }
      const point = (id) => {
        const across = id < count;
        const i = across ? id : id - count;
        const from = field[i];
        const part = from / (from - field[across ? i + 1 : i + cols]);
        const col = i % cols, row = (i - col) / cols;
        return [(col - 1 + (across ? part : 0)) * cell, (row - 1 + (across ? 0 : part)) * cell];
      };
      const path = [];
      for (const start of starts) {
        if (next[start] < 0) continue;
        const loop = [];
        for (let id = start; id >= 0 && next[id] >= 0;) {
          loop.push(point(id));
          const to = next[id];
          next[id] = -1;
          id = to;
        }
        // Curves through the midpoints hide the grid the outline came from.
        const middle = (p, q) => ((p[0] + q[0]) / 2).toFixed(1) + " " + ((p[1] + q[1]) / 2).toFixed(1);
        path.push("M" + middle(loop.at(-1), loop[0]));
        loop.forEach((p, i) => path.push("Q" + p[0].toFixed(1) + " " + p[1].toFixed(1) + " " + middle(p, loop[(i + 1) % loop.length])));
        path.push("Z");
      }
      return path.join("") || "M0 0";
    }
  }

  let current;
  window.inkSwap = (toggle, change) => {
    current?.skipTransition();
    root.dataset.ink = "";
    const swap = current = document.startViewTransition(change);
    swap.ready.then(() => {
      // Mobile browsers include the area under the address bar in the picture,
      // so take positions from the captured thumb instead of the viewport.
      const thumb = toggle.querySelector(".thumb").getBoundingClientRect();
      const held = getComputedStyle(root, "::view-transition-group(theme-thumb)").transform;
      const shift = held && held !== "none" ? new DOMMatrix(held) : { e: thumb.left, f: thumb.top };
      const screen = getComputedStyle(root, "::view-transition-group(root)");
      const box = toggle.getBoundingClientRect();
      const width = parseFloat(screen.width) || innerWidth;
      const height = parseFloat(screen.height) || innerHeight;
      const draw = spill(
        box.left + box.width / 2 + shift.e - thumb.left,
        box.top + box.height / 2 + shift.f - thumb.top, width, height);
      const duration = Math.min(1080, 760 + Math.max(width, height) * .2);
      let begin;
      const frame = (now) => {
        if (current !== swap) return;
        begin ??= now + 110;
        const time = (now - begin) / duration;
        if (time >= 1) return swap.skipTransition();
        if (time > 0) reveal.clipPath = `path(evenodd,"${draw(time)}")`;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }).catch(() => {});
    swap.finished.catch(() => {}).then(() => {
      if (current !== swap) return;
      current = null;
      delete root.dataset.ink;
      reveal.clipPath = 'path("M0 0")';
    });
  };

  // While the ink runs, browsers send every click to the page itself.
  // Finish at once, then hand the click to whatever is under the pointer.
  document.addEventListener("click", (e) => {
    const swap = current;
    if (!swap || e.target !== root) return;
    swap.skipTransition();
    swap.finished.catch(() => {}).then(() => {
      const target = document.elementFromPoint(e.clientX, e.clientY);
      if (!target || target === root) return;
      target.closest("a,button,input,select,textarea,summary")?.focus({ preventScroll: true });
      target.dispatchEvent(new MouseEvent("click", e));
    });
  });
})();
