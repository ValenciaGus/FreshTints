const easing = "cubic-bezier(.22,.72,.22,1)";
const $ = (selector) => document.querySelector(selector);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
// The settling spring from theme.css, for animations started here. Older browsers cannot read it.
const settle = getComputedStyle(document.documentElement).getPropertyValue("--trail").trim();
const spring = window.CSS?.supports("transition-timing-function", settle) ? settle : easing;

// Slide one highlight between neighbours. The styles and their timing are in theme.css.
function glide(group, className = "") {
  const mark = document.createElement("i");
  mark.className = ("glider " + className).trim();
  mark.setAttribute("aria-hidden", "true");
  group.append(mark);
  let current;
  function place(target, slide) {
    if (!target) {
      mark.classList.remove("on");
      current = null;
      return;
    }
    slide &&= current?.isConnected;
    mark.dataset.to = slide && target.offsetLeft < current.offsetLeft ? "left" : "right";
    if (!slide) mark.style.transition = "none";
    mark.style.left = target.offsetLeft + "px";
    mark.style.right = group.clientWidth - target.offsetLeft - target.offsetWidth + "px";
    mark.style.top = target.offsetTop + "px";
    mark.style.height = target.offsetHeight + "px";
    if (!slide) {
      mark.getBoundingClientRect();
      mark.style.transition = "";
    }
    mark.classList.add("on");
    current = target;
  }
  if ("ResizeObserver" in window) {
    const resize = new ResizeObserver(() => current && place(current, false));
    for (const el of [group, ...group.children]) if (el !== mark) resize.observe(el);
  }
  return place;
}

/* Gallery */
const projects = [
  [18, "BMW M4 Competition", "coupe", "reel/DEybguevvrV", [[0, "Front three-quarter view"], [1, "Rear three-quarter view"], [2, "Side profile"]]],
  [19, "Corvette Z06", "coupe", "reel/DEtWd3VP4eB", [[0, "Red coupe in daylight"]]],
  [28, "Toyota GR Supra", "coupe", "p/CwB4qcML27y", [[0, "Rear three-quarter view"], [1, "Side profile"]]],
  [31, "Lexus IS 350", "sedan", "reel/Cn0l-uAg_f4", [[0, "Front three-quarter view"], [1, "Side profile"], [2, "Side glass detail"], [3, "Rear glass"]]],
  [0, "Range Rover", "suv", "reel/DIc6mMwRKS0", [[0, "Front view at sunset"], [1, "Rear three-quarter view"], [2, "Side glass"], [4, "Front view at dusk"]]],
  [21, "Corvette C8", "coupe", "reel/DBKDclORZlU", [[0, "Blue coupe in daylight"]]],
  [2, "Mercedes-AMG GLE 53", "suv", "reel/DVXbgZJESJT", [[0, "Front three-quarter view"], [1, "Windshield in daylight"], [2, "Side profile"]]],
  [27, "Tesla Cybertruck", "truck", "reel/C54Zd_yvAjk", [[0, "Side glass in daylight"]]],
  [33, "Dodge Charger", "sedan", "p/CjE0-l3rkaT", [[0, "Side profile"], [1, "Front three-quarter view"], [2, "Windshield detail"]]],
  [14, "Mercedes-Benz C 300", "sedan", "reel/DFWuZFGRXro", [[0, "Front three-quarter view"], [1, "Rear three-quarter view"], [2, "Side profile"], [3, "Tinted door glass"]]],
  [35, "Ford Mustang GT", "coupe", "reel/Cf2jSD0po7D", [[0, "Black coupe in profile"]]],
  [23, "Jeep Wrangler", "suv", "reel/C8DznMcxBrM", [[0, "Front three-quarter view at dusk"]]],
  [34, "BMW 4 Series", "coupe", "reel/ChBfZoBgrOm", [[0, "Front view in daylight"]]],
  [29, "Corvette C8", "coupe", "reel/Cv3uzNFgWLp", [[0, "Yellow coupe with tinted windshield"]]],
  [1, "Tesla Model Y", "suv", "reel/DU16l3wDjJw", [[4, "Front three-quarter view"], [1, "Side profile"], [0, "Rear three-quarter view"], [5, "Side glass reflections"]]],
  [4, "Ford F-150 Raptor", "truck", "reel/DeaHThzSP4k", [[0, "Front three-quarter view"], [1, "Side profile"], [2, "Front glass"]]],
  [5, "Dodge Challenger", "coupe", "reel/DUj-Gz7Ed7d", [[0, "Finished coupe"]]],
  [3, "Ford Mustang", "coupe", "reel/DT4Bh5JEYOf", [[0, "Finished coupe"], [1, "Side-window detail"]]],
  [9, "Tesla Model 3", "sedan", "reel/DGwzslGxTpM", [[0, "Finished sedan"], [1, "Side profile"], [2, "Rear window detail"], [3, "Headlights at night"], [5, "Front angle under shop lights"]]],
  [7, "Ford Bronco", "suv", "reel/DVCu_cqkeJe", [[0, "Evening view"], [1, "Windshield detail"]]],
  [8, "Honda Civic", "sedan", "reel/DT-5vwjkSKT", [[0, "Finished sedan"], [1, "Side glass and windshield"]]],
  [6, "Tesla Model Y", "suv", "reel/De-lknzxUW0", [[0, "White Model Y"], [1, "Rear glass in daylight"]]],
  [10, "Toyota Camry", "sedan", "reel/DURu_GgEWrI", [[0, "Finished sedan"]]],
  [11, "Honda Odyssey", "suv", "reel/DV7dR43kWYL", [[0, "Front three-quarter view"], [1, "Evening side view"], [2, "Windshield detail"]]],
];
const types = [["", "All"], ["coupe", "Coupes"], ["sedan", "Sedans"], ["suv", "SUVs & vans"], ["truck", "Trucks"]];
// Other names people type for these vehicles.
const nicknames = [
  [/Corvette/, "chevrolet chevy vette"],
  [/BMW/, "bimmer beamer"],
  [/Mercedes/, "benz merc"],
  [/Range Rover/, "land rover"],
  [/Mustang/, "stang"],
  [/Raptor/, "pickup"],
  [/Cybertruck/, "pickup"],
  [/Odyssey/, "minivan"],
];
const plain = (text) => text.toLowerCase().replace(/[^a-z0-9 ]+/g, "");

