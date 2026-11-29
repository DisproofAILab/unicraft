import { site } from "./site.config.js";

const get = (id) => document.getElementById(id);
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const fixed = (value) => value.toFixed(2);
const layoutId = (value) => String(value).padStart(3, "0");
const outcomeText = (episode) => episode.success ? "Success" : "Failure";
const labels = {
  cover_blocks: "Cover blocks",
  match_and_pick_from_conveyor: "Match and pick from conveyor",
  play_Xylophone: "Play the xylophone",
  put_bottles_into_dustbin: "Put bottles into a dustbin",
  pour_balls_into_vase: "Pour balls into a vase",
  pour_liquid_into_cup: "Pour liquid into a cup",
  sort_nesting_dolls_by_size: "Sort nesting dolls by size",
  arrange_largest_number: "Arrange the largest number",
};
const taskName = (task) => labels[task] ?? task.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
const cameraNames = { head: "Head", left_wrist: "Left wrist", right_wrist: "Right wrist" };
const pageSize = 12;
const dialog = get("episode-dialog");
const playerSlot = get("player-slot");
const playerNote = get("player-note");
const cameraControls = get("camera-controls");
let localMedia = null;
let episodes = [];
let page = 0;

function fillProject() {
  get("method").textContent = site.method;
  get("pilot-status").textContent = site.status;
  get("protocol-link").href = site.protocolUrl;
  const demoVideo = get("demo-video");
  demoVideo.poster = site.demo.image;
  demoVideo.setAttribute("aria-label", site.demo.alt);
  demoVideo.src = site.demo.clip;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    demoVideo.autoplay = true;
    demoVideo.play().catch(() => {});
  } else {
    demoVideo.controls = true;
  }
  get("preview-authors").textContent = new Intl.ListFormat("en", { type: "conjunction" }).format(site.previewAuthors);
  if (site.previewCitation) {
    get("preview-citation").textContent = site.previewCitation;
  } else {
    const link = element("a", "Proof of Concept paper");
    link.href = "./concept/";
    get("preview-citation").append("A citation for this preview is coming soon. Until then, please cite the ", link, ", which shares the project but not the techniques used here.");
  }
  for (const [name, url] of [[`Earlier paper (${site.paper.name.replace(/^unicraft-/, "")})`, "./concept/"], ["Code", site.codeUrl], ["Dataset", site.datasetUrl]]) {
    const item = element("li");
    if (url) {
      const link = element("a", name);
      link.href = url;
      item.append(link);
    } else {
      item.append(element("span", `${name} (soon)`, "soon"));
    }
    get("resources").append(item);
  }
  if (site.datasetUrl) {
    const link = get("gallery-dataset");
    link.href = site.datasetUrl;
    link.hidden = false;
  }
}

function showResults(data) {
  for (const [label, value, unit] of [
    ["Overall score", data.score.toFixed(1), "/ 100"],
    ["Strict success", data.success.toFixed(1), "%"],
    ["Episodes", String(data.episodes.length), ""],
    ["Tasks", String(data.tasks), ""],
  ]) {
    const metric = element("div", undefined, "metric");
    const number = element("dd", value);
    if (unit) number.append(element("small", unit));
    metric.append(element("dt", label), number);
    get("metrics").append(metric);
  }
  for (const dimension of data.dimensions) {
    const row = element("div", undefined, "dim-row");
    row.setAttribute("role", "row");
    const score = element("span", undefined, "dim-score");
    const bar = element("span", undefined, "bar");
    const fill = element("span");
    fill.style.width = `${dimension.score}%`;
    bar.append(fill);
    bar.setAttribute("aria-hidden", "true");
    score.append(element("strong", dimension.score.toFixed(1)), bar);
    const cells = [
      element("span", dimension.name, "dim-name"),
      score,
      element("span", `${dimension.success.toFixed(1)}%`, "dim-success"),
      element("span", String(dimension.tasks), "dim-extra"),
      element("span", String(dimension.episodes), "dim-extra"),
    ];
    for (const cell of cells) cell.setAttribute("role", "cell");
    row.append(...cells);
    get("dimensions").append(row);
    get("dimension").append(new Option(dimension.name, dimension.name));
  }
}

