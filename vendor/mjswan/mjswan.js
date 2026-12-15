import { $a as e, $n as t, A as n, Cr as r, D as i, Fi as a, Ga as o, H as s, Hi as c, Jt as l, Kn as u, L as d, Li as f, Oi as p, Pa as m, Pt as h, Q as g, Qn as _, Rn as v, Rr as y, T as b, Tn as x, Tr as S, Ua as C, Ui as ee, V as te, Wa as w, Wt as T, X as ne, Y as re, Yn as ie, Zn as ae, _a as E, at as D, cr as oe, ea as O, er as se, k as ce, ki as le, ln as k, na as ue, nn as de, no as fe, or as pe, rn as me, sr as he, ta as ge, tn as _e, vr as ve, wa as ye, wr as be, wt as xe } from "./assets/three.core-BuQsgnDA.js";
import { a as Se, i as Ce, o as we, r as Te } from "./assets/three.module-T74_0wqC.js";
import { t as Ee } from "./assets/GLTFLoader-Bde3uS77.js";
import { C as De, D as Oe, E as A, O as ke, S as Ae, T as j, _ as je, a as Me, c as Ne, d as Pe, f as Fe, g as Ie, h as Le, i as Re, l as ze, m as Be, n as Ve, o as He, p as Ue, r as We, s as Ge, u as Ke, v as qe, w as Je, x as Ye, y as Xe } from "./assets/grounding-BV20Os55.js";
//#region node_modules/three/examples/jsm/controls/OrbitControls.js
var Ze = { type: "change" }, Qe = { type: "start" }, $e = { type: "end" }, et = new p(), tt = new be(), nt = Math.cos(70 * ie.DEG2RAD), M = new w(), N = 2 * Math.PI, P = {
	NONE: -1,
	ROTATE: 0,
	DOLLY: 1,
	PAN: 2,
	TOUCH_ROTATE: 3,
	TOUCH_PAN: 4,
	TOUCH_DOLLY_PAN: 5,
	TOUCH_DOLLY_ROTATE: 6
}, rt = 1e-6, it = class extends ne {
	constructor(e, t = null) {
		super(e, t), this.state = P.NONE, this.target = new w(), this.cursor = new w(), this.minDistance = 0, this.maxDistance = Infinity, this.minZoom = 0, this.maxZoom = Infinity, this.minTargetRadius = 0, this.maxTargetRadius = Infinity, this.minPolarAngle = 0, this.maxPolarAngle = Math.PI, this.minAzimuthAngle = -Infinity, this.maxAzimuthAngle = Infinity, this.enableDamping = !1, this.dampingFactor = .05, this.enableZoom = !0, this.zoomSpeed = 1, this.enableRotate = !0, this.rotateSpeed = 1, this.keyRotateSpeed = 1, this.enablePan = !0, this.panSpeed = 1, this.screenSpacePanning = !0, this.keyPanSpeed = 7, this.zoomToCursor = !1, this.autoRotate = !1, this.autoRotateSpeed = 2, this.keys = {
			LEFT: "ArrowLeft",
			UP: "ArrowUp",
			RIGHT: "ArrowRight",
			BOTTOM: "ArrowDown"
		}, this.mouseButtons = {
			LEFT: u.ROTATE,
			MIDDLE: u.DOLLY,
			RIGHT: u.PAN
		}, this.touches = {
			ONE: E.ROTATE,
			TWO: E.DOLLY_PAN
		}, this.target0 = this.target.clone(), this.position0 = this.object.position.clone(), this.zoom0 = this.object.zoom, this._domElementKeyEvents = null, this._lastPosition = new w(), this._lastQuaternion = new y(), this._lastTargetPosition = new w(), this._quat = new y().setFromUnitVectors(e.up, new w(0, 1, 0)), this._quatInverse = this._quat.clone().invert(), this._spherical = new ue(), this._sphericalDelta = new ue(), this._scale = 1, this._panOffset = new w(), this._rotateStart = new C(), this._rotateEnd = new C(), this._rotateDelta = new C(), this._panStart = new C(), this._panEnd = new C(), this._panDelta = new C(), this._dollyStart = new C(), this._dollyEnd = new C(), this._dollyDelta = new C(), this._dollyDirection = new w(), this._mouse = new C(), this._performCursorZoom = !1, this._pointers = [], this._pointerPositions = {}, this._controlActive = !1, this._onPointerMove = ot.bind(this), this._onPointerDown = at.bind(this), this._onPointerUp = st.bind(this), this._onContextMenu = mt.bind(this), this._onMouseWheel = ut.bind(this), this._onKeyDown = dt.bind(this), this._onTouchStart = ft.bind(this), this._onTouchMove = pt.bind(this), this._onMouseDown = ct.bind(this), this._onMouseMove = lt.bind(this), this._interceptControlDown = ht.bind(this), this._interceptControlUp = gt.bind(this), this.domElement !== null && this.connect(this.domElement), this.update();
	}
	connect(e) {
		super.connect(e), this.domElement.addEventListener("pointerdown", this._onPointerDown), this.domElement.addEventListener("pointercancel", this._onPointerUp), this.domElement.addEventListener("contextmenu", this._onContextMenu), this.domElement.addEventListener("wheel", this._onMouseWheel, { passive: !1 }), this.domElement.getRootNode().addEventListener("keydown", this._interceptControlDown, {
			passive: !0,
			capture: !0
		}), this.domElement.style.touchAction = "none";
	}
	disconnect() {
		this.domElement.removeEventListener("pointerdown", this._onPointerDown), this.domElement.removeEventListener("pointermove", this._onPointerMove), this.domElement.removeEventListener("pointerup", this._onPointerUp), this.domElement.removeEventListener("pointercancel", this._onPointerUp), this.domElement.removeEventListener("wheel", this._onMouseWheel), this.domElement.removeEventListener("contextmenu", this._onContextMenu), this.stopListenToKeyEvents(), this.domElement.getRootNode().removeEventListener("keydown", this._interceptControlDown, { capture: !0 }), this.domElement.style.touchAction = "auto";
	}
	dispose() {
		this.disconnect();
	}
	getPolarAngle() {
		return this._spherical.phi;
	}
	getAzimuthalAngle() {
		return this._spherical.theta;
	}
	getDistance() {
		return this.object.position.distanceTo(this.target);
	}
	listenToKeyEvents(e) {
		e.addEventListener("keydown", this._onKeyDown), this._domElementKeyEvents = e;
	}
	stopListenToKeyEvents() {
		this._domElementKeyEvents !== null && (this._domElementKeyEvents.removeEventListener("keydown", this._onKeyDown), this._domElementKeyEvents = null);
	}
	saveState() {
		this.target0.copy(this.target), this.position0.copy(this.object.position), this.zoom0 = this.object.zoom;
	}
	reset() {
		this.target.copy(this.target0), this.object.position.copy(this.position0), this.object.zoom = this.zoom0, this.object.updateProjectionMatrix(), this.dispatchEvent(Ze), this.update(), this.state = P.NONE;
	}
	update(e = null) {
		let t = this.object.position;
		M.copy(t).sub(this.target), M.applyQuaternion(this._quat), this._spherical.setFromVector3(M), this.autoRotate && this.state === P.NONE && this._rotateLeft(this._getAutoRotationAngle(e)), this.enableDamping ? (this._spherical.theta += this._sphericalDelta.theta * this.dampingFactor, this._spherical.phi += this._sphericalDelta.phi * this.dampingFactor) : (this._spherical.theta += this._sphericalDelta.theta, this._spherical.phi += this._sphericalDelta.phi);
		let n = this.minAzimuthAngle, r = this.maxAzimuthAngle;
		isFinite(n) && isFinite(r) && (n < -Math.PI ? n += N : n > Math.PI && (n -= N), r < -Math.PI ? r += N : r > Math.PI && (r -= N), n <= r ? this._spherical.theta = Math.max(n, Math.min(r, this._spherical.theta)) : this._spherical.theta = this._spherical.theta > (n + r) / 2 ? Math.max(n, this._spherical.theta) : Math.min(r, this._spherical.theta)), this._spherical.phi = Math.max(this.minPolarAngle, Math.min(this.maxPolarAngle, this._spherical.phi)), this._spherical.makeSafe(), this.enableDamping === !0 ? this.target.addScaledVector(this._panOffset, this.dampingFactor) : this.target.add(this._panOffset), this.target.sub(this.cursor), this.target.clampLength(this.minTargetRadius, this.maxTargetRadius), this.target.add(this.cursor);
		let i = !1;
		if (this.zoomToCursor && this._performCursorZoom || this.object.isOrthographicCamera) this._spherical.radius = this._clampDistance(this._spherical.radius);
		else {
			let e = this._spherical.radius;
			this._spherical.radius = this._clampDistance(this._spherical.radius * this._scale), i = e != this._spherical.radius;
		}
		if (M.setFromSpherical(this._spherical), M.applyQuaternion(this._quatInverse), t.copy(this.target).add(M), this.object.lookAt(this.target), this.enableDamping === !0 ? (this._sphericalDelta.theta *= 1 - this.dampingFactor, this._sphericalDelta.phi *= 1 - this.dampingFactor, this._panOffset.multiplyScalar(1 - this.dampingFactor)) : (this._sphericalDelta.set(0, 0, 0), this._panOffset.set(0, 0, 0)), this.zoomToCursor && this._performCursorZoom) {
			let e = null;
			if (this.object.isPerspectiveCamera) {
				let t = M.length();
				e = this._clampDistance(t * this._scale);
				let n = t - e;
				this.object.position.addScaledVector(this._dollyDirection, n), this.object.updateMatrixWorld(), i = !!n;
			} else if (this.object.isOrthographicCamera) {
				let t = new w(this._mouse.x, this._mouse.y, 0);
				t.unproject(this.object);
				let n = this.object.zoom;
				this.object.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.object.zoom / this._scale)), this.object.updateProjectionMatrix(), i = n !== this.object.zoom;
				let r = new w(this._mouse.x, this._mouse.y, 0);
				r.unproject(this.object), this.object.position.sub(r).add(t), this.object.updateMatrixWorld(), e = M.length();
			} else this.zoomToCursor = !1;
			e !== null && (this.screenSpacePanning ? this.target.set(0, 0, -1).transformDirection(this.object.matrix).multiplyScalar(e).add(this.object.position) : (et.origin.copy(this.object.position), et.direction.set(0, 0, -1).transformDirection(this.object.matrix), Math.abs(this.object.up.dot(et.direction)) < nt ? this.object.lookAt(this.target) : (tt.setFromNormalAndCoplanarPoint(this.object.up, this.target), et.intersectPlane(tt, this.target))));
		} else if (this.object.isOrthographicCamera) {
			let e = this.object.zoom;
			this.object.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.object.zoom / this._scale)), e !== this.object.zoom && (this.object.updateProjectionMatrix(), i = !0);
		}
		return this._scale = 1, this._performCursorZoom = !1, i || this._lastPosition.distanceToSquared(this.object.position) > rt || 8 * (1 - this._lastQuaternion.dot(this.object.quaternion)) > rt || this._lastTargetPosition.distanceToSquared(this.target) > rt ? (this.dispatchEvent(Ze), this._lastPosition.copy(this.object.position), this._lastQuaternion.copy(this.object.quaternion), this._lastTargetPosition.copy(this.target), !0) : !1;
	}
	_getAutoRotationAngle(e) {
		return e === null ? N / 60 / 60 * this.autoRotateSpeed : N / 60 * this.autoRotateSpeed * e;
	}
	_getZoomScale(e) {
		let t = Math.abs(e * .01);
		return .95 ** (this.zoomSpeed * t);
	}
	_rotateLeft(e) {
		this._sphericalDelta.theta -= e;
	}
	_rotateUp(e) {
		this._sphericalDelta.phi -= e;
	}
	_panLeft(e, t) {
		M.setFromMatrixColumn(t, 0), M.multiplyScalar(-e), this._panOffset.add(M);
	}
	_panUp(e, t) {
		this.screenSpacePanning === !0 ? M.setFromMatrixColumn(t, 1) : (M.setFromMatrixColumn(t, 0), M.crossVectors(this.object.up, M)), M.multiplyScalar(e), this._panOffset.add(M);
	}
	_pan(e, t) {
		let n = this.domElement;
		if (this.object.isPerspectiveCamera) {
			let r = this.object.position;
			M.copy(r).sub(this.target);
			let i = M.length();
			i *= Math.tan(this.object.fov / 2 * Math.PI / 180), this._panLeft(2 * e * i / n.clientHeight, this.object.matrix), this._panUp(2 * t * i / n.clientHeight, this.object.matrix);
		} else this.object.isOrthographicCamera ? (this._panLeft(e * (this.object.right - this.object.left) / this.object.zoom / n.clientWidth, this.object.matrix), this._panUp(t * (this.object.top - this.object.bottom) / this.object.zoom / n.clientHeight, this.object.matrix)) : this.enablePan = !1;
	}
	_dollyOut(e) {
		this.object.isPerspectiveCamera || this.object.isOrthographicCamera ? this._scale /= e : this.enableZoom = !1;
	}
	_dollyIn(e) {
		this.object.isPerspectiveCamera || this.object.isOrthographicCamera ? this._scale *= e : this.enableZoom = !1;
	}
	_updateZoomParameters(e, t) {
		if (!this.zoomToCursor) return;
		this._performCursorZoom = !0;
		let n = this.domElement.getBoundingClientRect(), r = e - n.left, i = t - n.top, a = n.width, o = n.height;
		this._mouse.x = r / a * 2 - 1, this._mouse.y = -(i / o) * 2 + 1, this._dollyDirection.set(this._mouse.x, this._mouse.y, 1).unproject(this.object).sub(this.object.position).normalize();
	}
	_clampDistance(e) {
		return Math.max(this.minDistance, Math.min(this.maxDistance, e));
	}
	_handleMouseDownRotate(e) {
		this._rotateStart.set(e.clientX, e.clientY);
	}
	_handleMouseDownDolly(e) {
		this._updateZoomParameters(e.clientX, e.clientX), this._dollyStart.set(e.clientX, e.clientY);
	}
	_handleMouseDownPan(e) {
		this._panStart.set(e.clientX, e.clientY);
	}
	_handleMouseMoveRotate(e) {
		this._rotateEnd.set(e.clientX, e.clientY), this._rotateDelta.subVectors(this._rotateEnd, this._rotateStart).multiplyScalar(this.rotateSpeed);
		let t = this.domElement;
		this._rotateLeft(N * this._rotateDelta.x / t.clientHeight), this._rotateUp(N * this._rotateDelta.y / t.clientHeight), this._rotateStart.copy(this._rotateEnd), this.update();
	}
	_handleMouseMoveDolly(e) {
		this._dollyEnd.set(e.clientX, e.clientY), this._dollyDelta.subVectors(this._dollyEnd, this._dollyStart), this._dollyDelta.y > 0 ? this._dollyOut(this._getZoomScale(this._dollyDelta.y)) : this._dollyDelta.y < 0 && this._dollyIn(this._getZoomScale(this._dollyDelta.y)), this._dollyStart.copy(this._dollyEnd), this.update();
	}
	_handleMouseMovePan(e) {
		this._panEnd.set(e.clientX, e.clientY), this._panDelta.subVectors(this._panEnd, this._panStart).multiplyScalar(this.panSpeed), this._pan(this._panDelta.x, this._panDelta.y), this._panStart.copy(this._panEnd), this.update();
	}
	_handleMouseWheel(e) {
		this._updateZoomParameters(e.clientX, e.clientY), e.deltaY < 0 ? this._dollyIn(this._getZoomScale(e.deltaY)) : e.deltaY > 0 && this._dollyOut(this._getZoomScale(e.deltaY)), this.update();
	}
	_handleKeyDown(e) {
		let t = !1;
		switch (e.code) {
			case this.keys.UP:
				e.ctrlKey || e.metaKey || e.shiftKey ? this.enableRotate && this._rotateUp(N * this.keyRotateSpeed / this.domElement.clientHeight) : this.enablePan && this._pan(0, this.keyPanSpeed), t = !0;
				break;
			case this.keys.BOTTOM:
				e.ctrlKey || e.metaKey || e.shiftKey ? this.enableRotate && this._rotateUp(-N * this.keyRotateSpeed / this.domElement.clientHeight) : this.enablePan && this._pan(0, -this.keyPanSpeed), t = !0;
				break;
			case this.keys.LEFT:
				e.ctrlKey || e.metaKey || e.shiftKey ? this.enableRotate && this._rotateLeft(N * this.keyRotateSpeed / this.domElement.clientHeight) : this.enablePan && this._pan(this.keyPanSpeed, 0), t = !0;
				break;
			case this.keys.RIGHT: e.ctrlKey || e.metaKey || e.shiftKey ? this.enableRotate && this._rotateLeft(-N * this.keyRotateSpeed / this.domElement.clientHeight) : this.enablePan && this._pan(-this.keyPanSpeed, 0), t = !0;
		}
		t && (e.preventDefault(), this.update());
	}
	_handleTouchStartRotate(e) {
		if (this._pointers.length === 1) this._rotateStart.set(e.pageX, e.pageY);
		else {
			let t = this._getSecondPointerPosition(e), n = .5 * (e.pageX + t.x), r = .5 * (e.pageY + t.y);
			this._rotateStart.set(n, r);
		}
	}
	_handleTouchStartPan(e) {
		if (this._pointers.length === 1) this._panStart.set(e.pageX, e.pageY);
		else {
			let t = this._getSecondPointerPosition(e), n = .5 * (e.pageX + t.x), r = .5 * (e.pageY + t.y);
			this._panStart.set(n, r);
		}
	}
	_handleTouchStartDolly(e) {
		let t = this._getSecondPointerPosition(e), n = e.pageX - t.x, r = e.pageY - t.y, i = Math.sqrt(n * n + r * r);
		this._dollyStart.set(0, i);
	}
	_handleTouchStartDollyPan(e) {
		this.enableZoom && this._handleTouchStartDolly(e), this.enablePan && this._handleTouchStartPan(e);
	}
	_handleTouchStartDollyRotate(e) {
		this.enableZoom && this._handleTouchStartDolly(e), this.enableRotate && this._handleTouchStartRotate(e);
	}
	_handleTouchMoveRotate(e) {
		if (this._pointers.length == 1) this._rotateEnd.set(e.pageX, e.pageY);
		else {
			let t = this._getSecondPointerPosition(e), n = .5 * (e.pageX + t.x), r = .5 * (e.pageY + t.y);
			this._rotateEnd.set(n, r);
		}
		this._rotateDelta.subVectors(this._rotateEnd, this._rotateStart).multiplyScalar(this.rotateSpeed);
		let t = this.domElement;
		this._rotateLeft(N * this._rotateDelta.x / t.clientHeight), this._rotateUp(N * this._rotateDelta.y / t.clientHeight), this._rotateStart.copy(this._rotateEnd);
	}
	_handleTouchMovePan(e) {
		if (this._pointers.length === 1) this._panEnd.set(e.pageX, e.pageY);
		else {
			let t = this._getSecondPointerPosition(e), n = .5 * (e.pageX + t.x), r = .5 * (e.pageY + t.y);
			this._panEnd.set(n, r);
		}
		this._panDelta.subVectors(this._panEnd, this._panStart).multiplyScalar(this.panSpeed), this._pan(this._panDelta.x, this._panDelta.y), this._panStart.copy(this._panEnd);
	}
	_handleTouchMoveDolly(e) {
		let t = this._getSecondPointerPosition(e), n = e.pageX - t.x, r = e.pageY - t.y, i = Math.sqrt(n * n + r * r);
		this._dollyEnd.set(0, i), this._dollyDelta.set(0, (this._dollyEnd.y / this._dollyStart.y) ** +this.zoomSpeed), this._dollyOut(this._dollyDelta.y), this._dollyStart.copy(this._dollyEnd);
		let a = (e.pageX + t.x) * .5, o = (e.pageY + t.y) * .5;
		this._updateZoomParameters(a, o);
	}
	_handleTouchMoveDollyPan(e) {
		this.enableZoom && this._handleTouchMoveDolly(e), this.enablePan && this._handleTouchMovePan(e);
	}
	_handleTouchMoveDollyRotate(e) {
		this.enableZoom && this._handleTouchMoveDolly(e), this.enableRotate && this._handleTouchMoveRotate(e);
	}
	_addPointer(e) {
		this._pointers.push(e.pointerId);
	}
	_removePointer(e) {
		delete this._pointerPositions[e.pointerId];
		for (let t = 0; t < this._pointers.length; t++) if (this._pointers[t] == e.pointerId) {
			this._pointers.splice(t, 1);
			return;
		}
	}
	_isTrackingPointer(e) {
		for (let t = 0; t < this._pointers.length; t++) if (this._pointers[t] == e.pointerId) return !0;
		return !1;
	}
	_trackPointer(e) {
		let t = this._pointerPositions[e.pointerId];
		t === void 0 && (t = new C(), this._pointerPositions[e.pointerId] = t), t.set(e.pageX, e.pageY);
	}
	_getSecondPointerPosition(e) {
		let t = e.pointerId === this._pointers[0] ? this._pointers[1] : this._pointers[0];
		return this._pointerPositions[t];
	}
	_customWheelEvent(e) {
		let t = e.deltaMode, n = {
			clientX: e.clientX,
			clientY: e.clientY,
			deltaY: e.deltaY
		};
		switch (t) {
			case 1:
				n.deltaY *= 16;
				break;
			case 2: n.deltaY *= 100;
		}
		return e.ctrlKey && !this._controlActive && (n.deltaY *= 10), n;
	}
};
function at(e) {
	this.enabled !== !1 && (this._pointers.length === 0 && (this.domElement.setPointerCapture(e.pointerId), this.domElement.addEventListener("pointermove", this._onPointerMove), this.domElement.addEventListener("pointerup", this._onPointerUp)), !this._isTrackingPointer(e) && (this._addPointer(e), e.pointerType === "touch" ? this._onTouchStart(e) : this._onMouseDown(e)));
}
function ot(e) {
	this.enabled !== !1 && (e.pointerType === "touch" ? this._onTouchMove(e) : this._onMouseMove(e));
}
function st(e) {
	switch (this._removePointer(e), this._pointers.length) {
		case 0:
			this.domElement.releasePointerCapture(e.pointerId), this.domElement.removeEventListener("pointermove", this._onPointerMove), this.domElement.removeEventListener("pointerup", this._onPointerUp), this.dispatchEvent($e), this.state = P.NONE;
			break;
		case 1:
			let t = this._pointers[0], n = this._pointerPositions[t];
			this._onTouchStart({
				pointerId: t,
				pageX: n.x,
				pageY: n.y
			});
	}
}
function ct(e) {
	let t;
	switch (e.button) {
		case 0:
			t = this.mouseButtons.LEFT;
			break;
		case 1:
			t = this.mouseButtons.MIDDLE;
			break;
		case 2:
			t = this.mouseButtons.RIGHT;
			break;
		default: t = -1;
	}
	switch (t) {
		case u.DOLLY:
			if (this.enableZoom === !1) return;
			this._handleMouseDownDolly(e), this.state = P.DOLLY;
			break;
		case u.ROTATE:
			if (e.ctrlKey || e.metaKey || e.shiftKey) {
				if (this.enablePan === !1) return;
				this._handleMouseDownPan(e), this.state = P.PAN;
			} else {
				if (this.enableRotate === !1) return;
				this._handleMouseDownRotate(e), this.state = P.ROTATE;
			}
			break;
		case u.PAN:
			if (e.ctrlKey || e.metaKey || e.shiftKey) {
				if (this.enableRotate === !1) return;
				this._handleMouseDownRotate(e), this.state = P.ROTATE;
			} else {
				if (this.enablePan === !1) return;
				this._handleMouseDownPan(e), this.state = P.PAN;
			}
			break;
		default: this.state = P.NONE;
	}
	this.state !== P.NONE && this.dispatchEvent(Qe);
}
function lt(e) {
	switch (this.state) {
		case P.ROTATE:
			if (this.enableRotate === !1) return;
			this._handleMouseMoveRotate(e);
			break;
		case P.DOLLY:
			if (this.enableZoom === !1) return;
			this._handleMouseMoveDolly(e);
			break;
		case P.PAN:
			if (this.enablePan === !1) return;
			this._handleMouseMovePan(e);
	}
}
function ut(e) {
	this.enabled !== !1 && this.enableZoom !== !1 && this.state === P.NONE && (e.preventDefault(), this.dispatchEvent(Qe), this._handleMouseWheel(this._customWheelEvent(e)), this.dispatchEvent($e));
}
function dt(e) {
	this.enabled !== !1 && this._handleKeyDown(e);
}
function ft(e) {
	switch (this._trackPointer(e), this._pointers.length) {
		case 1:
			switch (this.touches.ONE) {
				case E.ROTATE:
					if (this.enableRotate === !1) return;
					this._handleTouchStartRotate(e), this.state = P.TOUCH_ROTATE;
					break;
				case E.PAN:
					if (this.enablePan === !1) return;
					this._handleTouchStartPan(e), this.state = P.TOUCH_PAN;
					break;
				default: this.state = P.NONE;
			}
			break;
		case 2:
			switch (this.touches.TWO) {
				case E.DOLLY_PAN:
					if (this.enableZoom === !1 && this.enablePan === !1) return;
					this._handleTouchStartDollyPan(e), this.state = P.TOUCH_DOLLY_PAN;
					break;
				case E.DOLLY_ROTATE:
					if (this.enableZoom === !1 && this.enableRotate === !1) return;
					this._handleTouchStartDollyRotate(e), this.state = P.TOUCH_DOLLY_ROTATE;
					break;
				default: this.state = P.NONE;
			}
			break;
		default: this.state = P.NONE;
	}
	this.state !== P.NONE && this.dispatchEvent(Qe);
}
function pt(e) {
	switch (this._trackPointer(e), this.state) {
		case P.TOUCH_ROTATE:
			if (this.enableRotate === !1) return;
			this._handleTouchMoveRotate(e), this.update();
			break;
		case P.TOUCH_PAN:
			if (this.enablePan === !1) return;
			this._handleTouchMovePan(e), this.update();
			break;
		case P.TOUCH_DOLLY_PAN:
			if (this.enableZoom === !1 && this.enablePan === !1) return;
			this._handleTouchMoveDollyPan(e), this.update();
			break;
		case P.TOUCH_DOLLY_ROTATE:
			if (this.enableZoom === !1 && this.enableRotate === !1) return;
			this._handleTouchMoveDollyRotate(e), this.update();
			break;
		default: this.state = P.NONE;
	}
}
function mt(e) {
	this.enabled !== !1 && e.preventDefault();
}
function ht(e) {
	e.key === "Control" && (this._controlActive = !0, this.domElement.getRootNode().addEventListener("keyup", this._interceptControlUp, {
		passive: !0,
		capture: !0
	}));
}
function gt(e) {
	e.key === "Control" && (this._controlActive = !1, this.domElement.getRootNode().removeEventListener("keyup", this._interceptControlUp, {
		passive: !0,
		capture: !0
	}));
}
//#endregion
//#region node_modules/three/examples/jsm/webxr/XRHandPrimitiveModel.js
var _t = new _(), vt = new w(), yt = class {
	constructor(e, t, n, r, a) {
		this.controller = t, this.handModel = e, this.envMap = null;
		let o;
		!a || !a.primitive || a.primitive === "sphere" ? o = new ge(1, 10, 10) : a.primitive === "box" && (o = new i(1, 1, 1));
		let s = new oe();
		this.handMesh = new me(o, s, 30), this.handMesh.frustumCulled = !1, this.handMesh.instanceMatrix.setUsage(xe), this.handMesh.castShadow = !0, this.handMesh.receiveShadow = !0, this.handModel.add(this.handMesh), this.joints = [
			"wrist",
			"thumb-metacarpal",
			"thumb-phalanx-proximal",
			"thumb-phalanx-distal",
			"thumb-tip",
			"index-finger-metacarpal",
			"index-finger-phalanx-proximal",
			"index-finger-phalanx-intermediate",
			"index-finger-phalanx-distal",
			"index-finger-tip",
			"middle-finger-metacarpal",
			"middle-finger-phalanx-proximal",
			"middle-finger-phalanx-intermediate",
			"middle-finger-phalanx-distal",
			"middle-finger-tip",
			"ring-finger-metacarpal",
			"ring-finger-phalanx-proximal",
			"ring-finger-phalanx-intermediate",
			"ring-finger-phalanx-distal",
			"ring-finger-tip",
			"pinky-finger-metacarpal",
			"pinky-finger-phalanx-proximal",
			"pinky-finger-phalanx-intermediate",
			"pinky-finger-phalanx-distal",
			"pinky-finger-tip"
		];
	}
	updateMesh() {
		let e = this.controller.joints, t = 0;
		for (let n = 0; n < this.joints.length; n++) {
			let r = e[this.joints[n]];
			r.visible && (vt.setScalar(r.jointRadius || .008), _t.compose(r.position, r.quaternion, vt), this.handMesh.setMatrixAt(n, _t), t++);
		}
		this.handMesh.count = t, this.handMesh.instanceMatrix.needsUpdate = !0;
	}
}, bt = "https://cdn.jsdelivr.net/npm/@webxr-input-profiles/assets@1.0/dist/profiles/generic-hand/", xt = class {
	constructor(e, t, n, r, i = null, a = null) {
		this.controller = t, this.handModel = e, this.bones = [], i === null && (i = new Ee(), i.setPath(n || bt)), i.load(`${r}.glb`, (e) => {
			let t = e.scene.children[0];
			this.handModel.add(t);
			let n = t.getObjectByProperty("type", "SkinnedMesh");
			n.frustumCulled = !1, n.castShadow = !0, n.receiveShadow = !0, [
				"wrist",
				"thumb-metacarpal",
				"thumb-phalanx-proximal",
				"thumb-phalanx-distal",
				"thumb-tip",
				"index-finger-metacarpal",
				"index-finger-phalanx-proximal",
				"index-finger-phalanx-intermediate",
				"index-finger-phalanx-distal",
				"index-finger-tip",
				"middle-finger-metacarpal",
				"middle-finger-phalanx-proximal",
				"middle-finger-phalanx-intermediate",
				"middle-finger-phalanx-distal",
				"middle-finger-tip",
				"ring-finger-metacarpal",
				"ring-finger-phalanx-proximal",
				"ring-finger-phalanx-intermediate",
				"ring-finger-phalanx-distal",
				"ring-finger-tip",
				"pinky-finger-metacarpal",
				"pinky-finger-phalanx-proximal",
				"pinky-finger-phalanx-intermediate",
				"pinky-finger-phalanx-distal",
				"pinky-finger-tip"
			].forEach((e) => {
				let n = t.getObjectByName(e);
				n !== void 0 && (n.jointName = e), this.bones.push(n);
			}), a && a(t);
		});
	}
	updateMesh() {
		let e = this.controller.joints;
		for (let t = 0; t < this.bones.length; t++) {
			let n = this.bones[t];
			if (n) {
				let t = e[n.jointName];
				if (t.visible) {
					let e = t.position;
					n.position.copy(e), n.quaternion.copy(t.quaternion);
				}
			}
		}
	}
}, St = class extends ve {
	constructor(e) {
		super(), this.controller = e, this.motionController = null, this.envMap = null, this.mesh = null;
	}
	updateMatrixWorld(e) {
		super.updateMatrixWorld(e), this.motionController && this.motionController.updateMesh();
	}
}, Ct = class {
	constructor(e = null, t = null) {
		this.gltfLoader = e, this.path = null, this.onLoad = t;
	}
	setPath(e) {
		return this.path = e, this;
	}
	createHandModel(e, t) {
		let n = new St(e);
		return e.addEventListener("connected", (r) => {
			let i = r.data;
			i.hand && !n.motionController && (n.xrInputSource = i, t === void 0 || t === "spheres" ? n.motionController = new yt(n, e, this.path, i.handedness, { primitive: "sphere" }) : t === "boxes" ? n.motionController = new yt(n, e, this.path, i.handedness, { primitive: "box" }) : t === "mesh" && (n.motionController = new xt(n, e, this.path, i.handedness, this.gltfLoader, this.onLoad)));
		}), e.addEventListener("disconnected", () => {
			n.clear(), n.motionController = null;
		}), n;
	}
}, wt = -2, Tt = new w(0, 1, 0), Et = new y(), Dt = new w(), Ot = new w(), kt = new w(), At = new w(), jt = new w(), Mt = new y(), Nt = new _();
function Pt(e, t) {
	let n = Ne(new pe({ color: new s(.8, .3, .3) })), r = 2 * t.nwrap, i = new me(new D(1, 1, 1), n, r);
	i.receiveShadow = !0, i.castShadow = !0, i.count = 0, i.instanceMatrix.setUsage(xe), i.computeBoundingSphere(), e.add(i);
	let a = new me(new ge(1, 10, 10), n, r);
	return a.receiveShadow = !0, a.castShadow = !0, a.count = 0, a.instanceMatrix.setUsage(xe), a.computeBoundingSphere(), e.add(a), e.cylinders = i, e.spheres = a, {
		cylinders: i,
		spheres: a
	};
}
function Ft(e, t) {
	t.wrapXpos = Rt(e.wrap_xpos, t.wrapXpos), t.wrapObj = Rt(e.wrap_obj, t.wrapObj), t.wrapadr = Rt(e.ten_wrapadr, t.wrapadr), t.wrapnum = Rt(e.ten_wrapnum, t.wrapnum), t.stale = !0;
}
function It(e, t, n) {
	if (!t.cylinders || !n.stale) return;
	n.stale = !1;
	let { wrapXpos: r, wrapObj: i, wrapadr: a, wrapnum: o } = n, s = e.tendon_width, c = 0, l = 0;
	for (let e = 0; e < o.length; e++) {
		let n = s[e], u = a[e] + o[e] - 1;
		for (let o = a[e]; o <= u; o++) i[o] !== wt && (tn(r, o, Dt), t.spheres.setMatrixAt(l++, Nt.compose(Dt, Et, jt.set(n, n, n))), o !== u && i[o + 1] !== wt && (tn(r, o + 1, Ot), Nt.compose(kt.addVectors(Dt, Ot).multiplyScalar(.5), Mt.setFromUnitVectors(Tt, At.subVectors(Ot, Dt).normalize()), jt.set(n, Dt.distanceTo(Ot), n)), t.cylinders.setMatrixAt(c++, Nt)));
	}
	t.cylinders.count = c, t.spheres.count = l, t.cylinders.instanceMatrix.needsUpdate = !0, t.spheres.instanceMatrix.needsUpdate = !0, c > 0 && (t.cylinders.computeBoundingSphere(), t.spheres.computeBoundingSphere());
}
function Lt() {
	return {
		wrapXpos: /* @__PURE__ */ new Float64Array(),
		wrapObj: /* @__PURE__ */ new Int32Array(),
		wrapadr: /* @__PURE__ */ new Int32Array(),
		wrapnum: /* @__PURE__ */ new Int32Array(),
		stale: !1
	};
}
function Rt(e, t) {
	return t.length !== e.length && (t = new t.constructor(e.length)), t.set(e), t;
}
//#endregion
//#region src/core/scene/primitive.ts
function zt(e, t) {
	switch (e) {
		case "plane": {
			let e = new S(t[0] * 2, t[1] * 2);
			return e.rotateX(-Math.PI / 2), e;
		}
		case "sphere": return new ge(t[0]);
		case "capsule": return new d(t[0], t[1] * 2, 20, 20);
		case "ellipsoid": return new ge(1);
		case "cylinder": return new D(t[0], t[0], t[1] * 2);
		case "box": return new i(t[0] * 2, t[2] * 2, t[1] * 2);
	}
}
function Bt(e, t, n) {
	return e === "ellipsoid" ? n.set(t[0], t[2], t[1]) : n.set(1, 1, 1);
}
//#endregion
//#region src/core/scene/scene.ts
function Vt(e, t, n = 1) {
	let r = t === -1 ? null : e, i = r?.mat_specular?.[t] ?? .5, a = r?.mat_shininess?.[t] ?? .5, o = r?.mat_metallic?.[t] ?? -1, s = r?.mat_roughness?.[t] ?? -1;
	return {
		specularIntensity: i * n,
		roughness: s >= 0 ? s : 1 - a,
		metalness: o >= 0 ? o : 0
	};
}
function Ht(e) {
	if (!e) return !1;
	let t = e.trim();
	return t.startsWith("<mujoco") || t.startsWith("<?xml");
}
function Ut(e) {
	if (!e) return "";
	let t = e.split("/"), n = [];
	for (let e of t) e && e !== "." && (e === ".." ? n.length && n.pop() : n.push(e));
	return n.join("/");
}
var Wt = "mjswan_", Gt = .2;
function Kt(e, t, n, r) {
	let i = /* @__PURE__ */ new Set();
	for (let e = 1; e < t.nbody; e++) Jt(t, r, e).startsWith(Wt) && i.add(e);
	if (i.size === 0) return;
	e.mj_kinematics(t, n);
	let { xpos: a, xipos: o, xanchor: s, site_xpos: c, geom_xpos: l } = n, { jnt_bodyid: u, site_bodyid: d, geom_bodyid: f, body_parentid: p } = t, m = Array.from({ length: t.ngeom }, (n, r) => qt(e, t, r)), h = (e, t, n, r) => Math.hypot(e[t * 3] - n[r * 3], e[t * 3 + 1] - n[r * 3 + 1], e[t * 3 + 2] - n[r * 3 + 2]), g = new Float64Array(t.nbody);
	for (let e = 0; e < t.njnt; e++) for (let t of [u[e], p[u[e]]]) g[t] = Math.max(g[t], h(o, t, s, e));
	g[0] = 0;
	for (let e = 0; e < t.ngeom; e++) {
		let n = f[e];
		n > 0 && t.geom_rbound[e] > 0 && (g[n] = Math.max(g[n], t.geom_rbound[e] + h(o, n, l, e)));
	}
	let _ = (e) => {
		let n = [
			Infinity,
			Infinity,
			Infinity
		], r = [
			-Infinity,
			-Infinity,
			-Infinity
		], i = (e, t, i = 0) => {
			for (let a = 0; a < 3; a++) n[a] = Math.min(n[a], e[t * 3 + a] - i), r[a] = Math.max(r[a], e[t * 3 + a] + i);
		}, p = 0, h = 0;
		for (let n = 1; n < t.nbody; n++) e(n) || (i(a, n), i(o, n), p += 1, h += Math.max(g[n], 1e-5));
		h = p ? h / p : Gt;
		for (let n = 0; n < t.njnt; n++) e(u[n]) || i(s, n);
		for (let n = 0; n < t.nsite; n++) e(d[n]) || i(c, n);
		for (let n = 0; n < t.ngeom; n++) e(f[n]) || i(l, n, m[n]);
		let _ = Math.max(r[0] - n[0], r[1] - n[1], r[2] - n[2]);
		return Math.max(Number.isFinite(_) ? _ : 0, 1e-5, 2 * h);
	}, v = t.stat, y = _(() => !1);
	Math.abs(v.extent - y) > 1e-9 * y || (v.extent = _((e) => i.has(e)));
}
function qt(e, t, n) {
	if (t.geom_rbound[n] > 0) return t.geom_rbound[n];
	let r = t.geom_type[n];
	if (r === e.mjtGeom.mjGEOM_PLANE.value) {
		let [e, r] = [t.geom_size[n * 3], t.geom_size[n * 3 + 1]];
		return e || r ? Math.max(e, r) * .1 : .01;
	}
	if (r === e.mjtGeom.mjGEOM_HFIELD.value) {
		let e = t.geom_dataid[n] * 4;
		return Math.max(...[
			0,
			1,
			2,
			3
		].map((n) => t.hfield_size[e + n])) * .1;
	}
	return 0;
}
function Jt(e, t, n) {
	let r = e.name_bodyadr[n], i = r;
	for (; i < t.length && t[i] !== 0;) i++;
	return new TextDecoder("utf-8").decode(t.subarray(r, i));
}
function Yt(e, t) {
	t < 3 ? e.layers.enable(Je(t)) : e.layers.set(Je(t));
}
function Xt({ mujoco: e, mjModel: n, bodies: r, meshes: i, specularRatio: o, names: c, zfar: l }, u) {
	let d = n.geom_bodyid[u], f = n.geom_type[u], p = [
		n.geom_size[u * 3 + 0],
		n.geom_size[u * 3 + 1],
		n.geom_size[u * 3 + 2]
	];
	d in r || (r[d] = new T(), r[d].name = Jt(n, c, d), r[d].bodyID = d, r[d].has_custom_mesh = !1);
	let m = Oe(n, u);
	if (m[3] === 0) return;
	let h, _ = f === e.mjtGeom.mjGEOM_PLANE.value, v = [0, 0];
	switch (f) {
		case e.mjtGeom.mjGEOM_PLANE.value: {
			let e = Ie(n, u, l);
			h = e.geometry, v = e.step;
			break;
		}
		case e.mjtGeom.mjGEOM_HFIELD.value:
			h = en(n, u);
			break;
		case e.mjtGeom.mjGEOM_SPHERE.value:
			h = zt("sphere", p);
			break;
		case e.mjtGeom.mjGEOM_CAPSULE.value:
			h = zt("capsule", p);
			break;
		case e.mjtGeom.mjGEOM_ELLIPSOID.value:
			h = zt("ellipsoid", p);
			break;
		case e.mjtGeom.mjGEOM_CYLINDER.value:
			h = zt("cylinder", p);
			break;
		case e.mjtGeom.mjGEOM_BOX.value:
			h = zt("box", p);
			break;
		case e.mjtGeom.mjGEOM_MESH.value: {
			let e = n.geom_dataid[u];
			e in i || (i[e] = $t(n, e)), h = i[e], r[d].has_custom_mesh = !0;
			break;
		}
	}
	let y = null;
	if (n.geom_matid[u] !== -1) {
		let t = n.geom_matid[u], r = e.mjtTextureRole.mjTEXROLE_RGB.value, i = n.mat_texid[t * e.mjtTextureRole.mjNTEXROLE.value + r];
		if (i !== -1) {
			let r = f === e.mjtGeom.mjGEOM_BOX.value ? [
				0,
				1,
				2,
				3,
				4,
				5
			] : void 0;
			if (y = qe({
				mujoco: e,
				mjModel: n,
				texId: i,
				cubeFaceOrder: r
			}), y) {
				if (!_) {
					let e = n.mat_texrepeat ? n.mat_texrepeat[t * 2 + 0] : 1, r = n.mat_texrepeat ? n.mat_texrepeat[t * 2 + 1] : 1;
					y.repeat.set(e, r);
				}
				y.wrapS = a, y.wrapT = a;
			}
		}
	}
	let b = new he({
		color: new s(m[0], m[1], m[2]),
		transparent: m[3] < 1,
		opacity: m[3],
		...Vt(n, n.geom_matid[u], o)
	});
	if (b.userData.rgba = [
		m[0],
		m[1],
		m[2]
	], y) {
		if (!(y instanceof g)) b.map = y;
		else if (f === e.mjtGeom.mjGEOM_BOX.value) {
			let e = n.mat_texuniform[n.geom_matid[u]];
			ke(b, y, e ? [
				1,
				1,
				1
			] : p);
		} else b.envMap = y, b.envMapIntensity = n.geom_matid[u] === -1 ? 0 : n.mat_reflectance?.[n.geom_matid[u]] ?? 0;
	}
	if (!h) return;
	let x = new t(h, b);
	Yt(x, n.geom_group[u]);
	let S = r[d].name === "terrain", C = v[0] > 0 || v[1] > 0;
	if (x.castShadow = S || C ? !1 : u !== 0, x.receiveShadow = f !== e.mjtGeom.mjGEOM_MESH.value, x.bodyID = d, x.userData.geomId = u, x.userData.ignoreDragForce = S, r[d].userData.ignoreDragForce = S, r[d].add(x), tn(n.geom_pos, u, x.position), nn(n.geom_quat, u, x.quaternion), f === e.mjtGeom.mjGEOM_ELLIPSOID.value && Bt("ellipsoid", p, x.scale), _) {
		let e = b, i = e.clone();
		i.side = 1, i.transparent = !0, i.opacity = e.opacity * .35, i.depthWrite = !1;
		let a = new t(h, i);
		a.userData.geomId = u, a.position.copy(x.position), a.quaternion.copy(x.quaternion), a.raycast = () => {}, Yt(a, n.geom_group[u]), r[d].add(a);
		for (let e of [x, a]) e.userData.isGroundPlane = !0, C && (e.userData.recentre = {
			origin: e.position.clone(),
			step: v
		}, e.userData.unbounded = !0);
	}
}
function Zt(e, t, n, r) {
	let i = new Set([...r].filter((e) => e >= 3));
	for (let e of Object.values(n.bodies)) e.traverse((e) => {
		let n = e.userData.geomId;
		n !== void 0 && i.delete(t.geom_group[n]);
	});
	if (i.size === 0) return;
	let a = {
		mujoco: e,
		mjModel: t,
		bodies: n.bodies,
		meshes: n.meshes ??= {},
		specularRatio: Ye(t),
		names: new Uint8Array(t.names),
		zfar: Le(t)
	};
	for (let e = 0; e < t.ngeom; e++) i.has(t.geom_group[e]) && Xt(a, e);
}
async function Qt(e, t, n) {
	let r;
	r = Ht(t) ? `/working/${`inline_model_${Math.abs(t.split("").reduce((e, t) => (e = (e << 5) - e + t.charCodeAt(0), e & e), 0))}.xml`}` : `/working/${Ut(String(t || "").trim().replace(/^(\.\/)+/, ""))}`;
	try {
		if (!e.FS.analyzePath(r, !1).exists) throw Error(`Scene XML not found at ${r}`);
	} catch (e) {
		let t = e instanceof Error ? e.message : String(e);
		throw Error(`Scene XML not accessible at ${r}: ${t}`);
	}
	let i = null;
	try {
		if (r.toLowerCase().endsWith(".mjb")) {
			let t = new e.MjVFS();
			try {
				i = e.MjModel.mj_loadModel(r, t);
			} finally {
				t.delete();
			}
		} else i = e.MjModel.mj_loadXML(r);
	} catch (e) {
		let t = e instanceof Error ? e.message : String(e);
		throw Error(`Failed to load MjModel from ${r}: ${t}`);
	}
	if (!i) throw Error(`MjModel loading returned null for ${r}`);
	let a = null;
	try {
		a = new e.MjData(i);
	} catch (e) {
		try {
			i.delete();
		} catch {}
		let t = e instanceof Error ? e.message : String(e);
		throw Error(`Failed to create MjData: ${t}`);
	}
	if (!a) {
		try {
			i.delete();
		} catch {}
		throw Error(`MjData constructor returned null for model loaded from ${r}`);
	}
	let o = i, s = a, c = new Uint8Array(o.names);
	Kt(e, o, s, c);
	let l = new T();
	l.name = "MuJoCo Root", n.scene.add(l);
	let u = {}, d = {}, f = {
		mujoco: e,
		mjModel: o,
		bodies: u,
		meshes: d,
		specularRatio: Ye(o),
		names: c,
		zfar: Le(o)
	};
	for (let e = 0; e < o.ngeom; e++) o.geom_group[e] < 3 && Xt(f, e);
	Pt(l, o);
	let p = Xe({
		mujoco: e,
		mjModel: o,
		mujocoRoot: l,
		bodies: u
	});
	for (let e = 0; e < o.nbody; e++) u[e] || (u[e] = new T(), u[e].name = Jt(o, c, e), u[e].bodyID = e, u[e].has_custom_mesh = !1), e === 0 || !u[0] ? l.add(u[e]) : u[0].add(u[e]);
	n.bodies = u, n.lights = p, n.meshes = d, n.mujocoRoot = l;
	let m = je(e, o);
	if (n.scene.background = m, !o || "deleted" in o) throw Error("loadSceneFromURL: mjModel is invalid or already deleted");
	return [
		o,
		s,
		u,
		p
	];
}
function $t(e, t) {
	let r = new n(), i = e.mesh_vert.slice(e.mesh_vertadr[t] * 3, (e.mesh_vertadr[t] + e.mesh_vertnum[t]) * 3);
	for (let e = 0; e < i.length; e += 3) {
		let t = i[e + 1];
		i[e + 1] = i[e + 2], i[e + 2] = -t;
	}
	let a = e.mesh_normal.slice(e.mesh_normaladr[t] * 3, (e.mesh_normaladr[t] + e.mesh_normalnum[t]) * 3);
	for (let e = 0; e < a.length; e += 3) {
		let t = a[e + 1];
		a[e + 1] = a[e + 2], a[e + 2] = -t;
	}
	let o = e.mesh_texcoord.subarray(e.mesh_texcoordadr[t] * 2, (e.mesh_texcoordadr[t] + e.mesh_texcoordnum[t]) * 2), s = e.mesh_face.subarray(e.mesh_faceadr[t] * 3, (e.mesh_faceadr[t] + e.mesh_facenum[t]) * 3), c = e.mesh_facetexcoord.subarray(e.mesh_faceadr[t] * 3, (e.mesh_faceadr[t] + e.mesh_facenum[t]) * 3), l = e.mesh_facenormal.subarray(e.mesh_faceadr[t] * 3, (e.mesh_faceadr[t] + e.mesh_facenum[t]) * 3), u = [], d = [], f = [], p = [], m = /* @__PURE__ */ new Map(), g = s.length / 3;
	for (let e = 0; e < g; e++) for (let t = 0; t < 3; t++) {
		let n = s[e * 3 + t], r = l[e * 3 + t], h = c[e * 3 + t], g = `${n}_${r}_${h}`, _ = m.get(g);
		_ === void 0 && (_ = u.length / 3, m.set(g, _), u.push(i[n * 3 + 0], i[n * 3 + 1], i[n * 3 + 2]), d.push(a[r * 3 + 0], a[r * 3 + 1], a[r * 3 + 2]), f.push(o[h * 2 + 0], o[h * 2 + 1])), p.push(_);
	}
	return r.setAttribute("position", new h(u, 3)), r.setAttribute("normal", new h(d, 3)), r.setAttribute("uv", new h(f, 2)), r.setIndex(p), r.computeVertexNormals(), r;
}
function en(e, t) {
	let r = e.geom_dataid[t];
	if (r < 0) return;
	let i = e.hfield_nrow[r], a = e.hfield_ncol[r];
	if (i < 2 || a < 2) return;
	let o = e.hfield_size[r * 4 + 0], s = e.hfield_size[r * 4 + 1], c = e.hfield_size[r * 4 + 2], l = e.hfield_adr[r], u = e.hfield_data.subarray(l, l + i * a), d = new Float32Array(i * a * 3), f = new Float32Array(i * a * 2), p = a > 1 ? 2 * o / (a - 1) : 0, m = i > 1 ? 2 * s / (i - 1) : 0, h = 0, g = 0;
	for (let e = 0; e < i; e++) {
		let t = m * e - s;
		for (let n = 0; n < a; n++) {
			let r = p * n - o, s = u[e * a + n] * c;
			d[h++] = r, d[h++] = s, d[h++] = -t, f[g++] = a > 1 ? n / (a - 1) : 0, f[g++] = i > 1 ? e / (i - 1) : 0;
		}
	}
	let _ = (i - 1) * (a - 1) * 6, v = _ > 65535 ? new Uint32Array(_) : new Uint16Array(_), y = 0;
	for (let e = 0; e < i - 1; e++) for (let t = 0; t < a - 1; t++) {
		let n = e * a + t, r = n + 1, i = n + a, o = i + 1;
		v[y++] = n, v[y++] = r, v[y++] = o, v[y++] = n, v[y++] = o, v[y++] = i;
	}
	let b = new n();
	return b.setAttribute("position", new ce(d, 3)), b.setAttribute("uv", new ce(f, 2)), b.setIndex(new ce(v, 1)), b.computeVertexNormals(), b;
}
function tn(e, t, n, r = !0) {
	return r ? n.set(e[t * 3 + 0], e[t * 3 + 2], -e[t * 3 + 1]) : n.set(e[t * 3 + 0], e[t * 3 + 1], e[t * 3 + 2]);
}
function nn(e, t, n, r = !0) {
	return r ? n.set(-e[t * 4 + 1], -e[t * 4 + 3], e[t * 4 + 2], -e[t * 4 + 0]) : n.set(e[t * 4 + 0], e[t * 4 + 1], e[t * 4 + 2], e[t * 4 + 3]);
}
//#endregion
//#region src/core/scene/sensorCamera.ts
var rn = .001;
function an(e, t) {
	let n = e.cam_sensorsize?.[t * 2 + 1] ?? 0, r = e.cam_intrinsic?.[t * 4 + 1] ?? 0;
	return n > 0 && r > 0 ? ie.radToDeg(2 * Math.atan(n / 2 / r)) : e.cam_fovy[t];
}
function on(e, t, n) {
	let r = t.cam_xmat.slice(n * 9, n * 9 + 9), i = (e) => j([
		r[e],
		r[3 + e],
		r[6 + e]
	]), a = j(t.cam_xpos.slice(n * 3, n * 3 + 3));
	e.matrix.makeBasis(i(0), i(1), i(2)).setPosition(a), e.matrix.decompose(e.position, e.quaternion, e.scale), e.updateMatrixWorld(!0);
}
function sn(e, t, n) {
	let r = new Float32Array(t * n * 3);
	for (let i = 0; i < n; i++) {
		let a = (n - 1 - i) * t * 4, o = i * t * 3;
		for (let n = 0; n < t; n++) r[o + n * 3] = e[a + n * 4], r[o + n * 3 + 1] = e[a + n * 4 + 1], r[o + n * 3 + 2] = e[a + n * 4 + 2];
	}
	return r;
}
var cn = class {
	constructor(e, t, n) {
		this.renderer = e, this.scene = t, this.pass = n, this.camera = new r(), this.targets = /* @__PURE__ */ new Map(), this.clip = null, this.camera.matrixAutoUpdate = !1;
	}
	render(e, t, n, r = []) {
		let { width: i, height: a } = e, o = this.target(i, a), s = this.camera;
		s.fov = an(t, e.cameraId), s.aspect = i / a, s.near = rn, s.far = this.farPlane(t), s.updateProjectionMatrix(), on(s, n, e.cameraId), s.layers.disableAll(), s.layers.enable(1);
		for (let t of e.enabledGeomGroups) s.layers.enable(Je(t));
		Ae(s, r);
		let c = this.renderer, l = c.getRenderTarget(), u = c.xr.enabled;
		c.xr.enabled = !1;
		try {
			c.setRenderTarget(o), this.pass(e.useShadows, () => c.render(this.scene, s));
			let t = new Uint8Array(i * a * 4);
			return c.readRenderTargetPixels(o, 0, 0, i, a, t), t;
		} finally {
			c.setRenderTarget(l), c.xr.enabled = u;
		}
	}
	dispose() {
		for (let e of this.targets.values()) e.dispose();
		this.targets.clear();
	}
	farPlane(e) {
		return this.clip?.model !== e && (this.clip = {
			model: e,
			far: e.vis.map.zfar * e.stat.extent
		}), this.clip.far;
	}
	target(t, n) {
		let r = `${t}x${n}`, i = this.targets.get(r);
		return i || (i = new e(t, n), this.targets.set(r, i)), i;
	}
}, F = Uint8Array, ln = Uint16Array, un = Int32Array, dn = new F([
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	1,
	1,
	1,
	1,
	2,
	2,
	2,
	2,
	3,
	3,
	3,
	3,
	4,
	4,
	4,
	4,
	5,
	5,
	5,
	5,
	0,
	0,
	0,
	0
]), fn = new F([
	0,
	0,
	0,
	0,
	1,
	1,
	2,
	2,
	3,
	3,
	4,
	4,
	5,
	5,
	6,
	6,
	7,
	7,
	8,
	8,
	9,
	9,
	10,
	10,
	11,
	11,
	12,
	12,
	13,
	13,
	0,
	0
]), pn = new F([
	16,
	17,
	18,
	0,
	8,
	7,
	9,
	6,
	10,
	5,
	11,
	4,
	12,
	3,
	13,
	2,
	14,
	1,
	15
]), mn = function(e, t) {
	for (var n = new ln(31), r = 0; r < 31; ++r) n[r] = t += 1 << e[r - 1];
	for (var i = new un(n[30]), r = 1; r < 30; ++r) for (var a = n[r]; a < n[r + 1]; ++a) i[a] = a - n[r] << 5 | r;
	return {
		b: n,
		r: i
	};
}, hn = mn(dn, 2), gn = hn.b, _n = hn.r;
gn[28] = 258, _n[258] = 28;
var vn = mn(fn, 0), yn = vn.b;
vn.r;
for (var bn = new ln(32768), I = 0; I < 32768; ++I) {
	var xn = (I & 43690) >> 1 | (I & 21845) << 1;
	xn = (xn & 52428) >> 2 | (xn & 13107) << 2, xn = (xn & 61680) >> 4 | (xn & 3855) << 4, bn[I] = ((xn & 65280) >> 8 | (xn & 255) << 8) >> 1;
}
for (var Sn = (function(e, t, n) {
	for (var r = e.length, i = 0, a = new ln(t); i < r; ++i) e[i] && ++a[e[i] - 1];
	var o = new ln(t);
	for (i = 1; i < t; ++i) o[i] = o[i - 1] + a[i - 1] << 1;
	var s;
	if (n) {
		s = new ln(1 << t);
		var c = 15 - t;
		for (i = 0; i < r; ++i) if (e[i]) for (var l = i << 4 | e[i], u = t - e[i], d = o[e[i] - 1]++ << u, f = d | (1 << u) - 1; d <= f; ++d) s[bn[d] >> c] = l;
	} else for (s = new ln(r), i = 0; i < r; ++i) e[i] && (s[i] = bn[o[e[i] - 1]++] >> 15 - e[i]);
	return s;
}), Cn = new F(288), I = 0; I < 144; ++I) Cn[I] = 8;
for (var I = 144; I < 256; ++I) Cn[I] = 9;
for (var I = 256; I < 280; ++I) Cn[I] = 7;
for (var I = 280; I < 288; ++I) Cn[I] = 8;
for (var wn = new F(32), I = 0; I < 32; ++I) wn[I] = 5;
var Tn = /*#__PURE__*/ Sn(Cn, 9, 1), En = /*#__PURE__*/ Sn(wn, 5, 1), Dn = function(e) {
	for (var t = e[0], n = 1; n < e.length; ++n) e[n] > t && (t = e[n]);
	return t;
}, L = function(e, t, n) {
	var r = t / 8 | 0;
	return (e[r] | e[r + 1] << 8) >> (t & 7) & n;
}, On = function(e, t) {
	var n = t / 8 | 0;
	return (e[n] | e[n + 1] << 8 | e[n + 2] << 16) >> (t & 7);
}, kn = function(e) {
	return (e + 7) / 8 | 0;
}, An = function(e, t, n) {
	return (t == null || t < 0) && (t = 0), (n == null || n > e.length) && (n = e.length), new F(e.subarray(t, n));
}, jn = [
	"unexpected EOF",
	"invalid block type",
	"invalid length/literal",
	"invalid distance",
	"stream finished",
	"no stream handler",
	,
	"no callback",
	"invalid UTF-8 data",
	"extra field too long",
	"date not in range 1980-2099",
	"filename too long",
	"stream finishing",
	"invalid zip data"
], R = function(e, t, n) {
	var r = Error(t || jn[e]);
	if (r.code = e, Error.captureStackTrace && Error.captureStackTrace(r, R), !n) throw r;
	return r;
}, Mn = function(e, t, n, r) {
	var i = e.length, a = r ? r.length : 0;
	if (!i || t.f && !t.l) return n || new F(0);
	var o = !n, s = o || t.i != 2, c = t.i;
	o && (n = new F(i * 3));
	var l = function(e) {
		var t = n.length;
		if (e > t) {
			var r = new F(Math.max(t * 2, e));
			r.set(n), n = r;
		}
	}, u = t.f || 0, d = t.p || 0, f = t.b || 0, p = t.l, m = t.d, h = t.m, g = t.n, _ = i * 8;
	do {
		if (!p) {
			u = L(e, d, 1);
			var v = L(e, d + 1, 3);
			if (d += 3, !v) {
				var y = kn(d) + 4, b = e[y - 4] | e[y - 3] << 8, x = y + b;
				if (x > i) {
					c && R(0);
					break;
				}
				s && l(f + b), n.set(e.subarray(y, x), f), t.b = f += b, t.p = d = x * 8, t.f = u;
				continue;
			}
			if (v == 1) p = Tn, m = En, h = 9, g = 5;
			else if (v == 2) {
				var S = L(e, d, 31) + 257, C = L(e, d + 10, 15) + 4, ee = S + L(e, d + 5, 31) + 1;
				d += 14;
				for (var te = new F(ee), w = new F(19), T = 0; T < C; ++T) w[pn[T]] = L(e, d + T * 3, 7);
				d += C * 3;
				for (var ne = Dn(w), re = (1 << ne) - 1, ie = Sn(w, ne, 1), T = 0; T < ee;) {
					var ae = ie[L(e, d, re)];
					d += ae & 15;
					var y = ae >> 4;
					if (y < 16) te[T++] = y;
					else {
						var E = 0, D = 0;
						for (y == 16 ? (D = 3 + L(e, d, 3), d += 2, E = te[T - 1]) : y == 17 ? (D = 3 + L(e, d, 7), d += 3) : y == 18 && (D = 11 + L(e, d, 127), d += 7); D--;) te[T++] = E;
					}
				}
				var oe = te.subarray(0, S), O = te.subarray(S);
				h = Dn(oe), g = Dn(O), p = Sn(oe, h, 1), m = Sn(O, g, 1);
			} else R(1);
			if (d > _) {
				c && R(0);
				break;
			}
		}
		s && l(f + 131072);
		for (var se = (1 << h) - 1, ce = (1 << g) - 1, le = d;; le = d) {
			var E = p[On(e, d) & se], k = E >> 4;
			if (d += E & 15, d > _) {
				c && R(0);
				break;
			}
			if (E || R(2), k < 256) n[f++] = k;
			else if (k == 256) {
				le = d, p = null;
				break;
			} else {
				var ue = k - 254;
				if (k > 264) {
					var T = k - 257, de = dn[T];
					ue = L(e, d, (1 << de) - 1) + gn[T], d += de;
				}
				var fe = m[On(e, d) & ce], pe = fe >> 4;
				fe || R(3), d += fe & 15;
				var O = yn[pe];
				if (pe > 3) {
					var de = fn[pe];
					O += On(e, d) & (1 << de) - 1, d += de;
				}
				if (d > _) {
					c && R(0);
					break;
				}
				s && l(f + 131072);
				var me = f + ue;
				if (f < O) {
					var he = a - O, ge = Math.min(O, me);
					for (he + f < 0 && R(3); f < ge; ++f) n[f] = r[he + f];
				}
				for (; f < me; ++f) n[f] = n[f - O];
			}
		}
		t.l = p, t.p = le, t.b = f, t.f = u, p && (u = 1, t.m = h, t.d = m, t.n = g);
	} while (!u);
	return f != n.length && o ? An(n, 0, f) : n.subarray(0, f);
}, Nn = /*#__PURE__*/ new F(0), Pn = /* @__PURE__ */ function() {
	function e(e, t) {
		typeof e == "function" && (t = e, e = {}), this.ondata = t;
		var n = e && e.dictionary && e.dictionary.subarray(-32768);
		this.s = {
			i: 0,
			b: n ? n.length : 0
		}, this.o = new F(32768), this.p = new F(0), n && this.o.set(n);
	}
	return e.prototype.e = function(e) {
		if (this.ondata || R(5), this.d && R(4), !this.p.length) this.p = e;
		else if (e.length) {
			var t = new F(this.p.length + e.length);
			t.set(this.p), t.set(e, this.p.length), this.p = t;
		}
	}, e.prototype.c = function(e) {
		this.s.i = +(this.d = e || !1);
		var t = this.s.b, n = Mn(this.p, this.s, this.o);
		this.ondata(An(n, t, this.s.b), this.d), this.o = An(n, this.s.b - 32768), this.s.b = this.o.length, this.p = An(this.p, this.s.p / 8 | 0), this.s.p &= 7;
	}, e.prototype.push = function(e, t) {
		this.e(e), this.c(t);
	}, e;
}(), Fn = typeof TextDecoder < "u" && /*#__PURE__*/ new TextDecoder();
try {
	Fn.decode(Nn, { stream: !0 });
} catch {}
//#endregion
//#region src/core/utils/mjzLoader.ts
function In(e, t) {
	if (t && e === "mjb") throw Error("The scene is a .mjb, which this host does not open: it opens .mjz scenes only.");
}
var Ln = "/working";
function Rn(e, t) {
	return e.FS.unmount(Ln), e.FS.mount(e.MEMFS, { root: "." }, Ln), Math.max(Date.now(), t + 1e3);
}
var zn = (e) => !e.startsWith("/") && !e.includes("\\") && !/\p{Cc}/u.test(e) && e.split("/").every((e) => e !== "" && e !== "." && e !== ".."), Bn = (e) => {
	let t = e.lastIndexOf(".");
	return t === -1 ? "" : e.slice(t).toLowerCase();
}, Vn = 67324752, Hn = 33639248, Un = 101010256, Wn = 101075792, Gn = 117853008, Kn = 1, qn = 28789, Jn = 65535, z = 4294967295, Yn = 0, Xn = 8, Zn = 3, Qn = new TextDecoder("utf-8", { ignoreBOM: !0 }), $n;
function er(e) {
	$n ??= Uint32Array.from({ length: 256 }, (e, t) => {
		for (let e = 0; e < 8; e++) t = t & 1 ? 3988292384 ^ t >>> 1 : t >>> 1;
		return t;
	});
	let t = z;
	for (let n of e) t = $n[(t ^ n) & 255] ^ t >>> 8;
	return (t ^ z) >>> 0;
}
function tr(e) {
	let t = new DataView(e.buffer, e.byteOffset, e.byteLength), n = (t, n) => {
		if (t < 0 || t + n > e.length) throw Error(`End of data reached (data length = ${e.length}, asked index = ${t + n}). Corrupted zip ?`);
		return t;
	}, r = (e) => t.getUint16(n(e, 2), !0), i = (e) => t.getUint32(n(e, 4), !0), a = (e) => i(e) + i(e + 4) * 2 ** 32, o = (t, r) => e.subarray(n(t, r), t + r), s = (n, r) => n >= 0 && n + 4 <= e.length && t.getUint32(n, !0) === r, c = (n) => {
		for (let r = e.length - 4; r >= 0; r--) if (t.getUint32(r, !0) === n) return r;
		return -1;
	}, l = c(Un);
	if (l < 0) throw Error(s(0, Vn) ? "Corrupted zip: can't find end of central directory" : "Can't find end of central directory : is this a zip file ?");
	let u = r(l + 10), d = i(l + 12), f = i(l + 16), p = f + d;
	if ([
		r(l + 4),
		r(l + 6),
		r(l + 8),
		u
	].includes(Jn) || d === z || f === z) {
		let e = c(Gn);
		if (e < 0) throw Error("Corrupted zip: can't find the ZIP64 end of central directory locator");
		if (i(e + 16) > 1) throw Error("Multi-volumes zip are not supported");
		let t = a(e + 8);
		if (!s(t, Wn) && (t = c(Wn), t < 0)) throw Error("Corrupted zip: can't find the ZIP64 end of central directory");
		u = a(t + 32), d = a(t + 40), f = a(t + 48), p = f + d + 20 + 12 + a(t + 4);
	}
	let m = l - p;
	if (m < 0) throw Error(`Corrupted zip: missing ${-m} bytes.`);
	let h = [];
	for (let e = m + f; s(e, Hn);) {
		let t = r(e + 4) >> 8, n = r(e + 8), a = r(e + 10), c = i(e + 20), l = i(e + 24), u = r(e + 28), d = r(e + 30), f = i(e + 38), p = i(e + 42);
		if (n & 1) throw Error("Encrypted zip are not supported");
		let g = /* @__PURE__ */ new Map(), _ = e + 46 + u + d;
		for (let t = e + 46 + u; t + 4 < _; t += 4 + r(t + 2)) g.set(r(t), o(t + 4, r(t + 2)));
		let v = g.get(Kn);
		if (v) {
			let e = 0, t = () => {
				if (e + 8 > v.length) throw Error("End of data reached in a ZIP64 extra field. Corrupted zip ?");
				let t = new DataView(v.buffer, v.byteOffset + e, 8);
				return e += 8, t.getUint32(0, !0) + t.getUint32(4, !0) * 2 ** 32;
			};
			l === z && (l = t()), c === z && (c = t()), p === z && (p = t());
		}
		if (c === z || l === z) throw Error("Bug or corrupted zip : didn't get enough information from the central directory");
		let y = m + p;
		if (!s(y, Vn)) throw Error("Corrupted zip or bug: unexpected signature at a local file header");
		let b = r(y + 26), x = o(y + 30, b), S = g.get(qn), C = !(n & 2048) && S && S.length >= 5 && S[0] === 1 && new DataView(S.buffer, S.byteOffset + 1, 4).getUint32(0, !0) === er(x) ? Qn.decode(S.subarray(5)) : Qn.decode(x);
		if (a !== Yn && a !== Xn) throw Error(`Corrupted zip : compression ${a} unknown (inner file : ${C})`);
		h.push({
			name: C,
			dir: !!(f & 16) || C.endsWith("/") || t === Zn && !!(f >>> 16 & 16384),
			method: a,
			data: o(y + 30 + b + r(y + 28), c),
			size: l
		}), e = _ + r(e + 32);
	}
	if (u !== 0 && h.length === 0) throw Error(`Corrupted zip or bug: expected ${u} records in central dir, got 0`);
	return h;
}
function nr(e) {
	let t = e.split("/"), n = [];
	return t.forEach((e, r) => {
		e === "." || e === "" && r !== 0 && r !== t.length - 1 || (e === ".." ? n.pop() : n.push(e));
	}), n.join("/");
}
var rr = class extends Error {}, ir = 16384;
function ar(e, t) {
	if (e.size === 0) return /* @__PURE__ */ new Uint8Array();
	if (e.method === Yn) {
		if (e.data.length > t) throw new rr();
		return e.data;
	}
	let n = [], r = 0, i = new Pn((e) => {
		if (r += e.length, r > t) throw new rr();
		n.push(e);
	}), a = 0;
	do
		i.push(e.data.subarray(a, a + ir), a + ir >= e.data.length), a += ir;
	while (a < e.data.length);
	let o = new Uint8Array(r), s = 0;
	for (let e of n) o.set(e, s), s += e.length;
	return o;
}
async function or(e, t, n, r) {
	let i = Object.create(null);
	for (let e of tr(new Uint8Array(t))) {
		let t = nr(e.name);
		i[e.dir && !t.endsWith("/") ? `${t}/` : t] = e;
	}
	let a = Object.entries(i).filter(([, e]) => !e.dir);
	if (n) {
		if (a.length > n.maxEntries) throw Error(`The .mjz holds ${a.length} files; this host opens at most ${n.maxEntries}.`);
		for (let [e] of a) if (!zn(e) || !n.extensions.includes(Bn(e))) throw Error(`The .mjz holds "${e}", which this host does not open.`);
	}
	let o = null, s = n?.maxInflatedBytes ?? Infinity;
	for (let [t, i] of a) {
		let a = t.replace(/\\/g, "/").split("/").filter((e) => e && e !== ".." && e !== ".").join("/");
		if (!a) continue;
		let c;
		try {
			c = ar(i, s);
		} catch (e) {
			throw e instanceof rr && n ? Error(`The .mjz inflates to more than ${n.maxInflatedBytes / 1048576} MB, which this host does not open.`) : e;
		}
		s -= c.length;
		let l = `${Ln}/${a}`, u = l.substring(0, l.lastIndexOf("/"));
		try {
			e.FS.mkdirTree(u, 511);
		} catch {}
		e.FS.writeFile(l, c), r !== void 0 && e.FS.utime(l, r, r), a.endsWith(".xml") && !a.includes("/") && (o = a);
	}
	if (!o) throw Error("No root XML found in .mjz archive");
	return o;
}
//#endregion
//#region src/core/scene/seeThrough.ts
var sr = .4, cr = 2 ** 53 - 1;
function lr(e) {
	let t = e.clone();
	return t.transparent = !0, t.opacity = sr, t.depthTest = !1, t.depthWrite = !1, t;
}
var ur = class {
	constructor() {
		this.own = /* @__PURE__ */ new Map();
	}
	apply(e) {
		for (let t of e) t?.traverse((e) => {
			let t = e;
			t.isMesh && !this.own.has(t) && (this.own.set(t, {
				material: t.material,
				castShadow: t.castShadow,
				renderOrder: t.renderOrder
			}), t.material = Array.isArray(t.material) ? t.material.map(lr) : lr(t.material), t.castShadow = !1, t.renderOrder = cr);
		});
	}
	asOwn(e) {
		let t = [...this.own.keys()].map((e) => {
			let t = {
				material: e.material,
				castShadow: e.castShadow,
				renderOrder: e.renderOrder
			};
			return Object.assign(e, this.own.get(e)), [e, t];
		});
		try {
			return e();
		} finally {
			for (let [e, n] of t) Object.assign(e, n);
		}
	}
	restore() {
		for (let [e, t] of this.own) {
			for (let t of [e.material].flat()) t.dispose();
			Object.assign(e, t);
		}
		this.own.clear();
	}
}, dr = new s().setHex(16737095, v);
function fr(e) {
	e.userData.interactionGizmo = !0, e.traverse((e) => {
		e.userData.interactionGizmo = !0;
	});
}
var pr = class e {
	static {
		this.SHAFT_RADIUS = {
			rest: .002,
			full: .032
		};
	}
	static {
		this.HEAD_RADIUS = {
			rest: .01,
			full: .075
		};
	}
	static {
		this.HEAD_HEIGHT = {
			rest: .035,
			full: .25
		};
	}
	static {
		this.HALF_FORCE = 100;
	}
	static {
		this.UP = new w(0, 1, 0);
	}
	constructor(e) {
		this.group = new T(), this.scene = e, this.material = Ne(new oe({
			color: dr,
			transparent: !0,
			opacity: .5,
			metalness: 0,
			roughness: .2
		})), this.shaft = new t(new D(1, 1, 1), this.material), this.head = new t(new re(1, 1), this.material), this.group.add(this.shaft, this.head), this.group.visible = !1, fr(this.group), e.add(this.group);
	}
	show(t, n, r) {
		let i = n.clone().sub(t), a = i.length();
		if (a <= .001) {
			this.hide();
			return;
		}
		this.group.visible = !0, this.group.position.copy(t), this.group.quaternion.setFromUnitVectors(e.UP, i.normalize());
		let o = Number.isFinite(r) && r > 0 ? r : 0, s = o / (o + e.HALF_FORCE), c = ({ rest: e, full: t }) => e + (t - e) * s, l = c(e.SHAFT_RADIUS), u = c(e.HEAD_RADIUS), d = Math.max(.001, a - c(e.HEAD_HEIGHT)), f = a - d;
		this.shaft.scale.set(l, d, l), this.shaft.position.y = d / 2, this.head.scale.set(u, f, u), this.head.position.y = d + f / 2;
	}
	hide() {
		this.group.visible = !1;
	}
	dispose() {
		this.scene.remove(this.group), this.shaft.geometry.dispose(), this.head.geometry.dispose(), this.material.dispose();
	}
}, mr = class e {
	static {
		this.LIFETIME = .25;
	}
	static {
		this.RADIUS = .12;
	}
	constructor(n) {
		this.age = e.LIFETIME, this.scene = n, this.material = Ne(new se({
			color: dr,
			transparent: !0,
			opacity: 0,
			side: 2,
			depthWrite: !1
		})), this.mesh = new t(new f(.75, 1, 32), this.material), this.mesh.visible = !1, fr(this.mesh), n.add(this.mesh);
	}
	fire(e, t) {
		this.mesh.position.copy(e), t && this.mesh.quaternion.setFromUnitVectors(new w(0, 0, 1), t.clone().normalize()), this.age = 0, this.mesh.visible = !0;
	}
	hide() {
		this.age = e.LIFETIME, this.mesh.visible = !1;
	}
	update(t) {
		if (this.age >= e.LIFETIME) return;
		this.age = Math.min(e.LIFETIME, this.age + t);
		let n = this.age / e.LIFETIME, r = e.RADIUS * (.3 + n);
		this.mesh.scale.setScalar(r), this.material.opacity = .7 * (1 - n), this.age >= e.LIFETIME && (this.mesh.visible = !1);
	}
	dispose() {
		this.scene.remove(this.mesh), this.mesh.geometry.dispose(), this.material.dispose();
	}
}, hr = [
	"view",
	"pull",
	"push",
	"weld"
], gr = [
	{
		id: "view",
		label: "View",
		params: []
	},
	{
		id: "pull",
		label: "Pull",
		params: [{
			name: "stiffness",
			label: "Stiffness",
			unit: "1/s²",
			type: "slider",
			min: 0,
			max: 2500,
			softMin: 0,
			softMax: 500,
			step: 10,
			default: 100
		}]
	},
	{
		id: "push",
		label: "Push",
		params: [{
			name: "impulse",
			label: "Impulse",
			unit: "N·s",
			type: "slider",
			min: .1,
			max: 500,
			softMin: .1,
			softMax: 50,
			step: .1,
			default: 10
		}]
	},
	{
		id: "weld",
		label: "Grab",
		params: [{
			name: "softness",
			label: "Softness",
			unit: "s",
			type: "slider",
			min: .004,
			max: .2,
			step: .002,
			default: .02
		}, {
			name: "torqueScale",
			label: "Hold rotation",
			unit: "",
			type: "checkbox",
			min: 0,
			max: 1,
			step: 1,
			default: 1
		}]
	}
], _r = "pull";
function vr(e) {
	let t = gr.find((t) => t.id === e);
	if (!t) throw Error(`Unknown interaction mode: ${e}`);
	return t;
}
function yr() {
	let e = {};
	for (let t of gr) {
		let n = {};
		for (let e of t.params) n[e.name] = e.default;
		e[t.id] = n;
	}
	return e;
}
function br(e, t) {
	return Number.isFinite(t) ? e.type === "checkbox" ? +(t >= .5) : Math.min(e.max, Math.max(e.min, t)) : e.default;
}
//#endregion
//#region src/core/interaction/pointer.ts
var xr = class {
	constructor(e) {
		this.handlers = null, this.raycaster = new le(), this.ndc = new C(), this.ray = new w(), this.direction = new w(), this.pointerId = null, this.hit = null, this.downX = 0, this.downY = 0, this.travel = 0, this.onPointerDown = (e) => {
			if (this.pointerId !== null || !this.handlers || e.pointerType === "mouse" && e.button !== 0) return;
			this.updateNdc(e.clientX, e.clientY);
			let t = this.pick();
			if (!t) return;
			this.hit = t, this.downX = e.clientX, this.downY = e.clientY, this.travel = 0;
			let n = this.current(), r = n ? this.handlers.onDown(n) : "none";
			r === "none" ? this.hit = null : (this.pointerId = e.pointerId, r === "exclusive" && (this.controls.enabled = !1));
		}, this.onPointerMove = (e) => {
			if (e.pointerId !== this.pointerId) return;
			this.updateNdc(e.clientX, e.clientY), this.travel = Math.max(this.travel, Math.hypot(e.clientX - this.downX, e.clientY - this.downY));
			let t = this.current();
			t && this.handlers?.onMove(t);
		}, this.onPointerUp = (e) => {
			if (e.pointerId !== this.pointerId) return;
			this.updateNdc(e.clientX, e.clientY), this.travel = Math.max(this.travel, Math.hypot(e.clientX - this.downX, e.clientY - this.downY));
			let t = this.current();
			this.release(), t && this.handlers?.onUp(t);
		}, this.onPointerCancel = (e) => {
			e.pointerId === this.pointerId && this.cancel();
		}, this.scene = e.scene, this.renderer = e.renderer, this.container = e.container, this.controls = e.controls, this.camera = e.camera, this.actableBodyIds = e.actableBodyIds ?? null, this.raycaster.params.Line.threshold = .1, this.container.addEventListener("pointerdown", this.onPointerDown, !0), document.addEventListener("pointermove", this.onPointerMove, !0), document.addEventListener("pointerup", this.onPointerUp, !0), document.addEventListener("pointercancel", this.onPointerCancel, !0);
	}
	setHandlers(e) {
		this.pointerId !== null && this.release(), this.handlers = e;
	}
	setActableBodyIds(e) {
		this.actableBodyIds = e;
	}
	setCamera(e) {
		this.camera = e;
	}
	get active() {
		return this.pointerId !== null;
	}
	current() {
		return this.hit ? (this.raycaster.setFromCamera(this.ndc, this.camera), this.direction.copy(this.raycaster.ray.direction), this.ray.copy(this.raycaster.ray.origin).addScaledVector(this.direction, this.hit.distance), {
			hit: this.hit,
			ray: this.ray,
			direction: this.direction,
			travel: this.travel
		}) : null;
	}
	release() {
		this.pointerId = null, this.hit = null, this.travel = 0, this.controls.enabled = !0;
	}
	cancel() {
		this.pointerId !== null && (this.release(), this.handlers?.onCancel());
	}
	dispose() {
		this.container.removeEventListener("pointerdown", this.onPointerDown, !0), document.removeEventListener("pointermove", this.onPointerMove, !0), document.removeEventListener("pointerup", this.onPointerUp, !0), document.removeEventListener("pointercancel", this.onPointerCancel, !0), this.release(), this.handlers = null;
	}
	updateNdc(e, t) {
		let n = this.renderer.domElement.getBoundingClientRect();
		this.ndc.x = (e - n.left) / n.width * 2 - 1, this.ndc.y = -((t - n.top) / n.height) * 2 + 1, this.raycaster.setFromCamera(this.ndc, this.camera);
	}
	pick() {
		for (let e of this.raycaster.intersectObjects(this.scene.children, !0)) {
			let t = e.object;
			if (Cr(t)) continue;
			let n = Sr(t);
			if (n !== null && (!this.actableBodyIds || this.actableBodyIds.has(n))) return {
				bodyId: n,
				object: t,
				point: e.point.clone(),
				normal: wr(e, this.raycaster.ray.direction),
				distance: e.distance
			};
		}
		return null;
	}
};
function Sr(e) {
	return !("bodyID" in e) || typeof e.bodyID != "number" ? null : e.bodyID > 0 ? e.bodyID : null;
}
function Cr(e) {
	let t = e;
	for (; t;) {
		if (t.userData?.ignoreDragForce === !0 || t.userData?.interactionGizmo === !0) return !0;
		t = t.parent;
	}
	return !1;
}
function wr(e, t) {
	let n = e.face?.normal;
	if (!n) return null;
	let r = n.clone().applyNormalMatrix(new ae().getNormalMatrix(e.object.matrixWorld)).normalize();
	return r.lengthSq() < 1e-12 ? null : r.dot(t) > 0 ? r.negate() : r;
}
//#endregion
//#region src/core/interaction/perturbForce.ts
function Tr(e, t, n, r, i) {
	let { DoubleBuffer: a } = e, o = new a(3 * t.nv), s = new a(3 * t.nv);
	try {
		e.mj_jac(t, n, o, null, [
			i[0],
			i[1],
			i[2]
		], r);
		let a = o.GetView();
		e.mj_solveM(t, n, s, a);
		let c = s.GetView(), l = 0;
		for (let e = 0; e < a.length; e++) l += a[e] * c[e];
		return l === 0 ? 1 : 3 / Math.max(l, 1e-15);
	} finally {
		o.delete(), s.delete();
	}
}
function Er(e, t, n, r, i) {
	r.select = i.bodyId, r.active = e.mjtPertBit.mjPERT_TRANSLATE.value, r.localmass = i.localmass, r.localpos.set(i.localPoint), r.refselpos.set(i.targetPoint), e.mjv_applyPerturbForce(t, n, r);
}
var Dr = 6, Or = [
	1,
	0,
	0,
	0,
	1,
	0,
	0,
	0,
	1
];
function kr(e, t, n, r, i) {
	let a = n * Dr, o = t.xfrc_applied.subarray(a, a + Dr), s = [
		0,
		1,
		2
	].map((e) => t.xipos[n * 3 + e]);
	e.mju_transformSpatial(o, [
		0,
		0,
		0,
		i[0],
		i[1],
		i[2]
	], 1, s, [
		r[0],
		r[1],
		r[2]
	], Or);
	for (let e = 0; e < 3; e++) {
		let t = o[e];
		o[e] = o[e + 3], o[e + 3] = t;
	}
}
function Ar(e, t) {
	let n = t * Dr, r = e.xfrc_applied;
	return Math.hypot(r[n], r[n + 1], r[n + 2]);
}
function jr(e, t) {
	let n = t * Dr;
	if (!(n + Dr > e.xfrc_applied.length)) for (let t = 0; t < Dr; t++) e.xfrc_applied[n + t] = 0;
}
//#endregion
//#region src/core/interaction/wrench.ts
var Mr = class {
	constructor() {
		this.written = /* @__PURE__ */ new Set();
	}
	begin(e) {
		for (let t of this.written) jr(e, t);
		this.written.clear();
	}
	pull(e, t, n, r, i) {
		return Er(e, t, n, r, i), this.written.add(i.bodyId), Ar(n, i.bodyId);
	}
	push(e, t, n, r, i) {
		kr(e, t, n, r, i), this.written.add(n);
	}
	clear(e) {
		if (e) for (let t of this.written) jr(e, t);
		this.written.clear();
	}
	forget() {
		this.written.clear();
	}
};
//#endregion
//#region src/core/observation/math.ts
function Nr(e, t) {
	let n = e[0] ?? 1, r = e[1] ?? 0, i = e[2] ?? 0, a = e[3] ?? 0, o = t[0] ?? 1, s = t[1] ?? 0, c = t[2] ?? 0, l = t[3] ?? 0;
	return [
		n * o - r * s - i * c - a * l,
		n * s + r * o + i * l - a * c,
		n * c - r * l + i * o + a * s,
		n * l + r * c - i * s + a * o
	];
}
function Pr(e) {
	let t = e[0] ?? 1, n = e[1] ?? 0, r = e[2] ?? 0, i = e[3] ?? 0, a = t * t + n * n + r * r + i * i;
	if (a < 1e-9) return [
		1,
		0,
		0,
		0
	];
	let o = 1 / a;
	return [
		t * o,
		-n * o,
		-r * o,
		-i * o
	];
}
function Fr(e, t) {
	let n = e[0] ?? 1, r = e[1] ?? 0, i = e[2] ?? 0, a = e[3] ?? 0, o = t[0] ?? 0, s = t[1] ?? 0, c = t[2] ?? 0, l = 2 * (i * c - a * s), u = 2 * (a * o - r * c), d = 2 * (r * s - i * o), f = i * d - a * u, p = a * l - r * d, m = r * u - i * l;
	return [
		o + n * l + f,
		s + n * u + p,
		c + n * d + m
	];
}
function Ir(e, t) {
	let n = e[0] ?? 1, r = e[1] ?? 0, i = e[2] ?? 0, a = e[3] ?? 0, o = t[0] ?? 0, s = t[1] ?? 0, c = t[2] ?? 0, l = 2 * (i * c - a * s), u = 2 * (a * o - r * c), d = 2 * (r * s - i * o), f = i * d - a * u, p = a * l - r * d, m = r * u - i * l;
	return [
		o - n * l + f,
		s - n * u + p,
		c - n * d + m
	];
}
function Lr(e) {
	let t = e[0] ?? 1, n = e[1] ?? 0, r = e[2] ?? 0, i = e[3] ?? 0, a = Math.atan2(2 * (t * i + n * r), 1 - 2 * (r * r + i * i));
	return [
		Math.cos(a / 2),
		0,
		0,
		Math.sin(a / 2)
	];
}
function Rr(e) {
	return e > 0 ? Math.sqrt(e) : 0;
}
function zr(e) {
	let t = (t) => e[t] ?? 0, [n, r, i, a, o, s, c, l, u] = [
		t(0),
		t(1),
		t(2),
		t(3),
		t(4),
		t(5),
		t(6),
		t(7),
		t(8)
	], d = [
		Rr(1 + n + o + u),
		Rr(1 + n - o - u),
		Rr(1 - n + o - u),
		Rr(1 - n - o + u)
	], f = [
		[
			d[0] * d[0],
			l - s,
			i - c,
			a - r
		],
		[
			l - s,
			d[1] * d[1],
			a + r,
			i + c
		],
		[
			i - c,
			a + r,
			d[2] * d[2],
			s + l
		],
		[
			a - r,
			c + i,
			l + s,
			d[3] * d[3]
		]
	], p = 0;
	for (let e = 1; e < 4; e++) d[e] > d[p] && (p = e);
	let m = 2 * Math.max(d[p], .1);
	return f[p].map((e) => e / m);
}
//#endregion
//#region src/core/interaction/modes/mode.ts
function Br(e, t, n) {
	let r = A(n), i = Ir([
		0,
		1,
		2,
		3
	].map((n) => e.xquat[t * 4 + n]), [
		r.x - e.xpos[t * 3 + 0],
		r.y - e.xpos[t * 3 + 1],
		r.z - e.xpos[t * 3 + 2]
	]);
	return [
		i[0],
		i[1],
		i[2]
	];
}
function Vr(e, t) {
	return e.updateWorldMatrix(!0, !1), e.localToWorld(j(t));
}
function Hr(e) {
	let t = A(e);
	return [
		t.x,
		t.y,
		t.z
	];
}
//#endregion
//#region src/core/interaction/modes/pull.ts
var Ur = class {
	constructor() {
		this.id = "pull", this.bodyId = 0, this.grab = [
			0,
			0,
			0
		], this.localmass = 1, this.force = 0;
	}
	onDown(e, t) {
		let { mujoco: n, mjModel: r, mjData: i } = t.sim();
		return !r || !i || e.hit.bodyId <= 0 ? "none" : (this.bodyId = e.hit.bodyId, this.force = 0, this.grab = Br(i, this.bodyId, e.hit.point), this.localmass = Tr(n, r, i, this.bodyId, Hr(e.hit.point)), "exclusive");
	}
	onUp(e, t) {
		this.onCancel(t);
	}
	onCancel(e) {
		this.bodyId = 0, e.arrow.hide();
	}
	preStep(e, t) {
		if (!e || this.bodyId <= 0) return;
		let { mujoco: n, mjModel: r, mjData: i, controlDt: a } = t.sim();
		r && i && (r.vis.map.stiffness = Math.min(t.params().stiffness, 1 / (a * a)), this.force = t.wrench.pull(n, r, i, t.perturb(), {
			bodyId: this.bodyId,
			localPoint: this.grab,
			targetPoint: Hr(e.ray),
			localmass: this.localmass
		}));
	}
	frame(e, t) {
		if (!e || this.bodyId <= 0) return;
		let n = t.sim().bodies?.[this.bodyId];
		n && t.arrow.show(Vr(n, this.grab), e.ray, this.force);
	}
}, Wr = class {
	constructor() {
		this.id = "push", this.pending = null;
	}
	onDown(e) {
		return e.hit.bodyId > 0 ? "shared" : "none";
	}
	onUp(e, t) {
		if (e.travel >= 8) return;
		let { hit: n } = e, r = n.normal ? n.normal.clone().negate() : e.direction.clone();
		r.lengthSq() < 1e-12 || (this.pending = {
			bodyId: n.bodyId,
			point: Hr(n.point),
			direction: Hr(r.normalize())
		}, t.ring.fire(n.point, n.normal));
	}
	onCancel(e) {
		this.pending = null, e.ring.hide();
	}
	preStep(e, t) {
		let { mujoco: n, mjData: r, controlDt: i } = t.sim();
		if (!this.pending || !r) return;
		let a = t.params().impulse / Math.max(i, 1e-4), { direction: o } = this.pending;
		t.wrench.push(n, r, this.pending.bodyId, this.pending.point, [
			o[0] * a,
			o[1] * a,
			o[2] * a
		]), this.pending = null;
	}
	frame(e, t, n) {
		t.ring.update(n);
	}
}, Gr = class {
	constructor() {
		this.id = "view";
	}
	onDown() {
		return "none";
	}
	onCancel() {}
	preStep() {}
};
//#endregion
//#region src/core/scene/mjcfInject.ts
function Kr(e, t) {
	let n = e.lastIndexOf("</mujoco>");
	if (n < 0) throw Error("appendToMjcf: scene XML has no closing </mujoco>");
	return `${e.slice(0, n)}${t}${e.slice(n)}`;
}
function qr(e, t) {
	return new TextDecoder().decode(e.FS.readFile(t));
}
function Jr(e) {
	return /\bname\s*=\s*"[^"/]*\/[^"]*"/.test(e);
}
//#endregion
//#region src/core/interaction/grabInject.ts
var Yr = "mjswan_ptr_anchor", Xr = "mjswan_ptr_hold", Zr = `  <worldbody>\n    <body name="${Yr}" mocap="true" pos="0 0 100"/>\n  </worldbody>\n  <equality>\n    <weld name="${Xr}" body1="${Yr}" body2="world" active="false" torquescale="1" solref="0.02 1" solimp="0.95 0.99 0.001"/>\n  </equality>\n`;
function Qr(e) {
	return Kr(e, Zr);
}
//#endregion
//#region src/core/interaction/modes/weld.ts
var $r = [
	1,
	0,
	0,
	0
], ei = [
	0,
	0,
	100
], ti = class {
	constructor() {
		this.id = "weld", this.held = 0;
	}
	unavailable(e) {
		return e.weld.has("mjswan_ptr_hold") ? null : "This scene was built without a grab anchor.";
	}
	onDown(e, t) {
		let { mujoco: n, mjModel: r, mjData: i } = t.sim();
		if (!r || !i || e.hit.bodyId <= 0) return "none";
		let a = n.mj_name2id(r, n.mjtObj.mjOBJ_BODY.value, Yr);
		if (a < 0 || t.weld.holderOf(e.hit.bodyId) !== null) return "none";
		this.moveAnchor(t, Hr(e.hit.point)), n.mj_forward(r, i);
		let o = t.params();
		return t.weld.hold(r, i, "mjswan_ptr_hold", a, e.hit.bodyId, {
			torqueScale: o.torqueScale,
			solrefTime: o.softness
		}) ? (this.held = e.hit.bodyId, t.setCursor("grabbing"), "exclusive") : "none";
	}
	onUp(e, t) {
		this.onCancel(t);
	}
	onCancel(e) {
		let { mjData: t } = e.sim();
		t ? (e.weld.release(t, Xr), this.moveAnchor(e, ei), this.held = 0, e.setCursor("")) : (this.held = 0, e.setCursor(""));
	}
	preStep(e, t) {
		let { mjData: n } = t.sim();
		e && this.held && n && this.moveAnchor(t, Hr(e.ray));
	}
	moveAnchor(e, t) {
		let { mujoco: n, mjModel: r, mjData: i } = e.sim();
		if (!r || !i) return;
		let a = n.mj_name2id(r, n.mjtObj.mjOBJ_BODY.value, Yr);
		if (a < 0) return;
		let o = r.body_mocapid[a];
		if (!(o < 0)) {
			for (let e = 0; e < 3; e++) i.mocap_pos[o * 3 + e] = t[e];
			for (let e = 0; e < 4; e++) i.mocap_quat[o * 4 + e] = $r[e];
		}
	}
};
function ni(e, t, n) {
	return e.unavailable?.(t) ?? (n && e.id !== "view" ? "Disabled when stopped" : null);
}
var ri = class {
	constructor(e) {
		this.wrench = new Mr(), this.modes = /* @__PURE__ */ new Map(), this.values = yr(), this.active = _r, this.perturbHandle = null, this.frameTime = 0, this.readSim = e.sim, this.weld = e.weld, this.paused = e.paused ?? (() => !1), this.canvas = e.renderer.domElement, this.arrow = new pr(e.scene), this.ring = new mr(e.scene);
		for (let e of [
			new Gr(),
			new Ur(),
			new Wr(),
			new ti()
		]) this.modes.set(e.id, e);
		this.pointer = new xr({
			scene: e.scene,
			renderer: e.renderer,
			camera: e.camera,
			container: e.container,
			controls: e.controls
		}), this.pointer.setHandlers({
			onDown: (e) => this.onDown(e),
			onMove: (e) => this.current()?.onMove?.(e, this.context()),
			onUp: (e) => this.current()?.onUp?.(e, this.context()),
			onCancel: () => this.current()?.onCancel(this.context())
		}), this.refreshPickable();
	}
	getMode() {
		return this.active;
	}
	setMode(e) {
		this.modes.has(e) && e !== this.active && (this.cancel(), this.active = e, this.refreshPickable());
	}
	getParams(e) {
		return this.values[e] ?? {};
	}
	setParam(e, t, n) {
		let r = vr(e).params.find((e) => e.name === t);
		r && (this.values[e][t] = br(r, n));
	}
	report() {
		return gr.map((e) => {
			let t = this.modes.get(e.id), n = t ? ni(t, this.context(), this.paused()) : null, r = t !== void 0;
			return {
				id: e.id,
				label: e.label,
				available: r && n === null,
				reason: r ? n ?? void 0 : "Not implemented yet."
			};
		});
	}
	cancel() {
		this.pointer.cancel(), this.current()?.onCancel(this.context()), this.wrench.clear(this.readSim().mjData), this.arrow.hide();
	}
	onReset() {
		let { mjModel: e, mjData: t } = this.readSim();
		this.current()?.onCancel(this.context()), e && this.weld.restore(e, t), this.wrench.clear(t), this.pointer.release(), this.arrow.hide();
	}
	onSceneLoaded() {
		let { mjModel: e } = this.readSim();
		e && this.setParam("pull", "stiffness", e.vis.map.stiffness), this.pointer.release(), this.current()?.onCancel(this.context()), this.wrench.forget(), this.arrow.hide(), this.refreshPickable();
	}
	preStep() {
		let e = this.readSim();
		e.mjData && (this.wrench.begin(e.mjData), this.current()?.preStep(this.pointer.current(), this.context()));
	}
	frame() {
		let e = this.readSim().mjData?.time ?? 0, t = Math.max(0, e - this.frameTime);
		this.frameTime = e, this.current()?.frame?.(this.pointer.current(), this.context(), t);
	}
	dispose() {
		this.canvas.style.cursor = "", this.pointer.dispose(), this.arrow.dispose(), this.ring.dispose(), this.perturbHandle?.delete(), this.perturbHandle = null;
	}
	onDown(e) {
		let t = this.current();
		if (!t) return "none";
		let n = this.context();
		return ni(t, n, this.paused()) === null ? t.onDown(e, n) : "none";
	}
	current() {
		return this.modes.get(this.active);
	}
	refreshPickable() {
		this.pointer.setActableBodyIds(this.readSim().dynamicBodyIds);
	}
	context() {
		return {
			sim: this.readSim,
			params: () => this.values[this.active],
			wrench: this.wrench,
			perturb: () => this.getPerturb(),
			arrow: this.arrow,
			ring: this.ring,
			weld: this.weld,
			setCursor: (e) => {
				this.canvas.style.cursor = e;
			}
		};
	}
	getPerturb() {
		return this.perturbHandle ||= new (this.readSim()).mujoco.MjvPerturb(), this.perturbHandle;
	}
}, ii = Re([
	0,
	1,
	2
]), ai = [
	"plane",
	"hfield",
	"sphere",
	"capsule",
	"ellipsoid",
	"cylinder",
	"box",
	"mesh",
	"sdf"
], oi = class {
	constructor(e) {
		this.mujoco = e, this.raycaster = new le(), this.ndc = new C(), this.rotation = new _(), this.turn = new y(), this.geomId = null, this.normal = null;
	}
	pick(e, t, n, r, i, a) {
		if (!r.width || !r.height) return null;
		this.ndc.set((i - r.left) / r.width * 2 - 1, -((a - r.top) / r.height) * 2 + 1), this.raycaster.setFromCamera(this.ndc, n);
		let o = A(this.raycaster.ray.origin), s = A(this.raycaster.ray.direction);
		this.geomId ??= new this.mujoco.IntBuffer(1), this.normal ??= new this.mujoco.DoubleBuffer(3);
		let c = this.mujoco.mj_ray(e, t, [
			o.x,
			o.y,
			o.z
		], [
			s.x,
			s.y,
			s.z
		], ii, !0, -1, this.geomId, this.normal);
		if (c < 0) return null;
		let l = this.geomId.GetView()[0], u = this.normal.GetView(), d = u[0] * s.x + u[1] * s.y + u[2] * s.z > 0 ? -1 : 1, f = t.geom_xmat, p = l * 9, m = this.turn.setFromRotationMatrix(this.rotation.set(f[p], f[p + 1], f[p + 2], 0, f[p + 3], f[p + 4], f[p + 5], 0, f[p + 6], f[p + 7], f[p + 8], 0, 0, 0, 0, 1));
		return {
			point: [
				o.x + s.x * c,
				o.y + s.y * c,
				o.z + s.z * c
			],
			normal: [
				u[0] * d,
				u[1] * d,
				u[2] * d
			],
			geom: l,
			body: e.geom_bodyid[l],
			name: this.mujoco.mj_id2name(e, this.mujoco.mjtObj.mjOBJ_GEOM.value, l) ?? "",
			type: ai[e.geom_type[l]],
			size: [
				e.geom_size[l * 3],
				e.geom_size[l * 3 + 1],
				e.geom_size[l * 3 + 2]
			],
			rgba: Oe(e, l),
			pos: [
				t.geom_xpos[l * 3],
				t.geom_xpos[l * 3 + 1],
				t.geom_xpos[l * 3 + 2]
			],
			quat: [
				m.w,
				m.x,
				m.y,
				m.z
			]
		};
	}
	dispose() {
		this.geomId?.delete(), this.normal?.delete(), this.geomId = null, this.normal = null;
	}
}, si = .005, ci = [
	new w(1, 0, 0),
	new w(0, 1, 0),
	new w(0, 0, 1)
];
function li(e) {
	switch (e) {
		case "box":
		case "ellipsoid": return [
			{
				axis: 0,
				index: 0
			},
			{
				axis: 1,
				index: 1
			},
			{
				axis: 2,
				index: 2
			}
		];
		case "plane": return [{
			axis: 0,
			index: 0
		}, {
			axis: 1,
			index: 1
		}];
		case "sphere": return [{
			axis: 0,
			index: 0
		}];
		case "capsule":
		case "cylinder": return [{
			axis: 0,
			index: 0
		}, {
			axis: 2,
			index: 1
		}];
	}
}
function ui(e, t, n) {
	switch (e) {
		case "sphere": return t[0];
		case "capsule": return n === 2 ? t[0] + t[1] : t[0];
		case "cylinder": return n === 2 ? t[1] : t[0];
		case "plane": return n === 2 ? 0 : t[n];
		default: return t[n];
	}
}
var di = (e) => new y(e[1], e[2], e[3], e[0]);
function fi(e, t) {
	return ci[t].clone().applyQuaternion(di(e));
}
function pi(e, t, n, r) {
	let i = [...e.size], a = Math.max(si, i[n] + r / 2) - i[n];
	i[n] += a;
	let o = new w().setComponent(t, a);
	return t !== 2 && (e.type === "sphere" || e.type === "capsule") && (o.z += a), o.applyQuaternion(di(e.quat)), {
		...e,
		size: i,
		pos: e.pos.map((e, t) => e + o.getComponent(t))
	};
}
function mi(e, t, n) {
	return {
		...e,
		pos: e.pos.map((e, r) => r === t ? e + n : e)
	};
}
function hi(e, t, n) {
	let r = di(e.quat).multiply(new y().setFromAxisAngle(ci[t], n));
	return {
		...e,
		quat: [
			r.w,
			r.x,
			r.y,
			r.z
		]
	};
}
var B = {
	gap: 6,
	length: 56,
	head: 14,
	shaft: 1.5,
	headRadius: 5,
	hit: 10
}, gi = {
	radius: 64,
	tube: 1.5,
	hit: 8
}, _i = [
	[
		.93,
		.26,
		.3
	],
	[
		.38,
		.78,
		.22
	],
	[
		.2,
		.5,
		1
	]
], vi = .85, yi = .97, bi = new w(0, 1, 0), xi = new w(0, 0, 1), Si = class {
	constructor(e, t) {
		if (this.kind = e, this.type = t, this.group = new T(), this.parts = [], this.geometries = [], this.hitMaterial = new se({ visible: !1 }), e !== "turn") {
			let n = B.gap + B.length, r = new D(B.shaft, B.shaft, B.length - B.head, 8);
			r.translate(0, B.gap + (B.length - B.head) / 2, 0);
			let i = new re(B.headRadius, B.head, 16);
			i.translate(0, n - B.head / 2, 0);
			let a = new D(B.hit, B.hit, n, 8);
			a.translate(0, n / 2, 0), this.geometries.push(r, i, a);
			let o = e === "size" ? li(t).map(({ axis: t, index: n }) => ({
				kind: e,
				axis: t,
				index: n
			})) : [
				0,
				1,
				2
			].map((t) => ({
				kind: e,
				axis: t
			}));
			for (let e of o) this.add(e, [r, i], a);
		} else {
			let t = new ye(gi.radius, gi.tube, 6, 96), n = new ye(gi.radius, gi.hit, 6, 48);
			this.geometries.push(t, n);
			for (let r of [
				0,
				1,
				2
			]) this.add({
				kind: e,
				axis: r
			}, [t], n);
		}
		this.group.userData.interactionGizmo = !0;
	}
	layout(e, t, n) {
		let r = j(e.pos);
		for (let i of this.parts) {
			let { root: a, handle: o } = i, s = o.kind === "move" ? ci[o.axis] : fi(e.quat, o.axis), c = j(s.toArray());
			if (a.scale.setScalar(t), o.kind !== "turn") {
				let t = o.kind === "size" ? ui(e.type, e.size, o.axis) : 0;
				a.position.copy(r).addScaledVector(c, t), a.quaternion.setFromUnitVectors(bi, c);
				let i = n.clone().sub(a.position).normalize();
				a.visible = Math.abs(i.dot(c)) < yi;
			} else a.position.copy(r), a.quaternion.setFromUnitVectors(xi, c);
		}
		this.group.updateMatrixWorld(!0);
	}
	hit(e) {
		let t = this.parts.filter((e) => e.root.visible).map((e) => e.hit), [n] = e.intersectObjects(t, !1);
		return n ? n.object.userData.handle : null;
	}
	highlight(e) {
		for (let t of this.parts) {
			let n = e !== null && e.kind === t.handle.kind && e.axis === t.handle.axis, [r, i, a] = _i[t.handle.axis], o = n ? .45 : 0;
			for (let e of t.materials) e.color.setRGB(r + (1 - r) * o, i + (1 - i) * o, a + (1 - a) * o), e.opacity = n ? 1 : vi;
		}
	}
	dispose() {
		this.group.removeFromParent();
		for (let e of this.geometries) e.dispose();
		for (let e of this.parts) for (let t of e.materials) t.dispose();
		this.hitMaterial.dispose();
	}
	add(e, n, r) {
		let i = new T(), [a, o, c] = _i[e.axis], l = n.map(() => Ne(new se({
			color: new s().setRGB(a, o, c),
			transparent: !0,
			opacity: vi,
			depthTest: !1,
			depthWrite: !1
		})));
		n.forEach((e, n) => {
			let r = new t(e, l[n]);
			r.renderOrder = 1e3, i.add(r);
		});
		let u = new t(r, this.hitMaterial);
		u.userData.handle = e, i.add(u), i.traverse((e) => {
			e.userData.interactionGizmo = !0;
		}), this.group.add(i), this.parts.push({
			handle: e,
			root: i,
			hit: u,
			materials: l
		});
	}
}, Ci = [
	.5,
	.5,
	.5,
	1
], wi = [
	1,
	0,
	0,
	0
], Ti = Math.PI / 12, Ei = class {
	constructor(e, t, n) {
		this.scene = e, this.canvas = t, this.camera = n, this.mesh = null, this.shape = "", this.geom = null, this.handles = null, this.replaced = null, this.drag = null, this.hovered = null, this.listeners = /* @__PURE__ */ new Set(), this.raycaster = new le(), this.decode = !1, this.onPointerDown = (e) => {
			if (e.target !== this.canvas || this.drag || !this.geom || e.pointerType === "mouse" && e.button !== 0) return;
			let t = this.handleAt(e.clientX, e.clientY), n = t && this.startDrag(t, e);
			n && (e.stopImmediatePropagation(), e.preventDefault(), this.drag = n, this.setHovered(n.handle), this.canvas.style.cursor = "grabbing", this.window.addEventListener("pointermove", this.onDragMove, !0), this.window.addEventListener("pointerup", this.onDragEnd, !0), this.window.addEventListener("pointercancel", this.onDragEnd, !0));
		}, this.onDragMove = (e) => {
			let t = this.drag;
			if (!t || e.pointerId !== t.pointerId) return;
			e.stopImmediatePropagation();
			let n = this.dragTo(t, e);
			n && (this.geom = n, this.draw(), this.update(), this.emit(!1));
		}, this.onDragEnd = (e) => {
			this.drag && e.pointerId === this.drag.pointerId && (e.stopImmediatePropagation(), this.endDrag(), this.canvas.style.cursor = "grab", this.emit(!0));
		}, this.onHover = (e) => {
			this.drag || this.setHovered(this.handleAt(e.clientX, e.clientY));
		}, this.onLeave = () => {
			this.drag || this.setHovered(null);
		}, this.window = t.ownerDocument.defaultView, this.window.addEventListener("pointerdown", this.onPointerDown, !0), this.canvas.addEventListener("pointermove", this.onHover), this.canvas.addEventListener("pointerleave", this.onLeave);
	}
	show(e, r = 1) {
		if (!this.mesh) {
			let e = new he(Vt(null, -1, r));
			this.mesh = new t(new n(), e), this.mesh.castShadow = !0, this.mesh.userData.interactionGizmo = !0, this.scene.add(this.mesh);
		}
		this.geom = {
			type: e.type,
			size: Array.from(e.size),
			pos: Array.from(e.pos),
			quat: Array.from(e.quat ?? wi),
			rgba: Array.from(e.rgba ?? Ci)
		}, this.draw(), this.setHandles(e.handles), this.replace(e.replaces), this.update();
	}
	setBaseColorDecoded(e) {
		this.decode = e, this.mesh && ze(this.mesh.material, e);
	}
	hide() {
		this.setHandles(void 0), this.replace(void 0), this.geom = null, this.mesh && (this.scene.remove(this.mesh), this.mesh.geometry.dispose(), this.mesh.material.dispose(), this.mesh = null, this.shape = "");
	}
	hit(e, t) {
		return this.mesh ? this.handleAt(e, t) ? !0 : (this.aim(e, t), this.mesh.updateMatrixWorld(), this.raycaster.intersectObject(this.mesh, !1).length > 0) : !1;
	}
	onChange(e) {
		return this.listeners.add(e), () => this.listeners.delete(e);
	}
	update() {
		if (!this.handles || !this.geom) return;
		let e = j(this.geom.pos), t = this.camera.getWorldPosition(new w()), n = e.clone().sub(t).dot(this.camera.getWorldDirection(new w())), r = this.canvas.clientHeight;
		if (this.handles.group.visible = n > 0 && r > 0, !this.handles.group.visible) return;
		let i = 2 * n * Math.tan(ie.degToRad(this.camera.fov) / 2) / r;
		this.handles.layout(this.geom, i, t);
	}
	onSceneLoaded() {
		this.replaced = null;
	}
	dispose() {
		this.hide(), this.window.removeEventListener("pointerdown", this.onPointerDown, !0), this.canvas.removeEventListener("pointermove", this.onHover), this.canvas.removeEventListener("pointerleave", this.onLeave), this.listeners.clear();
	}
	draw() {
		let e = this.mesh, t = this.geom;
		if (!e || !t) return;
		let n = `${t.type} ${t.size.join(" ")}`;
		n !== this.shape && (e.geometry.dispose(), e.geometry = zt(t.type, t.size), this.shape = n);
		let [r, i, a, o] = t.rgba, s = e.material;
		s.userData.rgba = [
			r,
			i,
			a
		], ze(s, this.decode), s.opacity = o, s.transparent !== o < 1 && (s.transparent = o < 1, s.needsUpdate = !0), e.position.copy(j(t.pos)), nn(Float32Array.from(t.quat), 0, e.quaternion), Bt(t.type, t.size, e.scale);
	}
	setHandles(e) {
		let t = this.geom?.type;
		this.handles && this.handles.kind === e && this.handles.type === t || (this.endDrag(), this.handles?.dispose(), this.handles = null, this.setHovered(null), e && t && (this.handles = new Si(e, t), this.handles.highlight(null), this.scene.add(this.handles.group), this.update()));
	}
	replace(e) {
		if (this.replaced?.geom === e) return;
		for (let e of this.replaced?.meshes ?? []) e.visible = !0;
		if (this.replaced = null, e === void 0) return;
		let t = [];
		this.scene.traverse((n) => {
			n.userData.geomId === e && n.visible && !n.userData.interactionGizmo && t.push(n);
		});
		for (let e of t) e.visible = !1;
		this.replaced = {
			geom: e,
			meshes: t
		};
	}
	aim(e, t) {
		let n = this.canvas.getBoundingClientRect(), r = new C((e - n.left) / n.width * 2 - 1, -((t - n.top) / n.height) * 2 + 1);
		this.raycaster.setFromCamera(r, this.camera);
	}
	along(e, t, n, r) {
		this.aim(n, r);
		let i = A(this.raycaster.ray.origin), a = A(this.raycaster.ray.direction), o = t.dot(a), s = 1 - o * o;
		if (s < 1e-6) return null;
		let c = e.clone().sub(i);
		return (o * a.dot(c) - t.dot(c)) / s;
	}
	screenCentre(e) {
		let t = this.canvas.getBoundingClientRect(), n = j(e.pos).project(this.camera);
		return {
			x: t.left + (n.x + 1) / 2 * t.width,
			y: t.top + (1 - n.y) / 2 * t.height
		};
	}
	startDrag(e, t) {
		let n = this.geom, { pointerId: r } = t;
		if (e.kind === "size") {
			let i = fi(n.quat, e.axis), a = new w(...n.pos).addScaledVector(i, ui(n.type, n.size, e.axis)), o = this.along(a, i, t.clientX, t.clientY);
			return o === null ? null : {
				pointerId: r,
				handle: e,
				start: n,
				kind: "size",
				axis: e.axis,
				index: e.index,
				base: a,
				along: i,
				from: o
			};
		}
		if (e.kind === "move") {
			let i = new w().setComponent(e.axis, 1), a = new w(...n.pos), o = this.along(a, i, t.clientX, t.clientY);
			return o === null ? null : {
				pointerId: r,
				handle: e,
				start: n,
				kind: "move",
				axis: e.axis,
				index: -1,
				base: a,
				along: i,
				from: o
			};
		}
		let { x: i, y: a } = this.screenCentre(n), o = j(n.pos), s = j(fi(n.quat, e.axis).toArray()), c = this.camera.getWorldPosition(new w()).sub(o).dot(s) > 0, l = Math.atan2(t.clientY - a, t.clientX - i);
		return {
			pointerId: r,
			handle: e,
			start: n,
			kind: "turn",
			axis: e.axis,
			x: i,
			y: a,
			last: l,
			swept: 0,
			sign: c ? 1 : -1
		};
	}
	dragTo(e, t) {
		if (e.kind !== "turn") {
			let n = this.along(e.base, e.along, t.clientX, t.clientY);
			return n === null ? null : e.kind === "move" ? mi(e.start, e.axis, n - e.from) : pi(e.start, e.axis, e.index, n - e.from);
		}
		let n = Math.atan2(t.clientY - e.y, t.clientX - e.x);
		e.swept += Math.atan2(Math.sin(n - e.last), Math.cos(n - e.last)), e.last = n;
		let r = -e.swept * e.sign;
		return t.shiftKey && (r = Math.round(r / Ti) * Ti), hi(e.start, e.axis, r);
	}
	emit(e) {
		let t = this.geom;
		if (t) for (let n of this.listeners) n({
			...t,
			size: [...t.size],
			pos: [...t.pos],
			quat: [...t.quat],
			rgba: [...t.rgba]
		}, e);
	}
	setHovered(e) {
		let t = this.hovered;
		(t?.kind !== e?.kind || t?.axis !== e?.axis) && (this.hovered = e, this.handles?.highlight(e), e ? this.canvas.style.cursor = "grab" : t && (this.canvas.style.cursor = ""));
	}
	endDrag() {
		this.drag && (this.drag = null, this.window.removeEventListener("pointermove", this.onDragMove, !0), this.window.removeEventListener("pointerup", this.onDragEnd, !0), this.window.removeEventListener("pointercancel", this.onDragEnd, !0));
	}
	handleAt(e, t) {
		return this.handles?.group.visible ? (this.aim(e, t), this.handles.hit(this.raycaster)) : null;
	}
}, Di = [
	"index",
	"middle",
	"ring",
	"pinky"
], Oi = [
	{
		radius: .01,
		length: .04
	},
	{
		radius: .009,
		length: .025
	},
	{
		radius: .008,
		length: .019
	}
], ki = [
	{
		from: "wrist",
		to: "index-finger-phalanx-proximal",
		radius: .02,
		length: .095,
		role: "grip"
	},
	{
		from: "wrist",
		to: "pinky-finger-phalanx-proximal",
		radius: .02,
		length: .088,
		role: "grip"
	},
	{
		from: "thumb-metacarpal",
		to: "thumb-phalanx-proximal",
		radius: .014,
		length: .046,
		role: "wall"
	},
	{
		from: "thumb-phalanx-proximal",
		to: "thumb-tip",
		radius: .012,
		length: .058,
		role: "grip"
	},
	...Di.flatMap((e) => [
		{
			from: `${e}-finger-phalanx-proximal`,
			to: `${e}-finger-phalanx-intermediate`,
			...Oi[0],
			role: "wall"
		},
		{
			from: `${e}-finger-phalanx-intermediate`,
			to: `${e}-finger-phalanx-distal`,
			...Oi[1],
			role: "wall"
		},
		{
			from: `${e}-finger-phalanx-distal`,
			to: `${e}-finger-tip`,
			...Oi[2],
			role: "grip"
		}
	])
], Ai = .05, ji = .15, Mi = "contype=\"2\" conaffinity=\"1\"", Ni = `condim="6" friction="2 0.05 0.001" priority="1" solref="0.004 1" solimp="0.99 0.999 0.001" ${Mi}`, Pi = `condim="4" friction="1.5 0.02 0.001" ${Mi}`, Fi = "solref=\"0.02 1\" solimp=\"0.95 0.99 0.001\"", Ii = "group=\"2\" rgba=\"1 1 1 0.1\"", Li = 100, Ri = .005, zi = .05, Bi = 2, Vi = [
	1,
	0,
	0,
	0
], Hi = new w(0, 0, 1);
function Ui(e, t, n) {
	return `mjswan_xr${e}_${t.to}_${n}`;
}
function Wi(e) {
	return `mjswan_xr${e}_grab`;
}
function Gi() {
	return Array.from({ length: Bi }, (e, t) => Wi(t));
}
function Ki(e, t) {
	return new w((e * ki.length + t) * zi, 0, Li);
}
function qi(e) {
	let t = new y().setFromUnitVectors(Hi, e);
	return [
		t.w,
		t.x,
		t.y,
		t.z
	];
}
function Ji(e) {
	let t = [], n = [];
	for (let e = 0; e < Bi; e++) {
		for (let [r, i] of ki.entries()) {
			let { x: a, y: o, z: s } = Ki(e, r), c = `${a} ${o} ${s}`, l = `<geom type="capsule" ${`size="${i.radius} ${i.length / 2}"`} ${Ii}`;
			if (i.role === "wall") {
				t.push(`    <body name="${Ui(e, i, "body")}" mocap="true" pos="${c}">\n      ${l} ${Pi}/>\n    </body>`);
				continue;
			}
			let u = i.from === "wrist" ? ji : Ai;
			t.push(`    <body name="${Ui(e, i, "target")}" mocap="true" pos="${c}"/>`), t.push(`    <body name="${Ui(e, i, "body")}" pos="${c}">\n      <freejoint/>\n      ${l} mass="${u}" ${Ni}/>\n    </body>`), n.push(`    <weld body1="${Ui(e, i, "target")}" body2="${Ui(e, i, "body")}" ${Fi}/>`);
		}
		n.push(`    <weld name="${Wi(e)}" body1="${Ui(e, ki[0], "body")}" body2="world" active="false" torquescale="1"/>`);
	}
	return Kr(e, `  <worldbody>\n${t.join("\n")}\n  </worldbody>\n  <equality>\n${n.join("\n")}\n  </equality>\n`);
}
var Yi = class {
	constructor(e, t) {
		this.bound = [], this.handOfGeom = /* @__PURE__ */ new Map(), this.from = new w(), this.to = new w(), this.hands = e, this.weld = t;
	}
	bodyIds() {
		return this.bound.flatMap((e) => e.segments.map((e) => e.bodyId));
	}
	clear() {
		this.bound = [], this.handOfGeom = /* @__PURE__ */ new Map();
	}
	bind(e, t) {
		let n = e.mjtObj.mjOBJ_BODY.value;
		this.bound = [], this.handOfGeom = /* @__PURE__ */ new Map();
		let r = /* @__PURE__ */ new Map();
		for (let [i] of this.hands.entries()) {
			let a = [];
			for (let [o, s] of ki.entries()) {
				let c = e.mj_name2id(t, n, Ui(i, s, "body"));
				if (c < 0) continue;
				let l = s.role === "grip", u = l ? e.mj_name2id(t, n, Ui(i, s, "target")) : c;
				if (u < 0) continue;
				let d = l ? t.body_jntadr[c] : -1;
				a.push({
					segment: s,
					bodyId: c,
					geomAdr: t.body_geomadr[c],
					qposAdr: l ? t.jnt_qposadr[d] : -1,
					qvelAdr: l ? t.jnt_dofadr[d] : -1,
					mocapId: t.body_mocapid[u],
					parked: Ki(i, o),
					tracked: !1
				}), r.set(c, i);
			}
			this.bound.push({
				segments: a,
				palm: a.find((e) => e.segment === ki[0]) ?? null,
				weld: Wi(i)
			});
		}
		for (let e = 0; e < t.ngeom; e++) {
			let n = r.get(t.geom_bodyid[e]);
			n !== void 0 && this.handOfGeom.set(e, n);
		}
		this.bound.every((e) => e.segments.length === 0);
	}
	update(e, t) {
		for (let [n, r] of this.bound.entries()) {
			let i = this.hands[n]?.joints;
			for (let n of r.segments) {
				let r = i?.[n.segment.from], a = i?.[n.segment.to];
				if (!r?.visible || !a?.visible) {
					n.tracked && this.parkSegment(t, n);
					continue;
				}
				r.getWorldPosition(this.from), a.getWorldPosition(this.to);
				let o = A(this.from), s = A(this.to), c = s.clone().sub(o), l = c.length();
				if (l < Ri) continue;
				e.geom_size[n.geomAdr * 3 + 1] = l / 2;
				let u = o.clone().add(s).multiplyScalar(.5), d = qi(c.divideScalar(l));
				this.writeTarget(t, n, u, d), n.tracked ||= (this.writeBody(t, n, u, d), !0);
			}
		}
		this.settleGrabs(e, t);
	}
	park(e) {
		for (let t of this.bound) {
			for (let n of t.segments) this.parkSegment(e, n);
			this.weld.release(e, t.weld);
		}
	}
	parkSegment(e, t) {
		this.writeTarget(e, t, t.parked, Vi), this.writeBody(e, t, t.parked, Vi), t.tracked = !1;
	}
	writeTarget(e, t, n, r) {
		let i = t.mocapId * 3;
		e.mocap_pos[i + 0] = n.x, e.mocap_pos[i + 1] = n.y, e.mocap_pos[i + 2] = n.z;
		for (let n = 0; n < 4; n++) e.mocap_quat[t.mocapId * 4 + n] = r[n];
	}
	writeBody(e, t, n, r) {
		if (t.qposAdr < 0) return;
		let i = e.qpos;
		i[t.qposAdr + 0] = n.x, i[t.qposAdr + 1] = n.y, i[t.qposAdr + 2] = n.z;
		for (let e = 0; e < 4; e++) i[t.qposAdr + 3 + e] = r[e];
		for (let n = 0; n < 6; n++) e.qvel[t.qvelAdr + n] = 0;
	}
	settleGrabs(e, t) {
		let n = this.touchedBodies(e, t);
		for (let [r, i] of this.bound.entries()) {
			if (!this.weld.has(i.weld)) continue;
			let a = this.weld.heldBy(i.weld) !== null;
			if (!this.hands[r]?.inputState.pinching) {
				a && this.weld.release(t, i.weld);
				continue;
			}
			let o = n.get(r);
			!a && o !== void 0 && i.palm?.tracked && this.weld.hold(e, t, i.weld, i.palm.bodyId, o);
		}
	}
	touchedBodies(e, t) {
		let n = /* @__PURE__ */ new Map();
		for (let r = 0; r < t.ncon; r++) {
			let i = t.contact.get(r);
			if (!i) continue;
			let a = i.geom1, o = i.geom2;
			i.delete();
			let s = this.handOfGeom.get(a), c = this.handOfGeom.get(o), l = s !== void 0;
			if (l === (c !== void 0)) continue;
			let u = s ?? c, d = e.geom_bodyid[l ? o : a];
			if (d === 0) continue;
			let f = n.get(u) ?? /* @__PURE__ */ new Map();
			n.set(u, f);
			let p = f.get(d) ?? /* @__PURE__ */ new Set();
			f.set(d, p), p.add(l ? a : o);
		}
		return new Map([...n].map(([e, t]) => [e, [...t].reduce((e, t) => t[1].size > e[1].size ? t : e)[0]]));
	}
}, Xi = class {
	constructor() {
		this.neqData = 11, this.nRef = 2, this.slots = /* @__PURE__ */ new Map(), this.defaults = /* @__PURE__ */ new Map(), this.holding = /* @__PURE__ */ new Map();
	}
	bind(e, t, n) {
		this.neqData = e.mjNEQDATA, this.nRef = e.mjNREF, this.slots.clear(), this.defaults.clear(), this.holding.clear();
		let r = e.mjtObj.mjOBJ_EQUALITY.value;
		for (let i of n) {
			let n = e.mj_name2id(t, r, i);
			n < 0 || (this.slots.set(i, n), this.defaults.set(i, {
				obj1: t.eq_obj1id[n],
				obj2: t.eq_obj2id[n],
				data: Zi(t.eq_data, n, this.neqData),
				solref: Zi(t.eq_solref, n, this.nRef)
			}));
		}
	}
	has(e) {
		return this.slots.has(e);
	}
	holderOf(e) {
		for (let [t, n] of this.holding) if (n === e) return t;
		return null;
	}
	heldBy(e) {
		return this.holding.get(e) ?? null;
	}
	hold(e, t, n, r, i, a = {}) {
		let o = this.slots.get(n);
		if (o === void 0 || i <= 0 || r < 0) return !1;
		let s = this.holderOf(i);
		if (s !== null && s !== n) return !1;
		let c = [
			0,
			1,
			2,
			3
		].map((e) => t.xquat[r * 4 + e]), l = Ir(c, [
			0,
			1,
			2
		].map((e) => t.xpos[i * 3 + e] - t.xpos[r * 3 + e])), u = Nr(Pr(c), [
			0,
			1,
			2,
			3
		].map((e) => t.xquat[i * 4 + e])), d = o * this.neqData;
		for (let t = 0; t < 3; t++) e.eq_data[d + t] = 0;
		for (let t = 0; t < 3; t++) e.eq_data[d + 3 + t] = l[t];
		for (let t = 0; t < 4; t++) e.eq_data[d + 6 + t] = u[t];
		return e.eq_data[d + 10] = a.torqueScale ?? 1, a.solrefTime !== void 0 && (e.eq_solref[o * this.nRef] = a.solrefTime), e.eq_obj1id[o] = r, e.eq_obj2id[o] = i, t.eq_active[o] = 1, this.holding.set(n, i), !0;
	}
	release(e, t) {
		let n = this.slots.get(t);
		n !== void 0 && (e.eq_active[n] = 0, this.holding.delete(t));
	}
	restore(e, t) {
		for (let [n, r] of this.slots) {
			let i = this.defaults.get(n);
			i && (e.eq_obj1id[r] = i.obj1, e.eq_obj2id[r] = i.obj2, Qi(e.eq_data, r, this.neqData, i.data), Qi(e.eq_solref, r, this.nRef, i.solref), t && (t.eq_active[r] = 0));
		}
		this.holding.clear();
	}
};
function Zi(e, t, n) {
	let r = [];
	for (let i = 0; i < n; i++) r.push(e[t * n + i]);
	return r;
}
function Qi(e, t, n, r) {
	for (let i = 0; i < n; i++) e[t * n + i] = r[i];
}
//#endregion
//#region src/core/xr/locomotion.ts
var $i = new w(0, 1, 0), ea = .15, ta = 1.5, na = 90, ra = new w(), ia = new w(), aa = new w(), oa = new y();
function sa(e) {
	let t = e.axes, [n, r] = t.length >= 4 ? [t[2], t[3]] : [t[0], t[1]];
	return [ca(n ?? 0), ca(r ?? 0)];
}
function ca(e) {
	return Math.abs(e) < ea ? 0 : e;
}
function la(e, t, n, r) {
	if (!n || r <= 0) return;
	let i = null, a = 0;
	for (let e of n.inputSources) {
		if (!e.gamepad) continue;
		let [t, n] = sa(e.gamepad);
		e.handedness === "right" ? a = t : i = [t, n];
	}
	i && ua(e, t, i[0], i[1], r), a !== 0 && da(e, t, a, r);
}
function ua(e, t, n, r, i) {
	(n !== 0 || r !== 0) && (t.getWorldDirection(ra), ra.y = 0, !(ra.lengthSq() < 1e-6) && (ra.normalize(), ia.crossVectors(ra, $i).normalize(), e.position.addScaledVector(ra, -r * ta * i), e.position.addScaledVector(ia, n * ta * i)));
}
function da(e, t, n, r) {
	let i = -n * na * r * Math.PI / 180;
	oa.setFromAxisAngle($i, i), t.getWorldPosition(aa), e.position.sub(aa).applyQuaternion(oa).add(aa), e.quaternion.premultiply(oa).normalize();
}
//#endregion
//#region src/core/xr/session.ts
var fa = ["vr", "ar"], pa = {
	vr: "immersive-vr",
	ar: "immersive-ar"
}, ma = {
	vr: {
		enter: "Enter VR",
		exit: "Exit VR"
	},
	ar: {
		enter: "Start AR",
		exit: "Stop AR"
	}
};
function ha(e, t) {
	return fa.filter((t) => e[t]).map((e) => ({
		id: e,
		label: t === e ? ma[e].exit : ma[e].enter,
		active: t === e
	}));
}
function ga(e, t) {
	let n = e === "vr" ? [
		"local-floor",
		"bounded-floor",
		"layers"
	] : ["local-floor"];
	return t && n.push("hand-tracking"), { optionalFeatures: n };
}
function _a(e) {
	return e.format === "mjb" ? "This scene was built as a compiled model, so hands cannot be added." : e.hasPolicy && !e.prefixed ? "Hands would change what this scene's policy reads." : null;
}
//#endregion
//#region src/core/xr/passthrough.ts
var va = class {
	constructor(e) {
		this.background = null, this.active = !1, this.scene = e;
	}
	enter() {
		this.active || (this.active = !0, this.hide());
	}
	exit() {
		this.active && (this.active = !1, this.scene.background = this.background, this.background = null, this.setPlanes(!0));
	}
	refresh() {
		this.active && this.hide();
	}
	hide() {
		this.scene.background !== null && (this.background = this.scene.background), this.scene.background = null, this.setPlanes(!1);
	}
	setPlanes(e) {
		this.scene.traverse((t) => {
			t.userData.isGroundPlane === !0 && (t.visible = e);
		});
	}
}, ya = {
	lookat: [
		0,
		0,
		0
	],
	distance: 4,
	elevation: -30,
	azimuth: -135,
	fovy: 45
};
function ba(e, t, n, r) {
	let i = n * Math.PI / 180, a = r * Math.PI / 180, o = e[0] - t * Math.cos(i) * Math.cos(a), s = e[1] - t * Math.cos(i) * Math.sin(a), c = e[2] - t * Math.sin(i);
	return j([
		o,
		s,
		c
	]);
}
function xa(e) {
	let t = e.length(), n = 180 / Math.PI;
	return {
		distance: t,
		azimuth: Math.atan2(-e.y, -e.x) * n,
		elevation: t > 1e-9 ? Math.asin(-e.z / t) * n : 0
	};
}
function Sa(e, t, n, r, i, a = /* @__PURE__ */ new Set()) {
	let o = {
		trackBodyId: null,
		prevBodyPos: null
	};
	n.enabled = !0;
	let s = e?.lookat ?? ya.lookat, c = e?.distance ?? ya.distance, l = e?.elevation ?? ya.elevation, u = e?.azimuth ?? ya.azimuth;
	if (t.fov = e?.fovy ?? ya.fovy, t.updateProjectionMatrix(), t.position.copy(ba(s, c, l, u)), n.target.copy(j(s)), n.update(), !e) return o;
	let d = e.originType ?? "AUTO";
	if (d === "ASSET_BODY" && e.bodyName && r) {
		let t = e.bodyName, n = e.entityName, i = n ? `${n}/${t}` : null;
		for (let e = 0; e < r.nbody; e++) {
			let n = r.body(e).name;
			if (n === t || n === i || n.endsWith(`/${t}`)) {
				o.trackBodyId = e;
				break;
			}
		}
		o.trackBodyId;
	} else if ((d === "AUTO" || d === "ASSET_ROOT") && r) {
		for (let e = 1; e < r.nbody; e++) if (!a.has(e)) {
			o.trackBodyId = e;
			break;
		}
	}
	if (o.trackBodyId !== null && i) {
		let e = j(i.xpos.slice(o.trackBodyId * 3, o.trackBodyId * 3 + 3));
		t.position.add(e), n.target.add(e), o.prevBodyPos = e, n.update();
	}
	return o;
}
function Ca(e, t, n, r, i = !1) {
	if (r.trackBodyId !== null) {
		let a = r.trackBodyId, o = j(e.xpos.slice(a * 3, a * 3 + 3));
		if (r.prevBodyPos !== null) {
			let e = o.clone().sub(r.prevBodyPos);
			n.target.add(e), i || t.position.add(e);
		}
		r.prevBodyPos = o;
	}
}
//#endregion
//#region src/core/action/commandDelay.ts
var wa = class {
	constructor(e, t) {
		this.spec = e, this.rng = t, this.pointer = 0, this.lag = 0, this.stepCount = 0, this.phase = 0;
		let n = Math.max(e.maxLag, 0) + 1;
		this.history = Array.from({ length: n }, () => new Float32Array(e.indices.length)), this.reset();
	}
	reset() {
		for (let e of this.history) e.fill(0);
		this.lag = 0, this.stepCount = 0;
		let { updatePeriod: e, perEnvPhase: t } = this.spec;
		this.phase = e > 0 && t ? this.randint(0, e - 1) : 0, this.advance();
	}
	apply(e) {
		let { indices: t } = this.spec, n = this.history.length;
		this.pointer = (this.pointer + 1) % n;
		let r = this.history[this.pointer];
		for (let n = 0; n < t.length; n++) r[n] = e[t[n]];
		this.advance();
		let i = this.history[(this.pointer - this.lag + n) % n];
		for (let n = 0; n < t.length; n++) e[t[n]] = i[n];
	}
	advance() {
		let { minLag: e, maxLag: t, holdProb: n, updatePeriod: r } = this.spec, i = r > 0 ? (this.stepCount + this.phase) % r === 0 : !0, a = this.randint(e, t);
		n > 0 && (i = this.rng.next() >= n && i), i && (this.lag = a), this.stepCount += 1;
	}
	randint(e, t) {
		return e + Math.floor(this.rng.next() * (t - e + 1));
	}
};
function Ta(e, t, n) {
	let r = [];
	for (let n of e ?? []) {
		let e = [];
		for (let r of n.joints ?? []) {
			let n = t.indexOf(r);
			n >= 0 && e.push(n);
		}
		if (e.length === 0) continue;
		let i = Math.max(0, Math.floor(n.min_lag ?? 0));
		r.push({
			indices: e,
			minLag: i,
			maxLag: Math.max(i, Math.floor(n.max_lag ?? i)),
			holdProb: n.hold_prob ?? 0,
			updatePeriod: Math.max(0, Math.floor(n.update_period ?? 0)),
			perEnvPhase: n.per_env_phase ?? !0
		});
	}
	return r;
}
//#endregion
//#region src/core/policy/namePattern.ts
var Ea = 2e3, Da = 4 * Ea;
function Oa(e) {
	let t = 0, n = (n) => {
		throw Error(`name pattern ${JSON.stringify(e)}: ${n} at ${t}`);
	}, r = (e) => ({
		k: "char",
		test: (t) => e.test(t)
	}), i = () => {
		let n = [a()];
		for (; e[t] === "|";) t++, n.push(a());
		return n.length === 1 ? n[0] : {
			k: "alt",
			parts: n
		};
	}, a = () => {
		let n = [];
		for (; t < e.length && e[t] !== "|" && e[t] !== ")";) n.push(o(s()));
		return {
			k: "cat",
			parts: n
		};
	}, o = (r) => {
		let i = e[t] === "{" ? /^\{(\d+)(,(\d*))?\}/.exec(e.slice(t)) : null, a, o;
		if (e[t] === "*") [a, o] = [0, Infinity];
		else if (e[t] === "+") [a, o] = [1, Infinity];
		else if (e[t] === "?") [a, o] = [0, 1];
		else if (i) [a, o] = [+i[1], i[2] ? i[3] ? +i[3] : Infinity : +i[1]];
		else return r;
		return o < a && n("numbers out of order"), t += i ? i[0].length : 1, e[t] === "?" && t++, {
			k: "rep",
			node: r,
			min: a,
			max: o
		};
	}, s = () => {
		let a = e[t++];
		if (a === "(") {
			e.startsWith("?:", t) ? t += 2 : e[t] === "?" && n("lookaround and named groups are not supported");
			let r = i();
			return e[t++] !== ")" && n("unclosed group"), r;
		}
		if (a === "[") {
			let i = t - 1;
			for (; t < e.length && e[t] !== "]";) t += e[t] === "\\" ? 2 : 1;
			return e[t++] !== "]" && n("unclosed class"), r(RegExp(`^${e.slice(i, t)}$`));
		}
		if (a === ".") return r(/^.$/);
		if (a === "^" || a === "$") return {
			k: "assert",
			at: a
		};
		if (a === "\\") {
			let i = e[t++] ?? n("trailing backslash");
			return "dDwWsS".includes(i) ? r(RegExp(`^\\${i}$`)) : (/[0-9A-Za-z]/.test(i) && n(`unsupported escape \\${i}`), {
				k: "char",
				test: (e) => e === i
			});
		}
		return "*+?".includes(a) && n("nothing to repeat"), {
			k: "char",
			test: (e) => e === a
		};
	}, c = i();
	return t < e.length && n("unmatched )"), c;
}
function ka(e) {
	let t = [], n = (e) => {
		if (t.length >= Ea) throw Error("name pattern too large");
		return t.push(e), e;
	}, r = 0, i = (e) => {
		if (++r > Da) throw Error("name pattern too large");
		if (e.k === "char") n({
			op: "char",
			test: e.test
		});
		else if (e.k === "assert") n({
			op: "assert",
			at: e.at
		});
		else if (e.k === "cat") e.parts.forEach(i);
		else if (e.k === "alt") {
			let r = [];
			e.parts.forEach((a, o) => {
				if (o === e.parts.length - 1) return i(a);
				let s = n({
					op: "split",
					x: t.length + 1
				});
				i(a), r.push(n({ op: "jmp" })), s.y = t.length;
			});
			for (let e of r) e.x = t.length;
		} else {
			for (let t = 0; t < e.min; t++) i(e.node);
			let r = [];
			if (e.max === Infinity) {
				let a = t.length;
				r.push(n({
					op: "split",
					x: a + 1
				})), i(e.node), n({
					op: "jmp",
					x: a
				});
			} else for (let a = e.min; a < e.max; a++) r.push(n({
				op: "split",
				x: t.length + 1
			})), i(e.node);
			for (let e of r) e.y = t.length;
		}
	};
	return i(e), n({ op: "match" }), t;
}
function Aa(e) {
	let t = ka(Oa(e));
	return (e) => {
		let n = new Int32Array(t.length).fill(-1), r = (r, i, a) => {
			let o = [i];
			for (; o.length;) {
				let i = o.pop();
				if (n[i] === a) continue;
				n[i] = a;
				let s = t[i];
				s.op === "jmp" ? o.push(s.x) : s.op === "split" ? o.push(s.y, s.x) : s.op === "assert" ? (s.at === "^" ? a === 0 : a === e.length) && o.push(i + 1) : r.push(i);
			}
		}, i = [];
		r(i, 0, 0);
		for (let n = 0; n < e.length && i.length; n++) {
			let a = [];
			for (let o of i) t[o].op === "char" && t[o].test(e[n]) && r(a, o + 1, n + 1);
			i = a;
		}
		return i.some((e) => t[e].op === "match");
	};
}
//#endregion
//#region src/core/policy/bufferBudget.ts
var ja = 1e4, Ma = 16e6, Na = 65536, Pa = 6, Fa = 64, Ia = (e) => Number.isSafeInteger(e) && e >= 0, La = class {
	constructor() {
		this.remaining = Ma, this.rays = Na, this.renders = 64;
	}
	reserve(e, t, n) {
		let r = e * (t + Fa);
		if (!Ia(e) || !Ia(t) || e > 1e4 || !(r <= this.remaining)) throw Error(`mjswan: ${n} declares ${e} frames of width ${t}, past this policy's buffer limit.`);
		this.remaining -= r;
	}
	reserveRays(e, t) {
		if (!Ia(e) || e > this.rays) throw Error(`mjswan: ${t} casts ${e} rays a step, past this policy's ray limit.`);
		this.rays -= e;
	}
	reserveRender(e) {
		if (this.renders < 1) throw Error(`mjswan: ${e} renders past this policy's limit of 64 camera images a step.`);
		--this.renders;
	}
}, Ra = /* @__PURE__ */ new Set([
	"distances",
	"hit_pos_w",
	"normals_w"
]), za = [
	"observations",
	"actions",
	"terminations",
	"commands",
	"events"
], Ba = (e) => typeof e == "object" && !!e, Va = (e) => Ba(e) && Array.isArray(e.frames) && Array.isArray(e.local_offsets), Ha = (e) => e.frames.length * e.local_offsets.length, Ua = (e) => (Array.isArray(e) ? e : []).reduce((e, t) => e * t, 1);
function Wa(e, t) {
	Array.isArray(e) ? e.forEach((e) => Wa(e, t)) : Ba(e) && (t(e), Object.values(e).forEach((e) => Wa(e, t)));
}
function Ga(e, t, n = {}) {
	let r = za.map((t) => e[t]), i = Object.entries(n.camera ?? {});
	if (i.length > 16) throw Error(`mjswan: the policy declares ${i.length} camera sensors, past its limit of 16.`);
	let a = /* @__PURE__ */ new Map();
	for (let [e, { width: n, height: r, enabled_geom_groups: o }] of i) {
		if (!Ia(n) || !Ia(r) || n < 1 || r < 1) throw Error(`mjswan: camera sensor ${JSON.stringify(e)} declares a ${n}x${r} image.`);
		if (!Array.isArray(o) || o.length > 6 || !o.every((e) => Number.isInteger(e) && e >= 0 && e < 6)) throw Error(`mjswan: camera sensor ${JSON.stringify(e)} draws geom groups other than MuJoCo's 0 to 5.`);
		t.reserve(1, 2 * n * r, `camera sensor ${JSON.stringify(e)}`), a.set(e, n * r);
	}
	let o = /* @__PURE__ */ new Map();
	for (let [e, r] of Object.entries(n.raycast ?? {})) {
		if (!Va(r)) throw Error(`mjswan: raycast sensor ${JSON.stringify(e)} lists no frames and offsets.`);
		t.reserve(1, 13 * Ha(r), `raycast sensor ${JSON.stringify(e)}`), o.set(e, r);
	}
	Wa(e.observations, (e) => {
		typeof e.size == "number" && t.reserve(1, e.size, `observation ${JSON.stringify(e.name)}`);
	}), Wa(r, (e) => {
		e.rand_dim !== void 0 && t.reserve(1, e.rand_dim, "a term's rand_dim");
		for (let n of Array.isArray(e.input_slots) ? e.input_slots : []) {
			let e = Ba(n) ? n : {}, r = Array.isArray(e.shape) ? e.shape : [], i = Array.isArray(e.rows) ? e.rows.length * Ua(r.slice(2)) : Ua(r.slice(1));
			t.reserve(1, i, `input slot ${JSON.stringify(e.input)}`);
			let s = typeof e.sensor == "string" ? o.get(e.sensor) : void 0;
			s && Ra.has(e.field) && t.reserveRays(Ha(s), `sensor "${e.sensor}"`);
			let c = e.field === "rgb" && typeof e.sensor == "string" ? a.get(e.sensor) : void 0;
			c !== void 0 && (t.reserveRender(`sensor ${JSON.stringify(e.sensor)}`), t.reserve(1, Pa * c, `sensor ${JSON.stringify(e.sensor)} image`));
		}
	});
	let s = Ba(e.debug_vis) ? e.debug_vis : {}, c = Ba(s.sensors) ? s.sensors : {};
	for (let [e, n] of Object.entries(c)) {
		if (!Va(n)) throw Error(`mjswan: debug_vis sensor ${JSON.stringify(e)} lists no frames and offsets.`);
		t.reserve(1, 13 * Ha(n), `debug_vis sensor "${e}"`), n.debug_vis && t.reserveRays(Ha(n), `debug_vis sensor "${e}"`);
	}
	for (let [e, n] of Object.entries(Ba(s.rewards) ? s.rewards : {})) {
		let r = Ba(n) && Array.isArray(n.terrain_sensors) ? n.terrain_sensors : [];
		for (let n of r) {
			let r = c[n];
			Va(r) && t.reserveRays(Ha(r), `debug_vis reward "${e}"`);
		}
	}
}
//#endregion
//#region src/core/action/applyAction.ts
var Ka = 10, qa = 8;
function Ja(e, t, n) {
	if (t < 0) return !1;
	let r = e.actuator_biastype[t];
	if (r === n.affine) return !0;
	if (r !== n.dcMotor) return !1;
	let i = e.actuator_gainprm[t * Ka + qa];
	return i === 1 || i === 2;
}
function Ya(e, t, n, r, i = new La()) {
	return {
		rampFrom: e.interpolate === !0 ? new Float32Array(t.length) : null,
		holdS: typeof e.hold_s == "number" ? e.hold_s : null,
		holding: !1,
		delays: Ta(e.delay, t, n).map((e) => (i.reserve(e.maxLag + 1, e.indices.length, `action "${n}" delay`), new wa(e, r)))
	};
}
function Xa(e, t) {
	return e !== null && Math.fround(Math.fround(t.episodeLength) * Math.fround(t.stepDt)) < Math.fround(e);
}
function Za(e, t, n) {
	e.holding = Xa(e.holdS, n);
	let r = e.controlType === "joint_position_command" ? e.commandValue : t;
	if (e.active = !!r, !r) return;
	e.rampFrom?.set(e.processed);
	let { controlType: i, actionIndices: a, actionScale: o, actionOffset: s, clipLo: c, clipHi: l, processed: u } = e, d = u.length;
	if (i === "joint_position" || i === "joint_position_reference" || i === "joint_position_command") {
		let t = e.referenceJointPos ?? null;
		for (let n = 0; n < d; n++) {
			let i = t ? t[a[n]] ?? 0 : e.defaultJointPos[n];
			u[n] = io(i + s[n] + o[n] * (r[a[n]] ?? 0), c[n], l[n]);
		}
	} else if (i === "joint_position_relative" || i === "joint_velocity" || i === "torque") for (let e = 0; e < d; e++) u[e] = io(o[e] * (r[a[e]] ?? 0) + s[e], c[e], l[e]);
	else if (i === "muscle_activation") for (let t = 0; t < d; t++) {
		let n = io((r[a[t]] ?? 0) * o[t] + s[t], c[t], l[t]);
		u[t] = e.muscleMode === "sigmoid" ? 1 / (1 + Math.exp(-5 * (n - .5))) : e.muscleMode === "direct" ? io(n, e.muscleCtrlLo[t] ?? -1, e.muscleCtrlHi[t] ?? 1) : ro(n);
	}
	else e.active = !1;
}
function Qa(e, t, n = 0, r = 1, i = null) {
	if (t.length === 0) return;
	let a = {
		ctrl: e.ctrl,
		qpos: e.qpos,
		qvel: e.qvel
	};
	a.ctrl.fill(0);
	for (let e of t) e.active && to(a, e, n, r);
	i?.apply(a.qpos, a.qvel, a.ctrl);
}
var $a = /* @__PURE__ */ new WeakMap();
function eo(e) {
	let t = $a.get(e);
	return (!t || t.length !== e.processed.length) && (t = new Float32Array(e.processed.length), $a.set(e, t)), t;
}
function to({ ctrl: e, qpos: t, qvel: n }, r, i, a) {
	let { controlType: o, ctrlAdr: s, qposAdr: c, qvelAdr: l, processed: u, positionActuator: d, kp: f, kd: p } = r, m = u.length;
	if (o === "muscle_activation") {
		for (let t = 0; t < m; t++) s[t] >= 0 && (e[s[t]] = u[t]);
		return;
	}
	let h = eo(r), g = o !== "joint_velocity" && o !== "torque";
	if (g) {
		let e = r.rampFrom, n = e ? (i + 1) / a : 1, s = o === "joint_position_relative";
		for (let i = 0; i < m; i++) {
			let a = e ? (1 - n) * e[i] + n * u[i] : u[i];
			r.holding ? h[i] = t[c[i]] : s ? h[i] = t[c[i]] + a : h[i] = a - r.encoderBias[i];
		}
	} else h.set(u);
	for (let e of r.delays) e.apply(h);
	let { saturationEffort: _, velocityLimit: v, actuatorTargets: y } = r;
	for (let r = 0; r < m; r++) {
		let i = y?.[r];
		if (i) {
			i.values[i.column] = h[r];
			continue;
		}
		let a = s[r];
		if (a < 0) continue;
		if (d[r]) {
			e[a] = h[r];
			continue;
		}
		let u = n[l[r]], m;
		m = o === "torque" ? h[r] : g ? f[r] * (h[r] - t[c[r]]) + p[r] * (0 - u) : p[r] * (h[r] - u), e[a] = _ && v ? no(m, _[r], v[r], u) : m;
	}
}
function no(e, t, n, r) {
	if (!Number.isFinite(t)) return e;
	let i = r / n;
	return io(e, t * (-1 - i), t * (1 - i));
}
function ro(e) {
	return e < 0 ? 0 : e > 1 ? 1 : e;
}
function io(e, t, n) {
	return e < t ? t : e > n ? n : e;
}
function ao(e, t, n) {
	let r = new Float32Array(n).fill(-Infinity), i = new Float32Array(n).fill(Infinity);
	if (!e) return {
		clipLo: r,
		clipHi: i
	};
	for (let [a, o] of Object.entries(e)) {
		if (!Array.isArray(o) || o.length < 2) continue;
		let e = 0, s = Aa(a);
		for (let a = 0; a < Math.min(n, t.length); a++) s(t[a]) && (r[a] = o[0], i[a] = o[1], e++);
	}
	return {
		clipLo: r,
		clipHi: i
	};
}
function oo(e) {
	return typeof e != "number" || !Number.isFinite(e) || e < 0 ? null : e;
}
function so(e, t) {
	if (t !== null) for (let n = 0; n < e.length; n++) e[n] = Math.min(t, Math.max(-t, e[n]));
}
function co(e, t, n, r, i, a, o, s = 0, c = i, l = null) {
	for (let u = s; u < c; u++) {
		Qa(n, r, u, i, l), a?.();
		let s = n.time;
		if (e.mj_step(t, n), n.time < s) return !0;
		o?.();
	}
	return !1;
}
//#endregion
//#region src/core/action/ActionManager.ts
var lo = class {
	constructor(e, t = null) {
		this.entries = e, this.actuators = t, this.lastError = /* @__PURE__ */ new Map(), this.terms = e.map((e) => e.term), this.byName = new Map(e.map((e) => [e.name, e]));
	}
	async process(e, t, { fresh: n = !0 } = {}) {
		for (let { name: r, term: i, traced: a } of this.entries) {
			if (!a) {
				Za(i, e, t);
				continue;
			}
			if (i.holding = Xa(i.holdS, t), i.rampFrom?.set(i.processed), !n) continue;
			let o = new Float32Array(i.actionIndices.length);
			for (let t = 0; t < o.length; t++) o[t] = e[i.actionIndices[t]] ?? 0;
			try {
				await a.process(o, i.processed, i.rampFrom) && (i.active = !0, this.lastError.delete(r));
			} catch (e) {
				let t = String(e);
				this.lastError.get(r) !== t && this.lastError.set(r, t);
			}
		}
	}
	async reset() {
		for (let { traced: e } of this.entries) await e?.reset();
	}
	resetActuators() {
		for (let e of this.terms) for (let t of e.delays) t.reset();
		this.actuators?.reset();
	}
	getStateField(e, t) {
		let n = this.byName.get(e);
		return n ? n.traced?.getStateField(t) || (t === "_processed_actions" ? Float32Array.from(n.term.processed) : null) : null;
	}
};
//#endregion
//#region src/core/actuator/ActuatorSet.ts
function uo(e) {
	return e === "joint_velocity" ? "vel_target" : e === "torque" ? "effort_target" : "pos_target";
}
var fo = class {
	constructor(e) {
		this.actuators = e, this.byQpos = /* @__PURE__ */ new Map();
		for (let t of e) t.qposAdr.forEach((e, n) => this.byQpos.set(e, {
			actuator: t,
			column: n
		}));
	}
	targetOf(e, t) {
		let n = this.byQpos.get(e);
		return n ? {
			values: n.actuator.graph.inputs[t],
			column: n.column
		} : null;
	}
	reset() {
		for (let { graph: e } of this.actuators) e.inputs.pos_target.fill(0), e.inputs.vel_target.fill(0), e.inputs.effort_target.fill(0);
	}
	apply(e, t, n) {
		for (let { graph: r, qposAdr: i, qvelAdr: a, ctrlAdr: o } of this.actuators) {
			let { pos: s, vel: c } = r.inputs;
			for (let n = 0; n < i.length; n++) s[n] = e[i[n]], c[n] = t[a[n]];
			let l = r.run();
			for (let e = 0; e < o.length; e++) o[e] >= 0 && (n[o[e]] = l[e]);
		}
	}
}, po = {
	FLOAT: 1,
	BOOL: 9
}, mo = {
	bytes: 1 << 20,
	nodes: 4096,
	tensorElements: 4096,
	dims: 8
}, ho = {
	VARINT: 0,
	FIXED64: 1,
	LENGTH: 2,
	FIXED32: 5
}, go = new TextDecoder("utf-8", { fatal: !0 }), _o = class e {
	constructor(e, t = 0, n = e.length) {
		this.bytes = e, this.start = t, this.end = n, this.pos = t;
	}
	get done() {
		return this.pos >= this.end;
	}
	varint() {
		let e = 0, t = 1;
		for (let n = 0; n < 10; n++) {
			if (this.pos >= this.end) throw Error("ONNX graph ends inside a number.");
			let n = this.bytes[this.pos++];
			if (e += (n & 127) * t, n < 128) {
				if (!Number.isSafeInteger(e)) throw Error("ONNX graph holds a number past 2^53.");
				return e;
			}
			t *= 128;
		}
		throw Error("ONNX graph holds a malformed number.");
	}
	int64() {
		let e = 0n;
		for (let t = 0n; t < 70n; t += 7n) {
			if (this.pos >= this.end) throw Error("ONNX graph ends inside a number.");
			let n = this.bytes[this.pos++];
			if (e |= BigInt(n & 127) << t, n < 128) {
				let t = Number(BigInt.asIntN(64, e));
				if (!Number.isSafeInteger(t)) throw Error("ONNX graph holds a number past 2^53.");
				return t;
			}
		}
		throw Error("ONNX graph holds a malformed number.");
	}
	fixed32() {
		return this.view(4).getFloat32(0, !0);
	}
	sub() {
		let t = this.varint();
		if (t > this.end - this.pos) throw Error("ONNX graph names more bytes than it holds.");
		let n = new e(this.bytes, this.pos, this.pos + t);
		return this.pos += t, n;
	}
	string() {
		let e = this.sub();
		return go.decode(this.bytes.subarray(e.start, e.end));
	}
	rest() {
		return this.bytes.subarray(this.start, this.end);
	}
	skip(e) {
		if (e === ho.VARINT) this.varint();
		else if (e === ho.FIXED64) this.view(8);
		else if (e === ho.LENGTH) this.sub();
		else if (e === ho.FIXED32) this.view(4);
		else throw Error(`ONNX graph holds a field of wire type ${e}, which no ONNX writer uses.`);
	}
	tag() {
		let e = this.varint();
		return {
			field: Math.floor(e / 8),
			wire: e % 8
		};
	}
	view(e) {
		if (e > this.end - this.pos) throw Error("ONNX graph ends inside a value.");
		let t = new DataView(this.bytes.buffer, this.bytes.byteOffset + this.pos, e);
		return this.pos += e, t;
	}
};
function vo(e, t, n, r) {
	if (t !== ho.LENGTH) {
		r.push(n(e));
		return;
	}
	let i = e.sub();
	for (; !i.done;) r.push(n(i));
}
function yo(e) {
	let t = "", n = [], r = 0, i = [], a = [], o = null;
	for (; !e.done;) {
		let { field: s, wire: c } = e.tag();
		if (s === 1) vo(e, c, (e) => e.int64(), n);
		else if (s === 2) r = e.varint();
		else if (s === 4) vo(e, c, (e) => e.fixed32(), i);
		else if (s === 5) vo(e, c, (e) => e.varint(), a);
		else if (s === 8) t = e.string();
		else if (s === 9) o = e.sub().rest();
		else if (s === 13 || s === 14) throw Error("ONNX graph keeps a tensor outside the file.");
		else e.skip(c);
	}
	if (n.length > mo.dims || n.some((e) => !Number.isInteger(e) || e < 0)) throw Error(`ONNX graph holds a tensor of shape [${n.join(", ")}].`);
	let s = n.reduce((e, t) => e * t, 1);
	if (s > mo.tensorElements) throw Error(`ONNX graph holds a tensor of ${s} values.`);
	let c = new Float32Array(s);
	if (r === po.FLOAT) {
		if (o) {
			if (o.length !== s * 4) throw Error("ONNX graph holds a float tensor of the wrong size.");
			let e = new DataView(o.buffer, o.byteOffset, o.length);
			for (let t = 0; t < s; t++) c[t] = e.getFloat32(4 * t, !0);
		} else {
			if (i.length !== s) throw Error("ONNX graph holds a float tensor of the wrong size.");
			c.set(i);
		}
	} else if (r === po.BOOL) {
		let e = o ?? Uint8Array.from(a);
		if (e.length !== s) throw Error("ONNX graph holds a bool tensor of the wrong size.");
		for (let t = 0; t < s; t++) c[t] = +!!e[t];
	} else throw Error(`ONNX graph holds a tensor of data type ${r}; actuator graphs use float and bool.`);
	return {
		name: t,
		dims: n,
		dataType: r,
		values: c
	};
}
function bo(e) {
	let t = "", n = 0, r, i, a, o = [], s = [];
	for (; !e.done;) {
		let { field: c, wire: l } = e.tag();
		c === 1 ? t = e.string() : c === 2 ? r = e.fixed32() : c === 3 ? i = e.int64() : c === 5 ? a = yo(e.sub()) : c === 7 ? vo(e, l, (e) => e.fixed32(), o) : c === 8 ? vo(e, l, (e) => e.int64(), s) : c === 20 ? n = e.varint() : e.skip(l);
	}
	return n === 1 && r !== void 0 ? [t, {
		kind: "float",
		value: r
	}] : n === 2 && i !== void 0 ? [t, {
		kind: "int",
		value: i
	}] : n === 4 && a ? [t, {
		kind: "tensor",
		value: a
	}] : n === 6 ? [t, {
		kind: "floats",
		value: o
	}] : n === 7 ? [t, {
		kind: "ints",
		value: s
	}] : [t, { kind: "other" }];
}
function xo(e) {
	let t = {
		opType: "",
		domain: "",
		inputs: [],
		outputs: [],
		attributes: /* @__PURE__ */ new Map()
	};
	for (; !e.done;) {
		let { field: n, wire: r } = e.tag();
		if (n === 1) t.inputs.push(e.string());
		else if (n === 2) t.outputs.push(e.string());
		else if (n === 4) t.opType = e.string();
		else if (n === 7) t.domain = e.string();
		else if (n === 5) {
			let [n, r] = bo(e.sub());
			t.attributes.set(n, r);
		} else e.skip(r);
	}
	return t;
}
function So(e) {
	let t = "";
	for (; !e.done;) {
		let { field: n, wire: r } = e.tag();
		n === 1 ? t = e.string() : e.skip(r);
	}
	return t;
}
function Co(e, t) {
	let n = {
		nodes: [],
		initializers: /* @__PURE__ */ new Map(),
		inputs: [],
		outputs: [],
		opset: t
	};
	for (; !e.done;) {
		let { field: t, wire: r } = e.tag();
		if (t === 1) {
			if (n.nodes.push(xo(e.sub())), n.nodes.length > mo.nodes) throw Error(`ONNX graph holds over ${mo.nodes} nodes.`);
		} else if (t === 5) {
			let t = yo(e.sub());
			n.initializers.set(t.name, t);
		} else if (t === 11) n.inputs.push(So(e.sub()));
		else if (t === 12) n.outputs.push(So(e.sub()));
		else if (t === 15) throw Error("ONNX graph holds a sparse initializer.");
		else e.skip(r);
	}
	return n.inputs = n.inputs.filter((e) => !n.initializers.has(e)), n;
}
function wo(e) {
	let t = e instanceof Uint8Array ? e : new Uint8Array(e);
	if (t.length > mo.bytes) throw Error(`ONNX graph is ${t.length} bytes, over ${mo.bytes}.`);
	let n = new _o(t), r = null, i = 0;
	for (; !n.done;) {
		let { field: e, wire: t } = n.tag();
		if (e === 7) r = n.sub();
		else if (e === 8) {
			let e = n.sub(), t = "", r = 0;
			for (; !e.done;) {
				let n = e.tag();
				n.field === 1 ? t = e.string() : n.field === 2 ? r = e.int64() : e.skip(n.wire);
			}
			(t === "" || t === "ai.onnx") && (i = r);
		} else n.skip(t);
	}
	if (!r) throw Error("ONNX model holds no graph.");
	return Co(r, i);
}
//#endregion
//#region src/core/actuator/evaluator.ts
var To = [
	"pos",
	"vel",
	"pos_target",
	"vel_target",
	"effort_target"
], Eo = "torque", Do = {
	Abs: Math.abs,
	Exp: Math.exp,
	Identity: (e) => e,
	Neg: (e) => -e,
	Not: (e) => +(e === 0),
	Sign: (e) => e > 0 ? 1 : e < 0 ? -1 : e === 0 ? 0 : NaN,
	Sqrt: Math.sqrt,
	Tanh: Math.tanh
}, Oo = {
	Add: (e, t) => e + t,
	And: (e, t) => +(e !== 0 && t !== 0),
	Div: (e, t) => e / t,
	Equal: (e, t) => +(e === t),
	Greater: (e, t) => +(e > t),
	GreaterOrEqual: (e, t) => +(e >= t),
	Less: (e, t) => +(e < t),
	LessOrEqual: (e, t) => +(e <= t),
	Mul: (e, t) => e * t,
	Or: (e, t) => +(e !== 0 || t !== 0),
	Pow: Math.pow,
	Sub: (e, t) => e - t
}, ko = {
	Max: Math.max,
	Min: Math.min
}, Ao = /* @__PURE__ */ new Set([
	...Object.keys(Do),
	...Object.keys(Oo),
	...Object.keys(ko),
	"Cast",
	"Clip",
	"Constant",
	"Where"
]), jo = class {
	constructor(e, t, n, r) {
		this.steps = n, this.result = r, this.inputs = e, this.output = t;
	}
	static fromOnnx(e, t, n) {
		let r;
		try {
			r = wo(e);
		} catch (e) {
			throw Error(`Actuator "${n}": ${e instanceof Error ? e.message : String(e)}`);
		}
		return Mo(r, t, n);
	}
	run() {
		for (let e of this.steps) e();
		return this.result.length === 1 ? this.output.fill(this.result[0]) : this.output.set(this.result), this.output;
	}
};
function Mo(e, t, n) {
	let r = (e) => /* @__PURE__ */ Error(`Actuator "${n}": ${e}`);
	if (!Number.isInteger(t) || t < 1) throw r(`it drives ${t} joints.`);
	let i = Object.fromEntries(To.map((e) => [e, new Float32Array(t)])), a = /* @__PURE__ */ new Map();
	for (let t of e.inputs) {
		if (!To.includes(t)) throw r(`its graph reads "${t}", which is none of ${To.join(", ")}.`);
		a.set(t, i[t]);
	}
	let o = (e, n) => {
		let i = e.values.length, a = i === t && e.dims.filter((e) => e !== 1).length <= 1 && e.dims[e.dims.length - 1] === t;
		if (i !== 1 && !a) throw r(`${n} has shape [${e.dims.join(", ")}], neither a scalar nor one value per joint (${t}).`);
		return Float32Array.from(e.values);
	};
	for (let [t, n] of e.initializers) a.set(t, o(n, `initializer "${t}"`));
	let s = [];
	for (let n of e.nodes) {
		if (n.domain !== "" && n.domain !== "ai.onnx") throw r(`its graph uses operator domain "${n.domain}".`);
		if (!Ao.has(n.opType)) throw r(`its graph uses ${n.opType}, which an actuator law may not: it runs elementwise operators only.`);
		if (n.outputs.length !== 1 || !n.outputs[0]) throw r(`its ${n.opType} node has ${n.outputs.length} outputs.`);
		if (a.has(n.outputs[0])) throw r(`its graph writes "${n.outputs[0]}" twice.`);
		let e = n.inputs.map((e) => {
			if (e === "") return null;
			let t = a.get(e);
			if (!t) throw r(`its ${n.opType} node reads "${e}" before anything writes it.`);
			return t;
		});
		if (n.opType === "Constant") {
			a.set(n.outputs[0], o(No(n, r), "a Constant"));
			continue;
		}
		let i = e.some((e) => e !== null && e.length !== 1) ? t : 1, c = new Float32Array(i);
		s.push(Fo(n, e, c, r)), a.set(n.outputs[0], c);
	}
	if (e.outputs.length !== 1 || e.outputs[0] !== "torque") throw r(`its graph writes ${JSON.stringify(e.outputs)}, not one "${Eo}".`);
	let c = a.get(Eo);
	if (!c) throw r(`its graph never writes "${Eo}".`);
	return new jo(i, new Float32Array(t), s, c);
}
function No(e, t) {
	let n = e.attributes.get("value");
	if (n?.kind === "tensor") return n.value;
	let r = e.attributes.get("value_float");
	if (r?.kind === "float") return {
		name: "",
		dims: [],
		dataType: po.FLOAT,
		values: Float32Array.of(r.value)
	};
	let i = e.attributes.get("value_floats");
	if (i?.kind === "floats") return {
		name: "",
		dims: [i.value.length],
		dataType: po.FLOAT,
		values: Float32Array.from(i.value)
	};
	throw t("its graph holds a Constant of a kind other than a float or bool tensor.");
}
function Po(e) {
	return e?.kind === "float" || e?.kind === "int" ? e.value : void 0;
}
function Fo(e, t, n, r) {
	let i = n.length, a = e.opType, o = (t) => r(`its ${a} node reads ${JSON.stringify(e.inputs)}, where ${a} takes ${t}.`), s = (e) => {
		if (t.length !== e || t.some((e) => e === null)) throw o(`${e}`);
	}, c = (e) => e.length === 1 ? 0 : 1;
	if (a in Do) {
		s(1);
		let e = Do[a], r = t[0], o = c(r);
		return () => {
			for (let t = 0; t < i; t++) n[t] = e(r[t * o]);
		};
	}
	if (a in Oo) {
		s(2);
		let e = Oo[a], [r, o] = t, [l, u] = [c(r), c(o)];
		return () => {
			for (let t = 0; t < i; t++) n[t] = e(r[t * l], o[t * u]);
		};
	}
	if (a in ko) {
		if (t.length === 0 || t.some((e) => e === null)) throw o("one or more");
		let e = ko[a], r = t, s = r.map(c);
		return () => {
			for (let t = 0; t < i; t++) {
				let i = r[0][t * s[0]];
				for (let n = 1; n < r.length; n++) i = e(i, r[n][t * s[n]]);
				n[t] = i;
			}
		};
	}
	if (a === "Where") {
		s(3);
		let [e, r, a] = t, [o, l, u] = [
			c(e),
			c(r),
			c(a)
		];
		return () => {
			for (let t = 0; t < i; t++) n[t] = e[t * o] === 0 ? a[t * u] : r[t * l];
		};
	}
	if (a === "Clip") {
		if (t.length < 1 || t.length > 3 || t[0] === null) throw o("1 to 3");
		let r = t[0], a = t[1] ?? Float32Array.of(Po(e.attributes.get("min")) ?? -Infinity), s = t[2] ?? Float32Array.of(Po(e.attributes.get("max")) ?? Infinity), [l, u, d] = [
			c(r),
			c(a),
			c(s)
		];
		return () => {
			for (let e = 0; e < i; e++) n[e] = Math.min(Math.max(r[e * l], a[e * u]), s[e * d]);
		};
	}
	if (a === "Cast") {
		s(1);
		let a = Po(e.attributes.get("to")), o = t[0], l = c(o);
		if (a === po.FLOAT) return () => {
			for (let e = 0; e < i; e++) n[e] = o[e * l];
		};
		if (a === po.BOOL) return () => {
			for (let e = 0; e < i; e++) n[e] = o[e * l] === 0 ? 0 : 1;
		};
		throw r(`its graph casts to data type ${a}; an actuator law uses float and bool.`);
	}
	throw r(`its graph uses ${a}, which an actuator law may not.`);
}
//#endregion
//#region src/core/onnx/graphRefs.ts
var Io = [
	"observations",
	"actions",
	"actuators",
	"terminations",
	"commands",
	"events"
];
function Lo(e, t) {
	if (Array.isArray(e)) {
		for (let n of e) Lo(n, t);
		return;
	}
	if (typeof e != "object" || !e) return;
	let n = e;
	for (let e of ["onnx", "fused"]) {
		let r = n[e];
		typeof r == "string" && t.add(r);
	}
	for (let e of Object.values(n)) Lo(e, t);
}
function Ro(e) {
	let t = /* @__PURE__ */ new Set();
	return Lo(e.actuators, t), t;
}
function zo(e) {
	let t = /* @__PURE__ */ new Set();
	for (let n of Io) Lo(e[n], t);
	return [...t].sort();
}
//#endregion
//#region src/core/event/entityWrite.ts
function Bo(e) {
	let t = new Uint8Array(e.names), n = new TextDecoder(), r = [];
	for (let i = 0; i < e.njnt; i++) {
		let a = e.name_jntadr[i], o = a;
		for (; o < t.length && t[o] !== 0;) o++;
		r.push(n.decode(t.subarray(a, o)));
	}
	return r;
}
function Vo(e, t, n) {
	if (!t) return n;
	let r = Bo(e), i = n.filter((e) => r[e].startsWith(`${t}/`));
	return i.length > 0 ? i : r.some((e) => e.includes("/")) ? [] : n;
}
function Ho(e, t) {
	let n = [];
	for (let t = 0; t < e.njnt; t++) e.jnt_type[t] === 0 && n.push(t);
	return Vo(e, t, n)[0] ?? -1;
}
function Uo(e, t) {
	let n = [];
	for (let t = 0; t < e.njnt; t++) e.jnt_type[t] >= 2 && n.push(t);
	return Vo(e, t, n);
}
function Wo(e, t, n) {
	let r = e.fields?.indexOf(n) ?? -1;
	return t[(r >= 0 ? e.outputs?.[r] : void 0) ?? `${e.kind}__${n}`];
}
function Go(e, t, n, r) {
	if (n.gate !== void 0 && !((r[n.gate]?.[0] ?? 0) > .5)) return !1;
	switch (n.kind) {
		case "joint_state": return Jo(e, t, n, r);
		case "root_pose": return Yo(e, t, n, Wo(n, r, "pose"));
		case "root_velocity": return Qo(e, t, n, Wo(n, r, "velocity"));
		case "root_velocity_b": return $o(e, t, n, Wo(n, r, "velocity"));
		default: return !1;
	}
}
function Ko(e, t, n, r) {
	let i = 0;
	for (let a of n) Go(e, t, a, r) && i++;
	return i;
}
function qo(e, t) {
	let n = Uo(e, t.entity), r = t.joint_ids;
	return r == null || r === "all" ? n : r.map((e) => n[e] ?? -1);
}
function Jo(e, t, n, r) {
	let i = Wo(n, r, "position"), a = Wo(n, r, "velocity");
	if (!i && !a) return !1;
	let o = 0, s = qo(e, n);
	for (let n = 0; n < s.length; n++) {
		let r = s[n];
		r < 0 || r >= e.njnt || (i && n < i.length && (t.qpos[e.jnt_qposadr[r]] = i[n], o++), a && n < a.length && (t.qvel[e.jnt_dofadr[r]] = a[n], o++));
	}
	return o > 0;
}
function Yo(e, t, n, r) {
	if (!r || r.length < 7) return !1;
	let i = Ho(e, n.entity);
	if (i < 0) return !1;
	let a = e.jnt_qposadr[i];
	for (let e = 0; e < 7; e++) t.qpos[a + e] = r[e];
	return !0;
}
function Xo(e, t, n, r) {
	return Zo(e, t, n, r, -1);
}
function Zo(e, t, n, r, i = 1) {
	let a = e[t], o = i * e[t + 1], s = i * e[t + 2], c = i * e[t + 3], l = n[r], u = n[r + 1], d = n[r + 2], f = 2 * (s * d - c * u), p = 2 * (c * l - o * d), m = 2 * (o * u - s * l);
	return [
		l + a * f + (s * m - c * p),
		u + a * p + (c * f - o * m),
		d + a * m + (o * p - s * f)
	];
}
function Qo(e, t, n, r) {
	if (!r || r.length < 6) return !1;
	let i = Ho(e, n.entity);
	if (i < 0) return !1;
	let a = Xo(t.qpos, e.jnt_qposadr[i] + 3, r, 3), o = e.jnt_dofadr[i];
	for (let e = 0; e < 3; e++) t.qvel[o + e] = r[e];
	for (let e = 0; e < 3; e++) t.qvel[o + 3 + e] = a[e];
	return !0;
}
function $o(e, t, n, r) {
	if (!r || r.length < 6) return !1;
	let i = Ho(e, n.entity);
	if (i < 0) return !1;
	let a = Zo(t.qpos, e.jnt_qposadr[i] + 3, r, 0), o = e.jnt_dofadr[i];
	for (let e = 0; e < 3; e++) t.qvel[o + e] = a[e];
	for (let e = 0; e < 3; e++) t.qvel[o + 3 + e] = r[3 + e];
	return !0;
}
//#endregion
//#region src/core/onnx/ortEnv.ts
var es = null, ts = null;
function ns() {
	return ts ??= import("./assets/ort.wasm.bundle.min-DMI1WSly.js").then((e) => {
		e.env.wasm.proxy = !1, e.env.wasm.numThreads = 1;
		{
			let t = import.meta.url;
			e.env.wasm.wasmPaths = { wasm: new URL("./assets/ort-wasm-simd-threaded-DDx2apAW.wasm", t).href };
		}
		return es = e, e;
	}, (e) => {
		throw ts = null, e;
	}), ts;
}
function rs() {
	if (!es) throw Error("ONNX Runtime was used before loadOrt() resolved.");
	return es;
}
//#endregion
//#region src/core/onnx/runQueue.ts
var is = Promise.resolve();
function as(e) {
	let t = is.then(e, e);
	return is = t.catch(() => void 0), t;
}
//#endregion
//#region src/core/onnx/session.ts
function os(e) {
	return e.input ? e.input : `${e.entity ?? "entity"}__${e.field ?? ""}`;
}
function ss(e, t) {
	let n = e.shape;
	return !n || n.length === 0 || n.slice(1).reduce((e, t) => e * t, 1) !== t ? [1, t] : [1, ...n.slice(1)];
}
function cs(e) {
	if (e instanceof Float32Array) return e;
	let t = new Float32Array(e.length);
	for (let n = 0; n < e.length; n++) t[n] = Number(e[n]);
	return t;
}
function ls(e, t) {
	let n = {};
	for (let r of e ?? []) {
		let e = t?.(r) ?? null;
		if (!e) return {
			feeds: n,
			missing: os(r)
		};
		n[os(r)] = {
			data: e,
			dims: ss(r, e.length)
		};
	}
	return {
		feeds: n,
		missing: null
	};
}
function us(e, t) {
	let n = e.inputNames;
	if (!n) return t;
	let r = new Set(n), i = {};
	for (let [e, n] of Object.entries(t)) r.has(e) && (i[e] = n);
	return i;
}
function ds(e) {
	let { Tensor: t } = rs();
	return e.data instanceof Uint8Array ? new t("bool", e.data, e.dims) : e.data instanceof BigInt64Array ? new t("int64", e.data, e.dims) : new t("float32", e.data, e.dims);
}
function fs(e) {
	return e.type === "bool" || e.type, {
		data: e.data,
		dims: e.dims
	};
}
var ps = class {
	constructor(e) {
		this.session = e;
	}
	get inputNames() {
		return this.session.inputNames;
	}
	async run(e) {
		let t = {};
		for (let [n, r] of Object.entries(e)) t[n] = ds(r);
		let n = await as(() => this.session.run(t)), r = {};
		for (let [e, t] of Object.entries(n)) r[e] = fs(t);
		return r;
	}
	async release() {
		await this.session.release();
	}
};
async function ms(e) {
	let { InferenceSession: t } = await ns();
	return new ps(await t.create(e, {
		executionProviders: ["wasm"],
		graphOptimizationLevel: "all"
	}));
}
var hs = class {
	constructor(e = ms) {
		this.sessionFactory = e, this.sessions = /* @__PURE__ */ new Map();
	}
	async load(e) {
		await Promise.all(e.map(async (e) => {
			this.sessions.set(e.name, await this.sessionFactory(e.data));
		}));
	}
	get(e) {
		return this.sessions.get(e);
	}
	get size() {
		return this.sessions.size;
	}
	async clear() {
		let e = [...this.sessions.values()];
		this.sessions.clear(), e.length !== 0 && await as(async () => {
			for (let t of e) try {
				await t.release?.();
			} catch {}
		});
	}
}, gs = new w(0, 1, 0), _s = .8, vs = 32;
function ys(e = [
	1,
	1,
	1
], t = 1) {
	return Ne(new oe({
		color: new s(e[0], e[1], e[2]),
		transparent: !0,
		opacity: t
	}));
}
function bs() {
	return new D(1, 1, 1, vs).translate(0, .5, 0);
}
function xs() {
	return new re(2, 1, vs).translate(0, .5, 0);
}
function Ss() {
	return new l(1, 3);
}
function Cs(e, t, n, r) {
	let i = new me(e, t, Math.max(n, 1));
	return i.name = r, i.count = 0, i.frustumCulled = !1, i;
}
var ws = class {
	constructor(e, t) {
		this.capacity = e, this.object = new T(), this.count = 0, this.matrix = new _(), this.quat = new y(), this.color = new s(), this.object.name = t;
		let n = ys();
		this.shafts = Cs(bs(), n, e, `${t}-shafts`), this.heads = Cs(xs(), n, e, `${t}-heads`), this.object.add(this.shafts, this.heads);
	}
	clear() {
		this.count = 0;
	}
	add(e, t, n, r) {
		let i = j(e), a = j(t).sub(i), o = a.length();
		if (o < 1e-6 || this.count >= this.capacity) return;
		a.divideScalar(o), this.quat.setFromUnitVectors(gs, a), this.color.setRGB(n[0], n[1], n[2]);
		let s = o * _s;
		this.matrix.compose(i, this.quat, new w(r, s, r)), this.shafts.setMatrixAt(this.count, this.matrix), this.shafts.setColorAt(this.count, this.color);
		let c = i.clone().addScaledVector(a, s);
		this.matrix.compose(c, this.quat, new w(r, o - s, r)), this.heads.setMatrixAt(this.count, this.matrix), this.heads.setColorAt(this.count, this.color), this.count += 1;
	}
	commit() {
		for (let e of [this.shafts, this.heads]) e.count = this.count, e.instanceMatrix.needsUpdate = !0, e.instanceColor && (e.instanceColor.needsUpdate = !0);
	}
	dispose() {
		this.object.removeFromParent();
		for (let e of [this.shafts, this.heads]) e.geometry.dispose();
		this.shafts.material.dispose();
	}
}, Ts = class {
	constructor(e, t, n) {
		this.capacity = e, this.count = 0, this.matrix = new _(), this.color = new s(), this.identity = new y(), this.object = Cs(Ss(), ys([
			1,
			1,
			1
		], n), e, t);
	}
	clear() {
		this.count = 0;
	}
	add(e, t, n) {
		this.count >= this.capacity || (this.matrix.compose(j(e), this.identity, new w(t, t, t)), this.object.setMatrixAt(this.count, this.matrix), this.object.setColorAt(this.count, this.color.setRGB(n[0], n[1], n[2])), this.count += 1);
	}
	commit() {
		this.object.count = this.count, this.object.instanceMatrix.needsUpdate = !0, this.object.instanceColor && (this.object.instanceColor.needsUpdate = !0);
	}
	dispose() {
		this.object.removeFromParent(), this.object.geometry.dispose(), this.object.material.dispose();
	}
}, Es = [
	[
		.9,
		0,
		0,
		1
	],
	[
		0,
		.9,
		0,
		1
	],
	[
		0,
		0,
		.9,
		1
	]
];
function Ds(e, t, n, r, i = Es, a = .01) {
	let [o, s, c, l] = [
		n[0],
		n[1],
		n[2],
		n[3]
	];
	[
		[
			1 - 2 * (c * c + l * l),
			2 * (s * c + o * l),
			2 * (s * l - o * c)
		],
		[
			2 * (s * c - o * l),
			1 - 2 * (s * s + l * l),
			2 * (c * l + o * s)
		],
		[
			2 * (s * l + o * c),
			2 * (c * l - o * s),
			1 - 2 * (s * s + c * c)
		]
	].forEach((n, o) => {
		let s = [
			t[0] + n[0] * r,
			t[1] + n[1] * r,
			t[2] + n[2] * r
		];
		e.add(t, s, i[o], a);
	});
}
//#endregion
//#region src/core/command/debugViz.ts
var Os = new w(0, 1, 0), ks = .2;
function As(e, t, n) {
	let r = null;
	if (e.const ? r = e.const : e.state ? r = t(e.state) : e.field && (r = n?.({
		entity: e.entity ?? null,
		field: e.field
	}) ?? null), !r) return null;
	let i = e.scale ?? 1, a = /* @__PURE__ */ new Float32Array(3);
	for (let t = 0; t < 3; t++) {
		let n = e.components ? e.components[t] : t;
		n != null && (a[t] = (r[n] ?? 0) * i);
	}
	return a;
}
function js(e, t, n) {
	if (!t) return j(e);
	let r = n?.({
		entity: t.entity,
		field: t.pos_field
	}), i = n?.({
		entity: t.entity,
		field: t.quat_field
	});
	if (!r || !i) return null;
	let a = new w(e[0], e[1], e[2]).applyQuaternion(new y(i[1], i[2], i[3], i[0]));
	return j([
		a.x + r[0],
		a.y + r[1],
		a.z + r[2]
	]);
}
function Ms(e) {
	let n = e.width ?? .015, r = ys(e.color), i = new t(bs().scale(n, 1, n), r), a = new t(xs().scale(n, 1, n), r), o = new T();
	return o.add(i, a), o;
}
function Ns(e) {
	let n = e.radius ?? .03;
	return new t(Ss().scale(n, n, n), ys(e.color, e.color[3] ?? 1));
}
var Ps = class {
	constructor(e, t, n) {
		this.primitives = t, this.root = n, this.objects = t.map((t, r) => {
			let i = t.shape === "arrow" ? Ms(t) : Ns(t);
			return i.name = `mjswan-command-${e}-viz-${r}`, i.visible = !1, n.add(i), i;
		});
	}
	update(e, t, n) {
		for (let r = 0; r < this.primitives.length; r++) {
			let i = this.primitives[r], a = this.objects[r];
			if (a.visible = !1, !e) continue;
			let o = As(i.origin, t, n);
			if (!o) continue;
			let s = js(o, i.frame, n);
			if (!s) continue;
			if (i.shape !== "arrow") {
				a.position.copy(s), a.visible = !0;
				continue;
			}
			let c = i.vector && As(i.vector, t, n);
			if (!c) continue;
			let l = js(Float32Array.from([
				o[0] + c[0],
				o[1] + c[1],
				o[2] + c[2]
			]), i.frame, n);
			if (!l) continue;
			let u = l.clone().sub(s), d = u.length();
			if (d < 1e-6) continue;
			let [f, p] = a.children;
			f.scale.set(1, d * .8, 1), p.scale.set(1, d * ks, 1), p.position.y = d * .8, a.quaternion.setFromUnitVectors(Os, u.divideScalar(d)), a.position.copy(s), a.visible = !0;
		}
	}
	dispose() {
		for (let e of this.objects) this.root.remove(e), e.traverse((e) => {
			if (!(e instanceof t)) return;
			e.geometry.dispose();
			let n = e.material;
			Array.isArray(n) ? n.forEach((e) => e.dispose()) : n.dispose();
		});
	}
};
//#endregion
//#region src/core/command/OnnxCommand.ts
function Fs(e) {
	return e.reduce((e, t) => e * t, 1);
}
function Is(e) {
	let t = Fs(e.shape), n = e.dtype === "bool" ? new Uint8Array(t) : new Float32Array(t), r = e.init;
	if (r) for (let e = 0; e < Math.min(t, r.length); e++) n[e] = Number(r[e]);
	return {
		data: n,
		dims: [...e.shape]
	};
}
var Ls = class {
	constructor(e, t, n, r) {
		this.state = /* @__PURE__ */ new Map(), this.timeLeft = 0, this.inFlight = null, this.pendingResample = !0, this.uiValues = /* @__PURE__ */ new Map(), this.cfg = t, this.deps = r, this.context = n;
		for (let e of t.state_fields) this.state.set(e.name, Is(e));
		let i = t.state_fields.find((e) => e.name === t.command_field);
		this.command = new Float32Array(i ? Fs(i.shape) : 0), this.timeLeft = this.sampleResampleTime(), this.debugVisOn = t.debug_vis === !0;
		for (let e of t.ui?.inputs ?? []) e.type === "slider" ? this.uiValues.set(e.name, e.default) : e.type === "checkbox" && this.uiValues.set(e.name, +!!e.default);
		this.visuals = t.viz?.length && n ? new Ps(e, t.viz, n.mujocoRoot ?? n.scene) : null;
	}
	getCommand() {
		if (this.isUiEnabled()) {
			let e = (this.cfg.ui?.inputs ?? []).filter((e) => e.type === "slider"), t = Float32Array.from(this.command);
			for (let n = 0; n < e.length && n < t.length; n++) t[n] = this.uiValues.get(e[n].name) ?? t[n];
			return t;
		}
		return this.command;
	}
	getUiConfig() {
		return this.cfg.ui ?? null;
	}
	getStateField(e) {
		if (e === "command" || e === this.cfg.command_field) return Float32Array.from(this.getCommand());
		let t = this.state.get(e);
		return t ? Float32Array.from(cs(t.data)) : null;
	}
	update(e, t = !1) {
		if (t || (this.timeLeft -= e, this.timeLeft <= 0 && (this.pendingResample = !0, this.timeLeft += this.sampleResampleTime(), this.timeLeft <= 0 && (this.timeLeft = this.sampleResampleTime())), this.inFlight)) return;
		let n = this.pendingResample;
		this.pendingResample = !1, this.run(n).catch((e) => {});
	}
	async settled() {
		await this.inFlight?.catch(() => {});
	}
	async reset() {
		this.timeLeft = this.sampleResampleTime(), this.pendingResample = !1, await this.inFlight?.catch(() => {}), await this.run(!0, !0);
	}
	run(e, t = !1) {
		let n = this.step(e, t).finally(() => {
			this.inFlight === n && (this.inFlight = null);
		});
		return this.inFlight = n, n;
	}
	debugVisEnabled() {
		return !this.visuals || !this.cfg.debug_vis ? null : this.debugVisOn;
	}
	setDebugVisEnabled(e) {
		this.debugVisOn = e;
	}
	updateDebugVisuals(e = !0) {
		this.visuals?.update(e && this.debugVisEnabled() === !0, (e) => e === this.cfg.command_field ? this.getCommand() : this.getStateField(e), this.deps.readSlot);
	}
	dispose() {
		this.visuals?.dispose();
	}
	getUiValue(e) {
		return this.uiValues.get(e);
	}
	setValue(e, t) {
		return this.uiValues.set(e, t), t;
	}
	triggerButton(e) {
		if (e !== "zero") return !1;
		for (let e of this.cfg.ui?.inputs ?? []) e.type === "slider" && this.uiValues.set(e.name, 0);
		return !0;
	}
	async step(e, t = !1) {
		let { feeds: n } = ls(this.cfg.input_slots, this.deps.readSlot);
		for (let e of this.cfg.state_fields) n[`prev_${e.name}`] = this.state.get(e.name);
		n.resample_mask = {
			data: new Uint8Array([+!!e]),
			dims: [1]
		}, n.reset_mask = {
			data: new Uint8Array([+!!t]),
			dims: [1]
		}, n.rand = {
			data: this.deps.rng.randVector(this.cfg.rand_dim, this.cfg.rand_ranges),
			dims: [this.cfg.rand_dim]
		};
		let r = await this.deps.session.run(us(this.deps.session, n));
		for (let e of this.cfg.state_fields) {
			let t = r[`next_${e.name}`];
			t && this.state.set(e.name, t);
		}
		let i = this.state.get(this.cfg.command_field);
		i && (this.command = cs(i.data)), e && this.applyWrites(r);
	}
	applyWrites(e) {
		let t = this.cfg.write_targets ?? [];
		if (t.length === 0) return;
		let n = this.context?.mjModel, r = this.context?.mjData;
		if (!n || !r) return;
		let i = {};
		for (let [t, n] of Object.entries(e)) t.startsWith("next_") || (i[t] = cs(n.data));
		Ko(n, r, t, i);
	}
	isUiEnabled() {
		return (this.cfg.ui?.inputs ?? []).some((e) => e.type === "checkbox" && e.name === "enabled") && (this.uiValues.get("enabled") ?? 0) > .5;
	}
	sampleResampleTime() {
		let e = this.cfg.resampling_time_range;
		return e ? this.deps.rng.uniform(e[0], e[1]) : Infinity;
	}
}, Rs = class {
	constructor(e, t, n, r) {
		this.name = e, this.config = t, this.resetConfig = n, this.deps = r, this.state = /* @__PURE__ */ new Map(), this.queue = Promise.resolve();
		for (let e of t.state_fields) this.state.set(e.name, Is(e));
	}
	async process(e, t, n) {
		let r = await this.run(this.deps.process, this.config, { raw: {
			data: e,
			dims: [1, e.length]
		} });
		if (!r) return !1;
		let i = r.processed;
		return i ? (zs(t, cs(i.data)), n && r.processed_from && zs(n, cs(r.processed_from.data)), !0) : !1;
	}
	async reset() {
		this.deps.reset && this.resetConfig && await this.run(this.deps.reset, this.resetConfig, {});
	}
	getStateField(e) {
		let t = this.state.get(e);
		return t ? Float32Array.from(cs(t.data)) : null;
	}
	run(e, t, n) {
		let r = this.queue.then(() => this.runNow(e, t, n));
		return this.queue = r.catch(() => {}), r;
	}
	async runNow(e, t, n) {
		let { feeds: r, missing: i } = ls(t.input_slots, this.deps.readSlot);
		if (i) return null;
		Object.assign(r, n);
		for (let e of this.config.state_fields) r[`prev_${e.name}`] = this.state.get(e.name);
		let a = t.rand_dim ?? 0;
		a > 0 && (r.rand = {
			data: this.deps.rng.randVector(a, t.rand_ranges),
			dims: [a]
		});
		let o = await e.run(us(e, r));
		for (let e of this.config.state_fields) {
			let t = o[`next_${e.name}`];
			t && this.state.set(e.name, t);
		}
		return o;
	}
};
function zs(e, t) {
	t.length, e.length, e.set(t.subarray(0, Math.min(t.length, e.length)));
}
//#endregion
//#region src/core/engine/resetChain.ts
async function Bs(e) {
	await e.events?.onReset(e.context), e.policy?.reset(e.buildState?.()), await e.actions?.reset(), await e.commands.resetTerms();
}
//#endregion
//#region src/core/engine/controlStep.ts
var Vs = class {
	constructor(e) {
		this.hooks = e, this.substep = 0;
	}
	restart() {
		this.substep = 0;
	}
	async spend(e, t, n, r = () => performance.now()) {
		let i = !1;
		for (; e >= t;) {
			this.substep === 0 && await this.hooks.begin();
			let a = this.substep, o = this.hooks.decimation(), s = Math.min(o, a + Math.floor(e / t)), c = this.hooks.physics(a, s);
			if (e -= (s - a) * t, i = !c && s < o, this.substep = i ? s : 0, i || await this.hooks.end(c), !i && this.hooks.halted?.()) break;
			if (r() > n) {
				e = Math.min(e, t);
				break;
			}
		}
		return i && this.hooks.snapshot(), e;
	}
}, Hs = 1e3;
function Us(e, t) {
	let n = Math.round(e / t);
	if (!(Number.isFinite(n) && n <= 1e3)) throw Error(`mjswan: control_dt ${e} over timestep ${t} needs ${n} physics substeps per control step; at most ${Hs} are allowed.`);
	return Math.max(1, n);
}
//#endregion
//#region src/core/engine/yieldToBrowser.ts
var Ws = [], Gs = null;
function Ks() {
	let e = new MessageChannel();
	return e.port1.onmessage = () => Ws.shift()?.(), e.port1.unref?.(), e;
}
function qs(e) {
	return new Promise((t) => {
		Ws.push(t), e.port2.postMessage(0);
	});
}
async function Js() {
	let e = Gs ??= Ks();
	await qs(e), await qs(e);
}
//#endregion
//#region src/core/termination/TerminationBase.ts
var Ys = class {
	constructor(e, t) {
		this.runner = e, this.config = t;
	}
};
//#endregion
//#region src/core/termination/FusedTermination.ts
function Xs(e) {
	return typeof e == "object" && !!e && typeof e.fused == "string" && Array.isArray(e.lanes);
}
function Zs(e, t) {
	let n = e[t];
	return typeof n == "bigint" ? n !== 0n : !!n;
}
var Qs = class {
	constructor(e, t) {
		this.config = e, this.deps = t, this.verdicts = e.lanes.map(() => !1);
	}
	get lanes() {
		return this.config.lanes;
	}
	verdict(e) {
		return this.verdicts[e] ?? !1;
	}
	reset() {
		this.verdicts = this.config.lanes.map(() => !1);
	}
	async step() {
		try {
			let { feeds: e, missing: t } = ls(this.config.input_slots, this.deps.readSlot);
			if (t) return;
			let n = await this.deps.session.run(e), r = Object.values(n)[0];
			if (!r) return;
			this.verdicts = this.config.lanes.map((e, t) => Zs(r.data, t));
		} catch {}
	}
}, $s = class extends Ys {
	constructor(e, t, n, r) {
		super(e, t), this.group = n, this.lane = r;
	}
	evaluate(e) {
		return this.group.verdict(this.lane);
	}
}, ec = class extends Ys {
	constructor(e, t, n) {
		super(e, t), this.done = !1, this.onnxConfig = t, this.deps = n;
	}
	evaluate(e) {
		return this.done;
	}
	reset() {
		this.done = !1;
	}
	async step() {
		try {
			let { feeds: e, missing: t } = ls(this.onnxConfig.input_slots, this.deps.readSlot);
			if (t) return;
			let n = await this.deps.session.run(e), r = Object.values(n)[0];
			if (!r) return;
			this.done = tc(r.data);
		} catch {}
	}
};
function tc(e) {
	for (let t = 0; t < e.length; t++) if (Number(e[t]) !== 0) return !0;
	return !1;
}
//#endregion
//#region src/core/termination/TimeOutTermination.ts
var nc = class extends Ys {
	constructor(e, t, n, r) {
		super(e, t), this.episodeLength = n;
		let i = t.episode_length_s ?? 0;
		this.maxEpisodeLength = i > 0 && r > 0 ? Math.ceil(i / r) : Infinity;
	}
	evaluate(e) {
		return this.episodeLength() >= this.maxEpisodeLength;
	}
}, rc = {
	enabled: !0,
	onFire: "reset"
}, ic = { enabled: !0 }, ac = (e, t) => typeof e == "boolean" ? e : t, oc = (e) => typeof e == "number" && Number.isFinite(e) ? Math.min(Math.max(e, 0), 60) : null;
function sc(e) {
	if (e === "reset" || e === "freeze") return e;
	if (typeof e != "object" || !e) return null;
	let t = Object.keys(e);
	if (t.length !== 1) return null;
	let n = oc(e[t[0]]);
	return n === null ? null : n === 0 ? "reset" : t[0] === "delay" ? { delay: n } : t[0] === "freeze" ? { freeze: n } : null;
}
function cc(e) {
	return typeof e == "object" && "delay" in e ? e.delay : 0;
}
function lc(e) {
	return e === "freeze" || typeof e == "object" && "freeze" in e;
}
function uc(e) {
	return typeof e == "object" && "freeze" in e ? e.freeze : null;
}
function dc(e, t) {
	return {
		enabled: ac(t.enabled, e.enabled),
		onFire: t.onFire !== void 0 && sc(t.onFire) || e.onFire
	};
}
function fc(e, t) {
	return { enabled: ac(t.enabled, e.enabled) };
}
function pc(e, t, n) {
	return e - t >= n - 1e-9;
}
var mc = (e, t) => JSON.stringify(e) === JSON.stringify(t), hc = class {
	constructor() {
		this.terminations = /* @__PURE__ */ new Map(), this.events = /* @__PURE__ */ new Map(), this.terminationDefaults = /* @__PURE__ */ new Map(), this.eventDefaults = /* @__PURE__ */ new Map();
	}
	setDefaults(e) {
		this.terminationDefaults = new Map(Object.entries(e?.terminations ?? {}).map(([e, t]) => [e, dc(rc, t)])), this.eventDefaults = new Map(Object.entries(e?.events ?? {}).map(([e, t]) => [e, fc(ic, t)]));
		for (let [e, t] of this.terminations) mc(t, this.terminationDefault(e)) && this.terminations.delete(e);
		for (let [e, t] of this.events) mc(t, this.eventDefault(e)) && this.events.delete(e);
	}
	termination(e) {
		return { ...this.terminations.get(e) ?? this.terminationDefault(e) };
	}
	event(e) {
		return { ...this.events.get(e) ?? this.eventDefault(e) };
	}
	setTermination(e, t) {
		let n = dc(this.termination(e), t);
		return mc(n, this.terminationDefault(e)) ? this.terminations.delete(e) : this.terminations.set(e, n), n;
	}
	setEvent(e, t) {
		let n = fc(this.event(e), t);
		return mc(n, this.eventDefault(e)) ? this.events.delete(e) : this.events.set(e, n), n;
	}
	changed(e, t) {
		return e === "termination" ? this.terminations.has(t) : this.events.has(t);
	}
	terminationEntries() {
		return [.../* @__PURE__ */ new Set([...this.terminationDefaults.keys(), ...this.terminations.keys()])].map((e) => [e, this.termination(e)]);
	}
	eventEntries() {
		return [.../* @__PURE__ */ new Set([...this.eventDefaults.keys(), ...this.events.keys()])].map((e) => [e, this.event(e)]);
	}
	clear() {
		this.terminations.clear(), this.events.clear();
	}
	terminationDefault(e) {
		return this.terminationDefaults.get(e) ?? rc;
	}
	eventDefault(e) {
		return this.eventDefaults.get(e) ?? ic;
	}
}, gc = class {
	constructor(e = 32) {
		this.capacity = e, this.entries = [], this.seq = 0;
	}
	push(e, t) {
		this.entries.push({
			...e,
			seq: ++this.seq,
			episode: t
		}), this.entries.length > this.capacity && this.entries.shift();
	}
	list() {
		return [...this.entries];
	}
};
//#endregion
//#region src/core/termination/TerminationManager.ts
function _c(e) {
	return typeof e.onnx == "string";
}
function vc(e) {
	return typeof e.native == "string";
}
var yc = class {
	constructor(e, t, n, r = {}) {
		this.deps = r, this.terms = [], this.graphs = [];
		for (let [i, a] of Object.entries(e)) {
			if (Xs(a)) {
				this.addFusedGroup(a, n, r);
				continue;
			}
			if (_c(a)) {
				let e = this.buildOnnxTermination(i, a, n, r);
				e && (this.graphs.push(e), this.add(i, e, a.time_out ?? !1));
				continue;
			}
			if (vc(a)) {
				this.add(i, new nc(n, {
					...a,
					name: i
				}, r.episodeLength ?? (() => 0), r.stepDt ?? 0), a.time_out ?? !1);
				continue;
			}
			let e = t[a.name];
			if (!e) throw Error(`Unknown termination type: ${a.name}`);
			let o = {
				name: a.name,
				params: a.params,
				time_out: a.time_out
			};
			this.add(i, new e(n, o), a.time_out ?? !1);
		}
	}
	add(e, t, n) {
		this.terms.push({
			name: e,
			term: t,
			isTimeOut: n,
			override: { ...rc },
			active: !1,
			firedAt: null,
			heldSince: null
		});
	}
	addFusedGroup(e, t, n) {
		let r = n.onnxSessions?.get(e.fused), i = n.readOnnxSlot;
		if (!r || !i) return;
		let a = new Qs(e, {
			session: r,
			readSlot: i
		});
		this.graphs.push(a), e.lanes.forEach((e, n) => {
			this.add(e.name, new $s(t, { name: e.name }, a, n), e.time_out ?? !1);
		});
	}
	buildOnnxTermination(e, t, n, r) {
		let i = r.onnxSessions?.get(t.onnx), a = r.readOnnxSlot;
		return !i || !a ? null : new ec(n, {
			...t,
			name: e
		}, {
			session: i,
			readSlot: a
		});
	}
	now() {
		return (this.deps.episodeLength?.() ?? 0) * (this.deps.stepDt ?? 0);
	}
	async evaluate(e) {
		await Promise.all(this.graphs.map((e) => e.step()));
		let t = this.now(), n = (this.deps.stepDt ?? 0) > 0, r = !1, i = !1, a = [], o = [];
		for (let s of this.terms) {
			let c = s.term.evaluate(e);
			c && !s.active && (s.firedAt = t, this.emit(s, "fired", t), lc(s.override.onFire) && o.push(s.name)), s.active = c, c && s.override.enabled && s.heldSince === null && (s.heldSince = t), s.heldSince !== null && (!n || pc(t, s.heldSince, cc(s.override.onFire))) && (s.heldSince = null, a.push(s.name), this.emit(s, "reset", t), s.isTimeOut ? i = !0 : r = !0);
		}
		return {
			done: r || i,
			terminated: r,
			truncated: i,
			reasons: a,
			frozen: o
		};
	}
	emit(e, t, n) {
		this.deps.onActivity?.({
			kind: "termination",
			name: e.name,
			what: t,
			time: n,
			...e.override.enabled ? {} : { off: !0 }
		});
	}
	reset() {
		for (let e of this.graphs) e.reset();
		for (let e of this.terms) e.term.reset?.(), e.active = !1, e.firedAt = null, e.heldSince = null;
	}
	setOverride(e, t) {
		let n = this.terms.find((t) => t.name === e);
		return n ? (n.override = dc(n.override, t), n.override.enabled || (n.heldSince = null), !0) : !1;
	}
	get holding() {
		return this.terms.some((e) => e.heldSince !== null);
	}
	describe() {
		return this.terms.map((e) => ({
			name: e.name,
			timeOut: e.isTimeOut,
			...e.override,
			active: e.active,
			firedAt: e.firedAt,
			resetAt: e.heldSince === null ? null : e.heldSince + cc(e.override.onFire)
		}));
	}
	get size() {
		return this.terms.length;
	}
}, bc = class {
	constructor(e, t) {
		this.runner = e, this.config = t;
	}
};
//#endregion
//#region src/core/observation/pipeline.ts
function xc(e, t) {
	let { clip: n, scale: r } = t;
	if (n) {
		let [t, r] = n;
		for (let n = 0; n < e.length; n++) e[n] = Math.min(r, Math.max(t, e[n]));
	}
	if (typeof r == "number") for (let t = 0; t < e.length; t++) e[t] *= r;
	else if (Array.isArray(r)) for (let t = 0; t < e.length && t < r.length; t++) e[t] *= r[t];
	return e;
}
function Sc(e, t) {
	if (e.length === t) return e;
	let n = new Float32Array(t);
	return n.set(e.subarray(0, Math.min(e.length, t))), n;
}
//#endregion
//#region src/core/observation/NativeObservation.ts
function Cc(e) {
	let t = e.native;
	return t === "prev_action" || t === "command" || t === "constant";
}
function wc(e, t) {
	let n = t.action_offset;
	return n === void 0 ? e : e.subarray(n, n + (t.size ?? e.length - n));
}
function Tc(e, t, n) {
	if (!n) throw Error(`Observation term "${t}" is native:"command" but carries no command_name, so there is nothing to read. The build always emits one (mjlab takes it as a required param), which makes this a malformed config rather than a scene without commands.`);
	let r = e.getContext()?.commandManager;
	if (!r) return;
	let i = r.termNames();
	if (!i.includes(n)) throw Error(`Observation term "${t}" reads the command "${n}", which this scene does not define. Available: ${i.length ? i.join(", ") : "(none)"}. Unchecked, this feeds the policy a zero block of the declared width — a silently wrong input vector — so the scene fails to load instead. A command slot the scene deliberately does not drive belongs as native:"constant".`);
}
var Ec = class extends bc {
	constructor(e, t) {
		super(e, t), t.native === "command" && Tc(e, t.name, t.command_name), this.constant = t.native === "constant" ? Float32Array.from(t.value ?? []) : null, this.cachedSize = t.size ?? this.constant?.length ?? null;
	}
	get size() {
		return this.cachedSize === null && (this.cachedSize = this.read().length), this.cachedSize;
	}
	compute(e) {
		let t = this.read();
		return xc(Sc(Float32Array.from(t), this.size), this.config);
	}
	read() {
		switch (this.config.native) {
			case "constant": return this.constant ?? /* @__PURE__ */ new Float32Array();
			case "prev_action": return wc(this.runner.getLastActions(), this.config);
			case "command": {
				let e = this.config.command_name, t = this.runner.getContext()?.commandManager;
				return !e || !t ? new Float32Array(this.cachedSize ?? 0) : t.getCommand(e);
			}
		}
	}
};
//#endregion
//#region src/core/observation/FusedObservation.ts
function Dc(e) {
	return typeof e == "object" && !!e && typeof e.fused == "string";
}
var Oc = class extends bc {
	constructor(e, t, n) {
		super(e, t);
		for (let n of t.native_inputs ?? []) n.native === "command" && Tc(e, `${t.name}.${n.name}`, n.command_name);
		for (let n of t.input_slots ?? []) n.command && Tc(e, t.name, n.command);
		this.deps = n, this.last = new Float32Array(t.size);
	}
	get size() {
		return this.config.size;
	}
	async compute(e) {
		let { feeds: t, missing: n } = ls(this.config.input_slots, this.deps.readSlot);
		if (n) return this.last;
		for (let e of this.config.native_inputs ?? []) {
			let n = this.readNative(e);
			t[e.input] = {
				data: n,
				dims: [1, n.length]
			};
		}
		let r = await this.deps.session.run(t), i = Object.values(r)[0];
		return i && (this.last = Sc(Float32Array.from(i.data), this.size)), this.last;
	}
	readNative(e) {
		let t = e.native === "prev_action" ? wc(this.runner.getLastActions(), e) : this.readCommand(e);
		return Sc(Float32Array.from(t), e.size);
	}
	readCommand(e) {
		let t = this.runner.getContext()?.commandManager;
		return !t || !e.command_name ? new Float32Array(e.size) : t.getCommand(e.command_name);
	}
};
//#endregion
//#region src/core/observation/HistoryObservation.ts
function kc(e, t, n, r, i) {
	for (let a = 0; a < n; a++) e[a * i + r] = t[a];
}
function Ac(e) {
	let t = e.history_offsets;
	if (Array.isArray(t)) {
		if (t.length > 1e4) throw Error(`Observation "${e.name}" declares ${t.length} history offsets; the limit is ${ja}.`);
		let n = t.map((e) => Math.max(0, Math.trunc(Number(e) || 0)));
		return n.length > 0 ? n : null;
	}
	let n = Math.trunc(Number(e.history_length) || 0);
	if (n > 1e4) throw Error(`Observation "${e.name}" declares history_length ${n}; the limit is ${ja}.`);
	return n <= 1 ? null : Array.from({ length: n }, (e, t) => n - 1 - t);
}
var jc = class extends bc {
	constructor(e, t, n, r) {
		super(e, t), this.needsPrime = !0, this.base = n, this.offsets = r, this.interleaved = !!t.history_interleaved, this.frames = Array.from({ length: Math.max(...r) + 1 }, () => new Float32Array(n.size));
	}
	get size() {
		return this.base.size * this.offsets.length;
	}
	reset(e) {
		this.base.reset?.(e), this.needsPrime = !0;
	}
	update(e) {
		this.base.update?.(e);
	}
	preload() {
		return this.base.preload?.() ?? Promise.resolve();
	}
	async compute(e) {
		let t = Float32Array.from(await this.base.compute(e));
		if (this.needsPrime) {
			for (let e of this.frames) e.set(t.subarray(0, e.length));
			this.needsPrime = !1;
		} else {
			let e = this.frames.pop();
			e && (e.set(t.subarray(0, e.length)), this.frames.unshift(e));
		}
		return this.gather();
	}
	gather() {
		let e = this.base.size, t = new Float32Array(e * this.offsets.length);
		for (let n = 0; n < this.offsets.length; n++) {
			let r = this.frames[Math.min(this.offsets[n], this.frames.length - 1)];
			r && (this.interleaved ? kc(t, r, e, n, this.offsets.length) : t.set(r.subarray(0, e), n * e));
		}
		return t;
	}
};
//#endregion
//#region src/core/observation/OnnxObservation.ts
function Mc(e) {
	return typeof e.onnx == "string";
}
var Nc = class extends bc {
	constructor(e, t, n) {
		super(e, t);
		for (let n of t.input_slots ?? []) n.command && Tc(e, t.name, n.command);
		this.deps = n, this.last = new Float32Array(t.size);
	}
	get size() {
		return this.config.size;
	}
	async compute(e) {
		let { feeds: t, missing: n } = ls(this.config.input_slots, this.deps.readSlot);
		if (n) return this.last;
		let r = await this.deps.session.run(t), i = Object.values(r)[0];
		if (!i) return this.last;
		let a = cs(i.data);
		return this.last = xc(Sc(a, this.config.size), this.config), this.last;
	}
};
//#endregion
//#region src/core/utils/bytes.ts
function Pc(e) {
	return typeof e == "function" ? e() : Promise.resolve(e);
}
//#endregion
//#region src/core/policy/PolicyRunner.ts
function Fc(e, t, n) {
	let r = new Float32Array(e.length);
	for (let i = 0; i < n; i++) kc(r, e.subarray(i * t, (i + 1) * t), t, i, n);
	return r;
}
var Ic = class {
	constructor(e, t = {}) {
		this.budget = new La(), this.historyNeedsPrime = {}, this.motionCache = /* @__PURE__ */ new Map(), this.config = e, this.options = t, this.policyModule = null, this.obsGroups = {}, this.obsLayouts = {}, this.obsSizes = {}, this.historyConfig = {}, this.historyBuffers = {}, this.historyNeedsPrime = {}, this.defaultObsKey = null, this.context = null, this.policyJointNames = (e.policy_joint_names ?? []).slice(), this.numActions = e.policy_num_actions ?? this.policyJointNames.length, this.lastActions = new Float32Array(this.numActions), this.defaultJointPos = this.normalizeArray(e.default_joint_pos ?? [], this.numActions, 0), this.encoderBias = this.normalizeArray(e.encoder_bias ?? [], this.numActions, 0);
	}
	async init(e) {
		this.context = e, this.policyModule = await this.buildPolicyModule(e), this.buildObservationGroups();
	}
	reset(e) {
		this.lastActions.fill(0), this.policyModule?.reset();
		for (let t of Object.values(this.obsGroups)) for (let n of t) n.reset && n.reset(e);
		if (e) for (let [e, t] of Object.entries(this.historyConfig)) t.steps > 1 && (this.historyNeedsPrime[e] = !0);
	}
	update(e) {
		this.policyModule?.update();
		for (let t of Object.values(this.obsGroups)) for (let n of t) n.update && n.update(e);
	}
	async collectObservationsByKey(e) {
		this.update(e);
		let t = {};
		for (let [n, r] of Object.entries(this.obsGroups)) {
			let i = this.historyConfig[n];
			if (i && i.steps > 1) {
				let a = await this.buildFrame(r, e), o = this.historyBuffers[n];
				if (this.historyNeedsPrime[n]) {
					for (let e = 0; e < i.steps; e++) o.set(a, e * a.length);
					delete this.historyNeedsPrime[n];
				} else o.copyWithin(0, a.length), o.set(a, o.length - a.length);
				t[n] = i.interleaved ? Fc(o, a.length, i.steps) : new Float32Array(o);
			} else t[n] = await this.buildFrame(r, e);
		}
		return t;
	}
	async collectObservations(e) {
		let t = await this.collectObservationsByKey(e);
		if (this.defaultObsKey && t[this.defaultObsKey]) return t[this.defaultObsKey];
		let n = Object.keys(t)[0];
		return n ? t[n] : /* @__PURE__ */ new Float32Array();
	}
	async preloadAll() {
		let e = [];
		for (let t of Object.values(this.obsGroups)) for (let n of t) typeof n.preload == "function" && e.push(n.preload());
		await Promise.all(e);
	}
	getObservationSize() {
		if (this.defaultObsKey && this.obsSizes[this.defaultObsKey] !== void 0) return this.obsSizes[this.defaultObsKey];
		let e = Object.keys(this.obsSizes)[0];
		return e ? this.obsSizes[e] : 0;
	}
	getObservationLayout() {
		if (this.defaultObsKey && this.obsLayouts[this.defaultObsKey]) return this.obsLayouts[this.defaultObsKey].map((e) => ({ ...e }));
		let e = Object.keys(this.obsLayouts)[0];
		return e ? this.obsLayouts[e].map((e) => ({ ...e })) : [];
	}
	getPolicyModuleContext() {
		return this.policyModule?.getContext() ?? {};
	}
	getPolicyModule() {
		return this.policyModule;
	}
	getContext() {
		return this.context;
	}
	getPolicyJointNames() {
		return this.policyJointNames.slice();
	}
	getNumActions() {
		return this.numActions;
	}
	getDefaultJointPos() {
		return new Float32Array(this.defaultJointPos);
	}
	getEncoderBias() {
		return new Float32Array(this.encoderBias);
	}
	getLastActions() {
		return new Float32Array(this.lastActions);
	}
	getConfig() {
		return this.config;
	}
	getMotionData(e) {
		let t = this.motionCache.get(e);
		if (t) return t;
		let n = this.options.motions?.find((t) => t.name === e), r = n ? Pc(n.data) : Promise.resolve(null);
		return this.motionCache.set(e, r), r;
	}
	setLastActions(e) {
		e.length === this.lastActions.length ? this.lastActions.set(e) : this.lastActions = new Float32Array(e);
	}
	async buildPolicyModule(e) {
		let t = this.options.policyModules ?? {}, n = this.config.policy_module, r = n ? t[n] : t.default;
		if (n && !r) throw Error(`Unknown policy module: ${n}`);
		if (!r) return null;
		let i = new r(this.config);
		return await i.init(e), i;
	}
	buildObservationGroups() {
		this.budget = this.options.budget ?? new La();
		let e = this.options.observations ?? {}, t = this.config.observations ?? {};
		this.obsGroups = {}, this.obsLayouts = {}, this.obsSizes = {}, this.historyConfig = {}, this.historyBuffers = {}, this.historyNeedsPrime = {}, this.defaultObsKey = null;
		let n = (t) => {
			if (Mc(t)) return this.buildOnnxObservation(t);
			if (Cc(t)) return new Ec(this, t);
			let n = e[t.name];
			if (!n) throw Error(`Unknown observation type: ${t.name}`);
			return new n(this, t);
		}, r = (e) => {
			let t = n(e), r = Mc(e) || Cc(e) ? Ac(e) : null;
			return r ? (this.budget.reserve(Math.max(...r) + 1, t.size, `observation "${e.name}" history`), this.budget.reserve(r.length, t.size, `observation "${e.name}" history output`), new jc(this, e, t, r)) : t;
		};
		for (let [e, n] of Object.entries(t)) if (Dc(n)) {
			let t = this.buildFusedObservation(e, n);
			this.registerGroup(e, [t], [{ name: e }], void 0, n.layout);
		} else if (Array.isArray(n)) {
			let t = n.map(r);
			this.registerGroup(e, t, n);
		} else if (n && typeof n == "object") {
			let t = n;
			if (Array.isArray(t.components)) {
				let n = t.components.map((e) => r({
					...e,
					history_steps: 1
				})), i = Math.max(1, Math.floor(t.history_steps ?? 1)), a = !!t.interleaved;
				this.registerGroup(e, n, t.components, {
					steps: i,
					interleaved: a
				});
			}
		}
		this.defaultObsKey = this.obsGroups.actor ? "actor" : Object.keys(this.obsGroups)[0] ?? null;
	}
	buildOnnxObservation(e) {
		let t = this.options.onnxSessions?.get(e.onnx), n = this.options.readOnnxSlot;
		if (!t || !n) throw Error(`Observation "${e.name}" needs the ONNX session "${e.onnx}" and a slot reader; pass onnxSessions/readOnnxSlot in PolicyRunnerOptions.`);
		return new Nc(this, e, {
			session: t,
			readSlot: n
		});
	}
	buildFusedObservation(e, t) {
		let n = this.options.onnxSessions?.get(t.fused), r = this.options.readOnnxSlot;
		if (!n || !r) throw Error(`Observation group "${e}" needs the ONNX session "${t.fused}" and a slot reader; pass onnxSessions/readOnnxSlot in PolicyRunnerOptions.`);
		return new Oc(this, {
			...t,
			name: e
		}, {
			session: n,
			readSlot: r
		});
	}
	registerGroup(e, t, n, r, i) {
		this.obsGroups[e] = t, this.obsLayouts[e] = i ? i.map((e) => ({ ...e })) : t.map((e, t) => ({
			name: n[t]?.name ?? `obs_${t}`,
			size: e.size
		}));
		let a = this.obsLayouts[e].reduce((e, t) => e + t.size, 0);
		r && r.steps > 1 ? (this.budget.reserve(r.steps, a, `observation group "${e}" history`), this.historyConfig[e] = r, this.historyBuffers[e] = new Float32Array(a * r.steps), this.obsSizes[e] = a * r.steps) : this.obsSizes[e] = a;
	}
	async buildFrame(e, t) {
		let n = await Promise.all(e.map(async (e) => {
			let n = await e.compute(t), r = n instanceof Float32Array ? n : Float32Array.from(n);
			if (r.length !== e.size) throw Error(`Observation size mismatch: expected ${e.size}, got ${r.length}`);
			return r;
		})), r = n.reduce((e, t) => e + t.length, 0), i = new Float32Array(r), a = 0;
		for (let e of n) i.set(e, a), a += e.length;
		return i;
	}
	normalizeArray(e, t, n) {
		let r = new Float32Array(t);
		for (let i = 0; i < t; i++) r[i] = typeof e[i] == "number" ? e[i] : n;
		return r;
	}
}, Lc = {
	in_keys: ["actor"],
	out_keys: ["action"]
}, Rc = Lc.in_keys, zc = Lc.out_keys, Bc = [1, 128], Vc = class {
	constructor(e, t) {
		this.bytes = e, this.session = null;
		let n = t?.in_keys ?? [...Rc], r = t?.out_keys ?? [...zc];
		this.configuredInKeys = n.map((e) => Array.isArray(e) ? e.join(",") : e), this.inKeys = [...this.configuredInKeys], this.outKeys = r.map((e) => Array.isArray(e) ? e.join(",") : e), this.isRecurrent = this.inKeys.includes("adapt_hx");
	}
	async init() {
		let { InferenceSession: e } = await ns();
		this.session = await e.create(this.bytes, {
			executionProviders: ["wasm"],
			graphOptimizationLevel: "all"
		}), this.inferInputKeys(), this.isRecurrent = this.inKeys.includes("adapt_hx");
	}
	initInput() {
		let { Tensor: e } = rs(), t = {};
		if (this.isRecurrent) {
			let n = this.carryShape();
			t.is_init = new e("bool", [!0], [1]), t.adapt_hx = new e("float32", new Float32Array(n.reduce((e, t) => e * t, 1)), n);
		}
		return this.inKeys.includes("time_step") && (t.time_step = new e("float32", new Float32Array([0]), [1, 1])), t;
	}
	inputDims(e, t) {
		let n = this.inKeys.indexOf(e), r = n >= 0 ? this.session?.inputMetadata?.[n] : void 0;
		if (r?.isTensor && r.shape.length > 2) {
			let e = r.shape.map((e) => typeof e == "number" && e > 0 ? e : 1);
			if (e.reduce((e, t) => e * t, 1) === t) return e;
		}
		return [1, t];
	}
	carryShape() {
		let e = this.inKeys.indexOf("adapt_hx"), t = e >= 0 ? this.session?.inputMetadata?.[e] : void 0;
		if (!t?.isTensor || t.shape.length === 0) return [...Bc];
		let n = t.shape.map((e) => typeof e == "number" && e > 0 ? e : 1), r = t.shape[t.shape.length - 1];
		return (typeof r != "number" || r <= 0) && (n[n.length - 1] = Bc[1]), n;
	}
	async runInference(e) {
		if (!this.session) throw Error("OnnxModule not initialized.");
		let t = {};
		for (let n = 0; n < this.inKeys.length; n++) {
			let r = this.inKeys[n], i = this.session.inputNames[n];
			if (!i || !e[r]) throw Error(`Missing ONNX input for key: ${r}`);
			t[i] = e[r];
		}
		let n = this.session, r = await as(() => n.run(t)), i = {};
		for (let e = 0; e < this.outKeys.length; e++) {
			let t = this.outKeys[e], a = n.outputNames[e];
			a && r[a] && (i[t] = r[a]);
		}
		let a = {};
		if (this.isRecurrent && i["next,adapt_hx"]) {
			let { Tensor: e } = rs();
			a.is_init = new e("bool", [!1], [1]), a.adapt_hx = i["next,adapt_hx"];
		}
		return [i, a];
	}
	async dispose() {
		let e = this.session;
		this.session = null, e && await as(async () => {
			try {
				await e.release();
			} catch {}
		});
	}
	inferInputKeys() {
		if (!this.session) return;
		let e = this.session.inputNames;
		this.inKeys = e.length <= 1 || this.configuredInKeys.length === e.length ? [...this.configuredInKeys] : [...e];
	}
}, Hc = class e {
	constructor(e, t, n, r) {
		this.mujoco = e, this.mjModel = t, this.mjData = n;
		let i = this.getJointNames(t);
		this.qposAdr = [], this.qvelAdr = [], this.jointIndices = [], this.ctrlAdr = null;
		for (let e of r) {
			let n = i.indexOf(e);
			if (n < 0) throw Error(`Joint "${e}" not found in MuJoCo model`);
			this.qposAdr.push(t.jnt_qposadr[n]), this.qvelAdr.push(t.jnt_dofadr[n]), this.jointIndices.push(n);
		}
		this.numActions = r.length, this.ctrlAdr = this.buildCtrlAdr();
	}
	build() {
		let e = this.mjData.qpos, t = this.mjData.qvel, n = new Float32Array(this.numActions), r = new Float32Array(this.numActions);
		for (let i = 0; i < this.numActions; i++) n[i] = e[this.qposAdr[i]], r[i] = t[this.qvelAdr[i]];
		return {
			jointPos: n,
			jointVel: r,
			rootPos: new Float32Array([
				e[0],
				e[1],
				e[2]
			]),
			rootQuat: new Float32Array([
				e[3],
				e[4],
				e[5],
				e[6]
			]),
			rootLinVel: new Float32Array([
				t[0],
				t[1],
				t[2]
			]),
			rootAngVel: new Float32Array([
				t[3],
				t[4],
				t[5]
			])
		};
	}
	getControlMapping() {
		return this.ctrlAdr ? {
			ctrlAdr: this.ctrlAdr.slice(),
			qposAdr: this.qposAdr.slice(),
			qvelAdr: this.qvelAdr.slice()
		} : null;
	}
	getControlMappingFor(e, t) {
		if (!this.ctrlAdr) return null;
		let n = e.map(Aa), r = (e) => n.some((t) => t(e)), i = [], a = [], o = [], s = [];
		for (let e = 0; e < t.length; e++) r(t[e]) && (i.push(this.ctrlAdr[e]), a.push(this.qposAdr[e]), o.push(this.qvelAdr[e]), s.push(e));
		return i.length === 0 ? null : {
			ctrlAdr: i,
			qposAdr: a,
			qvelAdr: o,
			actionIndices: s
		};
	}
	getModelControlMappingFor(t) {
		let n = t.map(Aa), r = this.mujoco.mjtTrn?.mjTRN_JOINT?.value, i = /* @__PURE__ */ new Set();
		for (let e = 0; e < this.mjModel.nu; e++) (r === void 0 || this.mjModel.actuator_trntype[e] === r) && i.add(this.mjModel.actuator_trnid[2 * e]);
		let a = this.getJointNames(this.mjModel).filter((e, t) => i.has(t) && n.some((t) => t(e)));
		if (a.length === 0) return null;
		let o = new e(this.mujoco, this.mjModel, this.mjData, a).getControlMapping();
		return o && {
			...o,
			actionIndices: a.map((e, t) => t),
			jointNames: a
		};
	}
	getCtrlMappingByActuatorNames(e) {
		let t = this.getActuatorNames(this.mjModel), n = e.map(Aa), r = (e) => n.some((t) => t(e)), i = [], a = [];
		for (let e = 0; e < t.length; e++) r(t[e]) && (i.push(e), a.push(i.length - 1));
		return i.length > 0 ? {
			ctrlAdr: i,
			actionIndices: a
		} : null;
	}
	getActuatorNames(e) {
		let t = new Uint8Array(e.names), n = new TextDecoder(), r = [];
		for (let i = 0; i < e.nu; i++) {
			let a = e.name_actuatoradr[i], o = a;
			for (; o < t.length && t[o] !== 0;) o++;
			r.push(n.decode(t.subarray(a, o)));
		}
		return r;
	}
	buildCtrlAdr() {
		if (this.mjModel.nu <= 0) return null;
		let e = this.mujoco.mjtTrn?.mjTRN_JOINT?.value, t = [];
		for (let n = 0; n < this.mjModel.nu; n++) {
			let r = this.mjModel.actuator_trntype[n];
			e === void 0 || r === e ? t.push(this.mjModel.actuator_trnid[2 * n]) : t.push(-1);
		}
		let n = [];
		for (let e of this.jointIndices) {
			let r = t.findIndex((t) => t === e);
			if (r < 0) return null;
			n.push(r);
		}
		return n;
	}
	getJointNames(e) {
		let t = new Uint8Array(e.names), n = new TextDecoder(), r = [];
		for (let i = 0; i < e.njnt; i++) {
			let a = e.name_jntadr[i], o = a;
			for (; o < t.length && t[o] !== 0;) o++;
			let s = n.decode(t.subarray(a, o));
			!s && i === 0 && (s = "floating_base_joint"), r.push(s);
		}
		return r;
	}
}, Uc = class {
	constructor(e) {
		this.config = e, this.context = null;
	}
	init(e) {
		this.context = e;
	}
	reset() {}
	update() {}
	getContext() {
		return {};
	}
}, Wc = class {
	constructor(e) {
		this.policyJointNames = (e.policy_joint_names ?? []).slice(), this.datasetJointNames = (e.dataset_joint_names ?? []).slice(), this.nJoints = this.datasetJointNames.length || this.policyJointNames.length || 0, this.refJointPos = [], this.refRootPos = [], this.refRootQuat = [], this.refIdx = 0, this.refLen = 0, this.currentName = "default", this.currentDone = !0;
	}
	reset(e) {
		let t = e?.jointPos ?? new Float32Array(this.nJoints), n = e?.rootPos ?? new Float32Array([
			0,
			0,
			0
		]), r = e?.rootQuat ?? new Float32Array([
			1,
			0,
			0,
			0
		]);
		this.refJointPos = [Float32Array.from(t)], this.refRootPos = [Float32Array.from(n)], this.refRootQuat = [Float32Array.from(r)], this.refIdx = 0, this.refLen = 1, this.currentDone = !0, this.currentName = "default";
	}
	advance() {
		this.refLen <= 1 || this.refIdx < this.refLen - 1 && (this.refIdx += 1, this.refIdx === this.refLen - 1 && (this.currentDone = !0));
	}
	isReady() {
		return this.refLen > 0;
	}
}, Gc = class extends Uc {
	constructor(e) {
		super(e), this.tracking = null;
	}
	async init(e) {
		await super.init(e);
		let t = this.config.policy_joint_names ?? [], n = {
			...this.config.tracking,
			policy_joint_names: t
		};
		this.tracking = new Wc(n);
	}
	reset(e) {
		this.tracking?.reset(e);
	}
	update() {
		this.tracking?.advance();
	}
	getContext() {
		return { tracking: this.tracking };
	}
}, Kc = class {
	constructor(e) {
		this.policyJointNames = (e.policy_joint_names ?? []).slice(), this.datasetJointNames = (e.dataset_joint_names ?? []).slice(), this.nJoints = this.datasetJointNames.length || this.policyJointNames.length || 0, this.refJointPos = [], this.refRootPos = [], this.refRootQuat = [], this.refIdx = 0, this.refLen = 0, this.currentName = "default", this.currentDone = !0;
	}
	reset(e) {
		let t = e?.jointPos ?? new Float32Array(this.nJoints), n = e?.rootPos ?? new Float32Array([
			0,
			0,
			0
		]), r = e?.rootQuat ?? new Float32Array([
			1,
			0,
			0,
			0
		]);
		this.refJointPos = [Float32Array.from(t)], this.refRootPos = [Float32Array.from(n)], this.refRootQuat = [Float32Array.from(r)], this.refIdx = 0, this.refLen = 1, this.currentDone = !0, this.currentName = "default";
	}
	advance() {
		this.refLen <= 1 || this.refIdx < this.refLen - 1 && (this.refIdx += 1, this.refIdx === this.refLen - 1 && (this.currentDone = !0));
	}
	isReady() {
		return this.refLen > 0;
	}
}, qc = class extends Uc {
	constructor(e) {
		super(e), this.locomotion = null;
	}
	async init(e) {
		await super.init(e);
		let t = this.config.policy_joint_names ?? [], n = {
			...this.config.tracking,
			policy_joint_names: t
		};
		this.locomotion = new Kc(n);
	}
	reset(e) {
		this.locomotion?.reset(e);
	}
	update() {
		this.locomotion?.advance();
	}
	getContext() {
		return { tracking: this.locomotion };
	}
};
//#endregion
//#region src/core/scene/npz.ts
async function Jc(e, t = Infinity) {
	let n = new DecompressionStream("deflate-raw"), r = n.writable.getWriter(), i = n.readable.getReader();
	r.write(e).catch(() => {}), r.close().catch(() => {});
	let a = [], o = 0;
	for (;;) {
		let { done: e, value: n } = await i.read();
		if (e) break;
		if (a.push(n), o += n.byteLength, o > t) throw await i.cancel(), RangeError(`npz: an entry inflates past the ${t} bytes this host allows`);
	}
	let s = new Uint8Array(o), c = 0;
	for (let e of a) s.set(e, c), c += e.byteLength;
	return s;
}
function Yc(e) {
	let t = [
		147,
		78,
		85,
		77,
		80,
		89
	];
	for (let n = 0; n < t.length; n++) if (e[n] !== t[n]) throw Error("Invalid .npy magic number");
	let n = e[6], r, i;
	if (n === 1 ? (r = e[8] | e[9] << 8, i = 10) : (r = e[8] | e[9] << 8 | e[10] << 16 | e[11] << 24, i = 12), !(r >= 0 && r <= Xc) || i + r > e.length) throw Error(`npz: a ${r}-byte .npy header (at most ${Xc})`);
	let a = e.slice(i, i + r), o = new TextDecoder().decode(a), s = o.match(/'descr'\s*:\s*'([^']+)'/), c = o.match(/'shape'\s*:\s*\(([^)]*)\)/), l = o.match(/'fortran_order'\s*:\s*(True|False)/);
	if (!s || !c) throw Error(`Cannot parse .npy header: ${o}`);
	let u = s[1];
	if (l && l[1] === "True") throw Error("Fortran-ordered arrays not supported");
	let d = c[1].split(",").map((e) => e.trim()).filter((e) => e.length > 0).map((e) => parseInt(e, 10));
	if (!d.every((e) => Number.isSafeInteger(e) && e >= 0)) throw Error(`npz: shape (${c[1]}) is not a list of sizes`);
	let f = i + r, p = e.slice(f), m = u[0], h = u.slice(1), g = m === ">" || m === "=" && !Qc(), _;
	if (h === "f4") _ = new Float32Array(p.buffer, p.byteOffset, p.byteLength / 4), g && (_ = $c(_));
	else if (h === "f8") {
		let e = new Float64Array(p.buffer, p.byteOffset, p.byteLength / 8);
		g && (e = el(e)), _ = new Float32Array(e.length);
		for (let t = 0; t < e.length; t++) _[t] = e[t];
	} else if (h === "i4") {
		let e = new Int32Array(p.buffer, p.byteOffset, p.byteLength / 4);
		g && (e = tl(e)), _ = new Float32Array(e.length);
		for (let t = 0; t < e.length; t++) _[t] = e[t];
	} else if (h === "i8") {
		let e = new BigInt64Array(p.buffer, p.byteOffset, p.byteLength / 8);
		g && (e = nl(e)), _ = new Float32Array(e.length);
		for (let t = 0; t < e.length; t++) _[t] = Number(e[t]);
	} else {
		let e = u.match(/^S(\d+)$/);
		if (e) {
			let t = parseInt(e[1], 10);
			if (!(t >= 1)) throw Error(`npz: byte-string width ${e[1]}`);
			let n = p.length / t, r = d.reduce((e, t) => e * t, 1);
			if (n !== r) throw Error(`npz: byte-string array size mismatch (shape ${d} expects ${r} elements, got ${n})`);
			let i = new TextDecoder("utf-8"), a = [];
			for (let e = 0; e < n; e++) {
				let n = p.slice(e * t, (e + 1) * t), r = n.indexOf(0);
				a.push(i.decode(r >= 0 ? n.slice(0, r) : n));
			}
			return {
				shape: d,
				data: /* @__PURE__ */ new Float32Array(),
				strings: a
			};
		}
		let t = h.match(/^U(\d+)$/);
		if (t) {
			let e = parseInt(t[1], 10);
			if (!(e >= 1)) throw Error(`npz: unicode width ${t[1]}`);
			let n = e * 4, r = p.length / n, i = d.reduce((e, t) => e * t, 1);
			if (r !== i) throw Error(`npz: unicode array size mismatch (shape ${d} expects ${i} elements, got ${r})`);
			let a = new DataView(p.buffer, p.byteOffset, p.byteLength), o = !g, s = [];
			for (let t = 0; t < r; t++) {
				let r = [];
				for (let i = 0; i < e; i++) {
					let e = a.getUint32(t * n + i * 4, o);
					if (e === 0) break;
					r.push(e);
				}
				s.push(String.fromCodePoint(...r));
			}
			return {
				shape: d,
				data: /* @__PURE__ */ new Float32Array(),
				strings: s
			};
		}
		throw Error(h === "O" ? Zc : `Unsupported numpy dtype: ${u}`);
	}
	let v = d.reduce((e, t) => e * t, 1);
	if (_.length !== v) throw Error(`npz: shape (${d}) expects ${v} values, the data holds ${_.length}`);
	return {
		shape: d,
		data: _
	};
}
var Xc = 1e4, Zc = "npz: pickled python objects (|O dtype) cannot be loaded in the browser";
function Qc() {
	let e = /* @__PURE__ */ new ArrayBuffer(2);
	return new DataView(e).setInt16(0, 1, !0), new Int16Array(e)[0] === 1;
}
function $c(e) {
	let t = new DataView(e.buffer, e.byteOffset, e.byteLength), n = new Float32Array(e.length);
	for (let r = 0; r < e.length; r++) n[r] = t.getFloat32(r * 4, !0);
	return n;
}
function el(e) {
	let t = new DataView(e.buffer, e.byteOffset, e.byteLength), n = new Float64Array(e.length);
	for (let r = 0; r < e.length; r++) n[r] = t.getFloat64(r * 8, !0);
	return n;
}
function tl(e) {
	let t = new DataView(e.buffer, e.byteOffset, e.byteLength), n = new Int32Array(e.length);
	for (let r = 0; r < e.length; r++) n[r] = t.getInt32(r * 4, !0);
	return n;
}
function nl(e) {
	let t = new DataView(e.buffer, e.byteOffset, e.byteLength), n = new BigInt64Array(e.length);
	for (let r = 0; r < e.length; r++) n[r] = t.getBigInt64(r * 8, !0);
	return n;
}
async function rl(e, t = Infinity) {
	let n = new Uint8Array(e), r = 0, i = {}, a = 0;
	for (; a + 30 <= n.length && n[a] === 80 && n[a + 1] === 75 && n[a + 2] === 3 && n[a + 3] === 4;) {
		let e = n[a + 8] | n[a + 9] << 8, o = (n[a + 22] | n[a + 23] << 8 | n[a + 24] << 16 | n[a + 25] << 24) >>> 0, s = (n[a + 18] | n[a + 19] << 8 | n[a + 20] << 16 | n[a + 21] << 24) >>> 0, c = n[a + 26] | n[a + 27] << 8, l = n[a + 28] | n[a + 29] << 8, u = n.slice(a + 30, a + 30 + c), d = new TextDecoder().decode(u);
		if (s === 4294967295 || o === 4294967295) {
			let e = a + 30 + c, t = e;
			for (; t + 4 <= e + l;) {
				let e = n[t] | n[t + 1] << 8, r = n[t + 2] | n[t + 3] << 8;
				if (e === 1) {
					let e = t + 4;
					if (o === 4294967295 && e + 8 <= t + 4 + r && (e += 8), s === 4294967295 && e + 8 <= t + 4 + r) {
						let t = (n[e] | n[e + 1] << 8 | n[e + 2] << 16 | n[e + 3] << 24) >>> 0;
						s = ((n[e + 4] | n[e + 5] << 8 | n[e + 6] << 16 | n[e + 7] << 24) >>> 0) * 4294967296 + t;
					}
					break;
				}
				t += 4 + r;
			}
		}
		let f = a + 30 + c + l, p = n.slice(f, f + s);
		if (a = f + s, d.endsWith("/")) continue;
		d.endsWith(".npy") && (d = d.slice(0, -4));
		let m;
		if (e === 0) m = p;
		else if (e === 8) m = await Jc(p, t - r), r += m.byteLength;
		else continue;
		try {
			i[d] = Yc(m);
		} catch (e) {
			e instanceof Error && e.message;
		}
	}
	return i;
}
//#endregion
//#region src/core/onnx/slotReader/indexing.ts
var il = [
	7,
	4,
	1,
	1
], al = [
	6,
	3,
	1,
	1
], ol = 0;
function sl(e, t, n) {
	let r = new Uint8Array(e.names), i = new TextDecoder(), a = [];
	for (let e = 0; e < t; e++) {
		let t = n[e], o = t;
		for (; o < r.length && r[o] !== 0;) o++;
		a.push(i.decode(r.subarray(t, o)));
	}
	return a;
}
function cl(e, t, n) {
	let r = e.map((e, t) => t);
	if (!t || !n) return r;
	let i = `${t}/`;
	return r.filter((t) => e[t].startsWith(i));
}
function ll(e, t, n, r, i, a) {
	let o = e.map((e, t) => t);
	if (!r || !i) return o;
	let s = `${r}/`;
	return o.filter((r) => {
		if (e[r].startsWith(s)) return !0;
		let i = t?.[r] ?? -1;
		return n.has(i) || a && i === 0;
	});
}
function ul(e) {
	let t = e.lastIndexOf("/");
	return t < 0 ? e : e.slice(t + 1);
}
function dl(e, t, n) {
	return !t || !n ? [] : sl(e, t, n);
}
function fl(e, t, n) {
	let r = sl(e, e.njnt, e.name_jntadr), i = sl(e, e.nbody, e.name_bodyadr), a = dl(e, e.nsite, e.name_siteadr), o = dl(e, e.ngeom, e.name_geomadr), s = dl(e, e.ntendon, e.name_tendonadr), c = dl(e, e.nu, e.name_actuatoradr), l = new Set([
		...r,
		...i,
		...a
	].filter((e) => e.includes("/")).map((e) => e.slice(0, e.indexOf("/")))), u = l.size > 0, d = l.size === 1 && l.has(t ?? ""), f = [], p = [], m = [];
	for (let i of cl(r, t, u)) {
		let t = e.jnt_type[i];
		if (t === ol) continue;
		let a = il[t] ?? 1, o = al[t] ?? 1, s = n?.(ul(r[i])) ?? 0;
		for (let t = 0; t < a; t++) f.push(e.jnt_qposadr[i] + t), m.push(s);
		for (let t = 0; t < o; t++) p.push(e.jnt_dofadr[i] + t);
	}
	let h = cl(i, t, u).filter((e) => e !== 0), g = new Set(h), _ = new Float32Array(h.length * 4), v = e.body_iquat;
	for (let e = 0; e < h.length; e++) {
		let t = h[e] * 4;
		_[e * 4] = v?.[t] ?? 1, _[e * 4 + 1] = v?.[t + 1] ?? 0, _[e * 4 + 2] = v?.[t + 2] ?? 0, _[e * 4 + 3] = v?.[t + 3] ?? 0;
	}
	let y = ll(o, e.geom_bodyid, g, t, u, d), b = ll(a, e.site_bodyid, g, t, u, d);
	return {
		qposAdr: f,
		qvelAdr: p,
		jointBias: Float32Array.from(m),
		rootBodyId: h.length > 0 ? h[0] : -1,
		bodyIds: h,
		bodyIquat: _,
		geomIds: y,
		geomBodyIds: y.map((t) => e.geom_bodyid?.[t] ?? 0),
		siteIds: b,
		siteBodyIds: b.map((t) => e.site_bodyid?.[t] ?? 0),
		tendonIds: cl(s, t, u),
		ctrlIds: cl(c, t, u)
	};
}
//#endregion
//#region src/core/onnx/slotReader/model.ts
var pl = {
	body: {
		count: "nbody",
		nameAdr: "name_bodyadr"
	},
	geom: {
		count: "ngeom",
		nameAdr: "name_geomadr"
	},
	site: {
		count: "nsite",
		nameAdr: "name_siteadr"
	},
	joint: {
		count: "njnt",
		nameAdr: "name_jntadr"
	},
	dof: { count: "nv" },
	qpos: { count: "nq" },
	actuator: {
		count: "nu",
		nameAdr: "name_actuatoradr"
	},
	tendon: {
		count: "ntendon",
		nameAdr: "name_tendonadr"
	},
	camera: {
		count: "ncam",
		nameAdr: "name_camadr"
	},
	light: {
		count: "nlight",
		nameAdr: "name_lightadr"
	},
	material: {
		count: "nmat",
		nameAdr: "name_matadr"
	},
	texture: {
		count: "ntex",
		nameAdr: "name_texadr"
	},
	pair: {
		count: "npair",
		nameAdr: "name_pairadr"
	},
	equality: {
		count: "neq",
		nameAdr: "name_eqadr"
	}
};
function ml(e, t) {
	let n = e[t];
	if (n && typeof n.length == "number") return n;
}
function hl(e, t) {
	let n = e[t];
	return n instanceof Float64Array || n instanceof Float32Array ? n : void 0;
}
function gl(e, t) {
	let n = e.indexOf(t);
	if (n >= 0) return n;
	let r = ul(t);
	return e.findIndex((e) => ul(e) === r);
}
function _l(e, t) {
	let n = pl[t.element ?? ""], r = t.names ?? [];
	if (!n) return null;
	let i;
	if (t.element === "dof" || t.element === "qpos") {
		let n = sl(e, e.njnt, e.name_jntadr), a = t.element === "dof" ? e.jnt_dofadr : e.jnt_qposadr;
		i = r.map((e, r) => {
			let i = gl(n, e);
			return i < 0 ? -1 : a[i] + (t.offsets?.[r] ?? 0);
		});
	} else {
		let t = e[n.nameAdr], a = sl(e, e[n.count], t);
		i = r.map((e) => gl(a, e));
	}
	return i.some((e) => e < 0) ? null : i;
}
function vl(e, t, n) {
	let r = pl[n ?? ""], i = r ? e[r.count] : 0;
	return !i || t.length % i !== 0 ? null : t.length / i;
}
function yl(e, t, n) {
	let r = t.model ?? "", i = t.default ? n?.base(r) : ml(e, r);
	if (!i) return null;
	let a = _l(e, t), o = vl(e, i, t.element);
	if (!a || o === null || (t.shape ?? []).slice(2).reduce((e, t) => e * t, 1) !== o || t.shape?.[1] !== a.length) return null;
	let s = new Float32Array(a.length * o);
	for (let e = 0; e < a.length; e++) for (let t = 0; t < o; t++) s[e * o + t] = i[a[e] * o + t];
	return s;
}
//#endregion
//#region src/core/event/modelWrite.ts
function bl(e) {
	return e.kind === "model";
}
var xl = class {
	constructor(e) {
		this.mjModel = e, this.snapshots = /* @__PURE__ */ new Map();
	}
	base(e) {
		let t = this.snapshots.get(e);
		if (t) return t;
		let n = ml(this.mjModel, e);
		if (!n) return;
		let r = Float64Array.from(n);
		return this.snapshots.set(e, r), r;
	}
	restore() {
		if (this.snapshots.size === 0) return !1;
		for (let [e, t] of this.snapshots) {
			let n = ml(this.mjModel, e);
			if (n) for (let e = 0; e < t.length; e++) n[e] = t[e];
		}
		return !0;
	}
};
function Sl(e, t, n, r) {
	let i = hl(e, t.field), a = n[t.outputs[0]], o = i ? _l(e, t) : null, s = i ? vl(e, i, t.element) : null;
	if (!o || s === null || !a || a.length < t.cells.length || t.cells.some(([e, t]) => e >= o.length || t >= s)) return !1;
	r?.base(t.field);
	let c = i;
	return t.cells.forEach(([e, t], n) => {
		c[o[e] * s + t] = a[n];
	}), !0;
}
function Cl(e, t, n) {
	let r = Float64Array.from(n.qpos);
	e.mj_setConst(t, n);
	let i = n.qpos;
	for (let e = 0; e < r.length; e++) i[e] = r[e];
}
//#endregion
//#region src/core/event/OnnxEvent.ts
function wl(e) {
	return typeof e == "object" && !!e && typeof e.onnx == "string" && typeof e.mode == "string";
}
var Tl = class {
	constructor(e, t) {
		this.config = e, this.deps = t, this.inFlight = !1, this.name = e.name, this.mode = e.mode;
	}
	get busy() {
		return this.inFlight;
	}
	async fire(e) {
		if (this.inFlight) return !1;
		this.inFlight = !0;
		try {
			let { feeds: t } = ls(this.config.input_slots, this.deps.readSlot);
			t.rand = {
				data: this.deps.rng.randVector(this.config.rand_dim, this.config.rand_ranges),
				dims: [this.config.rand_dim]
			};
			let n = await this.deps.session.run(us(this.deps.session, t));
			return this.applyWrites(e, n), !0;
		} finally {
			this.inFlight = !1;
		}
	}
	applyWrites(e, t) {
		let n = this.config.write_targets ?? [];
		if (n.length === 0) return;
		let { mjModel: r, mjData: i } = e;
		if (!r || !i) return;
		let a = {};
		for (let [e, n] of Object.entries(t)) a[e] = cs(n.data);
		Ko(r, i, n.filter((e) => !bl(e)), a);
		let o = !1;
		for (let t of n) bl(t) && (o = Sl(r, t, a, e.modelDefaults) || o);
		o && this.config.set_const && e.mujoco && Cl(e.mujoco, r, i);
	}
};
//#endregion
//#region src/core/command/TrackingCommand.ts
function El(e) {
	let t = Math.hypot(e[0] ?? 1, e[1] ?? 0, e[2] ?? 0, e[3] ?? 0) || 1;
	return new Float32Array([
		(e[0] ?? 1) / t,
		(e[1] ?? 0) / t,
		(e[2] ?? 0) / t,
		(e[3] ?? 0) / t
	]);
}
function Dl(e) {
	let t = e.shape[0] ?? 0, n = e.shape.length <= 1 ? 1 : e.shape.slice(1).reduce((e, t) => e * t, 1);
	if (!Number.isSafeInteger(t) || !Number.isSafeInteger(n) || t < 0 || n < 1 || t * n !== e.data.length) throw Error(`Motion array shape (${e.shape}) does not match its ${e.data.length} values`);
	let r = [];
	for (let i = 0; i < t; i++) r.push(e.data.slice(i * n, (i + 1) * n));
	return r;
}
var Ol = 1e4, kl = [
	.5,
	.7,
	.5,
	.5
], Al = .5, jl = [
	[
		1,
		.5,
		.5,
		1
	],
	[
		.5,
		1,
		.5,
		1
	],
	[
		.5,
		.5,
		1,
		1
	]
];
function Ml(e) {
	return ys(e, Al);
}
function Nl(e) {
	let n = !1;
	return e.traverse((e) => {
		e instanceof t && (n = !0);
	}), n;
}
function Pl(e, t, n, r, i) {
	let a = [
		r[0] ?? 0,
		r[1] ?? 0,
		t[2] ?? 0
	], o = Lr(Nr(i, Pr(n))), s = new Float32Array(e.length);
	for (let n = 0; n + 2 < e.length; n += 3) {
		let r = Fr(o, [
			e[n] - (t[0] ?? 0),
			e[n + 1] - (t[1] ?? 0),
			e[n + 2] - (t[2] ?? 0)
		]);
		for (let e = 0; e < 3; e++) s[n + e] = a[e] + r[e];
	}
	return s;
}
var Fl = class {
	constructor(e, t, n) {
		this.bodyIds = /* @__PURE__ */ new Map(), this.context = n, this.motions = Array.isArray(t.motions) ? t.motions : [], this.loadedMotions = /* @__PURE__ */ new Map(), this.sampleHz = 50, this.selectedMotionName = this.motions.find((e) => e.default)?.name ?? this.motions[0]?.name ?? null, this.selectedMotion = null, this.selectedAnchorBodyIndex = 0, this.selectedRootBodyIndex = 0, this.datasetQposAdr = [], this.frameAccumulator = 0, this.holdResetFrame = t.hold_reset_frame === !0, this.looped = !1, this.debugVisOn = !0, this.samplingMode = typeof t.sampling_mode == "string" ? t.sampling_mode : "start", this.timeSteps = Array.isArray(t.time_steps) ? t.time_steps.map((e) => Math.trunc(Number(e) || 0)) : [0], this.resetJitter = this.buildResetJitter(t.reset_graph), this.refJointPos = [], this.refRootPos = [], this.refRootQuat = [], this.refIdx = 0, this.refLen = 0, this.nJoints = this.motions.find((e) => e.name === this.selectedMotionName)?.dataset_joint_names?.length ?? 0, this.ghostBodies = /* @__PURE__ */ new Map(), this.ghostData = n.mjModel ? new n.mujoco.MjData(n.mjModel) : null;
		let r = Array.isArray(t.ghost_color) ? t.ghost_color.map(Number) : kl, i = t.debug_vis !== !1, a = t.viz_mode === "frames";
		this.ghostRoot = i && !a ? this.createGhostRoot(r) : null, this.frames = i && a ? this.createFrames() : null, this.refBodyPosW = [], this.refBodyQuatW = [], this.refBodyLinVelW = [], this.refBodyAngVelW = [];
	}
	getCommand() {
		if (!this.selectedMotion || this.refLen === 0) return new Float32Array(this.nJoints * 2);
		if (this.selectedMotion.clip_format === "qpos") return /* @__PURE__ */ new Float32Array();
		let e = this.refJointPos[this.refIdx] ?? new Float32Array(this.nJoints), t = this.selectedMotion.jointVel[this.refIdx] ?? new Float32Array(this.nJoints), n = new Float32Array(e.length + t.length);
		return n.set(e, 0), n.set(t, e.length), n;
	}
	getUiConfig() {
		return null;
	}
	async setSelectedMotion(e) {
		if (e === null) return this.selectedMotionName = null, this.selectedMotion = null, this.refJointPos = [], this.refRootPos = [], this.refRootQuat = [], this.refBodyPosW = [], this.refBodyQuatW = [], this.refBodyLinVelW = [], this.refBodyAngVelW = [], this.refLen = 0, this.nJoints = 0, this.updateGhostPose(), !1;
		let t = this.motions.find((t) => t.name === e);
		if (!t) return !1;
		let n = this.loadedMotions.get(e) ?? await this.loadMotion(t);
		return this.loadedMotions.set(e, n), this.selectedMotionName = e, this.selectedMotion = n, this.selectedAnchorBodyIndex = Math.max(0, n.body_names.indexOf(n.anchor_body_name)), this.selectedRootBodyIndex = 0, this.datasetQposAdr = this.resolveQposAdr(n.dataset_joint_names ?? []), this.refLen = n.frameCount, this.refJointPos = n.jointPos, this.nJoints = n.jointPos[0]?.length ?? 0, this.looped = !1, this.updateReferenceState(), this.startEpisode(), !0;
	}
	reset() {
		this.updateReferenceState(), this.startEpisode();
	}
	startEpisode() {
		this.refIdx = this.sampleInitialFrame(this.refLen), this.frameAccumulator = 0, this.applyReferenceStateToSim(), !this.looped && !this.holdResetFrame && this.selectedMotion?.time_source !== "sim" && this.refIdx + 1 < this.refLen && (this.refIdx += 1), this.looped = !1, this.updateGhostPose();
	}
	update(e, t = !1) {
		if (t || !this.selectedMotion || this.refLen <= 1) return;
		if (this.selectedMotion.time_source === "sim") {
			let e = this.context.mjData?.time ?? 0;
			this.refIdx = this.sampleHz > 0 ? Math.floor(e * this.sampleHz) % this.refLen : 0, this.updateGhostPose();
			return;
		}
		let n = this.selectedMotion?.loop !== !1;
		this.frameAccumulator += e * this.sampleHz;
		let r = Math.floor(this.frameAccumulator), i = !1;
		if (r > 0) {
			this.frameAccumulator -= r;
			let e = this.refIdx + r;
			e < this.refLen ? this.refIdx = e : n ? (this.refIdx = e % this.refLen, i = !0) : (this.refIdx = this.refLen - 1, this.frameAccumulator = 0);
		}
		i && this.context.requestReset && (this.looped = !0, this.context.requestReset()), this.updateGhostPose();
	}
	debugVisEnabled() {
		return this.ghostRoot || this.frames ? this.debugVisOn : null;
	}
	setDebugVisEnabled(e) {
		this.debugVisOn = e;
	}
	updateDebugVisuals(e = !0) {
		let t = e && this.debugVisOn && this.isReady();
		this.ghostRoot && (this.ghostRoot.visible = t), this.frames && (this.frames.clear(), t && this.drawFrames(this.frames), this.frames.commit());
	}
	drawFrames(e) {
		let t = this.getBodyNames(), n = this.refBodyPosW[this.refIdx], r = this.refBodyQuatW[this.refIdx], i = this.robotBodyField("xpos", 3, t), a = this.robotBodyField("xquat", 4, t);
		for (let o = 0; o < t.length; o++) {
			if (n && r) {
				let t = El(r.subarray(o * 4, o * 4 + 4));
				Ds(e, n.subarray(o * 3, o * 3 + 3), t, .08, jl);
			}
			i && a && Ds(e, i.subarray(o * 3, o * 3 + 3), a.subarray(o * 4, o * 4 + 4), .12);
		}
		let o = this.getAnchorPos(), s = this.getAnchorQuat();
		o && s && Ds(e, o, s, .1, jl);
		let c = [this.getAnchorBodyName() ?? ""], l = this.robotBodyField("xpos", 3, c), u = this.robotBodyField("xquat", 4, c);
		l && u && Ds(e, l, u, .15);
	}
	createFrames() {
		let e = new ws(3 * (2 * Math.max(0, ...this.motions.map((e) => e.body_names?.length ?? 0)) + 2), "Tracking Frames");
		return (this.context.mujocoRoot ?? this.context.scene).add(e.object), e;
	}
	dispose() {
		this.ghostRoot && (this.ghostRoot.parent?.remove(this.ghostRoot), this.ghostRoot.traverse((e) => {
			if (e instanceof t) {
				if (Array.isArray(e.material)) for (let t of e.material) t.dispose?.();
				else e.material?.dispose?.();
			}
		})), this.frames?.dispose(), this.ghostData?.delete?.();
	}
	isReady() {
		return this.selectedMotion !== null && this.refLen > 0;
	}
	getSelectedMotion() {
		return this.selectedMotion;
	}
	getSelectedMotionName() {
		return this.selectedMotionName;
	}
	getAnchorBodyName() {
		return this.selectedMotion?.anchor_body_name ?? this.motions.find((e) => e.name === this.selectedMotionName)?.anchor_body_name ?? null;
	}
	getBodyNames() {
		return this.selectedMotion?.body_names ?? this.motions.find((e) => e.name === this.selectedMotionName)?.body_names ?? [];
	}
	getAnchorBodyIndex() {
		return this.selectedAnchorBodyIndex;
	}
	getAnchorPos(e = this.refIdx) {
		if (!this.selectedMotion) return null;
		let t = this.refBodyPosW[e];
		if (!t) return null;
		let n = this.selectedAnchorBodyIndex * 3;
		return t.slice(n, n + 3);
	}
	getAnchorQuat(e = this.refIdx) {
		if (!this.selectedMotion) return null;
		let t = this.refBodyQuatW[e];
		if (!t) return null;
		let n = this.selectedAnchorBodyIndex * 4;
		return El(t.slice(n, n + 4));
	}
	anchorVector(e) {
		let t = e[this.refIdx];
		if (!t) return null;
		let n = this.selectedAnchorBodyIndex * 3;
		return t.slice(n, n + 3);
	}
	anchorFrameVector(e) {
		let t = this.anchorVector(e), n = this.getAnchorQuat();
		return !t || !n ? null : Float32Array.from(Ir(n, t));
	}
	getBodyPosW(e = this.refIdx) {
		if (!this.selectedMotion) return null;
		let t = this.refBodyPosW[e];
		return t ? t.slice() : null;
	}
	getStateField(e) {
		switch (e) {
			case "command": return this.getCommand();
			case "is_ready": return new Float32Array([+!!this.isReady()]);
			case "ref_root_pos_w": return this.refWindow(this.refRootPos, 3);
			case "ref_root_quat_w": return this.refWindow(this.refRootQuat, 4, !0);
			case "ref_joint_pos": return this.refWindow(this.refJointPos, this.nJoints);
			case "anchor_pos_w": return this.getAnchorPos();
			case "anchor_quat_w": return this.getAnchorQuat();
			case "anchor_lin_vel_w": return this.anchorVector(this.refBodyLinVelW);
			case "anchor_ang_vel_w": return this.anchorVector(this.refBodyAngVelW);
			case "ref_base_height": {
				let e = this.getAnchorPos();
				return e ? new Float32Array([e[2]]) : null;
			}
			case "ref_base_lin_vel_b": return this.anchorFrameVector(this.refBodyLinVelW);
			case "ref_base_ang_vel_b": return this.anchorFrameVector(this.refBodyAngVelW);
			case "ref_gravity_b": {
				let e = this.getAnchorQuat();
				return e ? Float32Array.from(Ir(e, [
					0,
					0,
					-1
				])) : null;
			}
			case "joint_pos":
			case "tracked_joint_pos": return this.refJointPos[this.refIdx]?.slice() ?? null;
			case "body_pos_w": return this.getBodyPosW();
			case "robot_anchor_pos_w": return this.robotBodyField("xpos", 3, [this.getAnchorBodyName() ?? ""]);
			case "robot_anchor_quat_w": return this.robotBodyField("xquat", 4, [this.getAnchorBodyName() ?? ""]);
			case "robot_body_pos_w": return this.robotBodyField("xpos", 3, this.getBodyNames());
			case "body_pos_relative_w": return this.bodyPosRelativeW();
			default: return this.selectedMotion?.frameFields.get(e)?.[this.refIdx]?.slice() ?? null;
		}
	}
	refWindow(e, t, n = !1) {
		let r = new Float32Array(this.timeSteps.length * t);
		if (n) for (let e = 0; e < this.timeSteps.length; e++) r[e * t] = 1;
		if (!this.isReady()) return r;
		for (let i = 0; i < this.timeSteps.length; i++) {
			let a = e[Math.min(this.refLen - 1, Math.max(0, this.refIdx + this.timeSteps[i]))];
			if (!a) continue;
			let o = n ? El(a) : a;
			for (let e = 0; e < t && e < o.length; e++) r[i * t + e] = o[e];
		}
		return r;
	}
	robotBodyField(e, t, n) {
		let r = this.context.mjData;
		if (!r || n.length === 0) return null;
		let i = new Float32Array(n.length * t);
		for (let a = 0; a < n.length; a++) {
			let o = this.resolveBodyId(n[a]);
			if (o < 0) return null;
			for (let n = 0; n < t; n++) i[a * t + n] = r[e][o * t + n] ?? 0;
		}
		return i;
	}
	bodyPosRelativeW() {
		let e = this.getAnchorPos(), t = this.getAnchorQuat(), n = this.getBodyPosW(), r = [this.getAnchorBodyName() ?? ""], i = this.robotBodyField("xpos", 3, r), a = this.robotBodyField("xquat", 4, r);
		return !e || !t || !n || !i || !a ? null : Pl(n, e, t, i, a);
	}
	resolveBodyId(e) {
		let t = this.bodyIds.get(e);
		return t === void 0 && (t = this.findBodyIdByName(e), this.bodyIds.set(e, t)), t;
	}
	createGhostRoot(e) {
		let n = this.context.bodies ?? null, r = this.context.mjModel;
		if (!n || !r) return null;
		let i = new T();
		i.name = "Tracking Ghost", i.visible = !1;
		for (let [r, a] of Object.entries(n)) {
			let n = Number(r);
			if (!this.isDynamicBody(n)) continue;
			let o = a.clone(!0);
			o.traverse((n) => {
				n instanceof t && (n.material = Array.isArray(n.material) ? n.material.map(() => Ml(e)) : Ml(e), n.castShadow = !1, n.receiveShadow = !1, n.renderOrder = 2);
			}), Nl(o) && (this.ghostBodies.set(n, o), i.add(o));
		}
		return (this.context.mujocoRoot ?? this.context.scene).add(i), i;
	}
	isDynamicBody(e) {
		let t = this.context.mjModel;
		if (!t || e <= 0 || e >= t.nbody) return !1;
		let n = e;
		for (; n > 0;) {
			if (t.body_jntnum[n] > 0) return !0;
			n = t.body_parentid[n];
		}
		return !1;
	}
	async loadMotion(e) {
		if (!(Number.isFinite(e.fps) && e.fps > 0 && e.fps <= Ol)) throw Error(`Motion '${e.name}' has fps ${e.fps}; expected a positive rate up to ${Ol}.`);
		this.sampleHz = e.fps;
		let t = await rl(await Pc(e.data), this.context.maxInflatedBytes), n = [], r = /* @__PURE__ */ new Map();
		for (let n of e.frame_fields ?? []) {
			let e = t[n];
			if (!e) throw Error(`Motion asset is missing frame field '${n}'`);
			r.set(n, Dl(e));
		}
		if (e.clip_format === "qpos") {
			if (!t.qpos) throw Error("Motion asset with clip_format='qpos' is missing 'qpos'");
			let i = Dl(t.qpos);
			return {
				...e,
				jointPos: n,
				jointVel: n,
				bodyPosW: n,
				bodyQuatW: n,
				bodyLinVelW: n,
				bodyAngVelW: n,
				qposFrames: i,
				frameFields: r,
				frameCount: i.length
			};
		}
		for (let e of [
			"joint_pos",
			"joint_vel",
			"body_pos_w",
			"body_quat_w",
			"body_lin_vel_w",
			"body_ang_vel_w"
		]) if (!t[e]) throw Error(`Motion asset is missing '${e}'`);
		let i = Dl(t.joint_pos), a = Dl(t.joint_vel), o = t.body_names?.strings ?? null, s = this.selectMotionBodyFrames(Dl(t.body_pos_w), e.body_names, 3, o), c = this.selectMotionBodyFrames(Dl(t.body_quat_w), e.body_names, 4, o), l = this.selectMotionBodyFrames(Dl(t.body_lin_vel_w), e.body_names, 3, o), u = this.selectMotionBodyFrames(Dl(t.body_ang_vel_w), e.body_names, 3, o);
		return {
			...e,
			jointPos: i,
			jointVel: a,
			bodyPosW: s,
			bodyQuatW: c,
			bodyLinVelW: l,
			bodyAngVelW: u,
			frameFields: r,
			frameCount: i.length
		};
	}
	selectMotionBodyFrames(e, t, n, r = null) {
		let i = this.context.mjModel, a = e[0];
		if (!i || !a || t.length === 0) return e;
		let o = Math.floor(a.length / n);
		if (o === t.length) return e;
		let s;
		if (r !== null) s = t.map((e) => r.indexOf(e));
		else {
			let e = this.findBodyIdByName(t[0]);
			s = t.map((e) => this.findBodyIdByName(e)).map((t) => t - e);
		}
		return s.some((e) => e < 0 || e >= o) ? e : e.map((e) => {
			let r = new Float32Array(t.length * n);
			for (let t = 0; t < s.length; t++) {
				let i = s[t] * n, a = t * n;
				for (let t = 0; t < n; t++) r[a + t] = e[i + t] ?? 0;
			}
			return r;
		});
	}
	updateReferenceState() {
		let e = this.selectedMotion;
		!e || e.frameCount === 0 || e.clip_format === "qpos" ? (this.refRootPos = [], this.refRootQuat = [], this.refBodyPosW = [], this.refBodyQuatW = [], this.refBodyLinVelW = [], this.refBodyAngVelW = []) : (this.refBodyPosW = e.bodyPosW.map((e) => e.slice()), this.refBodyQuatW = e.bodyQuatW.map((e) => e.slice()), this.refBodyLinVelW = e.bodyLinVelW.map((e) => e.slice()), this.refBodyAngVelW = e.bodyAngVelW.map((e) => e.slice()), this.refRootPos = this.refBodyPosW.map((e) => e.slice(this.selectedRootBodyIndex * 3, this.selectedRootBodyIndex * 3 + 3)), this.refRootQuat = this.refBodyQuatW.map((e) => El(e.slice(this.selectedRootBodyIndex * 4, this.selectedRootBodyIndex * 4 + 4))));
	}
	applyReferenceStateToSim() {
		let e = this.context.mjModel, t = this.context.mjData, n = this.selectedMotion;
		if (!e || !t || !n || this.refLen === 0 || n.clip_format === "qpos") return;
		let r = this.sampleRootPos(this.refIdx), i = this.sampleRootQuat(this.refIdx), a = this.findFreeJointIndex();
		if (r && i && a >= 0) {
			let n = e.jnt_qposadr[a], o = e.jnt_dofadr[a];
			t.qpos[n + 0] = r[0] ?? 0, t.qpos[n + 1] = r[1] ?? 0, t.qpos[n + 2] = r[2] ?? 0, t.qpos[n + 3] = i[0] ?? 1, t.qpos[n + 4] = i[1] ?? 0, t.qpos[n + 5] = i[2] ?? 0, t.qpos[n + 6] = i[3] ?? 0;
			let s = this.sampleRootVelocity(this.refIdx, this.refBodyLinVelW), c = this.sampleRootAngularVelocity(this.refIdx);
			if (s && c) {
				let e = Ir(i, c);
				t.qvel[o + 0] = s[0] ?? 0, t.qvel[o + 1] = s[1] ?? 0, t.qvel[o + 2] = s[2] ?? 0, t.qvel[o + 3] = e[0], t.qvel[o + 4] = e[1], t.qvel[o + 5] = e[2];
			}
		}
		let o = this.sampleJointPos(this.refIdx), s = n.jointVel[this.refIdx] ?? /* @__PURE__ */ new Float32Array();
		for (let e = 0; e < this.datasetQposAdr.length && e < o.length; e++) t.qpos[this.datasetQposAdr[e]] = o[e] ?? 0;
		for (let e = 0; e < this.datasetQposAdr.length && e < s.length; e++) {
			let n = this.resolveQvelAdrForQposAdr(this.datasetQposAdr[e]);
			n >= 0 && (t.qvel[n] = s[e] ?? 0);
		}
		this.context.mujoco.mj_forward(e, t), this.applyResetJitter();
	}
	applyResetJitter() {
		let e = this.resetJitter;
		e && e.fire({
			mjModel: this.context.mjModel,
			mjData: this.context.mjData,
			terrainData: null
		}).then(() => {
			let { mjModel: e, mjData: t } = this.context;
			e && t && this.context.mujoco.mj_forward(e, t);
		});
	}
	buildResetJitter(e) {
		if (!wl(e)) return null;
		let t = this.context.onnxSessions?.get(e.onnx), n = this.context.rng;
		return !t || !n ? null : new Tl(e, {
			session: t,
			rng: n,
			readSlot: this.context.readOnnxSlot
		});
	}
	sampleRootPos(e) {
		return this.refRootPos[e] ?? null;
	}
	sampleRootQuat(e) {
		return this.refRootQuat[e] ?? null;
	}
	sampleRootVelocity(e, t) {
		return t[e]?.slice(this.selectedRootBodyIndex * 3, this.selectedRootBodyIndex * 3 + 3) ?? null;
	}
	sampleRootAngularVelocity(e) {
		return this.sampleRootVelocity(e, this.refBodyAngVelW);
	}
	sampleInitialFrame(e) {
		if (e <= 1 || this.samplingMode === "start") return 0;
		if (this.samplingMode === "uniform") {
			let t = this.context.rng;
			return t ? Math.min(e - 1, Math.floor(t.next() * e)) : 0;
		}
		return 0;
	}
	sampleJointPos(e) {
		return this.refJointPos[e] ?? /* @__PURE__ */ new Float32Array();
	}
	resolveQposAdr(e) {
		let t = this.context.mjModel;
		if (!t || e.length === 0) return [];
		let n = [];
		for (let r of e) {
			let e = -1;
			for (let n = 0; n < t.njnt; n++) {
				let i = t.jnt(n).name;
				if (i === r || i.endsWith(`/${r}`)) {
					e = t.jnt_qposadr[n];
					break;
				}
			}
			e >= 0 && n.push(e);
		}
		return n;
	}
	resolveQvelAdrForQposAdr(e) {
		let t = this.context.mjModel;
		if (!t) return -1;
		for (let n = 0; n < t.njnt; n++) if (t.jnt_qposadr[n] === e) return t.jnt_dofadr[n];
		return -1;
	}
	findBodyIdByName(e) {
		let t = this.context.mjModel;
		if (!t) return -1;
		for (let n = 0; n < t.nbody; n++) {
			let r = t.body(n).name;
			if (r === e || r.endsWith(`/${e}`)) return n;
		}
		return -1;
	}
	updateGhostPose() {
		if (!this.ghostRoot || !this.ghostData || !this.context.mjModel || !this.selectedMotion || !this.refLen) return;
		if (this.selectedMotion.clip_format === "qpos" && this.selectedMotion.qposFrames) {
			let e = this.selectedMotion.qposFrames[this.refIdx];
			e && this.ghostData.qpos.set(e), this.context.mujoco.mj_forward(this.context.mjModel, this.ghostData);
			for (let [e, t] of this.ghostBodies) tn(this.ghostData.xpos, e, t.position), nn(this.ghostData.xquat, e, t.quaternion);
			return;
		}
		let e = this.ghostData.qpos;
		e.set(this.context.mjModel.qpos0);
		let t = this.refRootPos[this.refIdx], n = this.refRootQuat[this.refIdx], r = this.findFreeJointIndex();
		if (r >= 0 && t && n) {
			let i = this.context.mjModel.jnt_qposadr[r];
			e[i + 0] = t[0] ?? 0, e[i + 1] = t[1] ?? 0, e[i + 2] = t[2] ?? 0, e[i + 3] = n[0] ?? 1, e[i + 4] = n[1] ?? 0, e[i + 5] = n[2] ?? 0, e[i + 6] = n[3] ?? 0;
		}
		let i = this.refJointPos[this.refIdx] ?? /* @__PURE__ */ new Float32Array();
		for (let t = 0; t < this.datasetQposAdr.length && t < i.length; t++) e[this.datasetQposAdr[t]] = i[t] ?? 0;
		this.context.mujoco.mj_forward(this.context.mjModel, this.ghostData);
		for (let [e, t] of this.ghostBodies) tn(this.ghostData.xpos, e, t.position), nn(this.ghostData.xquat, e, t.quaternion);
	}
	findFreeJointIndex() {
		let e = this.context.mjModel;
		if (!e) return -1;
		for (let t = 0; t < e.njnt; t++) if (e.jnt_type[t] === 0) return t;
		return -1;
	}
};
//#endregion
//#region src/core/command/types.ts
function Il(e, t) {
	return `${e}:${t}`;
}
//#endregion
//#region src/core/command/CommandManager.ts
function Ll(e) {
	return e.name === "OnnxCommand";
}
var Rl = {
	UiCommand: class {
		constructor(e, t) {
			this.inputs = Array.isArray(t.ui?.inputs) ? t.ui.inputs : [], this.values = /* @__PURE__ */ new Map();
			for (let e of this.inputs) e.type === "slider" ? this.values.set(e.name, e.default) : e.type === "checkbox" && this.values.set(e.name, +!!e.default);
		}
		getCommand() {
			let e = this.inputs.filter((e) => e.type === "slider" || e.type === "checkbox"), t = new Float32Array(e.length);
			for (let n = 0; n < e.length; n++) {
				let r = e[n], i = r.type === "checkbox" ? +!!r.default : r.default;
				t[n] = this.values.get(r.name) ?? i ?? 0;
			}
			return t;
		}
		getUiConfig() {
			return { inputs: this.inputs };
		}
		getStateField(e) {
			return e === "command" ? this.getCommand() : null;
		}
		reset() {
			for (let e of this.inputs) e.type === "slider" ? this.values.set(e.name, e.default) : e.type === "checkbox" && this.values.set(e.name, +!!e.default);
		}
		getUiValue(e) {
			return this.values.get(e);
		}
		setValue(e, t) {
			let n = this.inputs.find((t) => (t.type === "slider" || t.type === "checkbox") && t.name === e);
			if (!n) return 0;
			if (n.type === "checkbox") {
				let e = +(t >= .5);
				return this.values.set(n.name, e), e;
			}
			let r = Math.max(n.min, Math.min(n.max, t));
			return this.values.set(n.name, r), r;
		}
		triggerButton(e) {
			if (e !== "zero") return !1;
			for (let e of this.inputs) e.type === "slider" && this.values.set(e.name, 0);
			return !0;
		}
	},
	TrackingCommand: Fl
}, zl = class {
	constructor() {
		this.terms = /* @__PURE__ */ new Map(), this.commands = /* @__PURE__ */ new Map(), this.commandGroups = /* @__PURE__ */ new Map(), this.values = /* @__PURE__ */ new Map(), this.listeners = /* @__PURE__ */ new Set(), this.context = null, this.warnedButtons = /* @__PURE__ */ new Set();
	}
	initialize(e, t, n) {
		this.clear(), this.context = t;
		let r = {
			...Rl,
			...n
		};
		for (let [n, i] of Object.entries(e)) {
			if (Ll(i)) {
				let e = this.buildOnnxCommand(n, i, t);
				if (!e) continue;
				this.terms.set(n, e), this.registerUi(n, e);
				continue;
			}
			let e = r[i.name];
			if (!e) throw Error(`Unknown command term: ${i.name}`);
			let a = new e(n, i, t);
			this.terms.set(n, a), this.registerUi(n, a);
		}
	}
	buildOnnxCommand(e, t, n) {
		let r = n.onnxSessions?.get(t.onnx);
		return !r || !n.rng ? null : new Ls(e, t, n, {
			session: r,
			rng: n.rng,
			readSlot: n.readOnnxSlot
		});
	}
	update(e, t = !1) {
		for (let n of this.terms.values()) n.update?.(e, t);
	}
	async settled() {
		await Promise.all([...this.terms.values()].map((e) => e.settled?.()));
	}
	updateDebugVisuals(e = !0) {
		for (let t of this.terms.values()) t.updateDebugVisuals?.(e);
	}
	getDebugVisTerms() {
		let e = [];
		for (let [t, n] of this.terms) {
			let r = n.debugVisEnabled?.();
			r != null && e.push({
				name: t,
				enabled: r
			});
		}
		return e;
	}
	setDebugVisEnabled(e, t) {
		let n = this.terms.get(e);
		n?.setDebugVisEnabled && (n.setDebugVisEnabled(t), this.emit({
			type: "debug_vis",
			commandId: e,
			groupName: e
		}));
	}
	async resetTerms() {
		for (let e of this.terms.values()) await e.reset?.();
		this.syncValuesFromTerms(), this.emit({
			type: "reset",
			commandId: "*"
		});
	}
	getCommandGroups() {
		return Array.from(this.commandGroups.keys());
	}
	getCommandsInGroup(e) {
		return (this.commandGroups.get(e) ?? []).map((e) => this.commands.get(e)).filter(Boolean);
	}
	getCommands() {
		return Array.from(this.commands.values());
	}
	getCommandById(e) {
		return this.commands.get(e);
	}
	getValue(e) {
		return this.values.get(e) ?? 0;
	}
	getValues() {
		let e = {};
		for (let [t, n] of this.values) e[t] = n;
		return e;
	}
	getCommand(e) {
		let t = this.terms.get(e);
		return t ? t.getCommand() : /* @__PURE__ */ new Float32Array();
	}
	termNames() {
		return Array.from(this.terms.keys());
	}
	getTerm(e) {
		return this.terms.get(e);
	}
	getContext() {
		return this.context;
	}
	setValue(e, t) {
		let n = this.commands.get(e);
		if (!n || n.config.type !== "slider" && n.config.type !== "checkbox") return;
		let r = this.terms.get(n.groupName), i = n.config.name, a = r?.setValue ? r.setValue(i, t) : void 0, o = typeof a == "number" ? a : t;
		this.values.set(e, o), this.emit({
			type: "change",
			commandId: e,
			groupName: n.groupName,
			value: o
		});
	}
	triggerButton(e) {
		let t = this.commands.get(e);
		if (!t || t.config.type !== "button") return;
		let n = this.terms.get(t.groupName)?.triggerButton?.(t.config.name);
		this.syncValuesFromTerms(), n === !1 && !this.warnedButtons.has(e) && this.warnedButtons.add(e), this.emit({
			type: "button",
			commandId: e,
			groupName: t.groupName
		});
	}
	resetToDefaults() {
		return this.resetTerms();
	}
	addEventListener(e) {
		this.listeners.add(e);
	}
	removeEventListener(e) {
		this.listeners.delete(e);
	}
	clear() {
		for (let e of this.terms.values()) e.dispose?.();
		this.terms.clear(), this.commands.clear(), this.commandGroups.clear(), this.values.clear(), this.warnedButtons.clear(), this.context = null, this.emit({
			type: "clear",
			commandId: ""
		});
	}
	hasCommands() {
		return this.commands.size > 0;
	}
	dispose() {
		for (let e of this.terms.values()) e.dispose?.();
		this.terms.clear(), this.commands.clear(), this.commandGroups.clear(), this.values.clear(), this.listeners.clear(), this.context = null;
	}
	registerUi(e, t) {
		let n = t.getUiConfig?.(), r = Array.isArray(n?.inputs) ? n.inputs : [];
		if (r.length !== 0) {
			this.commandGroups.set(e, []);
			for (let n of r) {
				let r = Il(e, n.name);
				if (this.commands.set(r, {
					id: r,
					groupName: e,
					config: n
				}), this.commandGroups.get(e).push(r), n.type === "slider" || n.type === "checkbox") {
					let e = n.type === "checkbox" ? +!!n.default : n.default;
					this.values.set(r, t.getUiValue?.(n.name) ?? e);
				}
			}
			this.emit({
				type: "group_registered",
				commandId: e,
				groupName: e
			});
		}
	}
	syncValuesFromTerms() {
		for (let [e, t] of this.commands) {
			if (t.config.type !== "slider" && t.config.type !== "checkbox") continue;
			let n = this.terms.get(t.groupName)?.getUiValue?.(t.config.name);
			n !== void 0 && this.values.set(e, n);
		}
	}
	emit(e) {
		for (let t of this.listeners) try {
			t(e);
		} catch {}
	}
}, Bl = class {
	constructor(e, t, n, r, i) {
		this.config = t, this.caster = n, this.meansize = r, this.enabled = !0;
		let a = t.frames.length * t.local_offsets.length;
		this.arrows = new ws(a * 2, `mjswan-sensor-${e}-arrows`), this.spheres = new Ts(a, `mjswan-sensor-${e}-hits`, t.viz.hit_sphere_color[3]), i.add(this.arrows.object, this.spheres.object);
	}
	update(e, t, n) {
		this.arrows.clear(), this.spheres.clear();
		let r = this.config.viz, i = e ? this.caster.trace(t, n, r.show_normals) : null;
		if (i) {
			let e = .1 * this.meansize, t = r.hit_sphere_radius * this.meansize, n = r.normal_length * this.meansize, a = Math.min(.5, this.config.max_distance * .05);
			for (let o = 0; o < i.distances.length; o++) {
				let s = i.origins.subarray(o * 3, o * 3 + 3), c = i.distances[o] >= 0, l = c ? i.hitPos.subarray(o * 3, o * 3 + 3) : [
					0,
					1,
					2
				].map((e) => s[e] + i.directions[o * 3 + e] * a);
				if (r.show_rays && this.arrows.add(s, l, c ? r.hit_color : r.miss_color, e), c && (this.spheres.add(l, t, r.hit_sphere_color), i.normals)) {
					let t = [
						0,
						1,
						2
					].map((e) => l[e] + i.normals[o * 3 + e] * n);
					this.arrows.add(l, t, r.normal_color, e);
				}
			}
		}
		this.arrows.commit(), this.spheres.commit();
	}
	dispose() {
		this.arrows.dispose(), this.spheres.dispose();
	}
};
function Vl(e) {
	let t = e.map((e) => e.slice()), n = [
		[
			1,
			0,
			0
		],
		[
			0,
			1,
			0
		],
		[
			0,
			0,
			1
		]
	];
	for (let e = 0; e < 50 && !(t[0][1] ** 2 + t[0][2] ** 2 + t[1][2] ** 2 < 1e-30); e++) for (let [e, r] of [
		[0, 1],
		[0, 2],
		[1, 2]
	]) {
		if (Math.abs(t[e][r]) < 1e-300) continue;
		let i = (t[r][r] - t[e][e]) / (2 * t[e][r]), a = Math.sign(i || 1) / (Math.abs(i) + Math.sqrt(i * i + 1)), o = 1 / Math.sqrt(a * a + 1), s = a * o;
		for (let n = 0; n < 3; n++) {
			let i = t[n][e], a = t[n][r];
			t[n][e] = o * i - s * a, t[n][r] = s * i + o * a;
		}
		for (let n = 0; n < 3; n++) {
			let i = t[e][n], a = t[r][n];
			t[e][n] = o * i - s * a, t[r][n] = s * i + o * a;
		}
		for (let t = 0; t < 3; t++) {
			let i = n[t][e], a = n[t][r];
			n[t][e] = o * i - s * a, n[t][r] = s * i + o * a;
		}
	}
	let r = [
		0,
		1,
		2
	].sort((e, n) => t[e][e] - t[n][n]);
	return {
		values: r.map((e) => t[e][e]),
		vectors: r.map((e) => [
			n[0][e],
			n[1][e],
			n[2][e]
		])
	};
}
var Hl = 1.1920928955078125e-7;
function Ul(e, t) {
	let n = [
		0,
		0,
		1
	], r = t.length, i = 0, a = [
		0,
		0,
		0
	];
	for (let n = 0; n < r; n++) if (t[n]) {
		i += 1;
		for (let t = 0; t < 3; t++) a[t] += e[n * 3 + t];
	}
	if (i < 3) return n;
	for (let e = 0; e < 3; e++) a[e] /= i;
	let o = [
		[
			0,
			0,
			0
		],
		[
			0,
			0,
			0
		],
		[
			0,
			0,
			0
		]
	];
	for (let n = 0; n < r; n++) {
		if (!t[n]) continue;
		let r = [
			0,
			1,
			2
		].map((t) => e[n * 3 + t] - a[t]);
		for (let e = 0; e < 3; e++) for (let t = 0; t < 3; t++) o[e][t] += r[e] * r[t];
	}
	if (!o.flat().every(Number.isFinite)) return n;
	let { values: s, vectors: c } = Vl(o), l = s[0] / Math.max(s[1], Hl) < .1, u = s[1] > Math.max(s[2], Hl) * 1e-6;
	if (!l || !u) return n;
	let d = c[0], f = Math.max(Math.hypot(d[0], d[1], d[2]), 1e-8), p = d[2] < 0 ? -1 : 1;
	return d.map((e) => p * e / f);
}
function Wl(e, t = 32) {
	return e <= t ? Array.from({ length: e }, (e, t) => t) : Array.from({ length: t }, (n, r) => Math.trunc(r * (e - 1) / (t - 1)));
}
function Gl(e, t) {
	let n = t.slice(t.lastIndexOf("/") + 1), r = -1;
	for (let i = 0; i < e.nbody; i++) {
		let a = e.body(i).name;
		if (a === t) return i;
		r < 0 && (a === n || a.endsWith(`/${n}`)) && (r = i);
	}
	return r;
}
var Kl = [
	.8,
	.2,
	.8,
	.8
], ql = [
	1,
	.5,
	0,
	.8
], Jl = class {
	constructor(e, t, n, r) {
		this.config = t, this.sensors = n, this.enabled = !0, this.ids = null, this.arrows = new ws(2, `mjswan-reward-${e}-arrows`), r.add(this.arrows.object);
	}
	bodies(e) {
		if (this.ids?.model !== e) {
			let t = Gl(e, this.config.root_body), n = this.config.body ? Gl(e, this.config.body) : t;
			this.ids = {
				model: e,
				root: t,
				body: n
			};
		}
		return this.ids;
	}
	update(e, t, n) {
		this.arrows.clear();
		let { root: r, body: i } = this.bodies(t);
		if (e && this.config.terrain_sensors && r >= 0 && i >= 0) {
			let e = [], a = [];
			for (let r of this.sensors) {
				let i = r.trace(t, n);
				if (i) for (let t of Wl(i.distances.length)) e.push(i.hitPos[t * 3], i.hitPos[t * 3 + 1], i.hitPos[t * 3 + 2]), a.push(i.distances[t] >= 0);
			}
			let o = Ul(e, a), s = n.xquat, [c, l, u, d] = [
				s[i * 4],
				s[i * 4 + 1],
				s[i * 4 + 2],
				s[i * 4 + 3]
			], f = [
				2 * (l * d + c * u),
				2 * (u * d - c * l),
				1 - 2 * (l * l + u * u)
			], p = n.xpos.subarray(r * 3, r * 3 + 3), m = [
				p[0],
				p[1] + .3,
				p[2]
			], h = (e) => m.map((t, n) => t + e[n] * .25);
			this.arrows.add(m, h(o), Kl, .01), this.arrows.add(m, h(f), ql, .01);
		}
		this.arrows.commit();
	}
	dispose() {
		this.arrows.dispose();
	}
};
//#endregion
//#region src/core/debugViz/DebugViz.ts
function Yl(e) {
	return e.charAt(0).toUpperCase() + e.slice(1).toLowerCase();
}
var Xl = class {
	constructor(e, t) {
		this.commands = e, this.simulation = t, this.shown = !0, this.drawings = /* @__PURE__ */ new Map(), this.casters = [], this.switches = /* @__PURE__ */ new Map();
	}
	load(e, t, n) {
		if (this.clear(), !e) return;
		let r = /* @__PURE__ */ new Map();
		for (let [i, a] of Object.entries(e.sensors ?? {})) {
			let o = new We(t, a);
			r.set(i, o), this.casters.push(o), a.debug_vis && this.drawings.set(`sensor:${i}`, {
				label: i,
				drawing: new Bl(i, a, o, e.meansize, n)
			});
		}
		for (let [t, i] of Object.entries(e.rewards ?? {})) {
			let e = (i.terrain_sensors ?? []).flatMap((e) => r.get(e) ?? []);
			this.drawings.set(`reward:${t}`, {
				label: t,
				drawing: new Jl(t, i, e, n)
			});
		}
	}
	addSwitch(e, t) {
		this.switches.set(e, t), t.apply(this.shown && t.enabled);
	}
	removeSwitch(e) {
		this.switches.delete(e);
	}
	clear() {
		for (let { drawing: e } of this.drawings.values()) e.dispose();
		this.drawings.clear();
		for (let e of this.casters) e.dispose();
		this.casters.length = 0;
	}
	entries() {
		let e = this.commands.getDebugVisTerms().map(({ name: e, enabled: t }) => ({
			id: `command:${e}`,
			label: Yl(e),
			enabled: t
		})), t = [...this.drawings].map(([e, { label: t, drawing: n }]) => ({
			id: e,
			label: t,
			enabled: n.enabled
		})), n = [...this.switches].map(([e, t]) => ({
			id: e,
			label: t.label,
			enabled: t.enabled
		}));
		return [
			...e,
			...t,
			...n
		];
	}
	set(e, t) {
		let n = this.switches.get(e);
		if (n) n.enabled = t, n.apply(this.shown && t);
		else {
			if (e.startsWith("command:")) this.commands.setDebugVisEnabled(e.slice(8), t);
			else {
				let n = this.drawings.get(e);
				if (!n) return;
				n.drawing.enabled = t;
			}
			this.update();
		}
	}
	isShown() {
		return this.shown;
	}
	setShown(e) {
		this.shown = e;
		for (let t of this.switches.values()) t.apply(e && t.enabled);
		this.update();
	}
	update() {
		this.commands.updateDebugVisuals(this.shown);
		let { mjModel: e, mjData: t } = this.simulation();
		if (e && t) for (let { drawing: n } of this.drawings.values()) n.update(this.shown && n.enabled, e, t);
	}
}, Zl = 2, Ql = 3, $l = 4, eu = 5, tu = 6;
function nu(e) {
	return typeof e == "object" && !!e && e.kind === "model_field" && typeof e.field == "string";
}
function ru(e, t, n) {
	let r = new Uint8Array(e.names), i = new TextDecoder(), a = [];
	for (let e = 0; e < t; e++) {
		let t = n[e], o = t;
		for (; o < r.length && r[o] !== 0;) o++;
		a.push(i.decode(r.subarray(t, o)));
	}
	return a;
}
function iu(e, t) {
	return t === "geom" ? ru(e, e.ngeom, e.name_geomadr) : t === "body" ? ru(e, e.nbody, e.name_bodyadr) : ru(e, e.nsite, e.name_siteadr);
}
function au(e, t, n, r) {
	return t === "log_uniform" ? Math.exp(e.uniform(Math.log(n), Math.log(r))) : t === "gaussian" ? n + r * ou(e) : e.uniform(n, r);
}
function ou(e) {
	let t = 1 - e.next(), n = e.next();
	return Math.sqrt(-2 * Math.log(t)) * Math.cos(2 * Math.PI * n);
}
function su(e, t, n) {
	return e === "add" ? t + n : e === "scale" ? t * n : n;
}
function cu(e, t, n, r, i, a) {
	let o = hl(t, r.field);
	if (!o) return !1;
	let s = r.uses_defaults ? a.base(r.field) ?? o : o, c = iu(t, r.entity_type), l = r.entity_names.map((e) => {
		let t = c.indexOf(e);
		if (t >= 0) return t;
		let n = e.slice(e.lastIndexOf("/") + 1);
		return c.findIndex((e) => e === n || e.endsWith(`/${n}`));
	});
	if (l.some((e) => e < 0)) return !1;
	let u = {
		geom: t.ngeom,
		body: t.nbody,
		site: t.nsite
	}[r.entity_type], d = Math.max(1, Math.floor(o.length / u)), f = o, p = Object.keys(r.axis_ranges).map(Number).sort((e, t) => e - t);
	for (let e of p) {
		if (e >= d) continue;
		let [t, n] = r.axis_ranges[String(e)], a = r.shared_random ? au(i, r.distribution, t, n) : 0;
		for (let o of l) {
			let c = o * d + e, l = r.shared_random ? a : au(i, r.distribution, t, n);
			f[c] = su(r.operation, s[c], l);
		}
	}
	return r.recompute_bounds && lu(t, r.name, l, a), r.set_const && e.mj_setConst(t, n), !0;
}
function lu(e, t, n, r) {
	let i = e.geom_size, a = e.geom_type;
	r.base("geom_rbound"), r.base("geom_aabb");
	let o = e.geom_rbound, s = e.geom_aabb;
	if (i && a && o && s) for (let e of n) {
		let t = i[e * 3], n = i[e * 3 + 1], r = i[e * 3 + 2], c, l;
		switch (a[e]) {
			case Zl:
				c = t, l = [
					t,
					t,
					t
				];
				break;
			case Ql:
				c = t + n, l = [
					t,
					t,
					t + n
				];
				break;
			case $l:
				c = Math.max(t, n, r), l = [
					t,
					n,
					r
				];
				break;
			case eu:
				c = Math.sqrt(t * t + n * n), l = [
					t,
					t,
					n
				];
				break;
			case tu:
				c = Math.sqrt(t * t + n * n + r * r), l = [
					t,
					n,
					r
				];
				break;
			default: continue;
		}
		o[e] = c, s[e * 6 + 3] = l[0], s[e * 6 + 4] = l[1], s[e * 6 + 5] = l[2];
	}
}
//#endregion
//#region src/core/event/triggers.ts
var uu = class {
	constructor(e, t) {
		this.config = e, this.rng = t, this.armed = !0, this.timeLeft = this.sampleInterval();
	}
	tick(e) {
		return !this.armed || (this.timeLeft -= e, this.timeLeft > 0) ? !1 : (this.timeLeft += this.sampleInterval(), this.timeLeft <= 0 && (this.timeLeft = this.sampleInterval()), !0);
	}
	onReset() {
		this.config.isGlobalTime || (this.timeLeft = this.sampleInterval());
	}
	setArmed(e) {
		e !== this.armed && (this.armed = e, e && (this.timeLeft = this.sampleInterval()));
	}
	get isArmed() {
		return this.armed;
	}
	get secondsUntilNextFiring() {
		return this.timeLeft;
	}
	sampleInterval() {
		let [e, t] = this.config.intervalRangeS;
		return this.rng.uniform(e, t);
	}
}, du = class {
	constructor() {
		this.fired = !1;
	}
	take() {
		return !this.fired && (this.fired = !0, !0);
	}
	get hasFired() {
		return this.fired;
	}
}, fu = class {
	constructor(e = {}) {
		this.config = e, this.stepsSinceFired = Infinity;
	}
	step() {
		this.stepsSinceFired !== Infinity && this.stepsSinceFired++;
	}
	take() {
		let e = this.config.minStepCountBetweenReset ?? 0;
		return this.stepsSinceFired < e ? !1 : (this.stepsSinceFired = 0, !0);
	}
}, pu = class {
	constructor(e, t, n, r = {}) {
		this.deps = n, this.hooks = r, this.resetTerms = [], this.intervalTerms = [], this.manualTerms = [], this.startupTerms = [], this.modelFieldTerms = [], this.states = /* @__PURE__ */ new Map();
		for (let r of e) {
			if (nu(r)) {
				this.modelFieldTerms.push({
					config: r,
					trigger: new du()
				});
				continue;
			}
			if (wl(r)) {
				if (!n) continue;
				let e = n.sessions.get(r.onnx);
				if (!e) continue;
				let t = new Tl(r, {
					session: e,
					rng: n.rng,
					readSlot: n.readSlot
				});
				if (r.mode !== "startup") {
					let e = r.mode === "manual" || r.mode === "interval" ? r.mode : "reset";
					this.track(r.name, r.label, e);
				}
				switch (r.mode) {
					case "manual":
						this.manualTerms.push(t);
						break;
					case "startup":
						this.startupTerms.push({
							term: t,
							trigger: new du()
						});
						break;
					case "interval":
						this.intervalTerms.push({
							term: t,
							trigger: new uu({
								intervalRangeS: r.interval_range_s ?? [1, 1],
								isGlobalTime: r.is_global_time
							}, n.rng)
						});
						break;
					default: this.resetTerms.push({
						kind: "onnx",
						name: r.name,
						term: t,
						trigger: new fu({ minStepCountBetweenReset: r.min_step_count_between_reset })
					});
				}
				continue;
			}
			if (r.native) continue;
			let e = t[r.name];
			e && (this.track(r.name, r.label, "reset"), this.resetTerms.push({
				kind: "plugin",
				name: r.name,
				term: new e(r),
				trigger: new fu()
			}));
		}
	}
	track(e, t, n) {
		this.states.set(e, {
			label: t ?? e,
			mode: n,
			override: { ...ic },
			firedAt: null
		});
	}
	now() {
		return this.hooks.now?.() ?? 0;
	}
	wrote(e, t = !1) {
		let n = this.states.get(e);
		n && (n.firedAt = this.now()), this.hooks.onActivity?.({
			kind: "event",
			name: e,
			what: "fired",
			time: this.now(),
			...t ? { byHand: t } : {}
		});
	}
	isEnabled(e) {
		return this.states.get(e)?.override.enabled ?? !0;
	}
	async startup(e) {
		this.applyModelFieldTerms(e);
		for (let { term: t, trigger: n } of this.startupTerms) n.take() && await t.fire(e);
	}
	applyModelFieldTerms(e) {
		if (this.modelFieldTerms.length === 0) return;
		let { mujoco: t, mjModel: n, mjData: r } = e;
		if (!t || !n || !r || !this.deps?.rng) return;
		let i = e.modelDefaults ?? new xl(n);
		for (let { config: e, trigger: a } of this.modelFieldTerms) a.take() && cu(t, n, r, e, this.deps.rng, i);
	}
	async tick(e, t) {
		for (let { trigger: e } of this.resetTerms) e.step();
		for (let { term: n, trigger: r } of this.intervalTerms) r.tick(e) && await n.fire(t) && this.wrote(n.name);
	}
	isGated(e) {
		let t = e.config.disabled_when;
		return t === void 0 ? !1 : this.intervalTerms.find(({ term: e }) => e.name === t)?.trigger.isArmed ?? !1;
	}
	async fire(e, t) {
		let n = this.manualTerms.find((t) => t.name === e);
		n && (this.isGated(n) || await n.fire(t) && this.wrote(e, !0));
	}
	async trigger(e, t) {
		let n = this.states.get(e)?.mode;
		if (n === "manual") return this.fire(e, t);
		let r = !1;
		if (n === "interval") r = await this.intervalTerms.find(({ term: t }) => t.name === e)?.term.fire(t) ?? !1;
		else if (n === "reset") {
			let n = this.resetTerms.find((t) => t.name === e);
			n?.kind === "plugin" ? (n.term.onReset(t), r = !0) : r = await n?.term.fire(t) ?? !1;
		}
		r && this.wrote(e, !0);
	}
	setArmed(e, t) {
		return this.states.get(e)?.mode === "interval" && this.setOverride(e, { enabled: t });
	}
	setOverride(e, t) {
		let n = this.states.get(e);
		return !n || n.mode === "manual" ? !1 : (n.override = fc(n.override, t), n.mode === "interval" && this.intervalTerms.find(({ term: t }) => t.name === e)?.trigger.setArmed(n.override.enabled), !0);
	}
	describe() {
		return [...this.states].map(([e, t]) => ({
			name: e,
			label: t.label,
			mode: t.mode,
			...t.override,
			firedAt: t.firedAt
		}));
	}
	controls() {
		return [...this.manualTerms.map((e) => ({
			name: e.name,
			label: e.config.label ?? e.name,
			kind: "manual",
			armed: !this.isGated(e)
		})), ...this.intervalTerms.map(({ term: e, trigger: t }) => ({
			name: e.name,
			label: e.config.label ?? e.name,
			kind: "interval",
			armed: t.isArmed
		}))];
	}
	async onReset(e) {
		for (let e of this.states.values()) e.firedAt = null;
		for (let t of this.resetTerms) if (this.isEnabled(t.name) && t.trigger.take()) {
			if (t.kind === "plugin") t.term.onReset(e);
			else if (!await t.term.fire(e)) continue;
			this.wrote(t.name);
		}
		for (let { trigger: e } of this.intervalTerms) e.onReset();
	}
	get size() {
		return this.resetTerms.length + this.intervalTerms.length + this.manualTerms.length + this.startupTerms.length + this.modelFieldTerms.length;
	}
}, mu = class {
	constructor(e = {}, t = null) {
		this.descriptors = e, this.render = t, this.model = null, this.cameraIds = /* @__PURE__ */ new Map();
	}
	get size() {
		return Object.keys(this.descriptors).length;
	}
	has(e) {
		return e in this.descriptors;
	}
	geomGroups() {
		let e = /* @__PURE__ */ new Set();
		for (let t of Object.values(this.descriptors)) for (let n of t.enabled_geom_groups) e.add(n);
		return [...e];
	}
	feeds(e) {
		return Object.entries(this.descriptors).flatMap(([t, n]) => {
			let r = this.cameraId(e, n.camera);
			if (r < 0) return [];
			let { camera: i, width: a, height: o } = n;
			return [{
				sensor: t,
				camera: i,
				cameraId: r,
				width: a,
				height: o
			}];
		});
	}
	read(e, t, n) {
		let r = this.descriptors[e];
		if (!r || !this.render || t !== "rgb") return null;
		let i = this.cameraId(n, r.camera);
		if (i < 0) return null;
		let { width: a, height: o } = r, s = this.render({
			cameraId: i,
			width: a,
			height: o,
			enabledGeomGroups: r.enabled_geom_groups,
			useShadows: r.use_shadows
		});
		return s ? sn(s, a, o) : null;
	}
	cameraId(e, t) {
		e !== this.model && (this.model = e, this.cameraIds.clear());
		let n = this.cameraIds.get(t);
		if (n === void 0) {
			let r = sl(e, e.ncam, e.name_camadr);
			if (n = r.indexOf(t), n < 0) {
				let e = ul(t);
				n = r.findIndex((t) => t === e || ul(t) === e);
			}
			this.cameraIds.set(t, n);
		}
		return n;
	}
};
Ce.line = {
	worldUnits: { value: 1 },
	linewidth: { value: 1 },
	resolution: { value: new C(1, 1) },
	dashOffset: { value: 0 },
	dashScale: { value: 1 },
	dashSize: { value: 1 },
	gapSize: { value: 1 }
}, Te.line = {
	uniforms: m.merge([
		Ce.common,
		Ce.fog,
		Ce.line
	]),
	vertexShader: "\n		#include <common>\n		#include <color_pars_vertex>\n		#include <fog_pars_vertex>\n		#include <logdepthbuf_pars_vertex>\n		#include <clipping_planes_pars_vertex>\n\n		uniform float linewidth;\n		uniform vec2 resolution;\n\n		attribute vec3 instanceStart;\n		attribute vec3 instanceEnd;\n\n		attribute vec3 instanceColorStart;\n		attribute vec3 instanceColorEnd;\n\n		#ifdef WORLD_UNITS\n\n			varying vec4 worldPos;\n			varying vec3 worldStart;\n			varying vec3 worldEnd;\n\n			#ifdef USE_DASH\n\n				varying vec2 vUv;\n\n			#endif\n\n		#else\n\n			varying vec2 vUv;\n\n		#endif\n\n		#ifdef USE_DASH\n\n			uniform float dashScale;\n			attribute float instanceDistanceStart;\n			attribute float instanceDistanceEnd;\n			varying float vLineDistance;\n\n		#endif\n\n		void trimSegment( const in vec4 start, inout vec4 end ) {\n\n			// trim end segment so it terminates between the camera plane and the near plane\n\n			// conservative estimate of the near plane\n			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column\n			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column\n			float nearEstimate = - 0.5 * b / a;\n\n			float alpha = ( nearEstimate - start.z ) / ( end.z - start.z );\n\n			end.xyz = mix( start.xyz, end.xyz, alpha );\n\n		}\n\n		void main() {\n\n			#ifdef USE_COLOR\n\n				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;\n\n			#endif\n\n			#ifdef USE_DASH\n\n				vLineDistance = ( position.y < 0.5 ) ? dashScale * instanceDistanceStart : dashScale * instanceDistanceEnd;\n				vUv = uv;\n\n			#endif\n\n			float aspect = resolution.x / resolution.y;\n\n			// camera space\n			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );\n			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );\n\n			#ifdef WORLD_UNITS\n\n				worldStart = start.xyz;\n				worldEnd = end.xyz;\n\n			#else\n\n				vUv = uv;\n\n			#endif\n\n			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane\n			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space\n			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly\n			// perhaps there is a more elegant solution -- WestLangley\n\n			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column\n\n			if ( perspective ) {\n\n				if ( start.z < 0.0 && end.z >= 0.0 ) {\n\n					trimSegment( start, end );\n\n				} else if ( end.z < 0.0 && start.z >= 0.0 ) {\n\n					trimSegment( end, start );\n\n				}\n\n			}\n\n			// clip space\n			vec4 clipStart = projectionMatrix * start;\n			vec4 clipEnd = projectionMatrix * end;\n\n			// ndc space\n			vec3 ndcStart = clipStart.xyz / clipStart.w;\n			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;\n\n			// direction\n			vec2 dir = ndcEnd.xy - ndcStart.xy;\n\n			// account for clip-space aspect ratio\n			dir.x *= aspect;\n			dir = normalize( dir );\n\n			#ifdef WORLD_UNITS\n\n				vec3 worldDir = normalize( end.xyz - start.xyz );\n				vec3 tmpFwd = normalize( mix( start.xyz, end.xyz, 0.5 ) );\n				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );\n				vec3 worldFwd = cross( worldDir, worldUp );\n				worldPos = position.y < 0.5 ? start: end;\n\n				// height offset\n				float hw = linewidth * 0.5;\n				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;\n\n				// don't extend the line if we're rendering dashes because we\n				// won't be rendering the endcaps\n				#ifndef USE_DASH\n\n					// cap extension\n					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;\n\n					// add width to the box\n					worldPos.xyz += worldFwd * hw;\n\n					// endcaps\n					if ( position.y > 1.0 || position.y < 0.0 ) {\n\n						worldPos.xyz -= worldFwd * 2.0 * hw;\n\n					}\n\n				#endif\n\n				// project the worldpos\n				vec4 clip = projectionMatrix * worldPos;\n\n				// shift the depth of the projected points so the line\n				// segments overlap neatly\n				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;\n				clip.z = clipPose.z * clip.w;\n\n			#else\n\n				vec2 offset = vec2( dir.y, - dir.x );\n				// undo aspect ratio adjustment\n				dir.x /= aspect;\n				offset.x /= aspect;\n\n				// sign flip\n				if ( position.x < 0.0 ) offset *= - 1.0;\n\n				// endcaps\n				if ( position.y < 0.0 ) {\n\n					offset += - dir;\n\n				} else if ( position.y > 1.0 ) {\n\n					offset += dir;\n\n				}\n\n				// adjust for linewidth\n				offset *= linewidth;\n\n				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...\n				offset /= resolution.y;\n\n				// select end\n				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;\n\n				// back to clip space\n				offset *= clip.w;\n\n				clip.xy += offset;\n\n			#endif\n\n			gl_Position = clip;\n\n			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation\n\n			#include <logdepthbuf_vertex>\n			#include <clipping_planes_vertex>\n			#include <fog_vertex>\n\n		}\n		",
	fragmentShader: "\n		uniform vec3 diffuse;\n		uniform float opacity;\n		uniform float linewidth;\n\n		#ifdef USE_DASH\n\n			uniform float dashOffset;\n			uniform float dashSize;\n			uniform float gapSize;\n\n		#endif\n\n		varying float vLineDistance;\n\n		#ifdef WORLD_UNITS\n\n			varying vec4 worldPos;\n			varying vec3 worldStart;\n			varying vec3 worldEnd;\n\n			#ifdef USE_DASH\n\n				varying vec2 vUv;\n\n			#endif\n\n		#else\n\n			varying vec2 vUv;\n\n		#endif\n\n		#include <common>\n		#include <color_pars_fragment>\n		#include <fog_pars_fragment>\n		#include <logdepthbuf_pars_fragment>\n		#include <clipping_planes_pars_fragment>\n\n		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {\n\n			float mua;\n			float mub;\n\n			vec3 p13 = p1 - p3;\n			vec3 p43 = p4 - p3;\n\n			vec3 p21 = p2 - p1;\n\n			float d1343 = dot( p13, p43 );\n			float d4321 = dot( p43, p21 );\n			float d1321 = dot( p13, p21 );\n			float d4343 = dot( p43, p43 );\n			float d2121 = dot( p21, p21 );\n\n			float denom = d2121 * d4343 - d4321 * d4321;\n\n			float numer = d1343 * d4321 - d1321 * d4343;\n\n			mua = numer / denom;\n			mua = clamp( mua, 0.0, 1.0 );\n			mub = ( d1343 + d4321 * ( mua ) ) / d4343;\n			mub = clamp( mub, 0.0, 1.0 );\n\n			return vec2( mua, mub );\n\n		}\n\n		void main() {\n\n			float alpha = opacity;\n			vec4 diffuseColor = vec4( diffuse, alpha );\n\n			#include <clipping_planes_fragment>\n\n			#ifdef USE_DASH\n\n				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps\n\n				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX\n\n			#endif\n\n			#ifdef WORLD_UNITS\n\n				// Find the closest points on the view ray and the line segment\n				vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;\n				vec3 lineDir = worldEnd - worldStart;\n				vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );\n\n				vec3 p1 = worldStart + lineDir * params.x;\n				vec3 p2 = rayEnd * params.y;\n				vec3 delta = p1 - p2;\n				float len = length( delta );\n				float norm = len / linewidth;\n\n				#ifndef USE_DASH\n\n					#ifdef USE_ALPHA_TO_COVERAGE\n\n						float dnorm = fwidth( norm );\n						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );\n\n					#else\n\n						if ( norm > 0.5 ) {\n\n							discard;\n\n						}\n\n					#endif\n\n				#endif\n\n			#else\n\n				#ifdef USE_ALPHA_TO_COVERAGE\n\n					// artifacts appear on some hardware if a derivative is taken within a conditional\n					float a = vUv.x;\n					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;\n					float len2 = a * a + b * b;\n					float dlen = fwidth( len2 );\n\n					if ( abs( vUv.y ) > 1.0 ) {\n\n						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );\n\n					}\n\n				#else\n\n					if ( abs( vUv.y ) > 1.0 ) {\n\n						float a = vUv.x;\n						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;\n						float len2 = a * a + b * b;\n\n						if ( len2 > 1.0 ) discard;\n\n					}\n\n				#endif\n\n			#endif\n\n			#include <logdepthbuf_fragment>\n			#include <color_fragment>\n\n			gl_FragColor = vec4( diffuseColor.rgb, alpha );\n\n			#include <tonemapping_fragment>\n			#include <colorspace_fragment>\n			#include <fog_fragment>\n			#include <premultiplied_alpha_fragment>\n\n		}\n		"
};
var hu = class extends ee {
	constructor(e) {
		super({
			type: "LineMaterial",
			uniforms: m.clone(Te.line.uniforms),
			vertexShader: Te.line.vertexShader,
			fragmentShader: Te.line.fragmentShader,
			clipping: !0
		}), this.isLineMaterial = !0, this.setValues(e);
	}
	get color() {
		return this.uniforms.diffuse.value;
	}
	set color(e) {
		this.uniforms.diffuse.value = e;
	}
	get worldUnits() {
		return "WORLD_UNITS" in this.defines;
	}
	set worldUnits(e) {
		e === !0 ? this.defines.WORLD_UNITS = "" : delete this.defines.WORLD_UNITS;
	}
	get linewidth() {
		return this.uniforms.linewidth.value;
	}
	set linewidth(e) {
		this.uniforms.linewidth && (this.uniforms.linewidth.value = e);
	}
	get dashed() {
		return "USE_DASH" in this.defines;
	}
	set dashed(e) {
		e === !0 !== this.dashed && (this.needsUpdate = !0), e === !0 ? this.defines.USE_DASH = "" : delete this.defines.USE_DASH;
	}
	get dashScale() {
		return this.uniforms.dashScale.value;
	}
	set dashScale(e) {
		this.uniforms.dashScale.value = e;
	}
	get dashSize() {
		return this.uniforms.dashSize.value;
	}
	set dashSize(e) {
		this.uniforms.dashSize.value = e;
	}
	get dashOffset() {
		return this.uniforms.dashOffset.value;
	}
	set dashOffset(e) {
		this.uniforms.dashOffset.value = e;
	}
	get gapSize() {
		return this.uniforms.gapSize.value;
	}
	set gapSize(e) {
		this.uniforms.gapSize.value = e;
	}
	get opacity() {
		return this.uniforms.opacity.value;
	}
	set opacity(e) {
		this.uniforms && (this.uniforms.opacity.value = e);
	}
	get resolution() {
		return this.uniforms.resolution.value;
	}
	set resolution(e) {
		this.uniforms.resolution.value.copy(e);
	}
	get alphaToCoverage() {
		return "USE_ALPHA_TO_COVERAGE" in this.defines;
	}
	set alphaToCoverage(e) {
		this.defines && (e === !0 !== this.alphaToCoverage && (this.needsUpdate = !0), e === !0 ? this.defines.USE_ALPHA_TO_COVERAGE = "" : delete this.defines.USE_ALPHA_TO_COVERAGE);
	}
}, gu = new b(), _u = new w(), vu = class extends _e {
	constructor() {
		super(), this.isLineSegmentsGeometry = !0, this.type = "LineSegmentsGeometry", this.setIndex([
			0,
			2,
			1,
			2,
			3,
			1,
			2,
			4,
			3,
			4,
			5,
			3,
			4,
			6,
			5,
			6,
			7,
			5
		]), this.setAttribute("position", new h([
			-1,
			2,
			0,
			1,
			2,
			0,
			-1,
			1,
			0,
			1,
			1,
			0,
			-1,
			0,
			0,
			1,
			0,
			0,
			-1,
			-1,
			0,
			1,
			-1,
			0
		], 3)), this.setAttribute("uv", new h([
			-1,
			2,
			1,
			2,
			-1,
			1,
			1,
			1,
			-1,
			-1,
			1,
			-1,
			-1,
			-2,
			1,
			-2
		], 2));
	}
	applyMatrix4(e) {
		let t = this.attributes.instanceStart, n = this.attributes.instanceEnd;
		return t !== void 0 && (t.applyMatrix4(e), n.applyMatrix4(e), t.needsUpdate = !0), this.boundingBox !== null && this.computeBoundingBox(), this.boundingSphere !== null && this.computeBoundingSphere(), this;
	}
	setPositions(e) {
		let t;
		e instanceof Float32Array ? t = e : Array.isArray(e) && (t = new Float32Array(e));
		let n = new de(t, 6, 1);
		return this.setAttribute("instanceStart", new k(n, 3, 0)), this.setAttribute("instanceEnd", new k(n, 3, 3)), this.instanceCount = this.attributes.instanceStart.count, this.computeBoundingBox(), this.computeBoundingSphere(), this;
	}
	setColors(e) {
		let t;
		e instanceof Float32Array ? t = e : Array.isArray(e) && (t = new Float32Array(e));
		let n = new de(t, 6, 1);
		return this.setAttribute("instanceColorStart", new k(n, 3, 0)), this.setAttribute("instanceColorEnd", new k(n, 3, 3)), this;
	}
	fromWireframeGeometry(e) {
		return this.setPositions(e.attributes.position.array), this;
	}
	fromEdgesGeometry(e) {
		return this.setPositions(e.attributes.position.array), this;
	}
	fromMesh(e) {
		return this.fromWireframeGeometry(new fe(e.geometry)), this;
	}
	fromLineSegments(e) {
		let t = e.geometry;
		return this.setPositions(t.attributes.position.array), this;
	}
	computeBoundingBox() {
		this.boundingBox === null && (this.boundingBox = new b());
		let e = this.attributes.instanceStart, t = this.attributes.instanceEnd;
		e !== void 0 && t !== void 0 && (this.boundingBox.setFromBufferAttribute(e), gu.setFromBufferAttribute(t), this.boundingBox.union(gu));
	}
	computeBoundingSphere() {
		this.boundingSphere === null && (this.boundingSphere = new O()), this.boundingBox === null && this.computeBoundingBox();
		let e = this.attributes.instanceStart, t = this.attributes.instanceEnd;
		if (e !== void 0 && t !== void 0) {
			let n = this.boundingSphere.center;
			this.boundingBox.getCenter(n);
			let r = 0;
			for (let i = 0, a = e.count; i < a; i++) _u.fromBufferAttribute(e, i), r = Math.max(r, n.distanceToSquared(_u)), _u.fromBufferAttribute(t, i), r = Math.max(r, n.distanceToSquared(_u));
			this.boundingSphere.radius = Math.sqrt(r), isNaN(this.boundingSphere.radius);
		}
	}
	toJSON() {}
}, yu = new o(), bu = new w(), xu = new w(), V = new o(), H = new o(), U = new o(), Su = new w(), Cu = new _(), W = new x(), wu = new w(), Tu = new b(), Eu = new O(), G = new o(), K, Du;
function Ou(e, t, n) {
	return G.set(0, 0, -t, 1).applyMatrix4(e.projectionMatrix), G.multiplyScalar(1 / G.w), G.x = Du / n.width, G.y = Du / n.height, G.applyMatrix4(e.projectionMatrixInverse), G.multiplyScalar(1 / G.w), Math.abs(Math.max(G.x, G.y));
}
function ku(e, t) {
	let n = e.matrixWorld, r = e.geometry, i = r.attributes.instanceStart, a = r.attributes.instanceEnd, o = Math.min(r.instanceCount, i.count);
	for (let r = 0, s = o; r < s; r++) {
		W.start.fromBufferAttribute(i, r), W.end.fromBufferAttribute(a, r), W.applyMatrix4(n);
		let o = new w(), s = new w();
		K.distanceSqToSegment(W.start, W.end, s, o), s.distanceTo(o) < Du * .5 && t.push({
			point: s,
			pointOnLine: o,
			distance: K.origin.distanceTo(s),
			object: e,
			face: null,
			faceIndex: r,
			uv: null,
			uv1: null
		});
	}
}
function Au(e, t, n) {
	let r = t.projectionMatrix, i = e.material.resolution, a = e.matrixWorld, o = e.geometry, s = o.attributes.instanceStart, c = o.attributes.instanceEnd, l = Math.min(o.instanceCount, s.count), u = -t.near;
	K.at(1, U), U.w = 1, U.applyMatrix4(t.matrixWorldInverse), U.applyMatrix4(r), U.multiplyScalar(1 / U.w), U.x *= i.x / 2, U.y *= i.y / 2, U.z = 0, Su.copy(U), Cu.multiplyMatrices(t.matrixWorldInverse, a);
	for (let t = 0, o = l; t < o; t++) {
		if (V.fromBufferAttribute(s, t), H.fromBufferAttribute(c, t), V.w = 1, H.w = 1, V.applyMatrix4(Cu), H.applyMatrix4(Cu), V.z > u && H.z > u) continue;
		if (V.z > u) {
			let e = V.z - H.z, t = (V.z - u) / e;
			V.lerp(H, t);
		} else if (H.z > u) {
			let e = H.z - V.z, t = (H.z - u) / e;
			H.lerp(V, t);
		}
		V.applyMatrix4(r), H.applyMatrix4(r), V.multiplyScalar(1 / V.w), H.multiplyScalar(1 / H.w), V.x *= i.x / 2, V.y *= i.y / 2, H.x *= i.x / 2, H.y *= i.y / 2, W.start.copy(V), W.start.z = 0, W.end.copy(H), W.end.z = 0;
		let o = W.closestPointToPointParameter(Su, !0);
		W.at(o, wu);
		let l = ie.lerp(V.z, H.z, o), d = l >= -1 && l <= 1, f = Su.distanceTo(wu) < Du * .5;
		if (d && f) {
			W.start.fromBufferAttribute(s, t), W.end.fromBufferAttribute(c, t), W.start.applyMatrix4(a), W.end.applyMatrix4(a);
			let r = new w(), i = new w();
			K.distanceSqToSegment(W.start, W.end, i, r), n.push({
				point: i,
				pointOnLine: r,
				distance: K.origin.distanceTo(i),
				object: e,
				face: null,
				faceIndex: t,
				uv: null,
				uv1: null
			});
		}
	}
}
var ju = class extends t {
	constructor(e = new vu(), t = new hu({ color: Math.random() * 16777215 })) {
		super(e, t), this.isLineSegments2 = !0, this.type = "LineSegments2";
	}
	computeLineDistances() {
		let e = this.geometry, t = e.attributes.instanceStart, n = e.attributes.instanceEnd, r = new Float32Array(2 * t.count);
		for (let e = 0, i = 0, a = t.count; e < a; e++, i += 2) bu.fromBufferAttribute(t, e), xu.fromBufferAttribute(n, e), r[i] = i === 0 ? 0 : r[i - 1], r[i + 1] = r[i] + bu.distanceTo(xu);
		let i = new de(r, 2, 1);
		return e.setAttribute("instanceDistanceStart", new k(i, 1, 0)), e.setAttribute("instanceDistanceEnd", new k(i, 1, 1)), this;
	}
	raycast(e, t) {
		let n = this.material.worldUnits, r = e.camera, i = e.params.Line2 === void 0 ? 0 : e.params.Line2.threshold || 0;
		K = e.ray;
		let a = this.matrixWorld, o = this.geometry, s = this.material;
		Du = s.linewidth + i, o.boundingSphere === null && o.computeBoundingSphere(), Eu.copy(o.boundingSphere).applyMatrix4(a);
		let c;
		if (c = n ? Du * .5 : Ou(r, Math.max(r.near, Eu.distanceToPoint(K.origin)), s.resolution), Eu.radius += c, K.intersectsSphere(Eu) === !1) return;
		o.boundingBox === null && o.computeBoundingBox(), Tu.copy(o.boundingBox).applyMatrix4(a);
		let l;
		l = n ? Du * .5 : Ou(r, Math.max(r.near, Tu.distanceToPoint(K.origin)), s.resolution), Tu.expandByScalar(l), K.intersectsBox(Tu) !== !1 && (n ? ku(this, t) : Au(this, r, t));
	}
	onBeforeRender(e) {
		let t = this.material.uniforms;
		t && t.resolution && (e.getViewport(yu), this.material.uniforms.resolution.value.set(yu.z, yu.w));
	}
}, Mu = 128, Nu = .15, Pu = new s().setHex(13158600, v), Fu = 2;
function Iu(e, t) {
	return Math.max(1, Math.floor(Mu / Math.max(e, t)));
}
function Lu(e, t) {
	let n = Math.tan(ie.degToRad(e) / 2), r = n * t, i = 1, a = Math.cbrt(r * n * i / 3);
	r *= Nu / a, n *= Nu / a, i *= Nu / a;
	let o = (e, t, a) => [
		e * r,
		-t * n,
		-a * i
	], s = [
		0,
		0,
		0
	];
	return [
		...o(-1, -1, 1),
		...o(1, -1, 1),
		...o(1, -1, 1),
		...o(1, 1, 1),
		...o(1, 1, 1),
		...o(-1, 1, 1),
		...o(-1, 1, 1),
		...o(-1, -1, 1),
		...o(-1, -1, 1),
		...s,
		...s,
		...o(1, -1, 1),
		...o(-1, 1, 1),
		...s,
		...s,
		...o(1, 1, 1),
		...o(0, -1.2, 1),
		...o(0, -.9, 1)
	];
}
function Ru(e, t, n) {
	let r = new Uint8ClampedArray(t * n * 4), i = t * 4;
	for (let t = 0; t < n; t++) r.set(e.subarray((n - 1 - t) * i, (n - t) * i), t * i);
	for (let e = 3; e < r.length; e += 4) r[e] = 255;
	return r;
}
var zu = class {
	constructor(e, t) {
		this.sensor = e, this.last = null;
		let n = new vu().setPositions(Lu(t, e.width / e.height));
		this.frustum = new ju(n, Ne(new hu({
			color: Pu,
			linewidth: Fu
		}))), this.frustum.name = `${e.camera}_frustum`, this.frustum.matrixAutoUpdate = !1;
	}
	draw(e) {
		let { width: t, height: n } = this.sensor;
		e.width !== t && (e.width = t), e.height !== n && (e.height = n);
		let r = this.last && e.getContext("2d");
		if (!r || !this.last) return;
		let i = r.createImageData(t, n);
		i.data.set(this.last), r.putImageData(i, 0, 0);
	}
	dispose() {
		this.frustum.removeFromParent(), this.frustum.geometry.dispose(), this.frustum.material.dispose();
	}
}, Bu = class {
	constructor() {
		this.feeds = /* @__PURE__ */ new Map(), this.canvases = /* @__PURE__ */ new Map();
	}
	load(e, t, n) {
		this.clear();
		for (let r of e) {
			let e = new zu(r, an(t, r.cameraId));
			n.add(e.frustum), this.feeds.set(r.sensor, e);
			for (let t of this.canvases.get(r.sensor) ?? []) e.draw(t);
		}
	}
	list() {
		return [...this.feeds].map(([e, { sensor: t, frustum: n }]) => ({
			id: e,
			label: `${t.camera}_rgb`,
			width: t.width,
			height: t.height,
			scale: Iu(t.width, t.height),
			frustum: n.visible
		}));
	}
	attach(e, t) {
		let n = this.canvases.get(e);
		return n || (n = /* @__PURE__ */ new Set(), this.canvases.set(e, n)), n.add(t), this.feeds.get(e)?.draw(t), () => {
			n.delete(t), n.size === 0 && this.canvases.get(e) === n && this.canvases.delete(e);
		};
	}
	setFrustum(e, t) {
		let n = this.feeds.get(e);
		n && (n.frustum.visible = t);
	}
	update(e, t, n, r) {
		let i = null;
		for (let [a, o] of this.feeds) {
			let { sensor: s } = o;
			if (s.cameraId === e && s.width === n && s.height === r) {
				i ??= Ru(t, n, r), o.last = i;
				for (let e of this.canvases.get(a) ?? []) o.draw(e);
			}
		}
	}
	pose(e) {
		for (let { sensor: t, frustum: n } of this.feeds.values()) n.visible && on(n, e, t.cameraId);
	}
	clear() {
		for (let e of this.feeds.values()) e.dispose();
		this.feeds.clear();
	}
}, Vu = class {
	constructor(e) {
		this.windows = /* @__PURE__ */ new Map(), this.history = /* @__PURE__ */ new Map(), this.model = null, this.descriptor = e;
	}
	current(e, t, n, r) {
		let i = this.descriptor.fields[e];
		if (!i) return null;
		let a = this.windowsFor(e, t, r);
		if (!a) return null;
		let o = new Float32Array(this.contactCount(e) * i.dim), s = 0;
		for (let e of a) for (let t = 0; t < e.dim; t++) o[s++] = n.sensordata[e.adr + t] ?? 0;
		return o;
	}
	historyOf(e) {
		return this.history.get(e) ?? null;
	}
	advance(e, t, n) {
		let r = this.descriptor.history_length;
		if (!(r <= 0)) for (let i of this.descriptor.history_fields) {
			let a = this.descriptor.fields[i];
			if (!a) continue;
			let o = this.current(i, e, t, n);
			if (!o) continue;
			let s = this.contactCount(i), c = this.history.get(i);
			(!c || c.length !== s * r * a.dim) && (c = new Float32Array(s * r * a.dim), this.history.set(i, c));
			for (let e = 0; e < s; e++) {
				let t = e * r * a.dim;
				for (let e = r - 1; e > 0; e--) c.copyWithin(t + e * a.dim, t + (e - 1) * a.dim, t + e * a.dim);
				for (let n = 0; n < a.dim; n++) c[t + n] = o[e * a.dim + n] ?? 0;
			}
		}
	}
	reset() {
		for (let e of this.history.values()) e.fill(0);
	}
	contactCount(e) {
		return (this.descriptor.fields[e]?.sensors.length ?? 0) * this.descriptor.num_slots;
	}
	windowsFor(e, t, n) {
		if (t !== this.model && (this.model = t, this.windows.clear()), !this.windows.has(e)) {
			let t = [];
			for (let r of this.descriptor.fields[e]?.sensors ?? []) {
				let i = n(r);
				if (!i) return this.windows.set(e, null), null;
				t.push(i);
			}
			this.windows.set(e, t);
		}
		return this.windows.get(e) ?? null;
	}
}, Hu = class {
	constructor(e = {}, t = new La()) {
		this.readers = /* @__PURE__ */ new Map();
		for (let [n, r] of Object.entries(e)) {
			let e = r.history_length > 0 ? r.history_length : 0;
			for (let [i, a] of Object.entries(r.fields ?? {})) {
				let o = (a.sensors?.length ?? 0) * r.num_slots, s = r.history_fields?.includes(i) ? e : 0;
				t.reserve(o * (1 + s), a.dim, `contact sensor "${n}" ${i}`);
			}
			this.readers.set(n, new Vu(r));
		}
	}
	get size() {
		return this.readers.size;
	}
	read(e, t, n, r, i) {
		let a = this.readers.get(e);
		if (!a) return null;
		let o = t.endsWith("_history") ? t.slice(0, -8) : null;
		return o === null ? a.current(t, n, r, i) : a.historyOf(o);
	}
	advance(e, t, n) {
		for (let r of this.readers.values()) r.advance(e, t, n);
	}
	reset() {
		for (let e of this.readers.values()) e.reset();
	}
};
//#endregion
//#region src/core/onnx/slotReader/fields/util.ts
function q(e, t, n) {
	let r = new Float32Array(n), i = t * n;
	for (let t = 0; t < n; t++) r[t] = e[i + t] ?? 0;
	return r;
}
function J(e, t) {
	return q(e, t, 3);
}
function Uu(e, t) {
	let n = t * 4;
	return new Float32Array([
		e[n] ?? 1,
		e[n + 1] ?? 0,
		e[n + 2] ?? 0,
		e[n + 3] ?? 0
	]);
}
function Wu(...e) {
	let t = new Float32Array(e.reduce((e, t) => e + t.length, 0)), n = 0;
	for (let r of e) t.set(r, n), n += r.length;
	return t;
}
function Y(e, t) {
	let n = new Float32Array(t.length);
	for (let r = 0; r < t.length; r++) n[r] = e[t[r]] ?? 0;
	return n;
}
function Gu(e, t, n) {
	let r = n[0] ?? 0, i = n[1] ?? 0, a = n[2] ?? 0, o = (t[0] ?? 0) - (e[0] ?? 0), s = (t[1] ?? 0) - (e[1] ?? 0), c = (t[2] ?? 0) - (e[2] ?? 0);
	return new Float32Array([
		(n[3] ?? 0) - (i * c - a * s),
		(n[4] ?? 0) - (a * o - r * c),
		(n[5] ?? 0) - (r * s - i * o),
		r,
		i,
		a
	]);
}
function X(e) {
	return (t, n) => t.rootBodyId < 0 ? null : e(t.rootBodyId, n, t);
}
function Z(e, t, n) {
	return (r, i) => {
		let a = e(r), o = new Float32Array(a.length * t);
		for (let e = 0; e < a.length; e++) o.set(n(a[e], e, i, r), e * t);
		return o;
	};
}
function Q(e, t, n, r) {
	let i = r - n;
	return (a, o) => {
		let s = e(a, o);
		if (!s) return null;
		let c = s.length / t, l = new Float32Array(c * i);
		for (let e = 0; e < c; e++) l.set(s.subarray(e * t + n, e * t + r), e * i);
		return l;
	};
}
//#endregion
//#region src/core/onnx/slotReader/fields/body.ts
var $ = (e) => e.bodyIds, Ku = Z($, 7, (e, t, n) => Wu(J(n.xpos, e), Uu(n.xquat, e))), qu = Z($, 6, (e, t, n, r) => Gu(J(n.xpos, e), J(n.subtree_com, r.rootBodyId), q(n.cvel, e, 6))), Ju = Z($, 7, (e, t, n, r) => Wu(J(n.xipos, e), Nr(Uu(n.xquat, e), r.bodyIquat.subarray(t * 4, t * 4 + 4)))), Yu = Z($, 6, (e, t, n, r) => Gu(J(n.xipos, e), J(n.subtree_com, r.rootBodyId), q(n.cvel, e, 6))), Xu = Z($, 6, (e, t, n) => q(n.xfrc_applied, e, 6)), Zu = Z($, 3, (e, t, n) => q(n.cvel, e, 6).subarray(0, 3)), Qu = {
	body_link_pose_w: Ku,
	body_link_vel_w: qu,
	body_com_pose_w: Ju,
	body_com_vel_w: Yu,
	body_external_wrench: Xu,
	body_link_pos_w: Z($, 3, (e, t, n) => J(n.xpos, e)),
	body_link_quat_w: Z($, 4, (e, t, n) => Uu(n.xquat, e)),
	body_link_lin_vel_w: Q(qu, 6, 0, 3),
	body_link_ang_vel_w: Zu,
	body_com_pos_w: Z($, 3, (e, t, n) => J(n.xipos, e)),
	body_com_quat_w: Q(Ju, 7, 3, 7),
	body_com_lin_vel_w: Q(Yu, 6, 0, 3),
	body_com_ang_vel_w: Zu,
	body_external_force: Q(Xu, 6, 0, 3),
	body_external_torque: Q(Xu, 6, 3, 6)
}, $u = [
	0,
	0,
	-1
], ed = [
	1,
	0,
	0
], td = {
	gravity_vec_w: () => Float32Array.from($u),
	projected_gravity_b: X((e, t) => Float32Array.from(Ir(Uu(t.xquat, e), $u))),
	heading_w: X((e, t) => {
		let n = Fr(Uu(t.xquat, e), ed);
		return new Float32Array([Math.atan2(n[1], n[0])]);
	})
}, nd = {
	actuator_force: (e, t) => Y(t.actuator_force, e.ctrlIds),
	qfrc_actuator: (e, t) => Y(t.qfrc_actuator, e.qvelAdr),
	qfrc_external: (e, t) => {
		let n = Y(t.qfrc_smooth, e.qvelAdr), r = Y(t.qfrc_actuator, e.qvelAdr), i = Y(t.qfrc_applied, e.qvelAdr), a = Y(t.qfrc_passive, e.qvelAdr), o = Y(t.qfrc_bias, e.qvelAdr), s = new Float32Array(n.length);
		for (let e = 0; e < s.length; e++) s[e] = n[e] - r[e] - i[e] - a[e] + o[e];
		return s;
	}
}, rd = (e) => e.geomIds, id = Z(rd, 7, (e, t, n) => Wu(J(n.geom_xpos, e), zr(q(n.geom_xmat, e, 9)))), ad = Z(rd, 6, (e, t, n, r) => Gu(J(n.geom_xpos, e), J(n.subtree_com, r.rootBodyId), q(n.cvel, r.geomBodyIds[t], 6))), od = {
	geom_pose_w: id,
	geom_vel_w: ad,
	geom_pos_w: Z(rd, 3, (e, t, n) => J(n.geom_xpos, e)),
	geom_quat_w: Q(id, 7, 3, 7),
	geom_lin_vel_w: Q(ad, 6, 0, 3),
	geom_ang_vel_w: Z(rd, 3, (e, t, n, r) => q(n.cvel, r.geomBodyIds[t], 6).subarray(0, 3))
}, sd = {
	joint_pos: (e, t) => Y(t.qpos, e.qposAdr),
	joint_pos_biased: (e, t) => {
		let n = Y(t.qpos, e.qposAdr);
		for (let t = 0; t < n.length; t++) n[t] += e.jointBias[t] ?? 0;
		return n;
	},
	joint_vel: (e, t) => Y(t.qvel, e.qvelAdr),
	joint_acc: (e, t) => Y(t.qacc, e.qvelAdr)
}, cd = (e, t) => Uu(t.xquat, e), ld = (e, t) => Gu(J(t.xpos, e), J(t.subtree_com, e), q(t.cvel, e, 6)), ud = (e, t) => Gu(J(t.xipos, e), J(t.subtree_com, e), q(t.cvel, e, 6)), dd = (e, t, n) => Float32Array.from(Nr(Uu(t.xquat, e), n.bodyIquat.subarray(0, 4))), fd = (e, t) => q(t.cvel, e, 6).subarray(0, 3), pd = (e) => X((t, n) => Float32Array.from(Ir(cd(t, n), e(t, n)))), md = {
	root_link_pose_w: X((e, t) => Wu(J(t.xpos, e), cd(e, t))),
	root_link_vel_w: X(ld),
	root_com_pose_w: X((e, t, n) => Wu(J(t.xipos, e), dd(e, t, n))),
	root_com_vel_w: X(ud),
	root_link_pos_w: X((e, t) => J(t.xpos, e)),
	root_link_quat_w: X(cd),
	root_link_lin_vel_w: X((e, t) => ld(e, t).subarray(0, 3)),
	root_link_ang_vel_w: X(fd),
	root_com_pos_w: X((e, t) => J(t.xipos, e)),
	root_com_quat_w: X(dd),
	root_com_lin_vel_w: X((e, t) => ud(e, t).subarray(0, 3)),
	root_com_ang_vel_w: X(fd),
	root_link_lin_vel_b: pd((e, t) => ld(e, t).subarray(0, 3)),
	root_link_ang_vel_b: pd(fd),
	root_com_lin_vel_b: pd((e, t) => ud(e, t).subarray(0, 3)),
	root_com_ang_vel_b: pd(fd)
}, hd = (e) => e.siteIds, gd = Z(hd, 7, (e, t, n) => Wu(J(n.site_xpos, e), zr(q(n.site_xmat, e, 9)))), _d = Z(hd, 6, (e, t, n, r) => Gu(J(n.site_xpos, e), J(n.subtree_com, r.rootBodyId), q(n.cvel, r.siteBodyIds[t], 6))), vd = {
	site_pose_w: gd,
	site_vel_w: _d,
	site_pos_w: Z(hd, 3, (e, t, n) => J(n.site_xpos, e)),
	site_quat_w: Q(gd, 7, 3, 7),
	site_lin_vel_w: Q(_d, 6, 0, 3),
	site_ang_vel_w: Z(hd, 3, (e, t, n, r) => q(n.cvel, r.siteBodyIds[t], 6).subarray(0, 3))
}, yd = {
	tendon_len: (e, t) => Y(t.ten_length, e.tendonIds),
	tendon_vel: (e, t) => Y(t.ten_velocity, e.tendonIds)
}, bd = {
	...md,
	...Qu,
	...od,
	...vd,
	...sd,
	...nd,
	...yd,
	...td
};
//#endregion
//#region src/core/onnx/slotReader/index.ts
function xd(e, t, n, r) {
	let i = e[t];
	if (typeof i == "number") return new Float32Array([i]);
	if (!i || typeof i.length != "number") return null;
	let a = i;
	if (!n) {
		let e = (Array.isArray(r) ? r : []).slice(1).reduce((e, t) => e * t, 1);
		return Array.isArray(r) && a.length === e ? Float32Array.from(a) : null;
	}
	if (!Array.isArray(n)) return null;
	let o = (r ?? []).slice(2).reduce((e, t) => e * t, 1), s = new Float32Array(n.length * o);
	for (let e = 0; e < n.length; e++) {
		let t = n[e] * o;
		for (let n = 0; n < o; n++) s[e * o + n] = a[t + n] ?? 0;
	}
	return s;
}
function Sd(e, t) {
	let n = sl(e, e.nsensor, e.name_sensoradr), r = n.indexOf(t);
	if (r < 0) {
		let e = ul(t);
		r = n.findIndex((t) => t === e || ul(t) === e);
	}
	return r < 0 ? null : {
		adr: e.sensor_adr[r],
		dim: e.sensor_dim[r]
	};
}
function Cd(e) {
	return typeof e == "object" && !!e && typeof e.getStateField == "function";
}
function wd(e, t) {
	let n = t.shape;
	if (!n || n.length < 2) return e;
	let r = n.slice(1).reduce((e, t) => e * t, 1);
	if (e.length === r) return e;
	let i = new Float32Array(r);
	return i.set(e.subarray(0, Math.min(e.length, r))), i;
}
function Td(e) {
	return typeof e == "object" && !!e && typeof e.getCommand == "function";
}
function Ed(e, t = {}) {
	let n = null, r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new WeakMap(), a = /* @__PURE__ */ new Set(), o = (e) => {
		e !== n && (n = e, r.clear());
	}, s = (e, n, r) => {
		let { mjModel: o, mjData: s, mujoco: c } = r;
		if (!o || !s || !c) return null;
		let l = t.raycastSensors?.()[e];
		if (!l) return a.has(e), a.add(e), null;
		if (!Me(n)) return null;
		let u = i.get(l);
		return u || i.set(l, u = new We(c, l)), u.read(n, o, s);
	}, c = (e, n) => {
		o(e);
		let i = n ?? "", a = r.get(i);
		return a || (a = fl(e, n, t.jointBias), r.set(i, a)), a;
	};
	return (n) => {
		let r = e();
		if (!r) return null;
		if (n.command) {
			let e = r.commandManager?.getTerm(n.command);
			return (Cd(e) ? e.getStateField(n.field ?? "") : null) || (n.field === "command" && Td(e) ? wd(Float32Array.from(e.getCommand()), n) : null);
		}
		if (n.env) return n.env !== "episode_length_buf" || r.episodeLength === void 0 ? null : new Float32Array([r.episodeLength]);
		if (n.action) return n.action === "action" ? r.lastActions?.() ?? null : null;
		if (n.action_term) return r.actionTermField?.(n.action_term, n.field ?? "") ?? null;
		let { mjModel: i, mjData: a } = r;
		if (!i || !a) return null;
		if (n.sim) return xd(a, n.sim, n.rows, n.shape);
		if (n.model) return yl(i, n, r.modelDefaults);
		if (n.sensor) {
			if (typeof n.sensor != "string") return null;
			if (n.field) {
				let e = (t.contactSensors?.())?.read(n.sensor, n.field, i, a, (e) => Sd(i, e));
				if (e) return e;
				let o = t.cameraSensors?.();
				return o?.has(n.sensor) ? o.read(n.sensor, n.field, i) : s(n.sensor, n.field, r);
			}
			let e = Sd(i, n.sensor);
			if (!e) return null;
			let o = new Float32Array(e.dim);
			for (let t = 0; t < e.dim; t++) o[t] = a.sensordata[e.adr + t] ?? 0;
			return o;
		}
		let o = n.field ? bd[n.field] : void 0;
		return o ? o(c(i, n.entity), a) : null;
	};
}
//#endregion
//#region src/core/rng.ts
var Dd = class {
	constructor(e) {
		this.seed = e, this.s0 = 0, this.s1 = 0, this.s2 = 0, this.s3 = 0, this.warnedRangeless = !1;
		let t = e >>> 0, n = () => {
			t = t + 2654435769 >>> 0;
			let e = t;
			return e = Math.imul(e ^ e >>> 16, 569420461) >>> 0, e = Math.imul(e ^ e >>> 15, 1935289751) >>> 0, (e ^ e >>> 15) >>> 0;
		};
		this.s0 = n(), this.s1 = n(), this.s2 = n(), this.s3 = n(), (this.s0 | this.s1 | this.s2 | this.s3) === 0 && (this.s0 = 1);
	}
	nextUint32() {
		let e = Math.imul(Od(Math.imul(this.s1, 5) >>> 0, 7), 9) >>> 0 >>> 0, t = this.s1 << 9 >>> 0;
		return this.s2 = (this.s2 ^ this.s0) >>> 0, this.s3 = (this.s3 ^ this.s1) >>> 0, this.s1 = (this.s1 ^ this.s2) >>> 0, this.s0 = (this.s0 ^ this.s3) >>> 0, this.s2 = (this.s2 ^ t) >>> 0, this.s3 = Od(this.s3, 11), e;
	}
	next() {
		return this.nextUint32() / 4294967296;
	}
	uniform(e, t) {
		return e + this.next() * (t - e);
	}
	randVector(e, t) {
		e > 0 && (t?.length ?? 0) < e && !this.warnedRangeless && (this.warnedRangeless = !0);
		let n = new Float32Array(e);
		for (let r = 0; r < e; r++) {
			let e = t?.[r];
			n[r] = e ? this.uniform(e[0], e[1]) : this.next();
		}
		return n;
	}
	getState() {
		return [
			this.s0,
			this.s1,
			this.s2,
			this.s3
		];
	}
	setState(e) {
		this.s0 = e[0] >>> 0, this.s1 = e[1] >>> 0, this.s2 = e[2] >>> 0, this.s3 = e[3] >>> 0;
	}
};
function Od(e, t) {
	return (e << t | e >>> 32 - t) >>> 0;
}
//#endregion
//#region src/core/engine/runtime.ts
var kd = 24301, Ad = "xray", jd = null, Md = null;
function Nd(e, t) {
	if (!(t.userData.injected || t.userData.unbounded)) {
		t.isMesh && e.expandByObject(t);
		for (let n of t.children) Nd(e, n);
	}
}
var Pd = /* @__PURE__ */ new Float32Array(), Fd = /* @__PURE__ */ new Float32Array(), Id = /* @__PURE__ */ new Set([
	"joint_position",
	"joint_position_reference",
	"joint_position_command",
	"joint_position_relative",
	"joint_velocity",
	"torque",
	"muscle_activation"
]);
function Ld(e) {
	let t = e.mode;
	return t === "sigmoid" || t === "direct" || t === "excitation" ? t : e.normalize === !1 ? "excitation" : "sigmoid";
}
var Rd = .02, zd = .1, Bd = 1e3 / 60, Vd = 100;
function Hd(e) {
	let t = /* @__PURE__ */ new Map(), n = e.encoder_bias, r = e.policy_joint_names;
	if (!Array.isArray(n) || !Array.isArray(r)) return t;
	for (let e = 0; e < r.length && e < n.length; e++) n[e] && t.set(r[e], n[e]);
	return t;
}
function Ud(e) {
	let t = Object.create(null), n = Object.create(null), r = Object.create(null), i = [...Object.values(e.observations ?? {}), ...Object.values(e.terminations ?? {})];
	for (let e of i) for (let [i, a] of Object.entries(e?.sensors ?? {})) a.kind === "contact" ? n[i] = a : a.kind === "camera" ? r[i] = a : t[i] = a;
	return {
		raycast: t,
		contact: n,
		camera: r
	};
}
function Wd(e) {
	return typeof e == "object" && !!e && typeof e.setSelectedMotion == "function";
}
var Gd = class extends Error {
	constructor() {
		super("This scene cannot be loaded because it exceeds the browser's WebAssembly 2 GB memory limit. Try closing other browser tabs or reloading the page to free memory."), this.name = "WasmMemoryLimitError";
	}
};
function Kd(e) {
	let t = e instanceof Error ? e.message : String(e);
	return t.includes("MjModel loading returned null") || t.includes("Could not allocate memory") || t.includes("memory allocation failed") || t.includes("bad_alloc");
}
var qd = class {
	constructor(e, t, n = kd, i = !1, a) {
		this.controlStep = new Vs({
			decimation: () => this.decimation,
			begin: () => this.beginControlStep(),
			physics: (e, t) => this.executeSimulationSteps(e, t),
			end: (e) => this.endControlStep(e),
			snapshot: () => this.updateCachedState(),
			halted: () => !this.running
		}), this.weldHold = new Xi(), this.grabInjected = !1, this.injectedWithoutPolicy = !1, this.injectedBodyIds = /* @__PURE__ */ new Set(), this.sceneHasPolicy = !1, this.sceneLoadedWithPolicy = !1, this.resetRequested = !1, this.pendingTriggers = [], this.lastInferenceError = null, this.episodeLength = 0, this.disposed = !1, this.modelHasHands = !1, this.xrSupported = {
			vr: !1,
			ar: !1
		}, this.xrCheck = 0, this.xrSession = null, this.activeXr = null, this.enteringXr = !1, this.onXrChange = null, this.onMdpChange = null, this.mdpNotify = null, this.lastMdpNotify = 0, this.termOverrides = new hc(), this.mdpActivity = new gc(), this.episodeCount = 0, this.frozenBy = null, this.frozenSince = 0, this.onFreeze = null, this.sceneXml = null, this.workingTime = 0, this.modelFormat = null, this.scenePrefixed = !1, this.currentPolicy = null, this.xrClock = new te(!1), this.xrFirstFrame = !0, this.groundsRig = !1, this.skin = null, this.xraySwitch = {
			label: "Xray",
			enabled: !1,
			apply: (e) => {
				this.xray = e, this.drawRobotUnderSkin();
			}
		}, this.xray = !1, this.robotThrough = new ur(), this.cameraTracking = !0, this.jointBias = /* @__PURE__ */ new Map(), this.clipActions = null, this.raycastSensors = {}, this.contactSensors = new Hu(), this.cameraSensors = new mu(), this.sensorCameraRenderer = null, this.sceneGraphics = null, this.sceneGraphicsSettings = { ...Ke }, this.graphics = { ...Ke }, this.cameraFeeds = new Bu(), this.onTermActivity = (e) => {
			this.mdpActivity.push(e, this.episodeCount), this.notifyMdp();
		}, this.onXrDeviceChange = () => {
			this.checkXrSupport();
		}, this.onXrSessionStart = () => {
			this.interaction.cancel(), this.preXrCameraOffset = this.camera.position.clone().sub(this.controls.target), this.xrClock.start(), this.xrFirstFrame = !0;
			let e = this.renderer.xr.getEnvironmentBlendMode() !== "opaque";
			e && this.passthrough.enter(), this.groundsRig = !e, this.groundsRig && this.xrRig.position.set(this.camera.position.x, 0, this.camera.position.z);
		}, this.onXrSessionEnd = () => {
			this.passthrough.exit(), this.groundsRig = !1, this.xrClock.stop(), this.xrRig.position.set(0, 0, 0), this.xrRig.quaternion.identity(), this.preXrCameraOffset &&= (this.camera.position.copy(this.controls.target).add(this.preXrCameraOffset), null), this.controls.update();
		}, this.render = () => {
			this.debugVizSet.update();
			let e = this.renderer.xr.isPresenting;
			if (this.mjData && this.cameraTracking && Ca(this.mjData, this.camera, this.controls, this.cameraState, e), e) {
				let e = Math.min(this.xrClock.getDelta(), zd);
				this.xrFirstFrame ? this.xrFirstFrame = !1 : (la(this.xrRig, this.camera, this.renderer.xr.getSession(), e), this.groundsRig && Ve(this.xrRig, this.camera, this.mujoco, this.mjModel, this.mjData, e));
			} else this.controls.update();
			if (this.mjModel && this.mjData && this.bodies) {
				Ae(this.camera, this.lights);
				for (let [e, t] of this.lastSimState.bodies) {
					let n = this.bodies[e];
					n && (n.position.copy(t.position), n.quaternion.copy(t.quaternion));
				}
				this.skin?.update(this.bodies, performance.now(), this.mjModel, this.mjData), this.resizeHandBoneMeshes(), De(this.mujoco, this.mjData, this.lights), this.cameraFeeds.pose(this.mjData), this.mujocoRoot?.cylinders?.visible && It(this.mjModel, {
					cylinders: this.mujocoRoot.cylinders,
					spheres: this.mujocoRoot.spheres
				}, this.lastSimState.tendons);
			}
			this.interaction.frame(), this.preview.update(), this.sceneGraphics?.beforeRender(this.renderer, this.camera, e), this.renderer.render(this.scene, this.camera);
		}, this.onWindowResize = () => {
			let { width: e, height: t } = this.getSize();
			this.camera.aspect = e / t, this.camera.updateProjectionMatrix(), this.renderer.setSize(e, t);
		}, this.mujoco = e, this.archive = a, this.container = t, this.termSeed = n, this.commandManager = new zl(), this.debugVizSet = new Xl(this.commandManager, () => ({
			mjModel: this.mjModel,
			mjData: this.mjData
		})), this.scenePlugins = {}, this.policyPlugins = {}, this.policyGraphs = new hs(), this.modelFieldDefaults = null, this.termRng = new Dd(n);
		let o = () => this.policyRunner?.getLastActions() ?? null;
		this.readOnnxSlot = Ed(() => ({
			mujoco: this.mujoco,
			mjModel: this.mjModel,
			mjData: this.mjData,
			commandManager: this.commandManager,
			episodeLength: this.episodeLength,
			lastActions: o,
			actionTermField: (e, t) => this.actionManager?.getStateField(e, t) ?? null,
			modelDefaults: this.modelFieldDefaults
		}), {
			jointBias: (e) => this.jointBias.get(e) ?? 0,
			raycastSensors: () => this.raycastSensors,
			contactSensors: () => this.contactSensors,
			cameraSensors: () => this.cameraSensors
		});
		let s = Ln;
		try {
			this.mujoco.FS.mkdir(s);
		} catch (e) {
			e && typeof e == "object" && "code" in e && e.code;
		}
		try {
			this.mujoco.FS.mount(this.mujoco.MEMFS, { root: "." }, s);
		} catch (e) {
			e && typeof e == "object" && "code" in e && e.code !== "EEXIST" && e.code;
		}
		let { width: l, height: u } = this.getSize();
		this.scene = new c(), this.scene.name = "scene", this.camera = new r(45, l / u, .001, 1e3), this.camera.name = "PerspectiveCamera", this.camera.position.set(2, 1.7, 1.7), this.xrRig = new T(), this.xrRig.name = "XR Rig", this.xrRig.add(this.camera), this.scene.add(this.xrRig), this.renderer = new Se({ antialias: !0 }), this.renderer.xr.enabled = !0, this.renderer.setPixelRatio(window.devicePixelRatio), this.renderer.setSize(l, u), this.renderer.shadowMap.enabled = !0, this.renderer.shadowMap.type = 2, Ge(this.renderer, this.graphics), this.container.appendChild(this.renderer.domElement);
		let d = [0, 1].map((e) => this.renderer.xr.getHand(e)), f = new Ct();
		for (let e of d) e.add(f.createHandModel(e, "spheres")), this.xrRig.add(e);
		this.handMocap = new Yi(d, this.weldHold), this.handTrackingEnabled = i, this.checkXrSupport(), navigator.xr?.addEventListener("devicechange", this.onXrDeviceChange), this.controls = new it(this.camera, this.renderer.domElement), this.controls.target.set(0, .2, 0), this.controls.panSpeed = 2, this.controls.zoomSpeed = 1, this.controls.enableDamping = !0, this.controls.dampingFactor = .1, this.controls.screenSpacePanning = !0, this.controls.update(), this.interaction = new ri({
			scene: this.scene,
			renderer: this.renderer,
			camera: this.camera,
			container: this.container,
			controls: this.controls,
			sim: () => this.interactionSim(),
			weld: this.weldHold,
			paused: () => !this.running
		}), this.passthrough = new va(this.scene), this.preview = new Ei(this.scene, this.renderer.domElement, this.camera), this.picker = new oi(e), this.preXrCameraOffset = null, this.renderer.xr.addEventListener("sessionstart", this.onXrSessionStart), this.renderer.xr.addEventListener("sessionend", this.onXrSessionEnd), this.renderer.setAnimationLoop(this.render), window.addEventListener("resize", this.onWindowResize), "ResizeObserver" in window ? (this.resizeObserver = new ResizeObserver(() => this.onWindowResize()), this.resizeObserver.observe(this.container)) : this.resizeObserver = null, this.lastSimState = {
			bodies: /* @__PURE__ */ new Map(),
			tendons: Lt()
		}, this.dynamicBodyIds = null, this.mjModel = null, this.mjData = null, this.bodies = null, this.lights = [], this.mujocoRoot = null, this.loopPromise = null, this.running = !1, this.timestep = .001, this.decimation = 1, this.controlDt = null, this.loadingScene = null, this.policyRunner = null, this.policyStateBuilder = null, this.initialQpos = null, this.initialQvel = null, this.actionManager = null, this.onnxModule = null, this.onnxInputDict = null, this.onnxInferencing = !1, this.onnxTimeStep = 0, this.clipActions = null, this.terminationManager = null, this.eventManager = null, this.terrainData = null, this.splatMesh = null, this.colliderMesh = null, this.currentSplatTransform = {}, this.cameraState = {
			trackBodyId: null,
			prevBodyPos: null
		};
	}
	async loadEnvironment(e) {
		In(e.modelFormat ?? "mjz", this.archive), await this.stop(), this.scenePlugins = e.plugins ?? {}, this.terrainData = e.terrainData ?? null, this.termOverrides.setDefaults(e.termDefaults), this.sceneHasPolicy = !!e.policy, this.sceneLoadedWithPolicy = !!e.policy, this.controlDt = e.controlDt && e.controlDt > 0 ? e.controlDt : null, this.termRng = new Dd(this.termSeed), this.eventManager = null, this.modelFieldDefaults = null, this.splatMesh &&= (jd.disposeSplat(this.splatMesh, this.scene), null), this.colliderMesh &&= (Md.disposeCollider(this.colliderMesh, this.scene), null), this.disposeSkin(), this.initializeCommands(), this.sceneGraphicsSettings = Be(Ke, e.graphics), this.graphics = this.sceneGraphicsSettings, this.releaseModel(), this.bodies = null, this.lights = [], this.mujocoRoot = null, this.dynamicBodyIds = null, await this.buildSceneFromModel(e.model, e.modelFormat ?? "mjz"), this.mjModel && (this.modelFieldDefaults = new xl(this.mjModel)), e.splat && await this.applySplat(e.splat), e.skin && await this.applySkin(e.skin), await this.loadPolicyConfig(e.policy ?? null), this.applyViewerConfig(e.viewer ?? null), this.running = !0, this.startLoop();
	}
	eventContext() {
		return {
			mujoco: this.mujoco,
			mjModel: this.mjModel,
			mjData: this.mjData,
			modelDefaults: this.modelFieldDefaults,
			terrainData: this.terrainData
		};
	}
	initializeCommands() {
		this.commandManager.clear();
	}
	initializeCommandsFromConfig(e, t) {
		this.commandManager.initialize(e, t, this.policyPlugins.commands);
	}
	resetSimulation() {
		this.resetRequested = !0, this.running || this.applyRequestedReset();
	}
	async applyRequestedReset() {
		this.resetRequested = !1;
		try {
			await this.resetSimulationState();
		} catch {}
		this.terminationManager?.reset();
	}
	async setSelectedMotion(e) {
		let t = this.commandManager.getTerm("motion");
		if (!Wd(t)) return !1;
		let n = await t.setSelectedMotion(e);
		return n && this.resetSimulation(), n;
	}
	getSelectedMotionName() {
		let e = this.commandManager.getTerm("motion");
		return Wd(e) ? e.getSelectedMotionName?.() ?? null : null;
	}
	async buildScene(e) {
		this.loadingScene && await this.loadingScene, this.loadingScene = (async () => {
			let t = this.scene.getObjectByName("MuJoCo Root");
			t && this.scene.remove(t), this.sceneGraphics?.dispose(), this.sceneGraphics = null;
			let n = { scene: this.scene };
			if ([this.mjModel, this.mjData, this.bodies, this.lights] = await Qt(this.mujoco, e, n), !this.mjModel || !this.mjData) throw Error("Failed to load MuJoCo model.");
			this.mujocoRoot = this.scene.getObjectByName("MuJoCo Root"), this.mujocoRoot && (this.sceneGraphics = new He(this.mujoco, this.mjModel, this.mujocoRoot, this.scene, this.lights)), this.applyGraphics(), this.passthrough.refresh(), this.mujoco.mj_forward(this.mjModel, this.mjData), De(this.mujoco, this.mjData, this.lights), Ae(this.camera, this.lights), this.dynamicBodyIds = this.computeDynamicBodyIds(this.mjModel), this.syncStaticBodiesFromData(), this.modelHasHands ? this.handMocap.bind(this.mujoco, this.mjModel) : this.handMocap.clear(), this.weldHold.bind(this.mujoco, this.mjModel, [...this.grabInjected ? [Xr] : [], ...this.modelHasHands ? Gi() : []]), this.modelHasHands && this.handMocap.park(this.mjData), this.injectedBodyIds = this.collectInjectedBodyIds();
			for (let e of this.injectedBodyIds) this.bodies[e] && (this.bodies[e].userData.injected = !0);
			let r = this.mjModel.opt.timestep;
			this.timestep = Number.isFinite(r) && r > 0 ? r : .001, this.decimation = Us(this.controlDt ?? Rd, this.timestep), this.controlStep.restart(), this.lastSimState.bodies.clear(), this.updateCachedState(), this.interaction.onSceneLoaded(), this.preview.onSceneLoaded(), this.loadingScene = null;
		})(), await this.loadingScene;
	}
	releaseModel() {
		this.mjData?.delete(), this.mjModel?.delete(), this.mjData = null, this.mjModel = null;
	}
	async buildSceneFromModel(e, t) {
		try {
			this.workingTime = Rn(this.mujoco, this.workingTime), this.sceneXml = null;
			let n;
			if (this.modelFormat = t, t === "mjb") n = "scene.mjb", this.mujoco.FS.writeFile(`${Ln}/${n}`, new Uint8Array(e)), this.scenePrefixed = !1, this.grabInjected = !1, this.injectedWithoutPolicy = !1, this.modelHasHands = !1;
			else {
				n = await or(this.mujoco, e, this.archive, this.workingTime);
				let t = qr(this.mujoco, `${Ln}/${n}`);
				this.sceneXml = {
					file: n,
					text: t
				}, this.scenePrefixed = Jr(t), this.injectViewerBodies(this.wantsHands());
			}
			await this.buildScene(n);
		} catch (e) {
			throw this.loadingScene = null, Kd(e) ? new Gd() : e;
		}
	}
	injectViewerBodies(e) {
		if (!this.sceneXml) return;
		let { file: t, text: n } = this.sceneXml, r = n;
		this.modelHasHands = e, e && (r = Ji(r)), this.grabInjected = this.scenePrefixed || !this.policyScene, this.injectedWithoutPolicy = (this.grabInjected || e) && !this.scenePrefixed, this.grabInjected && (r = Qr(r)), this.mujoco.FS.writeFile(`${Ln}/${t}`, r);
	}
	async startLoop() {
		if (this.disposed) this.running = !1;
		else return this.loopPromise ||= (this.running = !0, this.mainLoop()), this.loopPromise;
	}
	async setSplat(e) {
		this.splatMesh &&= (jd.disposeSplat(this.splatMesh, this.scene), null), this.colliderMesh &&= (Md.disposeCollider(this.colliderMesh, this.scene), null), e && await this.applySplat(e);
	}
	async applySplat(e) {
		this.currentSplatTransform = e.transform ?? {}, jd ??= await import("./assets/splat-CqUkApBL.js"), this.splatMesh = jd.loadSplat(e.data, this.currentSplatTransform, this.scene), e.collider && (Md ??= await import("./assets/collider-DSuHoWGj.js"), this.colliderMesh = await Md.loadCollider(e.collider, this.scene));
	}
	async setSkin(e) {
		this.disposeSkin(), e && await this.applySkin(e);
	}
	async applySkin(e) {
		try {
			let { Skin: t } = await import("./assets/skin-CO0qIKK5.js"), n = await t.load(e.data, e.config);
			if (this.disposed || !this.mjModel) {
				n.dispose();
				return;
			}
			n.bind(this.mujoco, this.mjModel), n.setGraphics(this.graphics), this.scene.add(n.root), this.skin = n, this.drawRobotUnderSkin(), n.hiddenBodies.length && this.debugVizSet.addSwitch(Ad, this.xraySwitch);
		} catch {}
	}
	disposeSkin() {
		let e = this.skin;
		e && (this.skin = null, this.debugVizSet.removeSwitch(Ad), this.robotThrough.restore(), this.sceneGraphics?.apply(this.graphics), this.drawRobot(e.hiddenBodies, !0), this.drawTendons(!0), e.dispose());
	}
	drawRobotUnderSkin() {
		let e = this.skin;
		if (!e) return;
		let t = this.xray && !!this.bodies;
		t ? this.robotThrough.apply(e.hiddenBodies.map((e) => this.bodies[e])) : (this.robotThrough.restore(), this.sceneGraphics?.apply(this.graphics)), this.drawRobot(e.hiddenBodies, t), this.drawTendons(!e.hidesTendons);
	}
	drawTendons(e) {
		let t = this.mujocoRoot;
		t?.cylinders && (t.cylinders.visible = e), t?.spheres && (t.spheres.visible = e);
	}
	drawRobot(e, t) {
		if (this.bodies) for (let n of e) this.bodies[n]?.traverse((e) => {
			if (!e.isMesh) return;
			let n = e.material;
			for (let e of Array.isArray(n) ? n : [n]) e.visible = t;
		});
	}
	getGraphics() {
		return this.graphics;
	}
	getGraphicsAvailable() {
		return this.sceneGraphics?.available ?? Pe;
	}
	setGraphics(e) {
		this.graphics = Be(this.graphics, e), this.applyGraphics();
	}
	applyGraphics() {
		Ge(this.renderer, this.graphics), this.sceneGraphics?.apply(this.graphics), this.skin?.setGraphics(this.graphics), this.preview.setBaseColorDecoded(Ue(this.graphics));
	}
	resetGraphics() {
		this.setGraphics(this.sceneGraphicsSettings);
	}
	calibrateSplat(e) {
		this.currentSplatTransform = e, this.splatMesh && jd.applySplatTransform(this.splatMesh, e);
	}
	setSplatVisible(e) {
		this.splatMesh && (this.splatMesh.visible = e);
	}
	get commands() {
		return this.commandManager;
	}
	get debugViz() {
		return this.debugVizSet;
	}
	get seed() {
		return this.termSeed;
	}
	eventControls() {
		return this.eventManager?.controls() ?? [];
	}
	async fireEvent(e) {
		if (this.eventManager && this.mjModel && this.mjData) {
			try {
				await this.eventManager.fire(e, this.eventContext());
			} catch {
				return;
			}
			!this.running && this.mjModel && this.mjData && (this.mujoco.mj_forward(this.mjModel, this.mjData), this.updateCachedState());
		}
	}
	setEventArmed(e, t) {
		this.eventManager?.describe().find((t) => t.name === e)?.mode === "interval" && this.setEventOverride(e, { enabled: t });
	}
	episodeTime() {
		return this.episodeLength * this.timestep * this.decimation;
	}
	notifyMdp() {
		if (this.mdpNotify !== null || !this.onMdpChange) return;
		let e = Math.max(0, this.lastMdpNotify + Vd - performance.now());
		this.mdpNotify = setTimeout(() => {
			this.mdpNotify = null, this.lastMdpNotify = performance.now(), this.disposed || this.onMdpChange?.();
		}, e);
	}
	setTerminationOverride(e, t) {
		let n = this.termOverrides.setTermination(e, t);
		this.terminationManager?.setOverride(e, n), this.frozenBy?.term === e && lc(n.onFire) && this.timeFreeze(n.onFire), this.notifyMdp();
	}
	setEventOverride(e, t) {
		this.eventManager?.setOverride(e, this.termOverrides.setEvent(e, t)), this.notifyMdp();
	}
	async triggerEvent(e) {
		this.eventManager && this.mjModel && this.mjData && (this.pendingTriggers.push(e), this.running || await this.applyPendingTriggers());
	}
	async applyPendingTriggers() {
		if (this.pendingTriggers.length !== 0) {
			for (let e of this.pendingTriggers.splice(0)) try {
				await this.eventManager?.trigger(e, this.eventContext());
			} catch {}
			!this.running && this.mjModel && this.mjData && (this.mujoco.mj_forward(this.mjModel, this.mjData), this.updateCachedState());
		}
	}
	clearTermOverrides() {
		this.termOverrides.clear();
		for (let { name: e } of this.terminationManager?.describe() ?? []) this.terminationManager?.setOverride(e, this.termOverrides.termination(e));
		for (let { name: e } of this.eventManager?.describe() ?? []) this.eventManager?.setOverride(e, this.termOverrides.event(e));
		this.notifyMdp();
	}
	mdpReport() {
		let e = this.terminationManager?.describe() ?? [], t = null;
		for (let { name: n, resetAt: r } of e) r !== null && (t === null || r < t.at) && (t = {
			term: n,
			at: r
		});
		return {
			episode: this.episodeCount,
			time: this.episodeTime(),
			terminations: e.map((e) => ({
				...e,
				changed: this.termOverrides.changed("termination", e.name)
			})),
			events: (this.eventManager?.describe() ?? []).map((e) => ({
				...e,
				changed: this.termOverrides.changed("event", e.name)
			})),
			pendingReset: t,
			frozenBy: this.frozenBy,
			activity: this.mdpActivity.list()
		};
	}
	play() {
		this.frozenBy && (this.frozenBy = null, this.notifyMdp()), this.running = !0, this.startLoop();
	}
	pause() {
		this.interaction.cancel(), this.stop().then(() => this.applyPendingTriggers());
	}
	getInteractionMode() {
		return this.interaction.getMode();
	}
	setInteractionMode(e) {
		this.interaction.setMode(e);
	}
	getInteractionParams(e) {
		return this.interaction.getParams(e);
	}
	setInteractionParam(e, t, n) {
		this.interaction.setParam(e, t, n);
	}
	interactionModes() {
		return this.interaction.report();
	}
	cancelInteraction() {
		this.interaction.cancel();
	}
	interactionSim() {
		return {
			mujoco: this.mujoco,
			mjModel: this.mjModel,
			mjData: this.mjData,
			dynamicBodyIds: this.dynamicBodyIds,
			controlDt: this.timestep * this.decimation,
			bodies: this.bodies
		};
	}
	xrSessions() {
		return ha(this.xrSupported, this.activeXr);
	}
	handTrackingReport() {
		if (!this.xrSupported.vr) return null;
		let e = this.handTrackingBlockerNow();
		return e === null ? {
			available: !0,
			enabled: this.handTrackingEnabled
		} : {
			available: !1,
			reason: e,
			enabled: this.handTrackingEnabled
		};
	}
	setHandTracking(e) {
		e !== this.handTrackingEnabled && (this.handTrackingEnabled = e, this.onXrChange?.());
	}
	async requestXr(e) {
		let t = navigator.xr;
		if (this.disposed || !t || !this.xrSupported[e] || this.enteringXr || this.xrSession) return null;
		this.enteringXr = !0;
		let n = this.wantsHands();
		try {
			let r = await t.requestSession(pa[e], ga(e, n));
			return this.xrSession = r, r.addEventListener("end", () => this.onXrSessionClosed(r), { once: !0 }), {
				id: e,
				session: r,
				hands: n
			};
		} catch (e) {
			throw this.enteringXr = !1, e;
		}
	}
	async startXr(e, t) {
		let { id: n, session: r } = e;
		try {
			if (this.disposed || this.xrSession !== r) {
				await r.end().catch(() => {});
				return;
			}
			let i = e.hands && this.wantsHands();
			try {
				if ((i !== this.modelHasHands || !this.mjModel) && this.sceneXml && (t?.(i), await this.rebuildModel(i)), this.xrSession !== r) return;
				this.renderer.xr.setReferenceSpaceType("local-floor"), await this.renderer.xr.setSession(r);
			} catch (e) {
				throw await r.end().catch(() => {}), e;
			}
			this.activeXr = n, this.onXrChange?.();
		} finally {
			this.enteringXr = !1;
		}
	}
	async exitXr() {
		await this.xrSession?.end();
	}
	onXrSessionClosed(e) {
		this.xrSession === e && (this.xrSession = null, this.activeXr = null, this.onXrChange?.());
	}
	wantsHands() {
		return this.handTrackingEnabled && this.xrSupported.vr && this.handTrackingBlockerNow() === null;
	}
	handTrackingBlockerNow() {
		return this.modelFormat === null ? null : _a({
			format: this.modelFormat,
			prefixed: this.scenePrefixed,
			hasPolicy: this.policyScene
		});
	}
	get policyScene() {
		return this.sceneHasPolicy || this.sceneLoadedWithPolicy;
	}
	async checkXrSupport() {
		let e = navigator.xr;
		if (!e) return;
		let t = ++this.xrCheck, n = await Promise.all(fa.map(async (t) => {
			try {
				return await e.isSessionSupported(pa[t]);
			} catch {
				return !1;
			}
		}));
		if (this.disposed || t !== this.xrCheck) return;
		let r = { ...this.xrSupported };
		fa.forEach((e, t) => {
			r[e] = n[t];
		});
		let i = fa.some((e) => r[e] !== this.xrSupported[e]);
		this.xrSupported = r, i && this.onXrChange?.();
	}
	async rebuildModel(e) {
		let t = this.running;
		await this.stop(), this.interaction.cancel();
		let n = this.getSelectedMotionName(), r = this.commandManager.getValues(), i = this.debugVizSet.entries(), a = { module: this.onnxModule };
		this.commandManager.clear(), this.eventManager = null, this.onnxModule = null, this.modelFieldDefaults = null, this.robotThrough.restore(), this.releaseModel(), this.bodies = null, this.lights = [], this.mujocoRoot = null, this.dynamicBodyIds = null, this.injectViewerBodies(e);
		try {
			await this.buildScene(this.sceneXml.file);
		} catch (e) {
			throw this.loadingScene = null, this.releaseModel(), await a.module?.dispose(), Kd(e) ? new Gd() : e;
		}
		this.mjModel && (this.modelFieldDefaults = new xl(this.mjModel)), this.drawRobotUnderSkin(), await this.loadPolicyConfig(this.currentPolicy, a), n !== null && await this.setSelectedMotion(n);
		for (let [e, t] of Object.entries(r)) this.commandManager.setValue(e, t);
		for (let { id: e, enabled: t } of i) this.debugVizSet.set(e, t);
		t && (this.running = !0, this.startLoop());
	}
	get isRunning() {
		return this.running;
	}
	getCameraView() {
		let e = A(this.camera.position.clone().sub(this.controls.target)), t = A(this.controls.target.clone());
		return {
			lookat: [
				t.x,
				t.y,
				t.z
			],
			...xa(e),
			fovy: this.camera.fov
		};
	}
	get isCameraTracking() {
		return this.cameraTracking;
	}
	setCameraTracking(e) {
		if (e && !this.cameraTracking) {
			let e = this.cameraState.trackBodyId;
			if (e !== null && this.mjData) {
				let t = j(this.mjData.xpos.slice(e * 3, e * 3 + 3));
				this.camera.position.add(t.clone().sub(this.controls.target)), this.controls.target.copy(t), this.controls.update();
			}
			this.cameraState.prevBodyPos = null;
		}
		this.cameraTracking = e;
	}
	setCameraView(e) {
		let t = this.getCameraView(), n = e.lookat ?? t.lookat, r = e.distance ?? t.distance, i = e.elevation ?? t.elevation, a = e.azimuth ?? t.azimuth;
		this.camera.fov = e.fovy ?? t.fovy, this.camera.updateProjectionMatrix(), this.camera.position.copy(ba(n, r, i, a)), this.controls.target.copy(j(n)), this.controls.update();
	}
	showPreview(e) {
		this.preview.show(e, this.mjModel ? Ye(this.mjModel) : 1);
	}
	hidePreview() {
		this.preview.hide();
	}
	previewHit(e, t) {
		return this.preview.hit(e, t);
	}
	onPreviewChange(e) {
		return this.preview.onChange(e);
	}
	pickSurface(e, t) {
		if (!this.mjModel || !this.mjData) return null;
		let n = this.renderer.domElement.getBoundingClientRect();
		return this.picker.pick(this.mjModel, this.mjData, this.camera, n, e, t);
	}
	frameCamera() {
		if (!this.mujocoRoot) return;
		let e = new b();
		if (Nd(e, this.mujocoRoot), e.isEmpty()) return;
		let t = e.getCenter(new w()), n = e.getSize(new w()).length(), r = this.camera.fov * Math.PI / 180, i = n / (2 * Math.tan(r / 2)), a = this.getCameraView(), o = A(t);
		this.setCameraView({
			lookat: [
				o.x,
				o.y,
				o.z
			],
			distance: i > 0 ? i : a.distance
		});
	}
	async stop() {
		this.running = !1;
		let e = this.loopPromise;
		e && await e, this.loopPromise = null;
	}
	async mainLoop() {
		try {
			await this.runLoop();
		} catch {
			this.running = !1;
		} finally {
			this.loopPromise = null;
		}
	}
	async runLoop() {
		let e = 0, t = performance.now();
		for (; this.running;) {
			let n = performance.now();
			e += n - t, t = n;
			let r = this.timestep * 1e3;
			!this.mjModel || !this.mjData ? e = 0 : e >= r && (e = await this.controlStep.spend(e, r, n + Bd)), e < r ? await new Promise((t) => setTimeout(t, r - e)) : await Js();
		}
	}
	async beginControlStep() {
		if (this.resetRequested && await this.applyRequestedReset(), !this.policyRunner || !this.policyStateBuilder) return;
		await this.commandManager.settled();
		let e = this.policyStateBuilder.build(), t = await this.policyRunner.collectObservationsByKey(e), n = await this.runOnnxInference(t);
		await this.processActions(n);
	}
	async endControlStep(e) {
		if (!this.mjModel || !this.mjData) return;
		let t = this.timestep * this.decimation;
		this.episodeLength += 1;
		let n = e, r = this.terminationManager, i;
		if (!n && r && this.policyStateBuilder) {
			let e = this.policyStateBuilder.build(), t = await r.evaluate(e);
			n = t.done, i = t.frozen[0];
		}
		if (i !== void 0 && (this.resetRequested = this.resetRequested || n, n = !1, this.freezeOnTerm(i)), n) {
			try {
				await this.resetSimulationState({ forward: !1 });
			} catch {}
			r?.reset();
		}
		this.mujoco.mj_forward(this.mjModel, this.mjData), this.updateCachedState(), this.commandManager.update(t, n), this.debugVizSet.update();
		try {
			await this.eventManager?.tick(t, this.eventContext());
		} catch {}
		await this.applyPendingTriggers(), this.terminationManager?.holding && this.notifyMdp();
	}
	freezeOnTerm(e) {
		this.running = !1, this.interaction.cancel(), this.frozenSince = Date.now(), this.frozenBy = {
			term: e,
			at: this.episodeTime(),
			resumesAt: null
		}, this.onTermActivity({
			kind: "termination",
			name: e,
			what: "frozen",
			time: this.episodeTime()
		}), this.timeFreeze(this.termOverrides.termination(e).onFire);
	}
	timeFreeze(e) {
		if (!this.frozenBy) return;
		let t = uc(e);
		this.frozenBy = {
			...this.frozenBy,
			resumesAt: t === null ? null : this.frozenSince + t * 1e3
		}, this.onFreeze?.(this.frozenBy.resumesAt);
	}
	async loadPolicyConfig(e, t) {
		let n = this.onnxModule;
		if (this.pendingTriggers = [], this.currentPolicy = e, this.sceneHasPolicy = e !== null, this.policyPlugins = e?.plugins ?? {}, this.policyRunner = null, this.policyStateBuilder = null, this.actionManager = null, this.onnxModule = null, this.onnxInputDict = null, this.onnxInferencing = !1, this.onnxTimeStep = 0, this.lastInferenceError = null, this.terminationManager = null, this.eventManager = null, this.commandManager.clear(), await n?.dispose(), t || await this.policyGraphs.clear(), this.jointBias.clear(), this.clipActions = null, this.raycastSensors = {}, this.contactSensors = new Hu(), this.cameraSensors = new mu(), this.cameraFeeds.clear(), this.debugVizSet.clear(), (this.modelFieldDefaults?.restore() ?? !1) && this.mjModel && this.mjData && this.mujoco.mj_setConst(this.mjModel, this.mjData), this.termRng = new Dd(this.termSeed), !e) this.initialQpos = null, this.initialQvel = null, await this.resetSimulationState();
		else if (this.mjModel && this.mjData) {
			this.injectedWithoutPolicy;
			try {
				let n = e.config, r = Ud(n), i = new La();
				Ga(n, i, r);
				let a = Ro(n);
				if (t || await this.policyGraphs.load((e.graphs ?? []).filter((e) => !a.has(e.name))), n.events && n.events.length > 0) {
					this.eventManager = new pu(n.events, {
						...this.scenePlugins.events,
						...this.policyPlugins.events
					}, {
						sessions: this.policyGraphs,
						rng: this.termRng,
						readSlot: this.readOnnxSlot
					}, {
						now: () => this.episodeTime(),
						onActivity: this.onTermActivity
					});
					for (let [e, t] of this.termOverrides.eventEntries()) this.eventManager.setOverride(e, t);
					await this.eventManager.startup(this.eventContext()), this.mujoco.mj_forward(this.mjModel, this.mjData);
				}
				if (this.jointBias = Hd(n), this.clipActions = oo(n.clip_actions), this.raycastSensors = r.raycast, this.contactSensors = new Hu(r.contact, i), this.cameraSensors = new mu(r.camera, (e) => this.renderSensorView(e)), this.cameraSensors.size > 0 && this.bodies) {
					let e = this.cameraSensors.geomGroups();
					Zt(this.mujoco, this.mjModel, { bodies: this.bodies }, e), this.cameraFeeds.load(this.cameraSensors.feeds(this.mjModel), this.mjModel, this.mujocoRoot ?? this.scene);
				}
				if (this.debugVizSet.load(n.debug_vis, this.mujoco, this.mujocoRoot ?? this.scene), Array.isArray(n.motions)) {
					let t = new Map(e.motions.map((e) => [e.name, e.data]));
					n.motions = n.motions.map((e) => ({
						...e,
						data: t.get(e.name)
					}));
				}
				if (n.commands?.motion && Array.isArray(n.motions) && (n.commands.motion = {
					...n.commands.motion,
					motions: n.motions
				}), this.initialQpos = Array.isArray(n.initial_qpos) ? n.initial_qpos : null, this.initialQvel = Array.isArray(n.initial_qvel) ? n.initial_qvel : null, await this.resetSimulationState(), n.commands && typeof n.commands == "object") {
					this.initializeCommandsFromConfig(n.commands, {
						mujoco: this.mujoco,
						mjModel: this.mjModel,
						mjData: this.mjData,
						scene: this.scene,
						bodies: this.bodies,
						mujocoRoot: this.mujocoRoot,
						requestReset: () => this.resetSimulation(),
						rng: this.termRng,
						onnxSessions: this.policyGraphs,
						readOnnxSlot: this.readOnnxSlot,
						maxInflatedBytes: this.archive?.maxInflatedBytes
					});
					let e = this.commandManager.getTerm("motion");
					Wd(e) && await e.setSelectedMotion(n.motions?.find((e) => e.default)?.name ?? n.motions?.[0]?.name ?? null), this.mujoco.mj_forward(this.mjModel, this.mjData), this.updateCachedState();
				}
				if (!n.policy_num_actions && (!n.policy_joint_names || n.policy_joint_names.length === 0)) throw Error("Policy config missing policy_joint_names.");
				let o = new Ic(n, {
					policyModules: {
						tracking: Gc,
						locomotion: qc
					},
					observations: { ...this.policyPlugins.observations },
					motions: e.motions,
					onnxSessions: this.policyGraphs,
					readOnnxSlot: this.readOnnxSlot,
					budget: i
				});
				await o.init({
					mujoco: this.mujoco,
					mjModel: this.mjModel,
					mjData: this.mjData,
					scene: this.scene,
					commandManager: this.commandManager
				}), await o.preloadAll(), this.policyRunner = o, this.policyStateBuilder = new Hc(this.mujoco, this.mjModel, this.mjData, o.getPolicyJointNames());
				let s = this.policyStateBuilder.build();
				this.policyRunner.reset(s);
				let c = this.buildActuators(n, e.graphs ?? []), l = this.buildActionManager(n, o, this.policyStateBuilder, i, c);
				if (await l?.reset(), this.actionManager = l, await this.commandManager.resetTerms(), this.mujoco.mj_forward(this.mjModel, this.mjData), this.updateCachedState(), n.terminations && Object.keys(n.terminations).length > 0) {
					this.terminationManager = new yc(n.terminations, { ...this.policyPlugins.terminations }, o, {
						onnxSessions: this.policyGraphs,
						readOnnxSlot: this.readOnnxSlot,
						episodeLength: () => this.episodeLength,
						stepDt: this.timestep * this.decimation,
						onActivity: this.onTermActivity
					});
					for (let [e, t] of this.termOverrides.terminationEntries()) this.terminationManager.setOverride(e, t);
				}
				let u = t?.module ?? new Vc(e.onnx, {
					in_keys: n.in_keys,
					out_keys: n.out_keys
				});
				u !== t?.module && await u.init(), this.onnxModule = u, this.onnxInputDict = u.initInput();
			} catch (e) {
				throw await t?.module?.dispose(), this.policyRunner = null, this.policyStateBuilder = null, this.actionManager = null, this.onnxModule = null, this.onnxInputDict = null, this.terminationManager = null, this.eventManager = null, this.currentPolicy = null, this.sceneHasPolicy = !1, e;
			}
		}
	}
	buildActuators(e, t) {
		let n = Object.entries(e.actuators ?? {});
		if (n.length === 0 || !this.mjModel || !this.mjData) return null;
		let r = new Map(t.map((e) => [e.name, e.data]));
		return new fo(n.map(([e, t]) => {
			let n = r.get(t.onnx);
			if (!n) throw Error(`Actuator "${e}": its graph ${t.onnx} did not load.`);
			let i = new Hc(this.mujoco, this.mjModel, this.mjData, t.joints).getControlMapping();
			if (!i) throw Error(`Actuator "${e}": a joint of ${t.joints.join(", ")} has no actuator to drive.`);
			return {
				name: e,
				graph: jo.fromOnnx(n, t.joints.length, e),
				...i
			};
		}));
	}
	buildActionManager(e, t, n, r, i = null) {
		let a = t.getPolicyJointNames(), o = this.targetActuatorTest(), s = (n, s, c, l, u) => {
			let d = c.qposAdr.length, f = c.jointNames ?? c.actionIndices.map((e) => a[e]), p = this.normalizeControlArray(l.scale, d, 1, f), m = this.normalizeControlArray(l.offset, d, 0, f), h = new Float32Array(d), g = new Float32Array(d);
			if (!c.jointNames) {
				let n = u ? t.getDefaultJointPos() : new Float32Array(a.length), r = Array.isArray(e.encoder_bias) ? Float32Array.from(e.encoder_bias) : new Float32Array(a.length);
				for (let e = 0; e < d; e++) h[e] = n[c.actionIndices[e]], g[e] = r[c.actionIndices[e]] ?? 0;
			}
			let _ = this.normalizeControlArray(l.stiffness, d, 0, f), v = this.normalizeControlArray(l.damping, d, 0, f), y = l.saturation_effort !== void 0 && l.velocity_limit !== void 0 ? {
				saturationEffort: this.normalizeControlArray(l.saturation_effort, d, Infinity, f),
				velocityLimit: this.normalizeControlArray(l.velocity_limit, d, Infinity, f)
			} : {}, { clipLo: b, clipHi: x } = ao(l.clip, f, d), S = uo(s), C = i ? c.qposAdr.map((e) => i.targetOf(e, S)) : void 0, ee = c.ctrlAdr.map(o);
			ee.some(Boolean), ee.some((e) => !e);
			let te = s === "joint_velocity" ? v : _;
			return ee.some((e, t) => !e && !C?.[t]) && s !== "torque" && te.every((e) => e === 0), {
				controlType: s,
				ctrlAdr: c.ctrlAdr,
				qposAdr: c.qposAdr,
				qvelAdr: c.qvelAdr,
				actionIndices: c.actionIndices,
				actionScale: p,
				actionOffset: m,
				defaultJointPos: h,
				encoderBias: g,
				positionActuator: ee,
				kp: _,
				kd: v,
				...y,
				muscleMode: "sigmoid",
				muscleCtrlLo: Fd,
				muscleCtrlHi: Fd,
				clipLo: b,
				clipHi: x,
				processed: new Float32Array(d),
				active: !1,
				...Ya(l, f, n, this.termRng, r),
				...C ? { actuatorTargets: C } : {}
			};
		}, c = e.actions;
		if (!c || Object.keys(c).length === 0) {
			let t = e.control_type ?? "joint_position";
			if (t !== "joint_position" && t !== "torque") return null;
			let r = n.getControlMapping();
			return r ? new lo([{
				name: "legacy",
				term: s("legacy", t, {
					...r,
					actionIndices: Array.from({ length: r.qposAdr.length }, (e, t) => t)
				}, {
					type: t,
					scale: e.action_scale,
					stiffness: e.stiffness,
					damping: e.damping
				}, !0)
			}], i) : null;
		}
		let l = [];
		for (let [e, t] of Object.entries(c)) {
			let r = t.type ?? "joint_position";
			if (!Id.has(r)) continue;
			let i = t.actuator_names ?? [".*"];
			if (r === "muscle_activation") {
				let a = n.getCtrlMappingByActuatorNames(i);
				if (!a) continue;
				let o = a.ctrlAdr.length, s = this.normalizeControlArray(t.scale, o, 1), c = this.normalizeControlArray(t.offset, o, 0), u = Ld(t), d = this.mjModel?.actuator_ctrlrange, f = new Float32Array(o), p = new Float32Array(o);
				for (let e = 0; e < o; e++) {
					let t = a.ctrlAdr[e];
					f[e] = d?.[2 * t] ?? -1, p[e] = d?.[2 * t + 1] ?? 1;
				}
				l.push({
					name: e,
					term: {
						controlType: r,
						ctrlAdr: a.ctrlAdr,
						qposAdr: [],
						qvelAdr: [],
						actionIndices: a.actionIndices,
						actionScale: s,
						actionOffset: c,
						defaultJointPos: new Float32Array(o),
						encoderBias: new Float32Array(o),
						positionActuator: Array(o).fill(!1),
						kp: new Float32Array(o),
						kd: new Float32Array(o),
						muscleMode: u,
						muscleCtrlLo: f,
						muscleCtrlHi: p,
						...ao(t.clip, a.ctrlAdr.map((e, t) => i[t] ?? ""), o),
						processed: new Float32Array(o),
						active: !1,
						rampFrom: null,
						holdS: null,
						holding: !1,
						delays: []
					}
				});
				continue;
			}
			let o = i.length === 1 && i[0] === ".*", c;
			if (r === "joint_position_command") {
				c = n.getModelControlMappingFor(i);
				let e = String(t.command_name), r = this.commandManager.getCommand(e).length;
				if (c && r !== c.qposAdr.length) continue;
			} else if (o) {
				let e = n.getControlMapping();
				if (!e) continue;
				c = {
					...e,
					actionIndices: Array.from({ length: e.qposAdr.length }, (e, t) => t)
				};
			} else c = n.getControlMappingFor(i, a);
			if (!c) continue;
			let u = r === "joint_velocity" ? !1 : r === "joint_position_reference" ? !0 : t.use_default_offset === void 0 ? r === "joint_position" : t.use_default_offset, d = s(e, r, c, t, u);
			(r === "joint_position_reference" || r === "joint_position_command") && (d.commandName = String(t.command_name ?? "motion"));
			let f = t.process ? this.buildTracedProcess(e, t) : null;
			(!t.process || f) && l.push({
				name: e,
				term: d,
				traced: f
			});
		}
		return l.length === 0 ? null : new lo(l, i);
	}
	targetActuatorTest() {
		let e = {
			affine: this.mujoco.mjtBias?.mjBIAS_AFFINE?.value ?? 1,
			dcMotor: this.mujoco.mjtBias?.mjBIAS_DCMOTOR?.value ?? 3
		};
		return (t) => this.mjModel ? Ja(this.mjModel, t, e) : !1;
	}
	buildTracedProcess(e, t) {
		let n = t.process, r = t.reset ?? null, i = this.policyGraphs.get(n.onnx), a = r ? this.policyGraphs.get(r.onnx) : null;
		return !i || r && !a ? null : new Rs(e, n, r, {
			process: i,
			reset: a,
			rng: this.termRng,
			readSlot: this.readOnnxSlot
		});
	}
	normalizeControlArray(e, t, n, r) {
		let i = new Float32Array(t);
		if (i.fill(n), typeof e == "number") return i.fill(e), i;
		if (Array.isArray(e)) {
			for (let r = 0; r < t; r++) i[r] = typeof e[r] == "number" ? e[r] : n;
			return i;
		}
		if (typeof e == "object" && e && r) {
			for (let [n, a] of Object.entries(e)) {
				let e = r.indexOf(n);
				e >= 0 && e < t && (i[e] = a);
			}
			return i;
		}
		return i;
	}
	async resetSimulationState({ forward: e = !0 } = {}) {
		if (this.mjModel && this.mjData) {
			if (this.mjModel.nkey > 0 ? this.mujoco.mj_resetDataKeyframe(this.mjModel, this.mjData, 0) : this.mujoco.mj_resetData(this.mjModel, this.mjData), this.initialQpos) {
				let e = this.mjData.qpos;
				for (let t = 0; t < Math.min(this.initialQpos.length, this.mjModel.nq); t++) e[t] = this.initialQpos[t];
			}
			if (this.initialQvel) {
				let e = this.mjData.qvel;
				for (let t = 0; t < Math.min(this.initialQvel.length, this.mjModel.nv); t++) e[t] = this.initialQvel[t];
			}
			this.modelHasHands && this.handMocap.park(this.mjData), this.interaction.onReset(), this.contactSensors.reset(), this.actionManager?.resetActuators(), this.onnxModule && (this.onnxInputDict = this.onnxModule.initInput()), this.onnxTimeStep = 0, this.episodeLength = 0, this.episodeCount += 1, this.frozenBy = null, this.resetRequested = !1, this.notifyMdp(), this.controlStep.restart(), this.lastSimState.bodies.clear(), await Bs({
				events: this.eventManager,
				policy: this.policyRunner,
				actions: this.actionManager,
				commands: this.commandManager,
				context: this.eventContext(),
				buildState: () => this.policyStateBuilder?.build()
			}), e && this.mjModel && this.mjData && (this.mujoco.mj_forward(this.mjModel, this.mjData), this.updateCachedState());
		}
	}
	executeSimulationSteps(e, t) {
		return !this.mjModel || !this.mjData ? !1 : (e === 0 && (this.interaction.preStep(), this.modelHasHands && this.handMocap.update(this.mjModel, this.mjData)), co(this.mujoco, this.mjModel, this.mjData, this.actionManager?.terms ?? [], this.decimation, void 0, this.contactSensors.size > 0 ? () => this.advanceContactSensors() : void 0, e, t, this.actionManager?.actuators ?? null));
	}
	async processActions(e) {
		let t = this.actionManager;
		if (t) {
			this.refreshActionCommands(t);
			try {
				await t.process(this.policyRunner?.getLastActions() ?? Pd, {
					episodeLength: this.episodeLength,
					stepDt: this.timestep * this.decimation
				}, { fresh: e });
			} catch {}
		}
	}
	refreshActionCommands(e) {
		for (let t of e.terms) {
			if (t.commandName === void 0) continue;
			let e = this.commandManager.getTerm(t.commandName);
			t.controlType === "joint_position_command" ? t.commandValue = e?.getCommand() ?? null : t.referenceJointPos = e?.getStateField?.("tracked_joint_pos") ?? null;
		}
	}
	advanceContactSensors() {
		if (!this.mjModel || !this.mjData) return;
		let e = this.mjModel;
		this.contactSensors.advance(e, this.mjData, (t) => Sd(e, t));
	}
	async runOnnxInference(e) {
		let t = this.onnxModule;
		if (!t || !this.policyRunner || this.onnxInferencing) return !1;
		this.onnxInferencing = !0;
		try {
			this.onnxInputDict ||= t.initInput();
			let { Tensor: n } = rs(), r = { ...this.onnxInputDict };
			t.inKeys.includes("time_step") && (r.time_step = new n("float32", new Float32Array([this.onnxTimeStep]), [1, 1]));
			for (let [i, a] of Object.entries(e)) r[i] = new n("float32", a, t.inputDims(i, a.length));
			for (let e of t.inKeys) if (!r[e]) return !1;
			let [i, a] = await t.runInference(r);
			if (this.onnxModule !== t) return !1;
			Object.keys(a).length > 0 && (this.onnxInputDict = {
				...this.onnxInputDict,
				...a
			}), t.inKeys.includes("time_step") && (this.onnxTimeStep += 1);
			let o = t.outKeys[0], s = i.action ?? (o ? i[o] : null) ?? i.policy ?? null;
			if (!s) return !1;
			let c = s.data, l = ArrayBuffer.isView(c) ? new Float32Array(c) : Float32Array.from(c), u = this.policyRunner?.getNumActions() ?? 0;
			return this.actionManager && l.length !== u ? !1 : (so(l, this.clipActions), this.policyRunner.setLastActions(l), this.lastInferenceError = null, !0);
		} catch (e) {
			let t = String(e);
			return t !== this.lastInferenceError && (this.lastInferenceError = t), !1;
		} finally {
			this.onnxInferencing = !1;
		}
	}
	updateCachedState() {
		if (!this.mjModel || !this.mjData || !this.bodies) return;
		let e = this.dynamicBodyIds;
		for (let t = 0; t < this.mjModel.nbody; t++) if ((!e || e.has(t)) && this.bodies[t]) {
			this.lastSimState.bodies.has(t) || this.lastSimState.bodies.set(t, {
				position: new w(),
				quaternion: new y()
			});
			let e = this.lastSimState.bodies.get(t);
			tn(this.mjData.xpos, t, e.position), nn(this.mjData.xquat, t, e.quaternion);
		}
		Ft(this.mjData, this.lastSimState.tendons);
	}
	applyViewerConfig(e) {
		this.cameraState = Sa(e, this.camera, this.controls, this.mjModel, this.mjData, this.injectedBodyIds);
	}
	collectInjectedBodyIds() {
		let e = new Set(this.handMocap.bodyIds());
		if (this.mjModel && this.grabInjected) {
			let t = this.mujoco.mj_name2id(this.mjModel, this.mujoco.mjtObj.mjOBJ_BODY.value, Yr);
			t > 0 && e.add(t);
		}
		return e;
	}
	computeDynamicBodyIds(e) {
		let t = /* @__PURE__ */ new Set();
		for (let n = 1; n < e.nbody; n++) {
			let r = n;
			for (; r > 0;) {
				if (e.body_jntnum[r] > 0) {
					t.add(n);
					break;
				}
				r = e.body_parentid[r];
			}
		}
		return t;
	}
	resizeHandBoneMeshes() {
		if (this.mjModel && this.bodies) for (let e of this.handMocap.bodyIds()) {
			let t = this.bodies[e]?.children[0], n = t?.userData.geomId;
			if (!t || n === void 0) continue;
			let r = this.mjModel.geom_size[n * 3 + 1];
			Math.abs(r - (t.userData.drawnHalf ?? 0)) < 5e-4 || (t.userData.drawnHalf = r, t.geometry.dispose(), t.geometry = new d(this.mjModel.geom_size[n * 3], r * 2, 20, 20));
		}
	}
	renderSensorView(e) {
		if (!this.mjModel || !this.mjData || !this.bodies) return null;
		for (let [e, t] of Object.entries(this.bodies)) tn(this.mjData.xpos, Number(e), t.position), nn(this.mjData.xquat, Number(e), t.quaternion);
		De(this.mujoco, this.mjData, this.lights), this.sensorCameraRenderer ??= new cn(this.renderer, this.scene, (e, t) => this.robotThrough.asOwn(() => this.sceneGraphics ? this.sceneGraphics.asSensor(e, t) : t()));
		let t = this.sensorCameraRenderer.render(e, this.mjModel, this.mjData, this.lights);
		return this.cameraFeeds.update(e.cameraId, t, e.width, e.height), t;
	}
	syncStaticBodiesFromData() {
		if (!this.mjModel || !this.mjData || !this.bodies) return;
		let e = this.dynamicBodyIds;
		for (let t = 0; t < this.mjModel.nbody; t++) {
			if (e?.has(t)) continue;
			let n = this.bodies[t];
			n && (tn(this.mjData.xpos, t, n.position), nn(this.mjData.xquat, t, n.quaternion));
		}
	}
	async captureThumbnail(e = {}) {
		let { maxDim: t = 1280, quality: n = .85 } = e, r = this.renderer.domElement;
		this.renderer.render(this.scene, this.camera);
		let i = r.width, a = r.height;
		if (!i || !a) throw Error("mjswan: canvas has zero size; nothing to capture.");
		let o = Math.min(1, t / Math.max(i, a)), s = Math.max(1, Math.round(i * o)), c = Math.max(1, Math.round(a * o)), l = document.createElement("canvas");
		l.width = s, l.height = c;
		let u = l.getContext("2d");
		if (!u) throw Error("mjswan: failed to get a 2D context for thumbnail capture.");
		return u.drawImage(r, 0, 0, s, c), await new Promise((e, t) => {
			l.toBlob((n) => n ? e(n) : t(/* @__PURE__ */ Error("mjswan: toBlob returned null.")), "image/jpeg", n);
		});
	}
	async dispose() {
		this.disposed = !0, this.mdpNotify !== null && clearTimeout(this.mdpNotify), navigator.xr?.removeEventListener("devicechange", this.onXrDeviceChange), this.xrSession?.end().catch(() => {}), await this.stop(), this.policyRunner = null, this.policyStateBuilder = null;
		let e = this.onnxModule;
		this.onnxModule = null, await e?.dispose(), this.onnxInputDict = null, this.onnxInferencing = !1, await this.policyGraphs.clear(), this.modelFieldDefaults = null, this.splatMesh &&= (jd.disposeSplat(this.splatMesh, this.scene), null), this.colliderMesh &&= (Md.disposeCollider(this.colliderMesh, this.scene), null), this.disposeSkin(), this.interaction.dispose(), this.preview.dispose(), this.picker.dispose(), this.releaseModel(), window.removeEventListener("resize", this.onWindowResize), this.resizeObserver?.disconnect(), this.resizeObserver = null, this.renderer.xr.removeEventListener("sessionstart", this.onXrSessionStart), this.renderer.xr.removeEventListener("sessionend", this.onXrSessionEnd), this.controls.dispose(), this.renderer.setAnimationLoop(null), this.sensorCameraRenderer?.dispose(), this.sensorCameraRenderer = null, this.sceneGraphics?.dispose(), this.sceneGraphics = null, this.cameraFeeds.clear(), this.renderer.dispose(), this.renderer.domElement.parentElement && this.renderer.domElement.parentElement.removeChild(this.renderer.domElement), this.bodies = null, this.lights = [], this.mujocoRoot = null, this.dynamicBodyIds = null, this.lastSimState.bodies.clear(), this.debugVizSet.clear(), this.commandManager.dispose();
	}
	disposeThreeJSResources() {
		if (this.scene) for (this.scene.traverse((e) => {
			"geometry" in e && e.geometry && e.geometry.dispose(), "material" in e && e.material && (Array.isArray(e.material) ? e.material.forEach((e) => this.disposeMaterial(e)) : this.disposeMaterial(e.material));
		}); this.scene.children.length > 0;) this.scene.remove(this.scene.children[0]);
	}
	disposeMaterial(e) {
		let t = e;
		t.map && t.map.dispose(), t.aoMap && t.aoMap.dispose(), t.emissiveMap && t.emissiveMap.dispose(), t.metalnessMap && t.metalnessMap.dispose(), t.normalMap && t.normalMap.dispose(), t.roughnessMap && t.roughnessMap.dispose(), e.dispose();
	}
	getSize() {
		let e = this.container.clientWidth || window.innerWidth, t = this.container.clientHeight || window.innerHeight;
		return {
			width: Math.max(1, e),
			height: Math.max(1, t)
		};
	}
};
//#endregion
//#region src/engine/serial.ts
function Jd() {
	let e = Promise.resolve();
	return (t) => {
		let n = e.then(t);
		return e = n.catch(() => void 0), n;
	};
}
//#endregion
//#region src/core/mdp/freezeTimer.ts
var Yd = class {
	constructor(e, t = Date.now) {
		this.end = e, this.now = t, this.handle = null;
	}
	set(e) {
		this.cancel(), e !== null && (this.handle = setTimeout(() => {
			this.handle = null, this.end();
		}, Math.max(0, e - this.now())));
	}
	cancel() {
		this.handle !== null && clearTimeout(this.handle), this.handle = null;
	}
};
//#endregion
//#region src/engine/createEngine.ts
function Xd(e) {
	let t = e.config, n = {
		id: e.id,
		group: e.groupName,
		type: t.type,
		label: t.label
	};
	return t.type === "slider" ? {
		...n,
		min: t.min,
		max: t.max,
		step: t.step,
		enabledWhen: t.enabled_when,
		adjustableRange: t.adjustable_range
	} : t.type === "button" ? {
		...n,
		icon: t.icon
	} : n;
}
async function Zd(e) {
	let t = Object.entries(e ?? {});
	return Promise.all(t.map(async ([e, t]) => ({
		name: e,
		data: await Pc(t)
	})));
}
async function Qd(e) {
	return {
		config: e.config,
		onnx: await Pc(e.onnx),
		graphs: await Zd(e.graphs),
		motions: (e.motions ?? []).map((e) => ({
			name: e.name,
			data: e.data,
			default: e.default
		})),
		plugins: e.plugins
	};
}
async function $d(e) {
	return {
		data: await Pc(e.data),
		collider: e.collider ? await Pc(e.collider) : null,
		transform: e.transform
	};
}
async function ef(e) {
	return {
		data: await Pc(e.data),
		config: e.config
	};
}
function tf(e) {
	return e instanceof Error ? e : Error(String(e));
}
var nf = class {
	constructor(e) {
		this.phase = "paused", this.loading = !1, this.loadingMessage = null, this.loads = 0, this.error = null, this.serial = Jd(), this.freezeTimer = new Yd(() => {
			this.frozenBy() !== null && this.reset();
		}), this.disposed = !1, this.listeners = /* @__PURE__ */ new Set(), this.onCommandEvent = () => this.refresh(), this.runtime = e, this.state = this.buildState(), this.runtime.commands.addEventListener(this.onCommandEvent), this.runtime.onXrChange = () => this.refresh(), this.runtime.onMdpChange = () => this.refresh(), this.runtime.onFreeze = (e) => {
			this.phase = "paused", this.freezeTimer.set(e), this.refresh();
		}, this.camera = {
			set: (e) => {
				this.runtime.setCameraView(e), this.refresh();
			},
			get: () => this.runtime.getCameraView(),
			frame: () => this.runtime.frameCamera(),
			setTracking: (e) => {
				this.runtime.setCameraTracking(e), this.refresh();
			}
		}, this.graphics = {
			set: (e) => {
				this.runtime.setGraphics(e), this.refresh();
			},
			reset: () => {
				this.runtime.resetGraphics(), this.refresh();
			}
		}, this.commands = {
			set: (e, t) => this.runtime.commands.setValue(e, t),
			trigger: (e) => this.runtime.commands.triggerButton(e)
		}, this.debugVis = {
			setEnabled: (e) => {
				this.runtime.debugViz.setShown(e), this.refresh();
			},
			set: (e, t) => {
				this.runtime.debugViz.set(e, t), this.refresh();
			}
		}, this.cameraFeeds = {
			attach: (e, t) => this.runtime.cameraFeeds.attach(e, t),
			setFrustum: (e, t) => {
				this.runtime.cameraFeeds.setFrustum(e, t), this.refresh();
			}
		}, this.events = {
			fire: (e) => {
				this.runtime.fireEvent(e);
			},
			setArmed: (e, t) => {
				this.runtime.setEventArmed(e, t), this.refresh();
			}
		}, this.mdp = {
			terminations: { set: (e, t) => {
				let n = t.onFire === void 0 ? null : sc(t.onFire), r = n !== null && !lc(n) && this.frozenBy() === e;
				this.runtime.setTerminationOverride(e, t), r ? this.play() : this.refresh();
			} },
			events: {
				set: (e, t) => {
					this.runtime.setEventOverride(e, t), this.refresh();
				},
				trigger: (e) => {
					this.runtime.triggerEvent(e);
				}
			},
			clear: () => {
				let e = this.frozenBy() !== null;
				this.runtime.clearTermOverrides(), e ? this.play() : this.refresh();
			}
		}, this.interaction = {
			setMode: (e) => {
				this.runtime.setInteractionMode(e), this.refresh();
			},
			getMode: () => this.runtime.getInteractionMode(),
			setParam: (e, t, n) => {
				this.runtime.setInteractionParam(e, t, n), this.refresh();
			},
			getParams: (e) => this.runtime.getInteractionParams(e),
			cancel: () => this.runtime.cancelInteraction()
		}, this.xr = {
			enter: (e) => this.enterXr(e),
			exit: () => this.runtime.exitXr(),
			setHandTracking: (e) => this.runtime.setHandTracking(e)
		}, this.preview = {
			show: (e) => this.runtime.showPreview(e),
			hide: () => this.runtime.hidePreview(),
			hit: (e, t) => !this.disposed && this.runtime.previewHit(e, t),
			onChange: (e) => this.runtime.onPreviewChange(e)
		};
	}
	pick(e, t) {
		return this.disposed ? null : this.runtime.pickSurface(e, t);
	}
	buildState() {
		let e = this.runtime.commands;
		return {
			phase: this.phase,
			loading: this.loading,
			loadingMessage: this.loadingMessage,
			error: this.error,
			commands: e.getCommands().map(Xd),
			commandValues: e.getValues(),
			debugVis: this.runtime.debugViz.entries(),
			debugVisEnabled: this.runtime.debugViz.isShown(),
			cameraFeeds: this.runtime.cameraFeeds.list(),
			camera: {
				tracking: this.runtime.isCameraTracking,
				fovy: this.runtime.getCameraView().fovy
			},
			graphics: this.runtime.getGraphics(),
			graphicsAvailable: this.runtime.getGraphicsAvailable(),
			events: this.runtime.eventControls(),
			mdp: this.runtime.mdpReport(),
			interactions: this.runtime.interactionModes().map((e) => ({
				...e,
				params: gr.find((t) => t.id === e.id)?.params ?? []
			})),
			interactionMode: this.runtime.getInteractionMode(),
			interactionParams: hr.reduce((e, t) => ({
				...e,
				[t]: this.runtime.getInteractionParams(t)
			}), {}),
			xrSessions: this.runtime.xrSessions(),
			handTracking: this.runtime.handTrackingReport(),
			termSeed: this.runtime.seed
		};
	}
	beginLoad(e) {
		this.loads += 1, this.loading = !0, this.loadingMessage = e, this.refresh();
	}
	endLoad() {
		--this.loads, this.loads === 0 && (this.loading = !1, this.loadingMessage = null), this.refresh();
	}
	exclusive(e, t) {
		return this.serial(() => this.disposed ? Promise.resolve(t) : e());
	}
	refresh() {
		if (!this.disposed) {
			this.state = this.buildState();
			for (let e of this.listeners) try {
				e(this.state);
			} catch {}
		}
	}
	async loadScene(e) {
		this.error = null, this.beginLoad("Loading scene…");
		try {
			let t = {
				model: await Pc(e.model),
				modelFormat: e.modelFormat,
				policy: e.policy ? await Qd(e.policy) : null,
				splat: e.splat ? await $d(e.splat) : null,
				skin: e.skin ? await ef(e.skin) : null,
				viewer: e.viewer ?? null,
				graphics: e.graphics ?? null,
				terrainData: e.terrainData ?? null,
				controlDt: e.controlDt ?? null,
				plugins: e.plugins,
				termDefaults: e.termDefaults ?? null
			};
			await this.exclusive(() => this.runtime.loadEnvironment(t), void 0), this.phase = this.runtime.isRunning ? "running" : "paused";
		} catch (e) {
			throw this.error = tf(e), e;
		} finally {
			this.endLoad();
		}
	}
	async enterXr(e) {
		if (this.disposed) return;
		let t = await this.runtime.requestXr(e);
		if (!t) return;
		let n = !1;
		try {
			await this.serial(() => this.runtime.startXr(t, (e) => {
				n = !0, this.beginLoad(e ? "Adding tracked hands…" : "Removing tracked hands…");
			}));
		} catch (e) {
			throw n && (this.error = tf(e)), e;
		} finally {
			n && (this.phase = this.runtime.isRunning ? "running" : "paused", this.endLoad());
		}
	}
	async setPolicy(e) {
		try {
			let t = e ? await Qd(e) : null;
			await this.exclusive(() => this.runtime.loadPolicyConfig(t), void 0);
		} catch (e) {
			throw this.error = tf(e), e;
		} finally {
			this.refresh();
		}
	}
	async setSplat(e) {
		await this.runtime.setSplat(e ? await $d(e) : null);
	}
	async setSkin(e) {
		let t = e ? await ef(e) : null;
		await this.exclusive(() => this.runtime.setSkin(t), void 0), this.refresh();
	}
	setMotion(e) {
		return this.exclusive(() => this.runtime.setSelectedMotion(e), !1);
	}
	calibrateSplat(e) {
		this.runtime.calibrateSplat(e);
	}
	play() {
		this.freezeTimer.cancel(), this.runtime.play(), this.phase = "running", this.refresh();
	}
	pause() {
		this.freezeTimer.cancel(), this.runtime.pause(), this.phase = "paused", this.refresh();
	}
	reset() {
		this.frozenBy() !== null && this.play(), this.runtime.resetSimulation();
	}
	frozenBy() {
		return this.runtime.mdpReport().frozenBy?.term ?? null;
	}
	getState() {
		return this.state;
	}
	subscribe(e) {
		return this.listeners.add(e), () => {
			this.listeners.delete(e);
		};
	}
	captureThumbnail(e) {
		return this.runtime.captureThumbnail(e);
	}
	dispose() {
		this.disposed = !0, this.freezeTimer.cancel(), this.runtime.onFreeze = null, this.runtime.onXrChange = null, this.runtime.commands.removeEventListener(this.onCommandEvent), this.listeners.clear(), this.serial(() => this.runtime.dispose());
	}
};
async function rf(e, t = {}) {
	return new nf(new qd(await (t.multithreaded ? await import("./assets/mujoco-CRwNN9s9.js") : await import("./assets/mujoco-BVabzu_m.js")).default(), e, t.termSeed, t.handTracking, t.archive));
}
//#endregion
//#region src/engine/index.ts
globalThis.__mjswanThree = we;
//#endregion
export { Ke as DEFAULT_GRAPHICS, Fe as TONE_MAPPINGS, rf as createEngine, rf as default, zo as policyGraphRefs };