const gallery = $("#gallery");
const project = $("#project");
const progress = $(".galleryTrack i");
const expand = $("#expand");
const pager = $(".pager");
const sequence = [];
const vehicles = projects.map(([id, name, type, post, photos]) => {
  const vehicle = { name, type, post, photos: [], tile: document.createElement("button") };
  for (const [frame, description] of photos) {
    vehicle.photos.push({ vehicle, name, post, description, src: `images/${id}-${frame}.webp` });
  }
  sequence.push(...vehicle.photos);
  const extra = nicknames.filter(([pattern]) => pattern.test(name)).map(([, words]) => words);
  vehicle.keys = plain([name, type, ...extra, ...photos.map((photo) => photo[1])].join(" ")).replaceAll(" ", "");
  vehicle.tile.className = "tile";
  vehicle.tile.innerHTML = `<img src="${vehicle.photos[0].src}" alt="" loading="lazy"><span>${name}</span><svg aria-hidden="true"><use href="#expand-icon"/></svg>`;
  vehicle.tile.addEventListener("click", () => {
    showPhoto(vehicle.photos[0]);
    project.showModal();
    glideThumb(thumbs.querySelector("[aria-current]"), false);
  });
  gallery.append(vehicle.tile);
  return vehicle;
});
const typeName = () => types.find(([type]) => type === chosenType)[1];
const listed = () => vehicles.filter((vehicle) => !vehicle.tile.hidden);

function updateTrack() {
  progress.style.width = 100 * gallery.clientWidth / gallery.scrollWidth + "%";
  progress.style.transform = "translateX(" + (100 * gallery.scrollLeft / gallery.clientWidth) + "%)";
}
function updateGallery() {
  const count = listed().length;
  const all = gallery.classList.contains("all");
  const columns = Math.round(parseFloat(getComputedStyle(gallery).getPropertyValue("--n"))) || 1;
  const more = !all && gallery.scrollWidth > gallery.clientWidth + 2;
  $(".galleryTrack").hidden = !more;
  pager.hidden = all;
  pager.querySelectorAll("button").forEach((button) => (button.disabled = !more));
  expand.hidden = all ? count <= columns : !more;
  expand.textContent = all ? "Show Less" : `View All ${count} ${chosenType ? typeName() : "Vehicles"}`;
  updateTrack();
}
gallery.addEventListener("scroll", updateTrack, {passive:true});
window.addEventListener("resize", () => updateGallery());

function scrollProjects(direction) {
  const first = listed()[0].tile;
  const gap = parseFloat(getComputedStyle(gallery).columnGap);
  const step = first.offsetWidth + gap;
  const columns = Math.round((gallery.clientWidth + gap) / step);
  const end = gallery.scrollWidth - gallery.clientWidth;
  let dest = gallery.scrollLeft + direction * step * columns;
  if (direction === 1 && gallery.scrollLeft >= end - 2) dest = 0;
  if (direction === -1 && gallery.scrollLeft < 2) dest = end;
  gallery.scrollTo({ left: dest, behavior: reducedMotion.matches ? "instant" : "smooth" });
}
$(".pager .next").onclick = () => scrollProjects(1);
$(".pager .prev").onclick = () => scrollProjects(-1);
expand.onclick = () => {
  const expanded = gallery.classList.toggle("all");
  expand.setAttribute("aria-expanded", expanded);
  updateGallery();
  if (!expanded) $("#work").scrollIntoView();
};

/* Filter and search. Tiles that stay slide to their new places. */
const filters = $("#filters");
const seek = $(".seek");
const seekButton = seek.querySelector("button");
const query = $("#seek");
const clear = seek.querySelector(".clear");
let chosenType = "", searched = "";
types.forEach(([type, label]) => {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.type = type;
  button.setAttribute("aria-pressed", !type);
  const count = type ? vehicles.filter((vehicle) => vehicle.type === type).length : vehicles.length;
  button.innerHTML = `${label.replace("&", "&amp;")}<small>${count}</small>`;
  button.onclick = () => chooseType(type);
  filters.append(button);
});
const glideFilter = glide(filters);
glideFilter(filters.firstElementChild);

