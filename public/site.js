const easing = "cubic-bezier(.22,.72,.22,1)";
const $ = (selector) => document.querySelector(selector);
const projects = [
  [18, "BMW M4 Competition", "reel/DEybguevvrV", [[0, "Front three-quarter view"], [1, "Rear three-quarter view"], [2, "Side profile"]]],
  [19, "Corvette Z06", "reel/DEtWd3VP4eB", [[0, "Red coupe in daylight"]]],
  [28, "Toyota GR Supra", "p/CwB4qcML27y", [[0, "Rear three-quarter view"], [1, "Side profile"]]],
  [31, "Lexus IS 350", "reel/Cn0l-uAg_f4", [[0, "Front three-quarter view"], [1, "Side profile"], [2, "Side glass detail"], [3, "Rear glass"]]],
  [0, "Range Rover", "reel/DIc6mMwRKS0", [[0, "Front view at sunset"], [1, "Rear three-quarter view"], [2, "Side glass"], [4, "Front view at dusk"]]],
  [21, "Corvette C8", "reel/DBKDclORZlU", [[0, "Blue coupe in daylight"]]],
  [2, "Mercedes-AMG GLE 53", "reel/DVXbgZJESJT", [[0, "Front three-quarter view"], [1, "Windshield in daylight"], [2, "Side profile"]]],
  [27, "Tesla Cybertruck", "reel/C54Zd_yvAjk", [[0, "Side glass in daylight"]]],
  [33, "Dodge Charger", "p/CjE0-l3rkaT", [[0, "Side profile"], [1, "Front three-quarter view"], [2, "Windshield detail"]]],
  [14, "Mercedes-Benz C 300", "reel/DFWuZFGRXro", [[0, "Front three-quarter view"], [1, "Rear three-quarter view"], [2, "Side profile"], [3, "Tinted door glass"]]],
  [35, "Ford Mustang GT", "reel/Cf2jSD0po7D", [[0, "Black coupe in profile"]]],
  [23, "Jeep Wrangler", "reel/C8DznMcxBrM", [[0, "Front three-quarter view at dusk"]]],
  [34, "BMW 4 Series", "reel/ChBfZoBgrOm", [[0, "Front view in daylight"]]],
  [29, "Corvette C8", "reel/Cv3uzNFgWLp", [[0, "Yellow coupe with tinted windshield"]]],
  [1, "Tesla Model Y", "reel/DU16l3wDjJw", [[4, "Front three-quarter view"], [1, "Side profile"], [0, "Rear three-quarter view"], [5, "Side glass reflections"]]],
  [4, "Ford F-150 Raptor", "reel/DeaHThzSP4k", [[0, "Front three-quarter view"], [1, "Side profile"], [2, "Front glass"]]],
  [5, "Dodge Challenger", "reel/DUj-Gz7Ed7d", [[0, "Finished coupe"]]],
  [3, "Ford Mustang", "reel/DT4Bh5JEYOf", [[0, "Finished coupe"], [1, "Side-window detail"]]],
  [9, "Tesla Model 3", "reel/DGwzslGxTpM", [[0, "Finished sedan"], [1, "Side profile"], [2, "Rear window detail"], [3, "Headlights at night"], [5, "Front angle under shop lights"]]],
  [7, "Ford Bronco", "reel/DVCu_cqkeJe", [[0, "Evening view"], [1, "Windshield detail"]]],
  [8, "Honda Civic", "reel/DT-5vwjkSKT", [[0, "Finished sedan"], [1, "Side glass and windshield"]]],
  [6, "Tesla Model Y", "reel/De-lknzxUW0", [[0, "White Model Y"], [1, "Rear glass in daylight"]]],
  [10, "Toyota Camry", "reel/DURu_GgEWrI", [[0, "Finished sedan"]]],
  [11, "Honda Odyssey", "reel/DV7dR43kWYL", [[0, "Front three-quarter view"], [1, "Evening side view"], [2, "Windshield detail"]]],
];
const gallery = $("#gallery");
const project = $("#project");
const sequence = [];
let photoIndex = 0;
function showPhoto(index) {
  photoIndex = (index + sequence.length) % sequence.length;
  const { name, post, src, description } = sequence[photoIndex];
  const photo = $("#photo");
  photo.getAnimations().forEach(a=>a.cancel());
  photo.onload = () => {
    if (!reducedMotion.matches && project.open)
      photo.animate([{ opacity: .78, scale: 1.012 }, { opacity: 1, scale: 1 }], { duration: 320, easing: "ease-out" });
  };
  photo.src = src;
  $("#photo").alt = name + " · " + description;
  $("#vehicleTitle").textContent = name;
  $("#count").textContent = `${photoIndex + 1} / ${sequence.length}`;
  $("#reel").href = "https://www.instagram.com/freshtintss/" + post + "/";
}
projects.forEach(([id, name, post, photos]) => {
  const start = sequence.length;
  for (const [frame, description] of photos) {
    sequence.push({ name, post, description, src: `images/${id}-${frame}.webp` });
  }
  const button = document.createElement("button");
  button.className = "tile";
  button.innerHTML = `<img src="${sequence[start].src}" alt="" loading="lazy"><span>${name}</span><svg aria-hidden="true"><use href="#expand-icon"/></svg>`;
  button.addEventListener("click", () => {
    showPhoto(start);
    project.showModal();
  });
  gallery.append(button);
});
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const progress = $(".galleryTrack i");
function updateTrack() {
  progress.style.width = 100 * gallery.clientWidth / gallery.scrollWidth + "%";
  progress.style.transform = "translateX(" + (100 * gallery.scrollLeft / gallery.clientWidth) + "%)";
}
gallery.addEventListener("scroll", updateTrack, {passive:true});
window.addEventListener("resize", updateTrack);
updateTrack();
const viewAll = `View All ${projects.length} Vehicles`;
$("#expand").textContent = viewAll;
function scrollProjects(direction) {
  const gap = parseFloat(getComputedStyle(gallery).columnGap);
  const step = gallery.firstElementChild.offsetWidth + gap;
  const columns = Math.round((gallery.clientWidth + gap) / step);
  const end = gallery.scrollWidth - gallery.clientWidth;
  let dest = gallery.scrollLeft + direction * step * columns;
  if (direction === 1 && gallery.scrollLeft >= end - 2) dest = 0;
  if (direction === -1 && gallery.scrollLeft < 2) dest = end;
  gallery.scrollTo({ left: dest, behavior: reducedMotion.matches ? "instant" : "smooth" });
}
$(".pager .next").onclick = () => scrollProjects(1);
$(".pager .prev").onclick = () => scrollProjects(-1);
$("#expand").onclick = (event) => {
  const expanded = gallery.classList.toggle("all");
  event.currentTarget.setAttribute("aria-expanded", expanded);
  event.currentTarget.textContent = expanded ? "Show Less" : viewAll;
  updateTrack();
  if (!expanded) $("#work").scrollIntoView();
};
$(".zoom .prev").onclick = () => showPhoto(photoIndex - 1);
$(".zoom .next").onclick = () => showPhoto(photoIndex + 1);
project.onkeydown = (e) => {
  if (e.key === "ArrowRight") showPhoto(photoIndex + 1);
  if (e.key === "ArrowLeft") showPhoto(photoIndex - 1);
};
let startX;
$(".zoom").ontouchstart = (e) => {
  startX = e.touches[0].clientX;
};
$(".zoom").ontouchend = (e) => {
  const delta = startX - e.changedTouches[0].clientX;
  if (Math.abs(delta) > 50) showPhoto(photoIndex + Math.sign(delta));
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
  inspiration = sequence[photoIndex];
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
const shades = [5, 15, 35, 50, 70];
function setTint(value) {
  const group = $("#shades");
  markSelected(group, group.querySelector(`[data-vlt="${value}"]`));
  $("#shadeName").textContent = ["Deep privacy", "Dark smoke", "Medium smoke", "Light smoke", "Nearly clear"][shades.indexOf(value)];
  $(".glass").style.opacity = (value - 5) / 76;
  $(".studio img").alt = `Simulated ${value}% tint on a silver BMW M4`;
}
shades.forEach((value) => {
  const button = document.createElement("button");
  button.textContent = value + "%";
  button.dataset.vlt = value;
  button.title = value + "% visible light transmission";
  button.style.setProperty("--sample", `hsl(217 15% ${value+7}%)`);
  shade.add(new Option(value + "%"));
  button.onclick = () => {
    if (button.getAttribute("aria-pressed") !== "true") lift($("#shadeName"), 0, 5, 280);
    setTint(value);
    shade.value = value + "%";
  };
  $("#shades").append(button);
});
setTint(5);
shade.onchange = () => setTint(parseInt(shade.value, 10) || 5);
const compare = $(".compare");
const slider = compare.querySelector("input");
slider.oninput = () => compare.style.setProperty("--position", slider.value + "%");
$("#views")
  .querySelectorAll("button")
  .forEach((button, index) => {
    button.onclick = () => {
      if(button.getAttribute("aria-pressed")==="true")return;
      markSelected($("#views"), button);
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
  dateInput.min = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Los_Angeles" }).format(new Date());
}
updateDate();
dateInput.addEventListener("focus", updateDate);
const message = $("#message");
const draft = message.querySelector("textarea");
const statusText = message.querySelector("[role=status]");
const send = $("#send");
const bookingError = $("#bookingError");
const quoteLabel = send.innerHTML;
let booking = false, busy = false;
function switchMode(next) {
  if (busy || booking === next) return;
  booking = next;
  form.classList.toggle("booking",next);
  markSelected($(".mode"), $(next?"#visit":"#price"));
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
  if(next) document.querySelectorAll(".bookingFields label,#timeField").forEach((el,i)=>lift(el,i*45,8,360));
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
    time:f.time.value, notes:f.notes.value.trim(), reference:inspiration?.src || ""
  };
  const key=JSON.stringify(values);
  if(!submission || submission.key!==key)submission={key,id:crypto.randomUUID()};
  const label=send.innerHTML;
  const controls=[...form.elements].filter(el=>!el.disabled);
  busy=true;
  controls.forEach(el=>el.disabled=true);
  send.textContent="Sending request…";
  try {
    const response=await fetch("/api/appointments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...values,id:submission.id})});
    const result=await response.json();
    if (!response.ok || !result.ok) {
      bookingError.textContent=result.error||"Please check the request and try again.";
      bookingError.hidden=false;
      return;
    }
    $("#slot").textContent=values.vehicle+" · "+new Date(values.date+"T"+values.time+"Z").toLocaleString("en-US",{timeZone:"UTC",weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+" PT";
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
  statusText.textContent = "";
  message.showModal();
};
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    statusText.textContent = "Copied. Paste your message into the Instagram chat.";
  } catch {
    draft.focus();
    draft.select();
    statusText.textContent = "Message selected. Use Copy on your device.";
  }
};
draft.oninput = () => {
  statusText.textContent = "";
};
const menu = $("#menu");
function toggleMenu(open) {
  const links=$("#links");
  if (links.classList.contains("open")===open) return;
  menu.setAttribute("aria-expanded", open);
  links.classList.toggle("open", open);
  if (open) [...links.children].forEach((link,i)=>lift(link,30+i*32,7,330));
}
menu.onclick = () => toggleMenu(!$("#links").classList.contains("open"));
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#links").classList.contains("open")) {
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
      top > lastTop && top > 130 && !reducedMotion.matches && !$("#links").classList.contains("open"),
    );
    lastTop = top;
  },
  { passive: true },
);

const navItems = [...document.querySelectorAll("#links a")];
function highlightSection() {
  const active = scrollY + innerHeight >= document.documentElement.scrollHeight - 3
    ? navItems.at(-1)
    : navItems.find(link => {
      const rect = $(link.hash).closest("section").getBoundingClientRect();
      return rect.top <= innerHeight * .35 && rect.bottom > innerHeight * .35;
    });
  for (const link of navItems) {
    if (link === active) link.setAttribute("aria-current","location");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("scroll", highlightSection, {passive:true});
highlightSection();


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
  document.querySelectorAll(".hero,.work .heading,.tile,.block .kicker,.block h2,.package,#benefits h2+p,details,.filmStats,#benefits figure,#request,#how,.location").forEach(el=>{
    enter.observe(el);
    leave.observe(el);
  });
}
reducedMotion.addEventListener("change",()=>{
  if(!reducedMotion.matches)return;
  document.querySelectorAll("*").forEach(el=>el.entryMotion?.cancel());
  stats(false);
});
