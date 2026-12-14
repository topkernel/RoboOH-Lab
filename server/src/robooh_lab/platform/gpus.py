"""GPU discovery.

Two vendors matter here. NVIDIA cards are read through NVML (or `nvidia-smi` when the Python
binding is absent). AMD cards expose their VRAM through sysfs; no AMD equivalent of nvidia-smi
can be assumed present. The training environment's torch is then merged in, because it has the
better device names and says which devices are integrated GPUs sharing system memory.
"""

from __future__ import annotations

import asyncio
import glob
import os
import re
import shutil
import subprocess
import sys
from dataclasses import asdict, dataclass, field

AMD_PCI_VENDOR = "0x1002"

#: sysfs VRAM at or below this is the carve-out an integrated GPU reserves, not real VRAM.
CARVEOUT_GB = 2.5
#: Two readings of one card's memory are "equal" within this margin.
VRAM_MATCH_GB = 0.15


@dataclass
class GpuInfo:
    vendor: str  # "nvidia" | "amd" | "other"
    name: str
    vram_gb: float | None
    source: str  # "pynvml" | "nvidia-smi" | "sysfs" | "torch"
    index: int = 0
    pci_id: str | None = None
    #: PCI bus address, e.g. "0000:03:00.0", when known.
    pci_addr: str | None = None
    #: An integrated GPU: its "VRAM" is a slice of system RAM, so it must not drive
    #: memory-based recommendations.
    integrated: bool = False
    #: The device index the training environment's torch uses, when torch can see this GPU.
    torch_index: int | None = None
    notes: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return asdict(self)


def _read_sysfs(path: str) -> str | None:
    try:
        with open(path, encoding="ascii", errors="ignore") as handle:
            return handle.read().strip()
    except OSError:
        return None


#: "VGA compatible controller [0300]: " — only display controllers are GPUs.
_DISPLAY_CLASS = re.compile(r"\[03[0-9a-f]{2}\]:\s", re.I)
_PCI_LINE = re.compile(r"^(?P<addr>\S+)\s+(?P<desc>.*?)\s*\[(?P<pci>[0-9a-f]{4}:[0-9a-f]{4})\]", re.I)


