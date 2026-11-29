"""Verify a native RoboDojo checkpoint and export its minimal web manifest."""

import argparse
import json
import math
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CHECKPOINT = (
    ROOT.parent / "UniCraft-runs/robodojo-v2-l40s-20261128/native-checkpoints"
)
MANIFEST = ROOT / "docs/data/pilot.json"
BATCH = "Local pilot"
CAMERAS = ("head", "left_wrist", "right_wrist")

# RoboDojo scripts/internal/summarize_result.py at c3af1ac6ad7302c0c09d17f4b050fd3a5c68c921.
DIMENSIONS = {
    "Generalization": """
        stack_bowls push_T pack_objects_into_box fold_clothes hang_mugs sweep_blocks
        pour_liquid_into_cup make_toast arrange_largest_number sort_nesting_dolls_by_size
        store_laptop_and_headphones stack_blocks
    """.split(),
    "Precision": """
        fasten_screws plug_in_charger insert_tubes pour_balls_into_vase play_Xylophone
        deposit_coin insert_key build_tower
    """.split(),
    "Long-Horizon": """
        put_bottles_into_dustbin fill_pen_holder classify_objects play_tic_tac_toe
        fill_egg_holder organize_table make_kong play_stacking_toy
    """.split(),
    "Memory": """
        cover_blocks match_and_pick_from_conveyor swap_blocks swap_T press_by_number
        imitate_sorting_sequence
    """.split(),
}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def collect(checkpoint):
    index = read_json(checkpoint / "episodes.json")
    expected = {}
    dimensions = {}
    for dimension, tasks in DIMENSIONS.items():
        for task in tasks:
            dimensions[task] = dimension
            if dimension == "Generalization":
                expected[task] = expected[f"{task}_random"] = 5
            else:
                expected[task] = 10

    native_files = {}
    native_root = checkpoint / "files/src/RoboDojo/eval_result/RoboDojo"
    rows = sorted(index["episodes"], key=lambda row: (row["task"], row["layout_id"]))
    if index["planned"] != sum(expected.values()) or Counter(row["task"] for row in rows) != expected:
        raise ValueError("Checkpoint episode counts differ from the pilot schedule")

    media = {}
    episodes = []
    seen_sessions = set()
    for row in rows:
        task, layout = row["task"], row["layout_id"]
        base_task = task.removesuffix("_random")
        episode_id = f"{task}-{layout:03d}"
        folder = Path(task) / "UniCraft/arx_x5/0_ckpt_name=unicraft-v2,action_type=joint"
        folder /= f"robodojo-340-l40s-worker-{row['worker']}"
        native_path = native_root / folder / "_result.json"
        if native_path not in native_files:
            native_files[native_path] = read_json(native_path)["details"]
        export = read_json(checkpoint / "rollouts" / task / f"layout-{layout:03d}/episode.json")
        ordinal = export["official_episode_index"]
        details = native_files[native_path]
        native = details[str(ordinal)] if isinstance(details, dict) else details[ordinal]
        if (
            (export["task"], export["layout_id"], export["session_id"]) != (task, layout, row["session_id"])
            or (native["layout_id"], native["score"], native["success"]) != (layout, row["score"], row["success"])
            or (export["official_score"], export["official_success"]) != (row["score"], row["success"])
            or not 0 <= row["score"] <= 1
            or type(row["success"]) is not bool
            or episode_id in media
            or row["session_id"] in seen_sessions
        ):
            raise ValueError(f"Inconsistent checkpoint entry for {episode_id}")
        seen_sessions.add(row["session_id"])

        outcome = "success" if row["success"] else "fail"
        views = {}
        for camera in CAMERAS:
            path = checkpoint / "videos" / folder / f"episode_{ordinal:07d}_cam_{camera}_{outcome}.mp4"
            if path.is_file() and path.stat().st_size:
                views[camera] = path
        media[episode_id] = views
        episodes.append({
            "id": episode_id,
            "task": base_task,
            "layout": layout,
            "variant": "Randomized" if task != base_task else "Standard",
            "dimension": dimensions[base_task],
            "batch": BATCH,
            "score": row["score"],
            "success": row["success"],
            "views": list(views),
        })

    scores = []
    for dimension, tasks in DIMENSIONS.items():
        group = [row for row in episodes if row["dimension"] == dimension]
        scores.append({
            "name": dimension,
            "tasks": len(tasks),
            "episodes": len(group),
            "score": math.fsum(row["score"] for row in group) * 100 / len(group),
            "success": sum(row["success"] for row in group) * 100 / len(group),
        })

    return {
        "planned": index["planned"],
        "tasks": len(dimensions),
        "variants": len(expected),
        "score": math.fsum(row["score"] for row in scores) / len(scores),
        "success": math.fsum(row["success"] for row in scores) / len(scores),
        "dimensions": scores,
        "episodes": episodes,
    }, media


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, default=DEFAULT_CHECKPOINT)
    args = parser.parse_args()
    manifest, media = collect(args.checkpoint)
    # Keep one small record per line so changes can be reviewed in Git.
    heading = json.dumps({key: value for key, value in manifest.items() if key != "episodes"}, indent=2)
    lines = [json.dumps(row, separators=(",", ":")) for row in manifest["episodes"]]
    MANIFEST.write_text(heading[:-2] + ',\n  "episodes": [\n    ' + ',\n    '.join(lines) + '\n  ]\n}\n',
                        encoding="utf-8")
    print(f"{len(lines)}/{manifest['planned']} episodes, {sum(map(len, media.values()))} camera files")
    print(f"{manifest['score']:.2f}/100 score, {manifest['success']:.2f}% strict success (four equal dimensions)")
