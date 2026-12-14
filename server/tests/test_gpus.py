"""GPU discovery: pairing vendor probes with the training environment's view of the cards."""

from __future__ import annotations

from robooh_lab.platform.gpus import (
    GpuInfo,
    apply_torch_names,
    primary_gpu,
    probe_amd,
    probe_gpus,
)

IGPU = GpuInfo("amd", "AMD Radeon Graphics", 2.0, "sysfs", 0, "1002:13c0", "0000:75:00.0", True)
DGPU = GpuInfo("amd", "AMD Navi 31 [Radeon RX 7900 XT]", 20.0, "sysfs", 1, "1002:744c", "0000:03:00.0")


def test_amd_cards_pair_by_memory_when_torch_reports_no_pci_address() -> None:
    # What this ROCm build of torch reports: no PCI address, the integrated GPU sized from system RAM.
    torch = [
        {"name": "AMD Radeon RX 7900 XT", "vram_gb": 20.0, "pci_addr": None, "integrated": False},
        {"name": "AMD Radeon Graphics", "vram_gb": 29.6, "pci_addr": None, "integrated": True},
    ]
    merged = apply_torch_names([IGPU, DGPU], torch)
    assert [(g.name, g.vram_gb, g.pci_id, g.integrated, g.torch_index) for g in merged] == [
        ("AMD Radeon RX 7900 XT", 20.0, "1002:744c", False, 0),
        ("AMD Radeon Graphics", 29.6, "1002:13c0", True, 1),
    ]
    # The integrated GPU's 29.6 GB of shared RAM must not win the "primary" pick over the 20 GB card.
    assert primary_gpu(merged).name == "AMD Radeon RX 7900 XT"


def test_cards_pair_by_pci_address_even_when_the_orders_differ() -> None:
    torch = [
        {"name": "iGPU", "vram_gb": 29.6, "pci_addr": "0000:75:00.0", "integrated": True},
        {"name": "dGPU", "vram_gb": 20.0, "pci_addr": "0000:03:00.0", "integrated": False},
    ]
    merged = apply_torch_names([DGPU, IGPU], torch)
    assert [(g.name, g.pci_id, g.torch_index) for g in merged] == [
        ("iGPU", "1002:13c0", 0),
        ("dGPU", "1002:744c", 1),
    ]


def test_nvidia_cards_pair_positionally_when_sizes_match() -> None:
    nvml = [
        GpuInfo("nvidia", "NVIDIA GeForce RTX 3090", 24.0, "pynvml", 0),
        GpuInfo("nvidia", "NVIDIA GeForce RTX 4090", 24.0, "pynvml", 1),
    ]
    torch = [
        {"name": "NVIDIA GeForce RTX 4090", "vram_gb": 23.7},
        {"name": "NVIDIA GeForce RTX 3090", "vram_gb": 23.7},
    ]
    merged = apply_torch_names(nvml, torch)
    assert [g.torch_index for g in merged] == [0, 1]
    assert all(g.source == "torch" for g in merged)


def test_devices_torch_sees_but_the_vendor_probes_missed_are_kept() -> None:
    torch = [{"name": "NVIDIA RTX 5090", "vram_gb": 31.8, "integrated": False}]
    merged = apply_torch_names([], torch)
    assert len(merged) == 1 and merged[0].vendor == "nvidia" and merged[0].torch_index == 0


def test_vendor_cards_torch_cannot_see_are_kept_last() -> None:
    merged = apply_torch_names([DGPU], [])
    assert len(merged) == 1 and merged[0].torch_index is None
    assert any("看不到" in note for note in merged[0].notes)


def test_no_gpus() -> None:
    assert apply_torch_names([], []) == []
    assert primary_gpu([]) is None


def test_gpu_as_dict_round_trips(tmp_path, monkeypatch) -> None:
    # sysfs is faked: one integrated AMD card (tiny carve-out) and one discrete one.
    for name, device_id, total in (("card0", "0x13c0", 2**31), ("card1", "0x744c", 21458059264)):
        device = tmp_path / name / "device"
        device.mkdir(parents=True)
        (device / "vendor").write_text("0x1002\n")
        (device / "device").write_text(device_id + "\n")
        (device / "mem_info_vram_total").write_text(f"{total}\n")
    import glob
    import os

    monkeypatch.setattr(glob, "glob", lambda _pattern: [str(tmp_path / "card0"), str(tmp_path / "card1")])
    monkeypatch.setattr("robooh_lab.platform.gpus._lspci_names", lambda: {})
    monkeypatch.setattr(os.path, "realpath", lambda p: p)
    found = probe_amd()
    assert [(g.integrated, g.vram_gb) for g in found] == [(True, 2.0), (False, 20.0)]
    assert found[0].as_dict()["integrated"] is True
    assert [g.integrated for g in probe_gpus() if g.vendor == "amd"] == [True, False]
