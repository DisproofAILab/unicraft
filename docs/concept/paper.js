import { site } from "../site.config.js";

const { paper } = site;
const [headline, subtitle] = paper.title.split(/:\s+/);
const titleWords = headline.split(" ");
const titleAccent = document.createElement("span");
titleAccent.className = "title-accent";
titleAccent.textContent = titleWords.pop();
document.getElementById("paper-title").replaceChildren(titleWords.length ? titleWords.join(" ") + " " : "", titleAccent);
if (subtitle) document.getElementById("paper-subtitle").textContent = subtitle;

const ticker = document.getElementById("skill-ticker");
const calls = ["robot.pick(target)", "move_to()", "grasp_poses()", "actions.set_gripper()"];
if (ticker && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let index = 0;
  setInterval(() => {
    ticker.classList.add("out");
    setTimeout(() => {
      index = (index + 1) % calls.length;
      ticker.textContent = calls[index];
      ticker.classList.remove("out");
    }, 250);
  }, 2000);
}
document.getElementById("paper-authors").textContent = paper.authors.join(", ");
for (const link of document.querySelectorAll("[data-paper-link]")) link.href = paper.url;
if (site.datasetUrl) document.querySelector("[data-dataset-link]").href = site.datasetUrl;
document.getElementById("bibtex").textContent = [
  "@misc{wang2026alignmentdrivesreuselearning,",
  `  title={${paper.title}},`,
  `  author={${paper.authors.join(" and ")}},`,
  `  year={${paper.year}},`,
  `  eprint={${paper.arxiv}},`,
  "  archivePrefix={arXiv},",
  "  primaryClass={cs.RO},",
  "}",
].join("\n");
document.getElementById("paper-citation").hidden = false;

const sectionLinks = Array.from(document.querySelectorAll(".section-index a"));
const sections = sectionLinks.map((link) => document.querySelector(link.hash));
const masthead = document.querySelector(".masthead");
let updateScheduled = false;

function highlightSection() {
  updateScheduled = false;
  const readingLine = masthead.getBoundingClientRect().bottom + 34;
  let current = -1;
  for (let index = 0; index < sections.length; index++) {
    if (sections[index].getBoundingClientRect().top <= readingLine) current = index;
  }
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) current = sections.length - 1;
  sectionLinks.forEach((link, index) => {
    if (index === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

function scheduleSectionHighlight() {
  if (updateScheduled) return;
  updateScheduled = true;
  requestAnimationFrame(highlightSection);
}

addEventListener("scroll", scheduleSectionHighlight, { passive: true });
addEventListener("resize", scheduleSectionHighlight);
addEventListener("hashchange", scheduleSectionHighlight);
scheduleSectionHighlight();
