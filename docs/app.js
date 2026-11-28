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
  document.title = site.name;
  document.querySelectorAll("[data-site-name]").forEach((node) => { node.textContent = site.name; });
  get("method").textContent = site.method;
  get("pilot-status").textContent = site.status;
  get("protocol-link").href = site.protocolUrl;
  get("demo-image").src = site.demo.image;
  get("demo-image").alt = site.demo.alt;
  get("paper-title").textContent = site.paper.title;
  get("version-paper").href = site.paper.url;
  get("paper-authors").textContent = site.paper.authors.join(", ");
  get("preview-authors").textContent = site.previewAuthors.join(", ");
  get("contributions").textContent = site.previewContributions ?? "Preview contribution details coming soon.";
  get("preview-citation").textContent = site.previewCitation ?? "Preview citation coming soon.";
  get("bibtex").textContent = [
    "@misc{wang2026alignmentdrivesreuselearning,",
    `  title={${site.paper.title}},`,
    `  author={${site.paper.authors.join(" and ")}},`,
    `  year={${site.paper.year}},`,
    `  eprint={${site.paper.arxiv}},`,
    "  archivePrefix={arXiv},",
    "  primaryClass={cs.RO},",
    "}",
  ].join("\n");

  for (const [name, url] of [["Paper", site.paper.url], ["Code", site.codeUrl], ["Dataset", site.datasetUrl]]) {
    const item = element("li");
    if (url) {
      const link = element("a", name);
      link.href = url;
      item.append(link);
    } else {
      item.append(element("strong", name), element("small", "Coming soon"));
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
    ["Episodes completed", String(data.episodes.length), `/${data.planned}`],
    ["Four-dimension score", fixed(data.score), "/100"],
    ["Strict success rate", fixed(data.success), "%"],
  ]) {
    const metric = element("div", undefined, "metric");
    const number = element("dd", value);
    number.append(element("small", unit));
    metric.append(element("dt", label), number);
    get("metrics").append(metric);
  }
  for (const dimension of data.dimensions) {
    const card = element("article", undefined, "dimension-card");
    const meter = element("meter");
    meter.min = 0;
    meter.max = 100;
    meter.value = dimension.score;
    meter.setAttribute("aria-label", `${dimension.name} score`);
    card.append(
      element("h3", dimension.name),
      element("strong", fixed(dimension.score), "dimension-score"),
      element("span", "/100", "dimension-denom"),
      meter,
      element("p", `${fixed(dimension.success)}% strict success`, "dimension-details"),
      element("p", `${dimension.tasks} tasks · ${dimension.episodes} episodes`, "dimension-details"),
    );
    get("dimensions").append(card);
    get("dimension").append(new Option(dimension.name, dimension.name));
  }
}

function makeRow(episode) {
  const row = element("button", undefined, "episode-row");
  row.type = "button";
  row.setAttribute("aria-haspopup", "dialog");
  const task = element("span", undefined, "episode-task");
  task.append(element("strong", taskName(episode.task)), element("small", `${episode.dimension} · ${episode.variant}`));
  const layout = element("span", undefined, "episode-layout numeric");
  layout.append(element("span", "Layout", "mobile-label"), layoutId(episode.layout));
  const batch = element("span", undefined, "episode-batch");
  batch.append(element("span", "Batch", "mobile-label"), episode.batch);
  const score = element("span", undefined, "episode-score numeric");
  score.append(element("span", "Score", "mobile-label"), fixed(episode.score * 100));
  row.setAttribute("aria-label", `${taskName(episode.task)}, ${episode.variant}, ${episode.dimension}, layout ${layoutId(episode.layout)}, ${episode.batch}, ${fixed(episode.score * 100)} out of 100, ${outcomeText(episode)}`);
  row.append(task, layout, batch, score, element("span", outcomeText(episode), episode.success ? "outcome success" : "outcome"));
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
    playerNote.textContent = site.datasetUrl ? "No video is available for this episode." : "Full rollout videos are coming to the team’s Hugging Face Dataset.";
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
    playerNote.textContent = "Could not load this camera. Choose another view or reopen the episode to retry.";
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
    const button = element("button", cameraNames[camera], "button pager");
    button.type = "button";
    button.addEventListener("click", () => selectCamera(camera));
    buttons[camera] = button;
    cameraControls.append(button);
  }
  selectCamera(cameras[0]);
}

dialog.addEventListener("close", () => {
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
    get("gallery-description").textContent = `${data.tasks} tasks, ${data.variants} task variants, and ${episodes.length} scored episodes. Select a row to inspect a rollout.`;
    get("dataset-note").textContent = localMedia
      ? "This local preview plays the original head and wrist camera recordings. Full recordings and trajectories are planned for the team’s Hugging Face Dataset."
      : site.datasetUrl
        ? "Camera recordings and full trajectories are available in the team’s Hugging Face Dataset."
        : "Full recordings and trajectories are coming to the team’s Hugging Face Dataset.";
    get("gallery-loading").hidden = true;
    get("episode-table").hidden = false;

    const demo = episodes.find((episode) => episode.id === site.demo.episodeId);
    if (demo) {
      const trigger = get("demo-trigger");
      get("demo-task").textContent = taskName(demo.task);
      get("demo-context").textContent = `Layout ${layoutId(demo.layout)} · ${demo.variant} · ${demo.batch}`;
      get("demo-result").textContent = `${fixed(demo.score * 100)} / 100`;
      trigger.setAttribute("aria-label", `Play representative demo: ${taskName(demo.task)}`);
      trigger.addEventListener("click", () => openEpisode(demo, true));
      trigger.disabled = false;
    }
  } catch (error) {
    get("gallery-loading").textContent = "Pilot records could not be loaded. Reload the page to retry.";
    console.error(error);
  }
}

initialize();
