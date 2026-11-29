import { site } from "../site.config.js";

const { paper } = site;
const [headline, subtitle] = paper.title.split(/:\s+/);
document.getElementById("paper-title").textContent = headline;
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