function chooseType(type) {
  const button = filters.querySelector(`[data-type="${type}"]`);
  chosenType = type;
  markSelected(filters, button);
  glideFilter(button, true);
  if (filters.scrollWidth > filters.clientWidth) {
    filters.scrollTo({ left: button.offsetLeft - (filters.clientWidth - button.offsetWidth) / 2, behavior: reducedMotion.matches ? "instant" : "smooth" });
  }
  showMatches();
}
function showMatches() {
  // A model year is common in a search, but the gallery does not list years.
  const words = plain(query.value).replace(/\b(19|20)\d\d\b/g, "").split(" ").filter(Boolean);
  const before = new Map(listed().map(({ tile }) => [tile, tile.getBoundingClientRect()]));
  let changed = false;
  for (const { tile, type, keys } of vehicles) {
    const hide = Boolean(chosenType && type !== chosenType) || !words.every((word) => keys.includes(word));
    if (tile.hidden !== hide) changed = true;
    tile.hidden = hide;
  }
  const found = listed();
  const typed = query.value.trim();
  searched = query.value;
  clear.hidden = !query.value;
  seek.classList.toggle("filled", Boolean(query.value));
  gallery.hidden = !found.length;
  $(".nomatch").hidden = Boolean(found.length);
  $(".nomatch h3").textContent = `No match for “${typed}”` + (chosenType ? ` in ${typeName()}` : "");
  $("#found").textContent = typed || chosenType ? `${found.length} vehicle${found.length === 1 ? "" : "s"} shown` : "";
  if (changed) gallery.scrollTo({ left: 0, behavior: "instant" });
  updateGallery();
  if (!changed || reducedMotion.matches) return;
  let delay = 0;
  for (const { tile } of found) {
    const now = tile.getBoundingClientRect();
    if (now.left > innerWidth || now.top > innerHeight) continue;
    const was = before.get(tile);
    if (was && Math.abs(was.left - now.left) < gallery.clientWidth) {
      tile.animate([{ translate: `${was.left - now.left}px ${was.top - now.top}px` }, { translate: "0 0" }], { duration: 560, easing: spring });
    } else {
      lift(tile, delay, 14, 420);
      delay += 35;
    }
  }
}
function openSeek(open) {
  if (seek.classList.contains("open") === open) return;
  seek.classList.toggle("open", open);
  $(".toolbar").classList.toggle("seeking", open);
  seekButton.setAttribute("aria-expanded", open);
  if (open) query.focus({ preventScroll: true });
}
seekButton.onclick = () => {
  if (!seek.classList.contains("open")) openSeek(true);
  else if (query.value) query.focus();
  else openSeek(false);
};
// Keep the caret when the pointer lands on the magnifier or the clear button.
seek.addEventListener("mousedown", (e) => {
  if (seek.classList.contains("open") && e.target !== query) e.preventDefault();
});
query.addEventListener("input", () => {
  // A new search covers every vehicle.
  if (chosenType && !searched) chooseType("");
  else showMatches();
});
query.addEventListener("keydown", (e) => {
  if (e.key === "Enter") query.blur();
  if (e.key !== "Escape") return;
  e.preventDefault();
  if (query.value) resetSearch();
  else {
    openSeek(false);
    seekButton.focus();
  }
});
query.addEventListener("blur", () => {
  if (!query.value) openSeek(false);
});
function resetSearch() {
  query.value = "";
  showMatches();
}
clear.onclick = () => {
  resetSearch();
  query.focus();
};
$("#showAll").onclick = () => {
  query.value = "";
  openSeek(false);
  chooseType("");
};
$("#askAbout").onclick = () => {
  form.elements.vehicle.value = query.value.trim();
};
seek.querySelector("kbd").textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K";
document.addEventListener("keydown", (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k" || $("dialog[open]")) return;
  e.preventDefault();
  $("#work").scrollIntoView();
  openSeek(true);
  query.focus({ preventScroll: true });
  query.select();
});

