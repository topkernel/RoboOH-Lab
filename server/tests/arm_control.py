"""The Sim Host's `robooh_ik` control law, in Python, for rehearsing the arm scenes with MuJoCo.

The front end runs this same law in the browser; the backend's tests run it here against the
scenes it composes, which is how a scene's choreography is known to work before it is written
for the browser a second time.
"""

from __future__ import annotations

import math
from typing import Any

import pytest

from robooh_lab.sim import so101

#: The most a direction error counts for, in radians, as in the browser's `robooh_ik`.
TURN_CAP = 0.3

#: Real MuJoCo and NumPy once a rehearsal has asked for them; the helper below uses them.
mujoco: Any = None
np: Any = None


def needs_mujoco() -> tuple[Any, Any]:
    """Real MuJoCo and NumPy for the asking test, or skip it: only the rehearsals need them.

    Sets this module's names, which the controller reads, and returns the two modules."""
    global mujoco, np
    mujoco = pytest.importorskip("mujoco", reason="the rehearsals need real MuJoCo")
    np = pytest.importorskip("numpy")
    return mujoco, np


class ArmController:
    """What the Sim Host's `robooh_ik` term does each control step, for one arm."""

    def __init__(self, model, data, arm: so101.Arm, grasp: dict) -> None:
        self.m, self.d, self.arm = model, data, arm
        self.qadr = np.array([model.jnt_qposadr[model.joint(j).id] for j in arm.joints])
        self.dadr = np.array([model.jnt_dofadr[model.joint(j).id] for j in arm.joints])
        self.lo, self.hi = np.array([model.jnt_range[model.joint(j).id] for j in arm.joints]).T
        self.site = model.site(arm.site).id
        self.act = [model.actuator(j).id for j in arm.joints]
        self.gact = model.actuator(arm.gripper_joint).id
        self.gq = model.jnt_qposadr[model.joint(arm.gripper_joint).id]
        self.gbody = model.body(arm.body).id
        self.base = model.body(arm.base).id
        self.scratch = mujoco.MjData(model)
        self.jp, self.jr = np.zeros((3, model.nv)), np.zeros((3, model.nv))
        self.grasp = grasp
        self.equalities = {held: model.equality(so101.grasp_name(arm.body, held)).id for held in grasp}
        self.holding: str | None = None
        self.q = data.qpos[self.qadr].copy()
        self.pos, self.axis = self.fk(self.q)
        self.goal_pos, self.goal_axis = self.pos.copy(), self.axis.copy()
        self.opening = so101.GRIPPER_HOME

    def fk(self, q):
        self.scratch.qpos[self.qadr] = q
        mujoco.mj_kinematics(self.m, self.scratch)
        mujoco.mj_comPos(self.m, self.scratch)
        return self.scratch.site_xpos[self.site].copy(), self.scratch.site_xmat[self.site].reshape(3, 3)[
            :, 0
        ].copy()

    def aim(self, local, pitch_deg: float) -> None:
        """Target the pinch at `local`, in the arm's own base frame, the tool pitched so.

        The tool tilts in the vertical plane through the base and the goal, as in the browser:
        a wrist that only flexes falls centimetres short of whatever is off its axis if kept
        tilting one fixed way.
        """
        rotation = self.d.xmat[self.base].reshape(3, 3)
        self.goal_pos = self.d.xpos[self.base] + rotation @ np.asarray(local, float)
        pitch = math.radians(pitch_deg)
        bearing = math.atan2(local[1], local[0])
        self.goal_axis = rotation @ np.array(
            [math.cos(pitch) * math.cos(bearing), math.cos(pitch) * math.sin(bearing), -math.sin(pitch)]
        )

    def step(self, dt: float, iterations: int = 4) -> None:
        move = so101.IK_SPEED * dt
        delta = self.goal_pos - self.pos
        if np.linalg.norm(delta) > move:
            delta *= move / np.linalg.norm(delta)
        self.pos = self.pos + delta
        turn = math.acos(float(np.clip(self.axis @ self.goal_axis, -1.0, 1.0)))
        if turn > 1e-9:
            share = min(1.0, math.radians(90) * dt / turn)
            around = np.cross(self.axis, self.goal_axis)
            around /= np.linalg.norm(around)
            angle = turn * share
            self.axis = (
                self.axis * math.cos(angle)
                + np.cross(around, self.axis) * math.sin(angle)
                + around * (around @ self.axis) * (1 - math.cos(angle))
            )
            self.axis /= np.linalg.norm(self.axis)
        for _ in range(iterations):
            p, a = self.fk(self.q)
            mujoco.mj_jacSite(self.m, self.scratch, self.jp, self.jr, self.site)
            J = np.vstack([self.jp[:, self.dadr], 0.25 * self.jr[:, self.dadr]])
            # A direction error counts for at most TURN_CAP, so that a tilt the arm cannot have
            # where the hand was put does not pull the hand off that place.
            across = np.cross(a, self.goal_axis)
            size = float(np.linalg.norm(across))
            if size > TURN_CAP:
                across = across * (TURN_CAP / size)
            err = np.concatenate([self.pos - p, 0.25 * across])
            JJt = J @ J.T + 0.03**2 * np.eye(6)
            dq = J.T @ np.linalg.solve(JJt, err)
            # Centre the joints in their ranges, in the null space of the reach.
            Jpinv = J.T @ np.linalg.inv(JJt)
            dq += (np.eye(5) - Jpinv @ J) @ (0.3 * ((self.lo + self.hi) / 2 - self.q) / (self.hi - self.lo))
            self.q = np.clip(self.q + np.clip(dq, -0.25, 0.25), self.lo, self.hi)
        self.d.ctrl[self.act] = self.q
        self.d.ctrl[self.gact] = so101.GRIPPER_CLOSED + self.opening * so101.GRIPPER_SPAN
        self.manage_grasp()

    def manage_grasp(self) -> None:
        jaw = self.d.qpos[self.gq]
        pinch = self.d.site_xpos[self.site]
        if self.holding is None and jaw < 0.2:
            for held, spec in self.grasp.items():
                body = self.m.body(held).id
                point = self.d.xpos[body] + self.d.xmat[body].reshape(3, 3) @ np.asarray(spec["point"], float)
                if np.linalg.norm(point - pinch) >= spec["radius"]:
                    continue
                eid = self.equalities[held]
                Rg = self.d.xmat[self.gbody].reshape(3, 3)
                if spec["kind"] == "weld":
                    # the object's pose, as it lies this instant, in the jaws' frame
                    quat = np.zeros(4)
                    mujoco.mju_mat2Quat(quat, (Rg.T @ self.d.xmat[body].reshape(3, 3)).reshape(9))
                    self.m.eq_data[eid, 0:3] = 0
                    self.m.eq_data[eid, 3:6] = Rg.T @ (self.d.xpos[body] - self.d.xpos[self.gbody])
                    self.m.eq_data[eid, 6:10] = quat
                else:
                    # one point in the jaws held to one point of the cloth
                    self.m.eq_data[eid, 0:3] = self.m.site_pos[self.site]
                    self.m.eq_data[eid, 3:6] = np.asarray(spec["point"], float)
                self.d.eq_active[eid] = 1
                self.holding = held
                break
        elif self.holding is not None and jaw > 0.9:
            self.d.eq_active[self.equalities[self.holding]] = 0
            self.holding = None


def load(source):
    """A MuJoCo model from a scene bundle's builder, or from MJCF text."""
    xml = source if isinstance(source, str) else source().mjz["scene.xml"]
    return mujoco.MjModel.from_xml_string(xml)


def start_home(model, data, *arms: so101.Arm) -> None:
    for arm in arms:
        data.qpos[[model.jnt_qposadr[model.joint(j).id] for j in arm.joints]] = so101.HOME_JOINTS
    mujoco.mj_forward(model, data)
