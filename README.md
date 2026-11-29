# Project website

The English project site is static and dependency-free. The default page in `docs/` is the Agent Preview. The Proof of Concept paper and its results are at `docs/concept/`. Edit [docs/site.config.js](docs/site.config.js) to change the release names and dates, links, authors, or release placeholders.

## Local preview

Run from this repository with Python 3.9 or later.

```sh
python3 tools/preview.py
```

Open [the local project URL](http://127.0.0.1:4173/unicraft-preview-site/). The server looks for the pilot checkpoint in the adjacent local `UniCraft-runs` workspace. Use `--checkpoint /path/to/native-checkpoints` for another copy or `--static-only` to check the hosted behavior. The localhost server reads camera files on request. It serves the website and camera files from the checkpoint inventory, including HTTP ranges for seeking.

Regenerate the small gallery manifest from the verified run with `python3 tools/checkpoint.py --checkpoint /path/to/native-checkpoints`. The exporter cross-checks the native results against the verified episode index and per-layout exports. Within each dimension, every task has ten episodes. The Generalization tasks each pair five standard and five randomized episodes. The four dimensions then contribute equally to each overall metric. The binary success field determines the strict success rate.

## GitHub Pages and dataset

When publication is authorized, configure the repository’s Pages source as **Deploy from a branch**, **main**, **/docs**. Paths are relative for GitHub Pages project hosting. The `.nojekyll` file keeps the deploy static.

Set `datasetUrl` to the published team Hugging Face Dataset and `datasetMediaBase` to its stable `resolve` URL. Store footage under `<episode-id>/<camera>.mp4` relative to that base, using the `id` fields and camera names in [docs/data/pilot.json](docs/data/pilot.json). Keep full camera footage, trajectories, checkpoints, and raw audit files outside this website repository. Its only video is the compressed head-camera example, Fold clothes, standard layout 003. Code, dataset, contributions, and the Preview citation can be filled in independently.

The site labels the current run a local pilot. It links the separately authored V1 paper and the RoboDojo evaluation protocol.