/* Photo viewer */
const photo = $("#photo");
const thumbs = $(".thumbs");
const glideThumb = glide(thumbs, "frame");
let viewing = sequence[0];
function showPhoto(next, direction = 0) {
  const { vehicle, name, post, src, description } = next;
  const turned = vehicle !== viewing.vehicle || !thumbs.querySelector("button");
  viewing = next;
  // Never leave another vehicle's photo under this one's name while it loads.
  if (turned) photo.style.opacity = 0;
  const ready = new Image();
  ready.src = src;
  ready.decode().catch(() => {}).then(() => {
    if (viewing !== next) return;
    photo.src = src;
    photo.style.opacity = "";
    photo.getAnimations().forEach((motion) => motion.cancel());
    if (!reducedMotion.matches && project.open)
      photo.animate([{ opacity: .45, translate: direction * 24 + "px" }, { opacity: 1, translate: "0" }], { duration: 360, easing });
  });
  photo.alt = name + " · " + description;
  $("#vehicleTitle").textContent = name;
  const position = vehicle.photos.indexOf(next);
  $("#count").textContent = vehicle.photos.length > 1 ? `Photo ${position + 1} of ${vehicle.photos.length}` : description;
  $("#reel").href = "https://www.instagram.com/freshtintss/" + post + "/";
  if (turned) {
    thumbs.querySelectorAll("button").forEach((button) => button.remove());
    thumbs.prepend(...vehicle.photos.map((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = `<img src="${item.src}" alt="">`;
      button.setAttribute("aria-label", `Photo ${index + 1}: ${item.description}`);
      button.onclick = () => showPhoto(item, Math.sign(index - vehicle.photos.indexOf(viewing)));
      return button;
    }));
    thumbs.hidden = vehicle.photos.length < 2;
  }
  const buttons = [...thumbs.querySelectorAll("button")];
  buttons.forEach((button, index) => {
    if (index === position) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
  if (project.open) glideThumb(thumbs.hidden ? null : buttons[position], !turned);
  // Have the neighbours ready for the arrows.
  for (const step of [1, -1]) new Image().src = neighbour(step).src;
}
function neighbour(step) {
  const reel = listed().flatMap((vehicle) => vehicle.photos);
  const list = reel.includes(viewing) ? reel : sequence;
  return list[(list.indexOf(viewing) + step + list.length) % list.length];
}
const turn = (step) => showPhoto(neighbour(step), step);
$(".zoom .prev").onclick = () => turn(-1);
$(".zoom .next").onclick = () => turn(1);
project.onkeydown = (e) => {
  if (e.key === "ArrowRight") turn(1);
  if (e.key === "ArrowLeft") turn(-1);
};
let startX;
$(".zoom").ontouchstart = (e) => {
  startX = e.touches[0].clientX;
};
$(".zoom").ontouchend = (e) => {
  const delta = startX - e.changedTouches[0].clientX;
  if (Math.abs(delta) > 50) turn(Math.sign(delta));
};
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      dialog.close();
  });
});

const form = $("#request");
const reference = $("#reference");
let inspiration;
$("#useLook").onclick = () => {
  inspiration = viewing;
  reference.querySelector("img").src = inspiration.src;
  reference.querySelector("strong").textContent = inspiration.name;
  reference.hidden = false;
  project.close();
};
reference.querySelector("button").onclick = () => {
  inspiration = null;
  reference.hidden = true;
  form.elements.vehicle.focus({preventScroll:true});
};
const shade = form.elements.shade;
const coverage = form.elements.coverage;
const options = [
  ["Side windows", "Tint the door glass for a consistent look along both sides of your vehicle.", "Side window and mirror"],
  ["Sides & rear", "Add the rear glass for more privacy in the back seats and less sun from behind.", "Side glass and rear quarter"],
  [
    "Full vehicle",
    "Include the windshield with the side and rear glass for added heat and glare reduction.",
    "Full car with tinted windshield and side glass",
  ],
];
coverage.add(new Option("Help me choose"));
options.forEach(([title, description, view]) => {
  coverage.add(new Option(title));
  const card = document.createElement("article");
  card.className = "package";
  card.innerHTML = `<div><img src="images/studio.webp" alt="${view} of the silver BMW M4 Competition" loading="lazy"></div>
    <h3>${title}</h3><p>${description}</p><a href="#quote" class="button secondary">Request Quote</a>`;
  const link = card.querySelector("a");
  link.setAttribute("aria-label", "Request quote for " + title);
  link.onclick = () => {
    coverage.value = title;
    switchMode(false);
  };
  $("#packages").append(card);
});
coverage.add(new Option("Windshield"));
function markSelected(group, selected) {
  group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === selected));
}

/* Tint dial. The knob springs between film shades and the car follows it. The value
   bubble leans against the motion, then swings back upright. */
