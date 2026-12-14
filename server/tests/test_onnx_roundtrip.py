"""The hand-written ONNX must be accepted by real consumers, not just by its own reader.

`onnx` and `onnxruntime` are not dependencies of the backend; the round-trip part runs only where
they are importable, for example:

    PYTHONPATH=src uv run --no-project --with onnx --with onnxruntime --with pytest \\
        -- python -m pytest tests/test_onnx_roundtrip.py
"""

import math

import pytest

from robooh_lab.sim import builtin
from robooh_lab.sim.onnx import decode_shape, linear_tanh_model


def expected_action(policy_id: str, obs: list[float]) -> float:
    """The policy on paper: `tanh(W . obs)`, written out by what each weight stands for."""
    pos, angle, vel, ang_vel, push, target = obs
    k = builtin.CARTPOLE_POSITION_GAIN
    bias = {
        "balance": k * (pos - target) + 5.615302 * angle + 0.580738 * vel + 1.315761 * ang_vel + push,
        "manual": push + builtin.CARTPOLE_MANUAL_PULL * (target - pos),
        "none": 0.0,
    }[policy_id]
    return math.tanh(bias)


OBSERVATIONS = [
    # pos,   angle,  vel,   ang_vel, push,  target
    [0.1, 0.2, -0.3, 0.4, 0.5, 0.0],
    [0.0, 0.0, 0.0, 0.0, -1.0, 0.0],
    [0.4, -0.1, 0.2, 0.3, 0.0, 0.6],
    [50.0, 0.0, 0.0, 0.0, 0.0, 0.0],
]


def test_shapes_are_written_as_batch_one_vectors():
    model = linear_tanh_model(
        input_name="actor", output_name="action", weights=[[1.0, 2.0], [3.0, 4.0], [5.0, 6.0]]
    )
    assert decode_shape(model) == ([1, 3], [1, 2])


def test_every_declared_policy_has_a_model_with_the_contract_shape():
    policies = builtin.cartpole_policies()
    assert set(policies) == {policy_id for policy_id, _, _ in builtin.CARTPOLE_POLICY_IDS}
    for model in policies.values():
        assert decode_shape(model) == ([1, builtin.CARTPOLE_CONTRACT["obs_dim"]], [1, 1])


def _runtime():
    """(onnx, onnxruntime, numpy), or skip. numpy is imported here because onnxruntime needs it."""
    onnx = pytest.importorskip("onnx")
    onnxruntime = pytest.importorskip("onnxruntime")
    return onnx, onnxruntime, pytest.importorskip("numpy")


@pytest.mark.parametrize("policy_id", [policy_id for policy_id, _, _ in builtin.CARTPOLE_POLICY_IDS])
def test_real_runtimes_evaluate_the_declared_formula(policy_id):
    onnx, onnxruntime, np = _runtime()
    model = onnx.load_from_string(builtin.cartpole_policies()[policy_id])
    onnx.checker.check_model(model, full_check=True)

    session = onnxruntime.InferenceSession(model.SerializeToString(), providers=["CPUExecutionProvider"])
    assert [i.name for i in session.get_inputs()] == ["actor"]
    assert [o.name for o in session.get_outputs()] == ["action"]

    for obs in OBSERVATIONS:
        actual = session.run(None, {"actor": np.array([obs], dtype=np.float32)})[0]
        assert actual.shape == (1, 1)
        assert actual[0][0] == pytest.approx(expected_action(policy_id, obs), abs=1e-6)


def test_output_can_never_exceed_the_force_scale():
    """Without the squash a far-off cart would demand an unbounded force; tanh caps it at ±1."""
    onnx, onnxruntime, np = _runtime()
    model = onnx.load_from_string(builtin.cartpole_policies()["balance"])
    session = onnxruntime.InferenceSession(model.SerializeToString(), providers=["CPUExecutionProvider"])
    for cart_pos in (1.0, 100.0, 1e6):
        obs = np.array([[cart_pos, 0.0, 0.0, 0.0, 0.0, 0.0]], dtype=np.float32)
        assert -1.0 <= float(session.run(None, {"actor": obs})[0][0][0]) <= 1.0


