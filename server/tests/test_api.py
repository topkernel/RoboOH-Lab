"""The HTTP service over an assembled backend: what it answers, and what it refuses.

The backend is assembled the way the real one is, with the probes faked and the training
executors replaced by the dry-run one (so that no job here needs a toolchain), and driven
through FastAPI's test client: the same routes, errors and streaming a browser would get.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from conftest import make_capability_service, make_settings
from robooh_lab import __version__
from robooh_lab.app import create_app
from robooh_lab.cli import main
from robooh_lab.jobs.dryrun import DryRunExecutor
from robooh_lab.jobs.models import (
    CONFIG_MODEL_OF_KIND,
    PARADIGM_OF_KIND,
    Job,
    JobKind,
    JobStatus,
)
from robooh_lab.jobs.rl import RlTrainExecutor
from robooh_lab.lab import assemble
from robooh_lab.platform.capabilities import VLA_BROWSER_REPLAY_BLOCKERS


class Filed(DryRunExecutor):
    """The dry run, filed under another kind of job: the same work, gated and named like the real one."""

    def __init__(self, kind: JobKind, settings: Any, registry: Any) -> None:
        super().__init__(settings, registry)
        self.kind = kind

    @property
    def model(self) -> Any:
        return CONFIG_MODEL_OF_KIND[self.kind]

    @property
    def paradigm(self) -> str:
        return PARADIGM_OF_KIND[self.kind]


def client_for(tmp_path: Path, *kinds: JobKind, **capabilities: Any) -> TestClient:
    settings = make_settings(tmp_path)
    caps = make_capability_service(settings, **capabilities)
    lab = assemble(
        settings,
        capabilities=caps,
        executors=lambda settings, registry: [Filed(kind, settings, registry) for kind in kinds],
    )
    return TestClient(create_app(lab=lab))


def submit(client: TestClient, config: dict[str, Any], **ask: Any) -> dict[str, Any]:
    answered = client.post("/api/jobs", json={"paradigm": "dry", "config": config, **ask})
    assert answered.status_code == 202, answered.text
    return answered.json()


def settled(client: TestClient, job_id: str, timeout: float = 20.0) -> dict[str, Any]:
    """The job once it stopped being active, however it ended."""
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        job = client.get(f"/api/jobs/{job_id}").json()
        if job["status"] not in ("queued", "running"):
            return job
        time.sleep(0.05)
    raise AssertionError(f"{job_id} is still {job['status']}")


def running(client: TestClient, job_id: str) -> dict[str, Any]:
    deadline = time.monotonic() + 10
    while client.get(f"/api/jobs/{job_id}").json()["status"] != "running":
        assert time.monotonic() < deadline, "the job never started"
        time.sleep(0.02)
    return client.get(f"/api/jobs/{job_id}").json()


def record(settings: Any, job_id: str, kind: JobKind, config: dict[str, Any]) -> Path:
    """A job as it lies on disk after a finished run."""
    job = Job(
        id=job_id,
        kind=kind,
        paradigm=PARADIGM_OF_KIND[kind],
        title=f"{kind.value} {job_id}",
        status=JobStatus.completed,
        config=config,
        created_at="2026-12-15T00:00:00.000+00:00",
    )
    path = settings.data_dir / "jobs" / job_id / "job.json"
    path.parent.mkdir(parents=True)
    path.write_text(job.model_dump_json(), encoding="utf-8")
    return path.parent


def touch(path: Path, size: int = 16) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"x" * size)


# -- assembled once -----------------------------------------------------------------------------


def test_the_default_assembly_registers_every_executor_and_wires_them(tmp_path: Path) -> None:
    lab = assemble(make_settings(tmp_path))
    assert [executor.kind for executor in lab.jobs.registered()] == [
        JobKind.dry_run,
        JobKind.rl_train,
        JobKind.sim_build,
        JobKind.vla_train,
    ]
    build = next(executor for executor in lab.jobs.registered() if executor.kind is JobKind.sim_build)
    # The replay build finds the checkpoints; the capability declaration counts the scenes.
    assert build.checkpoints is lab.checkpoints
    assert lab.checkpoints.jobs is lab.jobs and lab.capabilities.scene_provider == lab.sim.summary
    assert lab.jobs.capabilities is lab.capabilities


def test_the_processor_s_defaults_are_the_processor_s_own(tmp_path: Path) -> None:
    lab = assemble(make_settings(tmp_path))
    backends = RlTrainExecutor(lab.settings, lab.registry).defaults()
    # `task` is chosen from the task list, so both leave it empty.
    assert backends["gpu"]["task"] == "" and backends["cpu"]["task"] == ""
    assert backends["gpu"]["num_envs"] == 4096 and backends["gpu"]["backend"] == "gpu"
    assert backends["cpu"]["num_envs"] == 64 and backends["cpu"]["backend"] == "cpu"
    # None of what only mjlab's script has, and each of them with the reason it is not there.
    assert "save_interval" in backends["gpu"] and "save_interval" not in backends["cpu"]
    assert set(backends["mjlab_only"]) >= {"save_interval", "video", "logger", "gpu_ids", "warmup"}
    assert all(why for why in backends["mjlab_only"].values())


# -- what the service says about itself and the machine ----------------------------------------


def test_the_service_says_what_it_is_and_what_this_machine_can_do(tmp_path: Path) -> None:
    with client_for(
        tmp_path, vla=False, mjlab=False, mjrl=True, mjrl_tasks=["jumper.tripod", "jumper.flat"]
    ) as client:
        info = client.get("/api/system/info").json()
        assert info["version"] == __version__ and info["data_dir"] == str(tmp_path / "data")
        assert info["jobs"] == {"total": 0, "active": 0} and info["scenes"]["total"] == 3
        assert info["uptime_s"] >= 0 and info["started_at"].endswith("+00:00")

        caps = client.get("/api/capabilities")
        assert caps.status_code == 200 and caps.headers["content-type"].startswith("application/json")
        said = caps.json()
        assert said["rl_supported"] and said["rl_backends"] == ["cpu"]
        assert said["vla_supported"] is False
        # A toolchain that is configured but unusable is named with its reason.
        assert said["rl_reason"] == "mjlab（GPU）：mjlab 不可用；mjrl-lab（CPU）：可用，2 个任务"
        assert client.post("/api/capabilities/refresh").status_code == 200

        overview = client.get("/api/overview").json()
        assert overview["jobs"] == {"total": 0, "active": 0, "by_paradigm": {}}
        assert overview["checkpoints"] == 0 and overview["scenes"]["total"] == 3
        assert overview["capabilities"]["training_enabled"] is True
        assert overview["capabilities"]["training_reason"] == said["training_reason"]


def test_a_form_is_told_what_it_may_ask_for(tmp_path: Path) -> None:
    with client_for(
        tmp_path, JobKind.rl_train, mjlab=False, mjrl=True, mjrl_tasks=["jumper.tripod"]
    ) as client:
        kinds = client.get("/api/jobs/schema").json()["kinds"]
        assert set(kinds) == {"dry_run", "rl_train"}
        assert kinds["dry_run"]["gate"] is None
        assert kinds["dry_run"]["defaults"] == {"script": "ok", "lines": 60, "gpu": False}
        assert "defaults_by_backend" not in kinds["dry_run"]
        rl = kinds["rl_train"]
        assert rl["paradigm"] == "rl" and rl["gate"] == "rl_supported"
        assert rl["config"]["properties"]["task"]["minLength"] == 1
        assert rl["defaults"]["backend"] == "auto" and rl["defaults"]["num_envs"] == 4096
        assert "task" not in rl["defaults"]  # no default: chosen from the task list

        tasks = client.get("/api/training/tasks").json()["backends"]
        assert tasks["cpu"] == {"available": True, "tasks": ["jumper.tripod"], "reason": None}
        assert tasks["gpu"]["available"] is False and tasks["gpu"]["tasks"] == []
        assert tasks["gpu"]["reason"]


# -- a job's life through the interface ---------------------------------------------------------


def test_a_job_is_submitted_watched_and_listed(tmp_path: Path) -> None:
    with client_for(tmp_path) as client:
        job = submit(client, {"script": "ok", "lines": 12})
        assert job["status"] == "queued" and job["kind"] == "dry_run" and job["title"] == "空跑演示 · ok"
        assert job["config"] == {"script": "ok", "lines": 12, "gpu": False}
        done = settled(client, job["id"])
        assert done["status"] == "completed" and done["artifacts"]["simulated"] is True
        assert done["metrics"]["last_step"] == 1200 and done["metrics"]["count"] > 12
        assert done["exit_code"] == 0 and done["argv"] and done["finished_at"]

        assert [listed["id"] for listed in client.get("/api/jobs").json()["jobs"]] == [job["id"]]
        assert client.get("/api/jobs", params={"status": "completed"}).json()["jobs"]
        assert client.get("/api/jobs", params={"status": "running"}).json()["jobs"] == []
        assert client.get("/api/jobs", params={"kind": "rl_train"}).json()["jobs"] == []
        assert client.get("/api/jobs", params={"status": "nope"}).status_code == 422
        assert client.get(f"/api/jobs/{job['id']}").json() == done

        metrics = client.get(f"/api/jobs/{job['id']}/metrics").json()
        assert metrics["summary"]["last_step"] == 1200 and metrics["truncated"] is False
        assert metrics["points"][-1]["step"] == 1200
        assert set(metrics["points"][0]) >= {"step", "name", "value", "source"}
        later = client.get(f"/api/jobs/{job['id']}/metrics", params={"after_step": 1100}).json()
        assert {point["step"] for point in later["points"]} == {1200}
        small = client.get(f"/api/jobs/{job['id']}/metrics", params={"limit": 3}).json()
        assert len(small["points"]) == 3 and small["truncated"] is True

        logs = client.get(f"/api/jobs/{job['id']}/logs").json()
        assert logs["total"] > 12 and any("End of training" in line for line in logs["lines"])
        tail = client.get(
            f"/api/jobs/{job['id']}/logs", params={"offset": logs["total"] - 2, "limit": 500}
        ).json()
        assert len(tail["lines"]) == 2 and tail["offset"] == logs["total"] - 2
        assert client.get(f"/api/jobs/{job['id']}/media").json() == {"media": []}
        assert client.get(f"/api/jobs/{job['id']}/media/nowhere.mp4").status_code == 404


def test_what_is_refused_and_how_it_is_worded(tmp_path: Path) -> None:
    with client_for(tmp_path, JobKind.rl_train, vla=False, mjlab=False, rl=False) as client:
        unknown = client.post("/api/jobs", json={"paradigm": "nope"})
        assert unknown.status_code == 422 and unknown.json()["error"] == "unknown_paradigm"
        bad = client.post("/api/jobs", json={"paradigm": "dry", "config": {"script": "worse"}})
        assert bad.status_code == 422 and bad.json()["error"] == "invalid_config"
        assert "script" in bad.json()["reason"]
        shape = client.post("/api/jobs", json={"config": {}})
        assert shape.status_code == 422 and shape.json()["error"] == "invalid_request"
        assert "paradigm" in shape.json()["reason"]
        missing = client.get("/api/jobs/job_none")
        assert missing.status_code == 404
        assert missing.json() == {"error": "job_not_found", "reason": "没有这个作业：job_none"}
        # Nothing is registered to train a VLA here, and the interface says so rather than queuing.
        unregistered = client.post("/api/jobs", json={"paradigm": "vla", "config": {"dataset_repo_id": "x"}})
        assert unregistered.status_code == 500 and unregistered.json()["error"] == "unknown_kind"

        # What the capability declaration closes stays closed, in the declaration's own words.
        asked = {"paradigm": "rl", "config": {"task": "jumper.tripod", "backend": "cpu"}}
        gated = client.post("/api/jobs", json=asked)
        assert gated.status_code == 403 and gated.json()["error"] == "training_disabled"
        assert "mjrl-lab" in gated.json()["reason"]
        # Said out loud, a job goes in anyway: whether it really can is found out when it is planned.
        forced = client.post("/api/jobs", json={**asked, "force": True})
        assert forced.status_code == 202 and forced.json()["kind"] == "rl_train"


def test_a_job_is_cancelled_and_then_deleted(tmp_path: Path) -> None:
    with client_for(tmp_path) as client:
        job = submit(client, {"script": "slow", "lines": 400})
        running(client, job["id"])
        # While it runs it stays on record.
        refused = client.delete(f"/api/jobs/{job['id']}")
        assert refused.status_code == 409 and refused.json()["error"] == "job_not_terminal"

        cancelled = client.post(f"/api/jobs/{job['id']}/cancel")
        assert cancelled.status_code == 200 and cancelled.json()["status"] == "cancelled"
        again = client.post(f"/api/jobs/{job['id']}/cancel")
        assert again.status_code == 409 and again.json()["error"] == "job_not_active"

        gone = client.delete(f"/api/jobs/{job['id']}")
        assert gone.status_code == 204 and gone.content == b""
        assert client.get(f"/api/jobs/{job['id']}").status_code == 404
        # Without `purge` the job's directory is left; with it, nothing is.
        assert (tmp_path / "data" / "jobs" / job["id"]).is_dir()

        other = submit(client, {"script": "slow", "lines": 400})
        running(client, other["id"])
        assert client.post(f"/api/jobs/{other['id']}/cancel").status_code == 200
        purged = client.delete(f"/api/jobs/{other['id']}", params={"purge": "true"})
        assert purged.status_code == 204
        assert not (tmp_path / "data" / "jobs" / other["id"]).exists()
        assert client.get("/api/jobs").json()["jobs"] == []


def test_the_event_stream_replays_and_then_follows(tmp_path: Path) -> None:
    with client_for(tmp_path) as client:
        job = submit(client, {"script": "slow", "lines": 400})

        def read(count: int, after: int = 0) -> list[tuple[int, str, dict[str, Any]]]:
            """The first `count` events of a stream: its sequence number, type and data."""
            with client.stream("GET", f"/api/jobs/{job['id']}/stream", params={"after": after}) as answer:
                assert answer.status_code == 200
                assert answer.headers["content-type"].startswith("text/event-stream")
                assert answer.headers["cache-control"] == "no-cache"
                found: list[tuple[int, str, dict[str, Any]]] = []
                seq, kind = 0, ""
                for line in answer.iter_lines():
                    if line.startswith("id: "):
                        seq = int(line[4:])
                    elif line.startswith("event: "):
                        kind = line[len("event: ") :]
                    elif line.startswith("data: "):
                        found.append((seq, kind, json.loads(line[len("data: ") :])))
                        if len(found) >= count:
                            break
                return found

        first = read(2)
        assert first[0][1] == "status" and first[0][2]["job_id"] == job["id"]
        assert first[0][2]["status"] in ("queued", "running")
        # Sequence numbers only go up, and each event carries its own.
        seen = [seq for seq, _, _ in read(5)]
        assert seen == sorted(set(seen)) and seen[0] == 1

        running(client, job["id"])
        assert client.post(f"/api/jobs/{job['id']}/cancel").status_code == 200
        # A client that reconnects from where it got to is given only what came after.
        assert read(1, after=seen[-1])[0][0] == seen[-1] + 1
        assert client.get("/api/jobs/nope/stream").status_code == 404


# -- checkpoints, replay, scenes ---------------------------------------------------------------


def test_checkpoints_are_listed_and_a_replay_is_queued_or_refused(tmp_path: Path) -> None:
    # Two jobs from an earlier run, on disk before the service starts.
    settings = make_settings(tmp_path)
    vla = record(settings, "job_vla", JobKind.vla_train, {"dataset_repo_id": "x"})
    touch(vla / "output" / "checkpoints" / "001000" / "pretrained_model" / "model.safetensors", 1000)
    rl = record(settings, "job_rl", JobKind.rl_train, {"task": "jumper.tripod"})
    run = rl / "logs" / "jumper" / "jumper.tripod" / "2026-12-14_10-00-00"
    touch(run / "model_50.pt", 50)
    touch(run / "model_100.pt", 100)
    touch(run / "2026-12-14_10-00-00.onnx", 10)
    with client_for(tmp_path, JobKind.sim_build, vla=True, mjswan=True) as client:
        listed = client.get("/api/checkpoints").json()["checkpoints"]
        assert [(c["id"], c["step"], c["replay"]["supported"]) for c in listed] == [
            ("job_rl-50", 50, False),
            ("job_rl-100", 100, True),
            ("job_vla-1000", 1000, False),
        ]

        built = client.post(
            "/api/checkpoints/job_rl-100/replay-build", json={"classification": {"lessons": [13]}}
        )
        assert built.status_code == 202, built.text
        done = settled(client, built.json()["id"])
        # (Filed as a build, it is the dry run that does the work: the build itself is tested with
        # its own stand-in, in test_task_build.py.)
        assert done["kind"] == "sim_build" and done["status"] == "completed"
        assert done["config"] == {
            "checkpoint_id": "job_rl-100",
            "task": None,
            "repo": None,
            "classification": {"lessons": [13]},
            "project_name": "RoboOH-Lab",
            "toolchain": None,
        }

        # A checkpoint without an export says so before anything is queued.
        bare = client.post("/api/checkpoints/job_rl-50/replay-build", json={})
        assert bare.status_code == 409 and bare.json() == {
            "error": "replay_not_supported",
            "reason": "该检查点旁没有找到导出的 ONNX 文件",
        }
        # A VLA's names what stands in the way.
        vla_answer = client.post("/api/checkpoints/job_vla-1000/replay-build", json={})
        assert vla_answer.status_code == 501 and vla_answer.json()["error"] == "replay_not_supported"
        assert vla_answer.json()["blockers"] == list(VLA_BROWSER_REPLAY_BLOCKERS)
        assert client.post("/api/checkpoints/job_vla-9/replay-build", json={}).status_code == 404
        assert client.post("/api/checkpoints/nonsense/replay-build", json={}).status_code == 404
        # The two earlier jobs are on record too; the replay build is the only build.
        kinds = sorted((job["kind"], job["status"]) for job in client.get("/api/jobs").json()["jobs"])
        assert kinds == [
            ("rl_train", "completed"),
            ("sim_build", "completed"),
            ("vla_train", "completed"),
        ]


def test_scene_bundles_are_listed_and_served_at_their_base_path(tmp_path: Path) -> None:
    with client_for(tmp_path) as client:
        builds = client.get("/api/sim/builds").json()["builds"]
        # The introduction's scene first, then by name.
        assert [build["id"] for build in builds] == [
            "builtin_cartpole",
            "builtin_arm101_fold",
            "builtin_arm101_pick",
        ]
        scenes = client.get("/api/sim/scenes").json()["scenes"]
        assert len(scenes) == 3 and {scene["build_id"] for scene in scenes} == {b["id"] for b in builds}
        assert all(scene["url"] == f"/sim/{scene['build_id']}/" for scene in scenes)
        assert {scene["id"] for scene in scenes} == {"arm101_fold", "arm101_pick", "cartpole"}

        # The bundles themselves, under the base path their manifests are written for.
        manifest = client.get("/sim/builtin_cartpole/manifest.json")
        assert manifest.status_code == 200
        assert manifest.headers["content-type"].startswith("application/json")
        assert "scene.mjz" in manifest.text
        assert client.get("/sim/builtin_cartpole/robooh.json").json()["id"] == "builtin_cartpole"
        missing = client.get("/sim/nowhere/manifest.json")
        assert missing.status_code == 404 and missing.json()["error"] == "not_found"
        assert client.get("/api/sim/endpoints").json() == {"endpoints": []}


# -- what is not built --------------------------------------------------------------------------


def test_what_is_not_built_says_so(tmp_path: Path) -> None:
    with client_for(tmp_path) as client:
        for path in (
            "/api/datasets",
            "/api/evaluations",
            "/api/rua/tools",
            "/api/ros-bridge",
            "/api/wma",
            "/api/remote/train",
            "/api/rua/session",
        ):
            answer = client.get(path)
            assert answer.status_code == 501, path
            said = answer.json()
            assert said["error"] == "not_implemented"
            assert "还没做" in said["reason"] and said["fix"]
        assert client.post("/api/datasets", json={}).status_code == 501
        assert client.delete("/api/datasets/one").status_code == 501
        nowhere = client.get("/api/nowhere")
        assert nowhere.status_code == 404 and nowhere.json()["error"] == "not_found"
        # The framework's own refusals, in the same shape: a path that is one, asked with a method
        # it does not take, and an address no route has.
        wrong = client.put("/api/system/info")
        assert wrong.status_code == 405 and wrong.headers["allow"] == "GET"
        assert wrong.json() == {
            "error": "method_not_allowed",
            "reason": "/api/system/info 不接受 PUT；接受：GET",
        }
        delete = client.delete("/api/jobs")
        assert delete.status_code == 405 and delete.headers["allow"] == "GET, POST"
        # Outside `/api`, where this route does not answer, the framework's own 405 comes through.
        document = client.put("/docs")
        assert document.status_code == 405 and document.headers["allow"] == "GET"
        assert document.json()["reason"] == "/docs 不接受 PUT；接受：GET"
        elsewhere = client.get("/nowhere")
        assert elsewhere.status_code == 404
        assert elsewhere.json() == {"error": "not_found", "reason": "没有这个地址：/nowhere"}


# -- the command line ---------------------------------------------------------------------------


def test_the_command_line_answers_without_serving(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("ROBOOH_LAB__SERVER__DATA_DIR", str(tmp_path / "data"))
    assert main(["jobs"]) == 0
    assert json.loads(capsys.readouterr().out) == []
    with pytest.raises(SystemExit):
        main(["nowhere"])
    assert "invalid choice" in capsys.readouterr().err