const shades = [5, 15, 35, 50, 70];
const shadeNames = ["Deep privacy", "Dark smoke", "Medium smoke", "Light smoke", "Nearly clear"];
const dial = $(".dial");
const rail = dial.querySelector(".rail");
const tint = $("#tint");
const bubble = dial.querySelector(".bubble");
const turning = { at: 0, goal: 0, speed: 0, lean: 0, sway: 0, held: false, slow: false, frame: 0, time: 0 };
shades.forEach((value, index) => {
  shade.add(new Option(value + "%"));
  const stop = document.createElement("span");
  stop.textContent = value + "%";
  stop.style.left = index * 25 + "%";
  dial.querySelector(".stops").append(stop);
});
function paintDial() {
  const { at, lean } = turning;
  const index = clamp(Math.floor(at), 0, 3);
  const light = shades[index] + (shades[index + 1] - shades[index]) * (at - index);
  dial.style.setProperty("--at", at * 25 + "%");
  bubble.style.rotate = lean.toFixed(2) + "deg";
  $(".glass").style.opacity = clamp((light - 5) / 76, 0, 1);
}
function nameShade(index) {
  if (bubble.textContent === shades[index] + "%") return;
  bubble.textContent = shades[index] + "%";
  $("#shadeName").textContent = shadeNames[index];
  dial.querySelectorAll(".stops span").forEach((stop, i) => stop.classList.toggle("on", i === index));
}
function runDial(now) {
  const step = clamp((now - turning.time) / 1000, .001, .034) / 4;
  const [pull, drag] = turning.held ? [1500, 74] : turning.slow ? [24, 9.4] : [190, 23];
  turning.time = now;
  for (let i = 0; i < 4; i++) {
    turning.speed += ((turning.goal - turning.at) * pull - turning.speed * drag) * step;
    turning.at += turning.speed * step;
    const lean = clamp(turning.speed * -4.4, -38, 38);
    turning.sway += ((lean - turning.lean) * 270 - turning.sway * 15) * step;
    turning.lean += turning.sway * step;
  }
  if (turning.slow) nameShade(clamp(Math.round(turning.at), 0, 4));
  const still = Math.abs(turning.goal - turning.at) < .002 && Math.abs(turning.speed) < .02
    && Math.abs(turning.lean) < .1 && Math.abs(turning.sway) < 1;
  if (still) {
    Object.assign(turning, { at: turning.goal, speed: 0, lean: 0, sway: 0, slow: false, frame: 0 });
    paintDial();
    return;
  }
  paintDial();
  turning.frame = requestAnimationFrame(runDial);
}
function turnDial(goal) {
  turning.goal = goal;
  if (reducedMotion.matches) {
    cancelAnimationFrame(turning.frame);
    Object.assign(turning, { at: goal, speed: 0, lean: 0, sway: 0, slow: false, frame: 0 });
    return paintDial();
  }
  if (turning.frame) return;
  turning.time = performance.now();
  turning.frame = requestAnimationFrame(runDial);
}
function setTint(value, goal = shades.indexOf(value)) {
  const index = shades.indexOf(value);
  turning.slow = false;
  tint.value = index;
  tint.setAttribute("aria-valuetext", `${value}%, ${shadeNames[index].toLowerCase()}`);
  $(".studio img").alt = `Simulated ${value}% tint on a silver BMW M4`;
  nameShade(index);
  turnDial(goal);
}
function pickTint(index, goal) {
  setTint(shades[index], goal);
  shade.value = shades[index] + "%";
}
setTint(5);
paintDial();
dial.querySelector(".stops span").classList.add("on");
tint.oninput = () => pickTint(Number(tint.value));
shade.onchange = () => setTint(parseInt(shade.value, 10) || 5);
dial.addEventListener("mousedown", (e) => e.preventDefault());
// The focus ring is for the keyboard, not for a drag that also moves focus here.
tint.addEventListener("keydown", () => dial.classList.remove("pointed"));
tint.addEventListener("blur", () => dial.classList.remove("pointed"));
dial.addEventListener("pointerdown", (e) => {
  if (e.button || !e.isPrimary) return;
  dial.setPointerCapture(e.pointerId);
  dial.classList.add("pointed");
  tint.focus({ preventScroll: true });
  const box = rail.getBoundingClientRect();
  const follow = (event) => {
    const goal = clamp((event.clientX - box.left) / box.width * 4, 0, 4);
    pickTint(Math.round(goal), goal);
  };
  const release = (event) => {
    if (event.type === "pointerup") follow(event);
    turning.held = false;
    dial.classList.remove("held");
    dial.removeEventListener("pointermove", move);
    for (const type of ["pointerup", "pointercancel"]) dial.removeEventListener(type, release);
    turnDial(Math.round(turning.goal));
  };
  const move = (event) => {
    // A press springs over. Once the pointer moves, the knob stays with it.
    if (Math.abs(event.clientX - e.clientX) > 3) turning.held = true;
    if (turning.held) follow(event);
  };
  dial.classList.add("held");
  // A touch may still turn out to be a scroll, so it counts once it moves sideways or lifts.
  if (e.pointerType === "mouse") follow(e);
  dial.addEventListener("pointermove", move);
  for (const type of ["pointerup", "pointercancel"]) dial.addEventListener(type, release);
});
// Tint the car once as it arrives, if the page is quick enough for it to look intended.
const arrival = $(".studio").getAnimations?.()[0];
if (arrival && arrival.currentTime < 450 && scrollY < innerHeight / 3 && !reducedMotion.matches) {
  turning.at = 4;
  paintDial();
  nameShade(4);
  cancelAnimationFrame(turning.frame);
  turning.frame = 0;
  setTimeout(() => {
    if (turning.frame || turning.goal) return;
    turning.slow = true;
    turnDial(0);
  }, 950);
}

