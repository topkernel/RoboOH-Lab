"""Scene bundles: how they are written, what the registry says about them, and whether the
files we ship are what mjswan's own reader expects.

The facts about mjswan's document format were read from its 0.14.0 sources (see
`sim/builder.py`); the last test asks the real reader, from the npm package the front end
installs, to parse a freshly generated bundle — skipped where that package or Node is absent.
"""

from __future__ import annotations

import io
import json
import shutil
import subprocess
import zipfile
from pathlib import Path
from xml.etree import ElementTree

import pytest
from pydantic import ValidationError

from conftest import make_settings
from RoboSim.settings import REPO_ROOT
from RoboSim.sim import SimService, builtin
from RoboSim.sim.builder import (
    MJCF_ASSET_SUFFIXES,
    document_summary,
    hold_document,
    hold_on_termination,
    read_manifest,
    zip_mjz,
)
from RoboSim.sim.models import RoboSimBuild, SceneMeta
from RoboSim.sim.onnx import decode_shape
from RoboSim.sim.service import SimError

#: The action and command term classes mjswan 0.14.0 builds in.
NATIVE_ACTION_TYPES = {
    "torque",
    "joint_position",
    "joint_position_reference",
    "joint_position_command",
    "joint_position_relative",
    "joint_velocity",
    "muscle_activation",
}
BUILTIN_COMMAND_TERMS = {"UiCommand", "TrackingCommand"}
#: The built-in bundles, in the order the registry writes and lists them.
BUILTINS = ["builtin_cartpole", "builtin_arm101_pick", "builtin_arm101_fold"]


def make_sim(tmp_path: Path) -> SimService:
    return SimService(make_settings(tmp_path))


def bundle(sim: SimService, name: str = "builtin_cartpole") -> Path:
    return sim.build_dir(name)


def test_builtins_are_written_once(tmp_path: Path) -> None:
    sim = make_sim(tmp_path)
    assert sim.ensure_builtins() == BUILTINS
    root = bundle(sim)
    expected = [
        "manifest.json",
        "RoboSim.json",
        "robosim/cartpole/scene.mjz",
        "robosim/cartpole/policy/balance.onnx",
        "robosim/cartpole/policy/manual.onnx",
        "robosim/cartpole/policy/none.onnx",
    ]
    for name in expected:
        assert (root / name).is_file(), name
    stamp = (root / "manifest.json").stat().st_mtime_ns

    assert sim.ensure_builtins() == []
    assert (root / "manifest.json").stat().st_mtime_ns == stamp


def test_a_new_spec_version_or_a_missing_file_rebuilds(tmp_path: Path, monkeypatch) -> None:
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    none = bundle(sim) / "robosim/cartpole/policy/none.onnx"
    none.unlink()
    assert sim.ensure_builtins() == ["builtin_cartpole"]
    assert none.is_file()

    monkeypatch.setattr(builtin, "CARTPOLE_SPEC_VERSION", "99")
    assert sim.ensure_builtins() == ["builtin_cartpole"]
    assert json.loads((bundle(sim) / "RoboSim.json").read_text(encoding="utf-8"))["spec_version"] == "99"


def test_every_termination_holds_the_episode_on_its_last_frame(tmp_path: Path) -> None:
    """A finished task stays on screen until a reset: nothing resets it behind the learner's back."""
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    for name in BUILTINS:
        for project in read_manifest(bundle(sim, name) / "manifest.json")["projects"]:
            for scene in project["scenes"]:
                held = scene["term_defaults"]["terminations"]
                for mdp in scene["mdps"]:
                    assert set(held) == set(mdp["terminations"]), (name, scene["id"])
                    for term in mdp["terminations"]:
                        assert held[term] == {"on_fire": "freeze"}, (name, scene["id"], term)


def test_what_a_scene_sets_for_a_term_is_kept() -> None:
    scene = {
        "mdps": [{"terminations": {"placed": {}, "time_out": {}}}, {"terminations": {"placed": {}}}],
        "term_defaults": {"terminations": {"placed": {"on_fire": {"delay": 1}}}},
    }
    hold_on_termination(scene)
    assert scene["term_defaults"]["terminations"] == {
        "placed": {"on_fire": {"delay": 1}},
        "time_out": {"on_fire": "freeze"},
    }


