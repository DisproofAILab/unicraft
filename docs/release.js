import { site } from "./site.config.js";

const release = document.body.dataset.release === "concept" ? site.paper : site;
document.title = release.name;

const shortName = (name) => name.replace(/^unicraft-/, "");
for (const link of document.querySelectorAll("[data-release-link]")) {
  link.textContent = shortName(link.dataset.releaseLink === "concept" ? site.paper.name : site.name);
}
for (const node of document.querySelectorAll("[data-brand]")) node.textContent = site.brand;
for (const node of document.querySelectorAll("[data-release-name]")) node.textContent = release.name;
for (const date of document.querySelectorAll("[data-release-date]")) {
  date.dateTime = release.date;
  date.textContent = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(release.date));
}