/* Pull a button towards a nearby pointer. Its label travels a little further. */
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  document.querySelectorAll("[data-magnetic]").forEach((button) => {
    const label = button.firstElementChild;
    const reach = 72;
    const at = { x: 0, y: 0, vx: 0, vy: 0 };
    let goal = { x: 0, y: 0 }, frame = 0, time = 0;
    function run(now) {
      const step = clamp((now - time) / 1000, .001, .034) / 3;
      time = now;
      for (let i = 0; i < 3; i++) {
        for (const axis of ["x", "y"]) {
          at["v" + axis] += ((goal[axis] - at[axis]) * 210 - at["v" + axis] * 15) * step;
          at[axis] += at["v" + axis] * step;
        }
      }
      const still = Math.hypot(goal.x - at.x, goal.y - at.y) < .05 && Math.hypot(at.vx, at.vy) < .5;
      if (still) Object.assign(at, goal, { vx: 0, vy: 0 });
      button.style.translate = `${at.x.toFixed(2)}px ${at.y.toFixed(2)}px`;
      label.style.translate = `${(at.x * .55).toFixed(2)}px ${(at.y * .55).toFixed(2)}px`;
      frame = still ? 0 : requestAnimationFrame(run);
    }
    function pull(x, y) {
      goal = { x, y };
      if (frame) return;
      time = performance.now();
      frame = requestAnimationFrame(run);
    }
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || reducedMotion.matches || scrollY > innerHeight) return;
      const box = button.getBoundingClientRect();
      const x = e.clientX - (box.left + box.width / 2 - at.x);
      const y = e.clientY - (box.top + box.height / 2 - at.y);
      const gap = Math.hypot(Math.max(0, Math.abs(x) - box.width / 2), Math.max(0, Math.abs(y) - box.height / 2));
      if (gap < reach) {
        const force = 1 - gap / reach * .55;
        pull(clamp(x * .2, -15, 15) * force, clamp(y * .34, -13, 13) * force);
      } else if (goal.x || goal.y) pull(0, 0);
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => pull(0, 0));
  });
}

const compare = $(".compare");
const slider = compare.querySelector("input");
slider.oninput = () => compare.style.setProperty("--position", slider.value + "%");
const glideView = glide($("#views"));
glideView($("#views button"));
$("#views")
  .querySelectorAll("button")
  .forEach((button, index) => {
    button.onclick = () => {
      if(button.getAttribute("aria-pressed")==="true")return;
      markSelected($("#views"), button);
      glideView(button, true);
      if(!reducedMotion.matches) compare.animate([{opacity:.72},{opacity:1}],{duration:380});
      const name = index ? "interior" : "model3-style";
      compare.querySelectorAll("img").forEach((img, i) => {
        img.src = `images/${name}-${i ? "before" : "after"}.webp`;
        img.alt = (i ? "Clear " : "Tinted ") + button.textContent.toLowerCase();
      });
    };
  });

const dateInput = form.elements.date;
function updateDate() {
  const day = ahead => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Los_Angeles" }).format(Date.now() + ahead * 864e5);
  dateInput.min = day(0);
  dateInput.max = day(365);
}
updateDate();
dateInput.addEventListener("focus", updateDate);
const message = $("#message");
const draft = message.querySelector("textarea");
const statusText = message.querySelector("[role=status]");
const send = $("#send");
const bookingError = $("#bookingError");
const quoteLabel = send.innerHTML;
const glideMode = glide($(".mode"));
glideMode($("#price"));
let booking = false, busy = false;
function switchMode(next) {
  if (busy || booking === next) return;
  booking = next;
  form.classList.toggle("booking",next);
  const tab=$(next?"#visit":"#price");
  markSelected($(".mode"), tab);
  glideMode(tab,true);
  $(".bookingFields").inert = !next;
  for (const field of ["customer","phone","time"]) form.elements[field].disabled=!next;
  dateInput.required = next;
  $("#dayField").classList.toggle("full", !next);
  $("#dayField span").textContent=next?"Preferred date":"Preferred date (optional)";
  $("#timeField").hidden=!next;
  $("#contact h2").textContent=next?"Request a time":"Get a quote";
  $("#how").textContent=next?
    "Choose a preferred time in Costa Mesa. Fresh Tints will call or text to confirm pricing, availability and the appointment location.":
    "Send your vehicle details on Instagram for a price, or request an appointment here and the shop will follow up by phone.";
  send.innerHTML=next?'<svg><use href="#calendar"/></svg>Request Appointment':quoteLabel;
  bookingError.hidden=true;
  $("#quoteSteps").hidden=next;
  $("#visitSteps").hidden=!next;
  if(next) document.querySelectorAll(".bookingFields label,#timeField").forEach((el,i)=>lift(el,i*45,8,360));
  document.querySelectorAll(next?"#visitSteps li":"#quoteSteps li").forEach((el,i)=>lift(el,60+i*55,8,360));
  lift($("#contact h2"),0,6,300);
  lift($("#how"),40,6,300);
}
function chooseMode(next) {
  switchMode(next);
  if(!busy) history.replaceState(null,"",next?"#book":"#quote");
}
$("#visit").onclick=()=>chooseMode(true);
$("#price").onclick=()=>chooseMode(false);
document.querySelectorAll('a[href="#book"],a[href="#quote"]').forEach(link=>{
  link.addEventListener("click",()=>switchMode(link.hash==="#book"));
});
window.addEventListener("hashchange",()=> {
  if(["#quote","#book"].includes(location.hash))switchMode(location.hash==="#book");
});
if(location.hash==="#book") switchMode(true);
$("#done").onclick=()=>$("#thanks").close();