def _lspci_names() -> dict[str, str]:
    """PCI device id -> human name for AMD display controllers, when lspci is installed."""
    lspci = shutil.which("lspci")
    if not lspci:
        return {}
    try:
        out = subprocess.run(
            [lspci, "-nn", "-d", f"{AMD_PCI_VENDOR[2:]}:"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        ).stdout
    except (OSError, subprocess.SubprocessError):
        return {}
    names: dict[str, str] = {}
    for line in out.splitlines():
        if not _DISPLAY_CLASS.search(line):
            continue
        match = _PCI_LINE.match(line)
        if not match:
            continue
        model = match.group("desc").split("[AMD/ATI]", 1)[-1].strip()
        names[match.group("pci").lower()] = f"AMD {model}"
    return names


def probe_amd() -> list[GpuInfo]:
    if not sys.platform.startswith("linux"):
        return []
    names = _lspci_names()
    gpus: list[GpuInfo] = []
    for card in sorted(glob.glob("/sys/class/drm/card[0-9]*")):
        device = os.path.join(card, "device")
        if _read_sysfs(os.path.join(device, "vendor")) != AMD_PCI_VENDOR:
            continue
        total = _read_sysfs(os.path.join(device, "mem_info_vram_total"))
        if not total:
            continue
        vram_gb = int(total) / 2**30
        device_id = (_read_sysfs(os.path.join(device, "device")) or "").lower()
        pci_id = f"{AMD_PCI_VENDOR[2:]}:{device_id[2:]}" if device_id.startswith("0x") else None
        # `<card>/device` is a symlink into the PCI tree whose last component is the bus address.
        pci_addr = os.path.basename(os.path.realpath(device)) or None
        name = names.get(pci_id or "", "AMD GPU")
        integrated = vram_gb <= CARVEOUT_GB
        gpu = GpuInfo(
            vendor="amd",
            name=name,
            vram_gb=round(vram_gb, 1),
            source="sysfs",
            index=len(gpus),
            pci_id=pci_id,
            pci_addr=pci_addr,
            integrated=integrated,
        )
        if integrated:
            gpu.notes.append("sysfs 只报告核显预留的一小块内存；它实际使用的是系统内存")
        gpus.append(gpu)
    return gpus


def probe_nvidia() -> list[GpuInfo]:
    return _probe_nvidia_pynvml() or _probe_nvidia_smi()


def _probe_nvidia_pynvml() -> list[GpuInfo]:
    try:
        import pynvml  # optional dependency
    except ImportError:
        return []
    try:
        pynvml.nvmlInit()
        gpus = []
        for index in range(pynvml.nvmlDeviceGetCount()):
            handle = pynvml.nvmlDeviceGetHandleByIndex(index)
            info = pynvml.nvmlDeviceGetMemoryInfo(handle)
            gpus.append(
                GpuInfo(
                    vendor="nvidia",
                    name=pynvml.nvmlDeviceGetName(handle),
                    source="pynvml",
                    vram_gb=round(info.total / 2**30, 1),
                    index=index,
                )
            )
        return gpus
    except Exception:
        return []
    finally:
        try:
            pynvml.nvmlShutdown()
        except Exception:
            pass


def _probe_nvidia_smi() -> list[GpuInfo]:
    smi = shutil.which("nvidia-smi")
    if not smi:
        return []
    try:
        out = subprocess.run(
            [smi, "--query-gpu=index,name,memory.total", "--format=csv,noheader,nounits"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        ).stdout
    except (OSError, subprocess.SubprocessError):
        return []
    gpus = []
    for line in out.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) < 3 or not parts[2].replace(".", "", 1).isdigit():
            continue
        gpus.append(
            GpuInfo(
                vendor="nvidia",
                name=parts[1],
                source="nvidia-smi",
                vram_gb=round(int(float(parts[2])) / 1024, 1),
                index=int(parts[0]),
            )
        )
    return gpus


def probe_gpus() -> list[GpuInfo]:
    """All GPUs found by vendor-specific means (synchronous; cheap)."""
    return [*probe_nvidia(), *probe_amd()]


async def probe_gpus_async() -> list[GpuInfo]:
    return await asyncio.to_thread(probe_gpus)


def _vram(value: float | None) -> float | None:
    return round(value, 1) if value is not None else None


def apply_torch_names(gpus: list[GpuInfo], torch_devices: list[dict]) -> list[GpuInfo]:
    """Merge the training environment's view of the GPUs into the vendor probes.

    torch has the better names and says which devices are integrated, but position is not a
    reliable key: torch and sysfs may enumerate cards in different orders, and torch lists an
    integrated GPU with a slice of system RAM where sysfs reports only its small carve-out. So
    cards are paired by PCI address when torch reports one, otherwise by equal memory, and only
    then, as a last resort, leftover to leftover. The result is ordered by torch's device index,
    because that is the numbering training flags such as `--gpu-ids` refer to.
    """
    vendor_gpus = [GpuInfo(**vars(gpu)) for gpu in gpus]
    used_vendor: set[int] = set()
    matched: list[tuple[int | None, GpuInfo]] = []  # (torch index, gpu)

    def pair(torch_index: int, device: dict, vendor_index: int) -> None:
        used_vendor.add(vendor_index)
        base = vendor_gpus[vendor_index]
        integrated = bool(device.get("integrated")) or base.integrated
        matched.append(
            (
                torch_index,
                GpuInfo(
                    vendor=base.vendor,
                    name=device.get("name") or base.name,
                    vram_gb=_vram(device.get("vram_gb")) or base.vram_gb,
                    source="torch",
                    pci_id=base.pci_id,
                    pci_addr=base.pci_addr or device.get("pci_addr"),
                    integrated=integrated,
                    torch_index=torch_index,
                    notes=list(base.notes),
                ),
            )
        )

    # 1. PCI address, where both sides know it.
    for t_index, device in enumerate(torch_devices):
        addr = (device.get("pci_addr") or "").lower()
        if not addr:
            continue
        for v_index, gpu in enumerate(vendor_gpus):
            if v_index not in used_vendor and gpu.pci_addr and gpu.pci_addr.lower() == addr:
                pair(t_index, device, v_index)
                break

    # 2. Equal memory: a discrete card reads the same through both probes.
    for t_index, device in enumerate(torch_devices):
        if any(t == t_index for t, _ in matched):
            continue
        size = _vram(device.get("vram_gb"))
        if size is None:
            continue
        for v_index, gpu in enumerate(vendor_gpus):
            if v_index in used_vendor or gpu.vram_gb is None:
                continue
            if abs(gpu.vram_gb - size) <= VRAM_MATCH_GB:
                pair(t_index, device, v_index)
                break

    # 3. Leftover to leftover, only when the counts agree.
    left_torch = [i for i in range(len(torch_devices)) if not any(t == i for t, _ in matched)]
    left_vendor = [i for i in range(len(vendor_gpus)) if i not in used_vendor]
    if len(left_torch) == len(left_vendor):
        for t_index, v_index in zip(left_torch, left_vendor, strict=True):
            pair(t_index, torch_devices[t_index], v_index)
    else:
        for t_index in left_torch:
            device = torch_devices[t_index]
            name = device.get("name") or "GPU"
            vendor = "nvidia" if ("nvidia" in name.lower() or "rtx" in name.lower()) else "amd"
            matched.append(
                (
                    t_index,
                    GpuInfo(
                        vendor=vendor,
                        name=name,
                        vram_gb=_vram(device.get("vram_gb")),
                        source="torch",
                        integrated=bool(device.get("integrated")),
                        torch_index=t_index,
                    ),
                )
            )

    # Whatever the vendor probes found and torch cannot see goes last.
    for v_index, gpu in enumerate(vendor_gpus):
        if v_index not in used_vendor:
            copy = GpuInfo(**vars(gpu))
            copy.notes.append("训练环境（torch）看不到这块 GPU")
            matched.append((None, copy))

    matched.sort(key=lambda item: (item[0] is None, item[0] if item[0] is not None else 0))
    result = []
    for new_index, (_, gpu) in enumerate(matched):
        gpu.index = new_index
        result.append(gpu)
    return result


def primary_gpu(gpus: list[GpuInfo]) -> GpuInfo | None:
    """The discrete card recommendations are based on: the first one torch sees that is not integrated."""
    for gpu in gpus:
        if not gpu.integrated:
            return gpu
    return gpus[0] if gpus else None