function makeRow(episode) {
  const row = element("button", undefined, "episode-row");
  row.type = "button";
  row.setAttribute("aria-haspopup", "dialog");
  const task = element("span", undefined, "episode-task");
  task.append(element("span", taskName(episode.task)), element("small", `${episode.variant} layout ${layoutId(episode.layout)}`));
  const dimension = element("span", episode.dimension, "episode-dimension");
  const layout = element("span", `${episode.variant} ${layoutId(episode.layout)}`, "episode-layout numeric");
  const score = element("span", String(Math.round(episode.score * 100)), "episode-score numeric");
  row.setAttribute("aria-label", `${taskName(episode.task)}, ${episode.variant}, ${episode.dimension}, layout ${layoutId(episode.layout)}, score ${Math.round(episode.score * 100)} out of 100, ${outcomeText(episode)}`);
  row.append(task, dimension, layout, score, element("span", outcomeText(episode), episode.success ? "outcome" : "outcome failure"));
  row.addEventListener("click", () => openEpisode(episode));
  const item = element("li");
  item.append(row);
  return item;
}

function showGallery() {
  const query = get("search").value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const dimension = get("dimension").value;
  const variant = get("variant").value;
  const outcome = get("outcome").value;
  const filtered = episodes.filter((episode) => {
    if (dimension && episode.dimension !== dimension) return false;
    if (variant && episode.variant !== variant) return false;
    if (outcome && episode.success !== (outcome === "success")) return false;
    const fields = `${taskName(episode.task)} ${episode.id} layout ${layoutId(episode.layout)} ${episode.dimension} ${episode.variant} ${episode.batch}`.toLowerCase();
    return query.every((word) => fields.includes(word));
  });
  const start = page * pageSize;
  const end = Math.min(start + pageSize, filtered.length);
  get("episode-list").replaceChildren(...filtered.slice(start, end).map(makeRow));
  get("empty-state").hidden = filtered.length !== 0;
  get("result-count").textContent = filtered.length ? `${start + 1}–${end} of ${filtered.length} episodes` : "0 episodes";
  get("prev").disabled = page === 0;
  get("next").disabled = end >= filtered.length;
}

function addMetadata(episode) {
  const fields = {
    Layout: layoutId(episode.layout),
    Variant: episode.variant,
    Batch: episode.batch,
    Score: `${fixed(episode.score * 100)}/100`,
    Outcome: outcomeText(episode),
  };
  get("episode-meta").replaceChildren(...Object.entries(fields).map(([key, value]) => {
    const group = element("div");
    group.append(element("dt", key), element("dd", value));
    return group;
  }));
}

function playableViews(episode) {
  const urls = {};
  const directory = `${encodeURIComponent(episode.id)}/`;
  for (const camera of Object.keys(cameraNames)) {
    if (localMedia?.[episode.id]?.includes(camera)) {
      urls[camera] = `./footage/${directory}${camera}.mp4`;
    } else if (site.datasetMediaBase && episode.views.includes(camera)) {
      urls[camera] = `${site.datasetMediaBase.replace(/\/+$/, "")}/${directory}${camera}.mp4`;
    }
  }
  if (!urls.head && episode.id === site.demo.episodeId) urls.head = site.demo.clip;
  return urls;
}