let submission;
async function requestAppointment() {
  if(busy)return;
  const f=form.elements;
  bookingError.hidden=true;
  const values = {
    action:"request", name:f.customer.value.trim(), phone:f.phone.value.trim(), website:f.website.value,
    vehicle:f.vehicle.value.trim(), coverage:coverage.value, shade:shade.value, date:dateInput.value,
    time:f.time.value, notes:[f.existing.checked&&"Has existing tint.",f.notes.value.trim()].filter(Boolean).join(" "),
    reference:inspiration?.src || ""
  };
  const key=JSON.stringify(values);
  if(!submission || submission.key!==key)submission={key,id:crypto.randomUUID()};
  const label=send.innerHTML;
  const controls=[...form.elements].filter(el=>!el.disabled);
  busy=true;
  controls.forEach(el=>el.disabled=true);
  send.innerHTML='<i class="spinner" aria-hidden="true"></i>Sending request…';
  try {
    const response=await fetch("/api/appointments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...values,id:submission.id})});
    const result=await response.json();
    if (!response.ok || !result.ok) {
      bookingError.textContent=result.error||"Please check the request and try again.";
      bookingError.hidden=false;
      return;
    }
    const slot=new Date(values.date+"T"+values.time+"Z").toLocaleString("en-US",{timeZone:"UTC",weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+" PT";
    // Keep the date and time on one line.
    $("#slot").textContent=values.vehicle+" · "+slot.replace(/\s/g,"\u00a0");
    form.reset();
    inspiration=null;
    reference.hidden=true;
    submission=null;
    setTint(5);
    $("#thanks").showModal();
  }catch{
    bookingError.textContent="We couldn’t verify your request. Retry here or message @freshtintss for help.";
    bookingError.hidden=false;
  }finally{
    controls.forEach(el=>el.disabled=false);
    send.innerHTML=label;
    busy=false;
  }
}
form.onsubmit = (e) => {
  e.preventDefault();
  updateDate();
  if (!form.reportValidity()) return;
  if (booking) return requestAppointment();
  const lines = [
    `Hi Fresh Tints! Can I get a ceramic tint quote for my ${form.elements.vehicle.value.trim()}?`,
    "Coverage: " + coverage.value,
    "Preferred shade: " + shade.value,
  ];
  if (form.elements.existing.checked) lines.push("It already has tint on it.");
  if (inspiration) {
    lines.push(`I like the tint on your ${inspiration.name} (${inspiration.description.toLowerCase()}).`,
      "https://www.instagram.com/freshtintss/" + inspiration.post + "/");
  }
  if (dateInput.value)
    lines.push(
      "Preferred date: " +
        new Date(dateInput.value + "T12:00:00").toLocaleDateString("en-US", { dateStyle: "long" }),
    );
  if (form.elements.notes.value.trim()) lines.push(form.elements.notes.value.trim());
  lines.push("Could you confirm availability and the appointment location? Thanks!");
  draft.value = lines.join("\n");
  showCopied("");
  message.showModal();
  fitDraft();
};

/* Prepared message */
const copy = $("#copy");
let copyTimer;
function fitDraft() {
  draft.style.height = "auto";
  draft.style.height = draft.scrollHeight + 2 + "px";
}
function showCopied(text, copied = false) {
  clearTimeout(copyTimer);
  statusText.textContent = text;
  copy.classList.toggle("copied", copied);
  copy.querySelector("span").textContent = copied ? "Copied" : "Copy Message";
  if (copied) copyTimer = setTimeout(() => showCopied(text), 2600);
}
// The older way to copy. It finishes inside the click, and it still works in
// in-app browsers that refuse the clipboard API.
function copyDraft() {
  let copied = false;
  draft.readOnly = true; // Keeps the phone keyboard down.
  draft.select();
  draft.setSelectionRange(0, draft.value.length);
  try { copied = document.execCommand("copy"); } catch { /* The caller explains what to do. */ }
  draft.readOnly = false;
  return copied;
}
const pasteHint = "Copied. Paste your message into the Instagram chat.";
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
  } catch {
    // The text stays selected if this fails too, ready for the device's own Copy.
    if (!copyDraft()) return showCopied("Message selected. Use Copy on your device.");
    draft.blur();
  }
  showCopied(pasteHint, true);
};
// The link takes focus away at once, so this copy cannot wait for the clipboard API.
$("#send-dm").onclick = () => {
  const copied = copyDraft();
  draft.blur();
  showCopied(copied ? pasteHint : "Copy your message, then paste it into the Instagram chat.", copied);
};
draft.oninput = () => {
  showCopied("");
  fitDraft();
};

/* Navigation */
const menu = $("#menu");
const links = $("#links");
const navItems = [...links.querySelectorAll("a")];
const underline = glide(links, "underline");
function toggleMenu(open) {
  if (links.classList.contains("open")===open) return;
  menu.setAttribute("aria-expanded", open);
  links.classList.toggle("open", open);
  if (open) navItems.forEach((link,i)=>lift(link,60+i*40,-7,300));
}
menu.onclick = () => toggleMenu(!links.classList.contains("open"));
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && links.classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
let lastTop = 0;
window.addEventListener(
  "scroll",
  () => {
    const top = Math.max(0, window.scrollY);
    if (Math.abs(top - lastTop) < 8) return;
    $("header").classList.toggle(
      "hide",
      top > lastTop && top > 130 && !reducedMotion.matches && !links.classList.contains("open"),
    );
    lastTop = top;
  },
  { passive: true },
);

let hovered, leaving;
const followNav = () => underline(hovered || links.querySelector("[aria-current]"), true);
function pointNav(link) {
  clearTimeout(leaving);
  hovered = link;
  // Wait a moment on the way out, so the line can slide on to the next link.
  if (link) followNav();
  else leaving = setTimeout(followNav, 90);
}
navItems.forEach((link) => {
  for (const type of ["pointerenter", "focus"]) link.addEventListener(type, () => pointNav(link));
  for (const type of ["pointerleave", "blur"]) link.addEventListener(type, () => pointNav(null));
});
function highlightSection() {
  const active = scrollY + innerHeight >= document.documentElement.scrollHeight - 3
    ? navItems.at(-1)
    : navItems.find(link => {
      const rect = $(link.hash).closest("section").getBoundingClientRect();
      return rect.top <= innerHeight * .35 && rect.bottom > innerHeight * .35;
    });
  if ((active || null) === links.querySelector("[aria-current]")) return;
  for (const link of navItems) {
    if (link === active) link.setAttribute("aria-current","location");
    else link.removeAttribute("aria-current");
  }
  followNav();
}
window.addEventListener("scroll", highlightSection, {passive:true});
highlightSection();
updateGallery();

function lift(el,delay=0,offset=12,duration=490) {
  if (reducedMotion.matches || !el.animate) return;
  el.entryMotion?.cancel();
  el.entryMotion = el.animate([{opacity:0,translate:"0 "+offset+"px"},{opacity:1,translate:"0 0"}],
    {duration,delay,easing,fill:"backwards"});
}

// Measure from the currently painted frame, so reversing mid-transition is continuous.
document.querySelectorAll("details").forEach(panel=>{
  const title=panel.querySelector("summary");
  const text=panel.querySelector("p");
  let motion,fade;
  title.addEventListener("click",e=>{
    if(!panel.animate || (reducedMotion.matches && !motion))return;
    e.preventDefault();
    const expand=!panel.open || panel.classList.contains("closing");
    const from=panel.offsetHeight;
    const opacity=panel.open?getComputedStyle(text).opacity:0;
    motion?.cancel();
    fade?.cancel();
    panel.open=true;
    panel.classList.toggle("closing",!expand);
    const to=expand?panel.offsetHeight:title.offsetHeight+1;
    const duration=reducedMotion.matches?0:expand?370:270;
    motion=panel.animate([{height:from+"px"},{height:to+"px"}],{duration,easing});
    fade=text.animate([{opacity},{opacity:expand?1:0}],{duration:duration*.7,delay:expand?duration*.16:0,fill:"both",easing});
    motion.onfinish=()=>{
      panel.open=expand;
      panel.classList.remove("closing");
      fade.cancel();
      motion=null;
    };
  });
});

const rows=[...document.querySelectorAll(".filmRow")].map(el=>({
  el, label:el.querySelector("strong"), target:parseInt(el.querySelector("strong").textContent,10), track:el.querySelector("i")
}));
function stats(play) {
  rows.forEach((row,i)=>{
    cancelAnimationFrame(row.frame);
    const start=performance.now()+i*80;
    function tick(now) {
      const t=!play || reducedMotion.matches?1:Math.min(1,Math.max(0,(now-start)/780));
      const amount=1-(1-t)**3;
      row.track.style.transform="scaleX("+amount+")";
      row.label.textContent=Math.round(row.target*amount)+"%";
      if(t<1)row.frame=requestAnimationFrame(tick);
    }
    tick(performance.now());
  });
}
if ("IntersectionObserver" in window) {
  const shown=new WeakSet();
  // A small exit buffer avoids replaying when the user pauses at the viewport edge.
  const leave=new IntersectionObserver(entries=>{
    for(const {target:el,isIntersecting} of entries){
      if(isIntersecting || !shown.has(el))continue;
      shown.delete(el);
      el.entryMotion?.cancel();
      if(el.matches(".hero")) el.classList.remove("arrive");
      if(el.matches(".filmStats"))stats(false);
    }
  },{rootMargin:"48px 0px"});
  const enter=new IntersectionObserver(entries=>{
    const groups=new Map();
    for(const {target:el,isIntersecting} of entries){
      if(!isIntersecting || shown.has(el))continue;
      shown.add(el);
      if(reducedMotion.matches)continue;
      if(el.matches(".hero")) { el.classList.add("arrive"); continue; }
      if(el.matches(".filmStats")) {stats(true);continue;}
      if(el.contains(document.activeElement))continue;
      const group=el.parentElement;
      const delay=groups.get(group)||0;
      lift(el,Math.min(delay,165));
      groups.set(group,delay+50);
    }
  });
  document.querySelectorAll(".hero,.work .heading,.toolbar,.tile,.block .kicker,.block h2,.package,#benefits h2+p,details,.filmStats,#benefits figure,.askShop,#request,#how,.steps,.location").forEach(el=>{
    enter.observe(el);
    leave.observe(el);
  });
}
reducedMotion.addEventListener("change",()=>{
  if(!reducedMotion.matches)return;
  document.querySelectorAll("*").forEach(el=>el.entryMotion?.cancel());
  stats(false);
  turnDial(turning.goal);
});