def test_a_document_on_disk_is_held_the_same_way(tmp_path: Path) -> None:
    """The build of a checkpoint leaves a document mjswan wrote; it ends as the built-in ones do."""
    path = tmp_path / "manifest.json"

    def write(terminations: dict) -> None:
        scene = {"id": "s", "mdps": [{"terminations": terminations}]}
        document = {"format": 11, "projects": [{"id": "p", "scenes": [scene]}]}
        path.write_text(json.dumps(document), encoding="utf-8")

    write({"fallen": {}})
    assert hold_document(path)
    scene = read_manifest(path)["projects"][0]["scenes"][0]
    assert scene["term_defaults"] == {"terminations": {"fallen": {"on_fire": "freeze"}}}
    path.unlink()
    assert not hold_document(path)


def test_every_builtin_scene_says_where_it_sits_in_the_course(tmp_path: Path) -> None:
    """The page's tree is drawn from this: which lessons, which paradigms, which body."""
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    scenes = {scene.id: scene for name in BUILTINS for scene in sim.get(name).scenes}
    assert scenes["arm101_fold"].classification["lessons"] == [1, 12, 13, 15]
    assert scenes["arm101_pick"].classification["paradigms"] == ["rule", "il", "rua"]
    assert {scene.classification["body"]["id"] for scene in scenes.values()} == {
        "cartpole",
        "so101",
        "so101_dual",
    }


def test_a_classification_the_course_cannot_name_is_refused() -> None:
    where = {"lessons": [], "paradigms": [], "body": {"id": "b", "name": "B"}}
    SceneMeta(id="s", name="s", classification=where)
    with pytest.raises(ValidationError, match="lessons"):
        SceneMeta(id="s", name="s", classification={**where, "lessons": [16]})
    with pytest.raises(ValidationError, match="paradigms"):
        SceneMeta(id="s", name="s", classification={**where, "paradigms": ["magic"]})
    with pytest.raises(ValidationError, match="body"):
        SceneMeta(id="s", name="s", classification={**where, "body": {"id": "b"}})


def test_a_failed_rebuild_leaves_the_old_bundle_in_place(tmp_path: Path, monkeypatch) -> None:
    """The bundle is swapped in whole, so a half-written one is never what gets served."""
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    before = (bundle(sim) / "manifest.json").read_bytes()

    def explode(*_args, **_kwargs):
        raise OSError("disk full")

    monkeypatch.setattr(builtin, "cartpole_build", explode)
    with pytest.raises(OSError, match="disk full"):
        sim.ensure_builtins()
    assert (bundle(sim) / "manifest.json").read_bytes() == before
    assert not (sim.builds_dir / "builtin_cartpole.tmp").exists()


def test_registry_lists_builds_and_rejects_what_it_cannot_serve(tmp_path: Path) -> None:
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    build = sim.get("builtin_cartpole")
    assert build.kind == "builtin" and build.scenes[0].id == "cartpole"
    assert sim.url_for(build.id) == "/sim/builtin_cartpole/"
    # Listed by name, not in the order they were written.
    assert [b.id for b in sim.list_builds()] == [
        "builtin_cartpole",
        "builtin_arm101_fold",
        "builtin_arm101_pick",
    ]

    for bad in ("../etc", "builtin cartpole", "", "a/b"):
        with pytest.raises(SimError) as refused:
            sim.get(bad)
        assert refused.value.status_code == 404
    with pytest.raises(SimError) as missing:
        sim.get("no_such_build")
    assert missing.value.code == "build_not_found"


def test_scenes_are_flattened_with_the_document_s_facts(tmp_path: Path) -> None:
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    scene = sim.find_scene("builtin_cartpole:robosim:cartpole")
    assert scene["url"] == "/sim/builtin_cartpole/"
    assert scene["control_dt"] == 0.02 and scene["control_hz"] == 50
    assert scene["collectible"] and scene["evaluable"]
    assert scene["default_policy"] == "balance" and scene["manual_policy"] == "manual"
    assert {p["id"]: p["role"] for p in scene["policies"]} == {
        "balance": "policy",
        "manual": "manual",
        "none": "none",
    }
    assert scene["push"]["command"] == "drive:push"
    assert scene["terminations"] == {"fallen": "杆子倾倒"}
    # Only the cart-pole has a policy that controls anything: the arm scenes are teleoperated.
    assert sim.summary() == {
        "total": 3,
        "builds": 3,
        "with_policy": 1,
        "collectible": 3,
        "evaluable": 3,
    }
    with pytest.raises(SimError) as missing:
        sim.find_scene("builtin_cartpole:robosim:elsewhere")
    assert missing.value.status_code == 404