def test_the_controller_regulates_to_its_target():
    """The target weight is the exact negation of the position weight, so the pair acts on
    (position - target): at rest on the target it asks for no force, and sliding the cart and
    the target together changes nothing. (Which way the cart first moves towards a new target
    is the non-minimum-phase business of an inverted pendulum; the closed loop was checked in
    MuJoCo, see the module docstring.)"""
    assert builtin.CARTPOLE_WEIGHTS[5] == -builtin.CARTPOLE_WEIGHTS[0]
    # The manual policy looks at the position alone, and the other way round: it pulls towards
    # the target, where the balancing one first pushes away from it to lean the pole.
    assert builtin.CARTPOLE_MANUAL_WEIGHTS[5] == -builtin.CARTPOLE_MANUAL_WEIGHTS[0]
    assert [w != 0.0 for w in builtin.CARTPOLE_MANUAL_WEIGHTS] == [True, False, False, False, True, True]
    assert expected_action("balance", [0.7, 0.0, 0.0, 0.0, 0.0, 0.7]) == pytest.approx(0.0, abs=1e-7)
    for shift in (-1.0, 0.25, 0.9):
        for obs in OBSERVATIONS:
            pos, angle, vel, ang_vel, push, target = obs
            moved = [pos + shift, angle, vel, ang_vel, push, target + shift]
            assert expected_action("balance", moved) == pytest.approx(
                expected_action("balance", obs), abs=1e-6
            )


def test_metadata_agrees_with_the_models():
    """`robooh.json` describes what the bundle ships, or the benches would offer what does not exist."""
    build, document, policies = builtin.cartpole_build()
    scene = build.scenes[0]
    manifest_scene = document["projects"][0]["scenes"][0]
    declared = {p.id for p in scene.policies}
    assert declared == set(policies) == {p["id"] for p in manifest_scene["policies"]}
    roles = {p.id: p.role for p in scene.policies}
    assert roles[scene.default_policy] == "policy" and roles[scene.manual_policy] == "manual"
    assert roles["none"] == "none"

    # Only a driven joint may be a policy joint (the engine needs an actuator behind each),
    # and an action term's patterns are matched against exactly those; the observation term
    # reads the joints it names. Either listing slipping costs the policy its effect silently.
    first_policy = manifest_scene["policies"][0]
    mdp = manifest_scene["mdps"][0]
    assert first_policy["policy_joint_names"] == builtin.CARTPOLE_ACTUATED_JOINTS
    assert mdp["actions"]["push"]["actuator_names"] == builtin.CARTPOLE_ACTUATED_JOINTS
    assert mdp["observations"]["actor"][0]["joints"] == builtin.CARTPOLE_OBSERVED_JOINTS
    assert len(first_policy["default_joint_pos"]) == len(builtin.CARTPOLE_ACTUATED_JOINTS)
    for policy in manifest_scene["policies"]:
        assert policy["policy_joint_names"] == first_policy["policy_joint_names"]
        assert policy["policy_num_actions"] == len(builtin.CARTPOLE_ACTUATED_JOINTS)

    # The observation is the observed joints' state (position and velocity each) followed by
    # the drive command's inputs.
    n_joint_values = 2 * len(builtin.CARTPOLE_OBSERVED_JOINTS)
    n_commands = len(builtin.CARTPOLE_COMMAND_INPUTS)
    assert (
        builtin.CARTPOLE_CONTRACT["obs_dim"] == n_joint_values + n_commands == len(builtin.CARTPOLE_WEIGHTS)
    )
    assert len(builtin.CARTPOLE_OBS) == len(builtin.CARTPOLE_WEIGHTS)
    assert scene.record["obs_names"] == builtin.CARTPOLE_OBS[:n_joint_values]
    assert scene.record["action_names"] == builtin.CARTPOLE_OBS[n_joint_values:]
    for binding in scene.controls:
        group, _, name = binding.command.partition(":")
        assert group == scene.record["command_group"]
        assert name in {command["name"] for command in builtin.CARTPOLE_COMMAND_INPUTS}
