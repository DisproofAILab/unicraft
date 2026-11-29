import { site } from "../site.config.js";

const { paper } = site;
document.getElementById("paper-title").textContent = paper.title;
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