def test_manifest_follows_the_mjswan_document_format(tmp_path: Path) -> None:
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    document = sim.document("builtin_cartpole")
    assert isinstance(document, dict)
    assert document["format"] == 11 and document["version"] == "0.14.0"

    project = document["projects"][0]
    scene = project["scenes"][0]
    assert project["default"] is True
    assert scene["scene"] == "scene.mjz" and scene["control_dt"] == 0.02
    assert (bundle(sim) / project["id"] / scene["id"] / scene["scene"]).is_file()

    mdp_ids = {mdp["id"] for mdp in scene["mdps"]}
    assert [p["id"] for p in scene["policies"] if p.get("default")] == ["balance"]
    for policy in scene["policies"]:
        assert policy["mdp"] in mdp_ids
        # Scene-relative, under <project-id>/<scene-id>/, with the shape of its contract.
        onnx = bundle(sim) / project["id"] / scene["id"] / policy["onnx"]
        assert onnx.is_file()
        assert decode_shape(onnx.read_bytes()) == ([1, builtin.CARTPOLE_CONTRACT["obs_dim"]], [1, 1])
        assert len(policy["policy_joint_names"]) == policy["policy_num_actions"]
        assert policy["in_keys"] == ["actor"] and policy["out_keys"] == ["action"]

    for mdp in scene["mdps"]:
        for term in mdp["actions"].values():
            assert term["type"] in NATIVE_ACTION_TYPES
        for group in mdp["commands"].values():
            assert group["name"] in BUILTIN_COMMAND_TERMS
            for command in group["ui"]["inputs"]:
                assert {"type", "name", "label", "min", "max", "step", "default"} <= set(command)
        assert set(mdp["terminations"]) == {"fallen"}
        # The terms the Sim Host must register by name for this scene to run at all.
        assert {mdp["terminations"]["fallen"]["name"], *(e["name"] for e in mdp["events"])} == {
            "RoboSim_joint_limit",
            "RoboSim_reset_joints",
        }
        assert mdp["observations"]["actor"][0]["name"] == "RoboSim_joint_state"


def test_the_mjz_is_the_mjcf_tree_with_its_entry_first(tmp_path: Path) -> None:
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    with zipfile.ZipFile(bundle(sim) / "robosim/cartpole/scene.mjz") as archive:
        assert archive.namelist() == ["scene.xml"]
        root = ElementTree.fromstring(archive.read("scene.xml"))

    # What the policy and its action term name must exist in the model, in this order.
    assert [joint.get("name") for joint in root.iter("joint")] == builtin.CARTPOLE_OBSERVED_JOINTS
    assert [motor.get("joint") for motor in root.iter("motor")] == builtin.CARTPOLE_ACTUATED_JOINTS
    assert float(root.find("option").get("timestep")) * 2 == pytest.approx(builtin.CARTPOLE_CONTROL_DT)


def test_zip_takes_what_mujoco_can_reference_and_nothing_else(tmp_path: Path) -> None:
    source = tmp_path / "mjcf"
    (source / "sub").mkdir(parents=True)
    (source / "scene.xml").write_text("<mujoco/>", encoding="utf-8")
    (source / "mesh.stl").write_bytes(b"stl")
    (source / "notes.txt").write_text("not a model file", encoding="utf-8")
    (source / ".hidden.png").write_bytes(b"png")
    (source / "sub" / "tex.png").write_bytes(b"png")

    with zipfile.ZipFile(io.BytesIO(zip_mjz(source))) as archive:
        assert archive.namelist() == ["scene.xml", "mesh.stl", "sub/tex.png"]
    assert ".stl" in MJCF_ASSET_SUFFIXES and ".txt" not in MJCF_ASSET_SUFFIXES

    with pytest.raises(FileNotFoundError):
        zip_mjz(tmp_path / "nowhere")


