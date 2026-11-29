export const site = {
  brand: "UniCraft",
  name: "UniCraft-Agent-Preview-20261129",
  date: "2026-11-29",
  method: "A vision-language agent composes reusable perception and manipulation skills to plan and execute robot actions from live camera and robot feedback.",
  status: "Local RoboDojo Sim Agent Track pilot; official evaluation pending",
  previewAuthors: ["Ziyue Wang", "Liyi Zhou"],
  paper: {
    name: "UniCraft-Concept-20261119",
    date: "2026-11-19",
    title: "Alignment Drives Reuse: Learning Generalizable Robot-Use Agents from Heterogeneous Experience",
    authors: ["Ziyue Wang", "Yaopeng Yang", "Liyi Zhou"],
    year: 2026,
    arxiv: "2611.26376",
    url: "https://arxiv.org/abs/2611.26376v1",
  },
  previewCitation: null,
  previewContributions: null,
  codeUrl: null,
  datasetUrl: null,
  // Set to the Dataset's stable resolve URL when the camera files are published.
  // Expected paths relative to that URL: <episode-id>/<camera>.mp4.
  datasetMediaBase: null,
  protocolUrl: "https://robodojo-benchmark.com/leaderboard/protocol?lang=en",
  demo: {
    episodeId: "fold_clothes-003",
    image: "./assets/fold-clothes.jpg",
    clip: "./assets/fold-clothes.mp4",
    alt: "Two robot grippers fold an orange shirt on a simulation workbench",
  },
};