function openEpisode(episode, autoplay = false) {
  get("episode-title").textContent = taskName(episode.task);
  get("episode-dimension").textContent = episode.dimension;
  addMetadata(episode);
  cameraControls.replaceChildren();
  playerSlot.replaceChildren();
  playerNote.textContent = "";
  const views = playableViews(episode);
  const cameras = Object.keys(views);
  dialog.showModal();
  if (!cameras.length) {
    playerNote.textContent = site.datasetUrl ? "No video is available for this episode." : "Video for this episode will be released with the dataset.";
    return;
  }

  const video = element("video");
  video.controls = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.muted = true;
  playerSlot.append(video);
  const buttons = {};
  let current;
  let seekTo = 0;
  let keepPlaying = autoplay;
  video.addEventListener("loadedmetadata", () => {
    if (seekTo > 0 && seekTo < video.duration) video.currentTime = seekTo;
    if (keepPlaying) video.play().catch(() => {});
    playerNote.textContent = "";
  });
  video.addEventListener("error", () => {
    playerNote.textContent = "This camera view could not load. Pick another view, or close and reopen the episode.";
  });

  function selectCamera(camera) {
    if (camera === current) return;
    if (current && video.readyState) {
      seekTo = video.currentTime;
      keepPlaying = !video.paused && !video.ended;
    }
    current = camera;
    for (const key of cameras) buttons[key].setAttribute("aria-pressed", String(key === camera));
    video.setAttribute("aria-label", `${taskName(episode.task)} · ${cameraNames[camera]} camera`);
    playerNote.textContent = `Loading ${cameraNames[camera].toLowerCase()} camera…`;
    video.src = views[camera];
  }

  for (const camera of cameras) {
    const button = element("button", cameraNames[camera]);
    button.type = "button";
    button.addEventListener("click", () => selectCamera(camera));
    buttons[camera] = button;
    cameraControls.append(button);
  }
  selectCamera(cameras[0]);
}

dialog.addEventListener("close", () => {
  if (dialog.open) return;
  const video = playerSlot.querySelector("video");
  if (!video) return;
  video.pause();
  video.removeAttribute("src");
  video.load();
  playerSlot.replaceChildren();
});

function wireGallery() {
  const filters = get("filters");
  const changeFilters = () => { page = 0; showGallery(); };
  filters.addEventListener("submit", (event) => event.preventDefault());
  get("search").addEventListener("input", changeFilters);
  filters.querySelectorAll("select").forEach((select) => select.addEventListener("change", changeFilters));
  get("prev").addEventListener("click", () => { page -= 1; showGallery(); });
  get("next").addEventListener("click", () => { page += 1; showGallery(); });
}

async function initialize() {
  fillProject();
  try {
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    const [response, probe] = await Promise.all([
      fetch("./data/pilot.json"),
      loopback ? fetch("./_local-preview").then((response) => response.status === 200 ? response.json() : null).catch(() => null) : null,
    ]);
    if (!response.ok) throw new Error("Pilot manifest is unavailable");
    const data = await response.json();
    localMedia = probe;
    episodes = data.episodes;
    showResults(data);
    wireGallery();
    showGallery();
    get("gallery-description").textContent = `${episodes.length} episodes over ${data.tasks} tasks and ${data.variants} task variants. Select an episode to watch it.`;
    get("dataset-note").textContent = localMedia
      ? "Local preview: every episode plays its head and wrist camera recordings from the local run."
      : site.datasetUrl
        ? "Every episode plays its head and wrist camera recordings, streamed from the Hugging Face dataset."
        : "Only the featured episode has video here for now. Full recordings and trajectories will be released with the dataset.";
    get("gallery-loading").hidden = true;
    get("episode-table").hidden = false;

    const demo = episodes.find((episode) => episode.id === site.demo.episodeId);
    if (demo) {
      const trigger = get("demo-trigger");
      get("demo-task").textContent = taskName(demo.task);
      get("demo-context").textContent = `${demo.variant.toLowerCase()} layout ${layoutId(demo.layout)}, score ${Math.round(demo.score * 100)}`;
      trigger.setAttribute("aria-label", `Open all camera views: ${taskName(demo.task)}`);
      trigger.addEventListener("click", () => openEpisode(demo, true));
      trigger.disabled = false;
    }
  } catch (error) {
    get("gallery-loading").textContent = "The pilot results could not load. Reload the page to try again.";
    console.error(error);
  }
}

function animateLoop() {
  const items = [...document.querySelectorAll("#loop-steps li")];
  if (!items.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let active = 0;
  items[0].classList.add("active");
  setInterval(() => {
    items[active].classList.remove("active");
    active = (active + 1) % items.length;
    items[active].classList.add("active");
  }, 1600);
}

animateLoop();
initialize();