def test_a_bundle_without_our_metadata_still_lists_its_scenes(tmp_path: Path) -> None:
    """One made by mjswan's own Builder has a manifest but no `RoboSim.json` scenes."""
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    target = sim.builds_dir / "rl_run"
    target.mkdir()
    (target / "RoboSim.json").write_text(
        RoboSimBuild(id="rl_run", name="回放", kind="mjswan", scenes=[]).model_dump_json(), encoding="utf-8"
    )
    (target / "manifest.json").write_text(
        json.dumps(
            {
                "format": 11,
                "version": "0.14.0",
                "projects": [
                    {
                        "id": "envs",
                        "name": "Envs",
                        "scenes": [
                            {
                                "id": "go2",
                                "name": "Go2",
                                "scene": "scene.mjz",
                                "control_dt": 0.02,
                                "mdps": [],
                                "policies": [{"id": "trained", "name": "trained", "default": True}],
                            }
                        ],
                    }
                ],
            }
        ),
        encoding="utf-8",
    )
    sim.refresh()

    scene = sim.find_scene("rl_run:envs:go2")
    assert scene["name"] == "Go2" and scene["kind"] == "mjswan"
    assert scene["collectible"] is False  # nobody said so
    assert scene["evaluable"] is True  # it has a policy to evaluate
    assert scene["default_policy"] == "trained"
    assert sim.summary()["total"] == 4

    # And it never parses as one of ours: a manifest that is not a document is ignored.
    assert read_manifest(target / "RoboSim.json") is None
    assert document_summary({"projects": [{"id": "a", "scenes": [{"id": "b", "policies": []}]}]}) == [
        {
            "project_id": "a",
            "scene_id": "b",
            "name": "b",
            "policies": [],
            "control_dt": None,
        }
    ]


def test_mujoco_loads_the_scene_as_described(tmp_path: Path) -> None:
    mujoco = pytest.importorskip("mujoco")
    sim = make_sim(tmp_path)
    sim.ensure_builtins()
    scene_xml = sim.settings.assets_dir / "scenes" / "cartpole" / "scene.xml"
    model = mujoco.MjModel.from_xml_path(str(scene_xml))
    assert [model.joint(i).name for i in range(model.njnt)] == builtin.CARTPOLE_OBSERVED_JOINTS
    assert [model.actuator(i).name for i in range(model.nu)] == ["push"]
    assert model.opt.timestep == pytest.approx(builtin.CARTPOLE_CONTROL_DT / 2)
    assert "hinge" not in builtin.CARTPOLE_ACTUATED_JOINTS  # the pole is not driven


def test_the_bundle_parses_with_mjswan_s_own_reader(tmp_path: Path) -> None:
    """The reader shipped in the npm package, run under Node, must accept what we write."""
    node = shutil.which("node")
    reader = REPO_ROOT / "web" / "node_modules" / "mjswan" / "dist" / "manifest.js"
    if not node or not reader.is_file():
        pytest.skip("needs Node and the front end's mjswan package (pnpm install in web/)")
    sim = make_sim(tmp_path)
    sim.ensure_builtins()

    script = """
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [reader, root] = JSON.parse(readFileSync(0, 'utf8'));
const { parseManifest } = await import(pathToFileURL(reader).href);
const asked = [];
const catalog = parseManifest(readFileSync(root + '/manifest.json', 'utf8'), (rel) => {
  asked.push(rel);
  return readFileSync(root + '/' + rel);
});
const out = [];
for (const project of catalog.projects) {
  for (const scene of project.scenes) {
    for (const policy of scene.policies) {
      const input = await policy.build();
      out.push({ policy: policy.id, default: policy.default, keys: Object.keys(input.config),
                 onnx: input.onnx.length });
    }
  }
}
console.log(JSON.stringify({ out, asked: [...new Set(asked)].sort() }));
"""
    result = subprocess.run(
        [node, "--input-type=module", "-e", script],
        input=json.dumps([str(reader), str(bundle(sim))]),
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    parsed = json.loads(result.stdout)

    assert [(p["policy"], p["default"]) for p in parsed["out"]] == [
        ("balance", True),
        ("manual", False),
        ("none", False),
    ]
    for entry in parsed["out"]:
        assert {"observations", "actions", "commands", "terminations", "events"} <= set(entry["keys"])
        assert entry["onnx"] > 0
    # Every path it asked for is one we wrote, under <project>/<scene>/.
    assert sorted(parsed["asked"]) == [
        "robosim/cartpole/policy/balance.onnx",
        "robosim/cartpole/policy/manual.onnx",
        "robosim/cartpole/policy/none.onnx",
    ]
