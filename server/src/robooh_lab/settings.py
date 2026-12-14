"""Platform settings.

Sources, highest priority first: environment variables (`ROBOOH_LAB__<section>__<key>`),
a TOML file (`ROBOOH_LAB_CONFIG`, else `<repo>/robooh.toml` when present), defaults.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field, model_validator
from pydantic_settings import (
    BaseSettings,
    PydanticBaseSettingsSource,
    SettingsConfigDict,
    TomlConfigSettingsSource,
)


def find_repo_root() -> Path:
    """Locate the repository root (the dir holding docs/DESIGN.md and server/pyproject.toml)."""
    override = os.environ.get("ROBOOH_LAB_REPO_ROOT")
    if override:
        return Path(override).expanduser().resolve()
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / "docs" / "DESIGN.md").is_file() and (parent / "server" / "pyproject.toml").is_file():
            return parent
    # Installed outside the repo layout: fall back to the conventional relative location.
    return here.parents[3]


REPO_ROOT = find_repo_root()
IS_WINDOWS = sys.platform.startswith("win")
IS_LINUX = sys.platform.startswith("linux")


class ToolchainSettings(BaseModel):
    """How to reach one external toolchain. `disabled` reports it as unavailable by choice."""

    kind: Literal["conda", "uv", "system", "disabled"] = "disabled"
    #: conda environment name (kind="conda").
    name: str | None = None
    #: uv project directory containing pyproject.toml (kind="uv").
    project: Path | None = None
    #: Override the auto-discovered conda installation root.
    conda_root: Path | None = None
    #: Optional python pin for uv.
    python: str | None = None
    #: Extra environment variables merged into every launched process.
    env: dict[str, str] = Field(default_factory=dict)

    @model_validator(mode="after")
    def _check_kind_requirements(self) -> ToolchainSettings:
        if self.kind == "conda" and not self.name:
            raise ValueError("toolchain kind 'conda' requires `name` (the environment name)")
        if self.kind == "uv" and self.project is None:
            raise ValueError("toolchain kind 'uv' requires `project` (path to the uv project)")
        return self


class TopicMapEntry(BaseModel):
    """One ROS -> simulation binding: a field of an incoming message drives one command input."""

    topic: str
    msg_type: str
    #: Dotted path into the message, e.g. "linear.x".
    field: str
    #: mjswan command input id, e.g. "velocity:lin_vel_x".
    command: str
    scale: float = 1.0


class RosBridgeSettings(BaseModel):
    port: int = Field(default=9090, ge=1, le=65535)
    #: rosbridge bind address; "" means all interfaces.
    address: str = ""
    #: Host advertised to the browser in `ws_url`.
    host: str = "localhost"
    launch_package: str = "rosbridge_server"
    launch_file: str = "rosbridge_websocket_launch.xml"
    #: Set ROS_LOCALHOST_ONLY=1 so the bridge is not reachable from the LAN by accident.
    localhost_only: bool = True
    startup_timeout_s: float = 40.0
    topic_map: list[TopicMapEntry] = Field(
        default_factory=lambda: [
            TopicMapEntry(
                topic="/cmd_vel",
                msg_type="geometry_msgs/msg/Twist",
                field="linear.x",
                command="velocity:lin_vel_x",
            ),
            TopicMapEntry(
                topic="/cmd_vel",
                msg_type="geometry_msgs/msg/Twist",
                field="linear.y",
                command="velocity:lin_vel_y",
            ),
            TopicMapEntry(
                topic="/cmd_vel",
                msg_type="geometry_msgs/msg/Twist",
                field="angular.z",
                command="velocity:ang_vel_z",
            ),
        ]
    )


class RuaSettings(BaseModel):
    max_turns: int = Field(default=12, ge=1, le=100)
    #: Consecutive decisions without a usable tool call before the session fails.
    max_empty_decisions: int = Field(default=2, ge=1)
    tool_timeout_s: float = Field(default=60.0, gt=0)
    llm_timeout_s: float = Field(default=180.0, gt=0)
    #: Only loopback LLM endpoints are accepted unless this is true.
    allow_remote_llm: bool = False
    default_llm_endpoint: str = "http://127.0.0.1:11434/v1"
    ollama_base_url: str = "http://127.0.0.1:11434"
    temperature: float = 0.0


class TrainingSettings(BaseModel):
    max_concurrent_gpu_jobs: int = Field(default=1, ge=1)
    #: Mirrors such as https://hf-mirror.com; huggingface.co is unreachable from some networks.
    hf_endpoint: str | None = None
    hf_hub_offline: bool = False
    #: Seconds without output before a (non-fatal) stall warning is emitted.
    stall_warn_s: float = Field(default=600.0, gt=0)
    #: Seconds to wait for SIGTERM before SIGKILL on cancel.
    cancel_grace_s: float = Field(default=10.0, gt=0)


class WmaSettings(BaseModel):
    endpoint_url: str | None = None
    ack_required: bool = True


class ServerSettings(BaseModel):
    host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)
    data_dir: Path | None = None
    web_dist: Path | None = None
    assets_dir: Path | None = None


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="ROBOOH_LAB__",
        env_nested_delimiter="__",
        extra="ignore",
    )

    server: ServerSettings = ServerSettings()
    toolchains: dict[str, ToolchainSettings] = Field(default_factory=dict)
    ros_bridge: RosBridgeSettings = RosBridgeSettings()
    rua: RuaSettings = RuaSettings()
    training: TrainingSettings = TrainingSettings()
    wma: WmaSettings = WmaSettings()

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        sources: list[PydanticBaseSettingsSource] = [init_settings, env_settings]
        path = cls._config_file()
        if path is not None:
            sources.append(TomlConfigSettingsSource(settings_cls, toml_file=path))
        return tuple(sources)

    @staticmethod
    def _config_file() -> Path | None:
        explicit = os.environ.get("ROBOOH_LAB_CONFIG")
        if explicit:
            return Path(explicit).expanduser().resolve()
        default = REPO_ROOT / "robooh.toml"
        return default if default.is_file() else None

    @property
    def data_dir(self) -> Path:
        raw = self.server.data_dir or REPO_ROOT / "data"
        return raw.expanduser().resolve() if raw.is_absolute() else (REPO_ROOT / raw).resolve()

    @property
    def web_dist(self) -> Path:
        raw = self.server.web_dist or REPO_ROOT / "web" / "dist"
        return raw.expanduser().resolve() if raw.is_absolute() else (REPO_ROOT / raw).resolve()

    @property
    def assets_dir(self) -> Path:
        raw = self.server.assets_dir or REPO_ROOT / "assets"
        return raw.expanduser().resolve() if raw.is_absolute() else (REPO_ROOT / raw).resolve()

    def toolchain(self, name: str) -> ToolchainSettings:
        return self.toolchains.get(name, ToolchainSettings())
