import { $a as e, $n as t, A as n, Bi as r, Cr as i, Dr as a, Fa as o, Ga as s, Gr as c, Gt as l, H as u, In as d, Mn as f, Pt as p, Q as m, Qn as h, Rn as g, Tr as _, Ua as v, Wa as y, Yn as ee, aa as te, dt as ne, er as re, lt as b, r as ie, wr as ae, yt as x } from "./three.core-BuQsgnDA.js";
import { n as oe } from "./three.module-T74_0wqC.js";
//#region src/core/scene/shaderHook.ts
var S = /* @__PURE__ */ new WeakMap();
function C(e, t, n) {
	let r = S.get(e);
	if (!r) {
		let t = [];
		S.set(e, t), e.onBeforeCompile = (e, n) => {
			for (let r of t) r.hook(e, n);
		}, e.customProgramCacheKey = () => t.map((e) => e.key).join("|"), r = t;
	}
	r.push({
		key: t,
		hook: n
	}), e.needsUpdate = !0;
}
//#endregion
//#region src/core/scene/cubeMap.ts
var w = /* @__PURE__ */ new WeakMap();
function se(e, t, n) {
	let r = { value: t };
	w.set(e, r), C(e, "mjCube", (e) => {
		e.uniforms.mjCube = r, e.uniforms.mjCubeSize = { value: n }, e.vertexShader = e.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 mjCubeSize;\nvarying vec3 vMjCubeDir;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMjCubeDir = vec3(position.x, -position.z, position.y) / mjCubeSize;"), e.fragmentShader = e.fragmentShader.replace("#include <common>", "#include <common>\nuniform samplerCube mjCube;\nvarying vec3 vMjCubeDir;").replace("#include <map_fragment>", "diffuseColor *= textureCube(mjCube, vMjCubeDir);");
	}), e.addEventListener("dispose", () => t.dispose());
}
function T(e) {
	return w.get(e);
}
//#endregion
//#region src/core/scene/geomRgba.ts
function E(e, t) {
	let n = [
		e.geom_rgba[t * 4],
		e.geom_rgba[t * 4 + 1],
		e.geom_rgba[t * 4 + 2],
		e.geom_rgba[t * 4 + 3]
	], r = e.geom_matid[t], i = n[0] === .5 && n[1] === .5 && n[2] === .5 && n[3] === 1;
	return r < 0 || !i ? n : [
		e.mat_rgba[r * 4],
		e.mat_rgba[r * 4 + 1],
		e.mat_rgba[r * 4 + 2],
		e.mat_rgba[r * 4 + 3]
	];
}
//#endregion
//#region src/core/scene/coordinate.ts
function D(e) {
	return new y(e[0], e[2], -e[1]);
}
function O(e) {
	return new y(e.x, -e.z, e.y);
}
//#endregion
//#region src/core/scene/layers.ts
function k(e) {
	return 2 + e;
}
//#endregion
//#region src/core/scene/lights.ts
function A(e) {
	let t = e;
	return (t.vis ?? t.visual)?.headlight;
}
function ce(e) {
	let t = (e, t) => e ? Math.max(e[t * 3], e[t * 3 + 1], e[t * 3 + 2]) : 0, n = 0, r = 0;
	for (let i = 0; i < (e.nlight ?? 0); i++) e.light_active?.[i] && (n += t(e.light_diffuse, i), r += t(e.light_specular, i));
	let i = A(e);
	return i?.active && (n += Math.max(...i.diffuse ?? [
		0,
		0,
		0
	]), r += Math.max(...i.specular ?? [
		0,
		0,
		0
	])), n > 0 ? r / n : 1;
}
function le(e) {
	let t = (e, t) => e ? Math.max(e[t * 3], e[t * 3 + 1], e[t * 3 + 2]) : 0, n = 0;
	for (let r = 0; r < (e.nlight ?? 0); r++) e.light_active?.[r] && (n += t(e.light_diffuse, r) + t(e.light_ambient, r));
	let r = A(e);
	return r?.active && (n += Math.max(...r.diffuse ?? [
		0,
		0,
		0
	]) + Math.max(...r.ambient ?? [
		0,
		0,
		0
	])), n;
}
function ue(e) {
	let t = e.vis.map, n = e.stat.extent;
	return {
		near: t.znear * n,
		far: t.zfar * n,
		clip: t.shadowclip * n,
		scale: t.shadowscale
	};
}
function de(e, { near: t, far: n, clip: r, scale: i }, a) {
	let o = e.shadow.camera;
	if (o.near = t, o.far = n, e.isDirectionalLight) {
		let e = o;
		e.left = -r, e.right = r, e.top = r, e.bottom = -r;
	} else e.shadow.focus = Math.min(i, 160 / Math.max(2 * a, 1e-6));
	o.updateProjectionMatrix();
}
function fe({ mujoco: e, mjModel: t, mujocoRoot: n }) {
	let r = [], i = new u(0, 0, 0), o = ue(t);
	if (t.nlight > 0) for (let s = 0; s < t.nlight; s++) {
		if (!t.light_active[s]) continue;
		let c = t.light_type[s], l;
		switch (c) {
			case e.mjtLightType.mjLIGHT_DIRECTIONAL.value:
				l = new x(), n.add(l.target);
				break;
			case e.mjtLightType.mjLIGHT_POINT.value:
				l = new a();
				break;
			case e.mjtLightType.mjLIGHT_SPOT.value:
				l = new te(), n.add(l.target);
				break;
			case e.mjtLightType.mjLIGHT_IMAGE.value: continue;
			default: continue;
		}
		l.userData.mjIndex = s, l.userData.mjType = c;
		let d = new u().fromArray(t.light_diffuse.slice(s * 3, s * 3 + 3)), f = Math.max(d.r, d.g, d.b);
		f > 0 ? l.color = d.clone().multiplyScalar(1 / f) : l.color = new u(0, 0, 0), "intensity" in l && typeof l.intensity == "number" && (l.intensity = f * Math.PI);
		let p = new u().fromArray(t.light_ambient.slice(s * 3, s * 3 + 3));
		i.add(p), l.userData.castShadow = !!t.light_castshadow[s] && c !== e.mjtLightType.mjLIGHT_POINT.value, l.castShadow = l.userData.castShadow, l.castShadow && (l.shadow.mapSize.width = 1024, l.shadow.mapSize.height = 1024, l.shadow.radius = t.light_bulbradius[s] * 50, de(l, o, t.light_cutoff[s]));
		let m = D(t.light_pos.slice(s * 3, s * 3 + 3)).toArray(), h = D(t.light_dir.slice(s * 3, s * 3 + 3)).normalize();
		if (c === e.mjtLightType.mjLIGHT_DIRECTIONAL.value) {
			let e = l;
			e.position.set(m[0], m[1], m[2]), e.target.position.set(m[0] + h.x, m[1] + h.y, m[2] + h.z);
		} else if (c === e.mjtLightType.mjLIGHT_SPOT.value) {
			let e = l;
			e.position.set(m[0], m[1], m[2]), e.target.position.set(m[0] + h.x, m[1] + h.y, m[2] + h.z);
		} else l.position.set(m[0], m[1], m[2]);
		if (c === e.mjtLightType.mjLIGHT_SPOT.value) {
			l.angle = t.light_cutoff[s] * Math.PI / 180;
			let e = t.light_exponent[s];
			l.penumbra = 1 / (1 + e);
		}
		if (c !== e.mjtLightType.mjLIGHT_DIRECTIONAL.value) {
			let e = t.light_attenuation.slice(s * 3, s * 3 + 3);
			"distance" in l && (l.distance = t.light_range[s] ?? 0), e[2] > 0 ? "decay" in l && (l.decay = 2) : e[1] > 0 ? "decay" in l && (l.decay = 1) : "decay" in l && (l.decay = 0), "distance" in l && (l.distance = t.light_range[s] ?? 0);
		}
		l.layers.enable(1), n.add(l), r.push(l);
	}
	let s = A(t);
	if (s?.active) {
		i.add(new u().fromArray(s.ambient));
		let e = new u().fromArray(s.diffuse), t = Math.max(e.r, e.g, e.b), a = new x();
		a.color = t > 0 ? e.clone().multiplyScalar(1 / t) : new u(0, 0, 0), a.intensity = t * Math.PI, a.castShadow = !1, n.add(a.target), a.position.set(0, 0, 2), a.target.position.set(0, 0, 0), a.userData.isHeadlight = !0, a.layers.enable(1), n.add(a), r.push(a);
	}
	if (!i.equals(new u(0, 0, 0))) {
		let e = new ie(i, Math.PI);
		e.layers.enable(1), n.add(e), r.push(e);
	}
	return r;
}
function pe(e, t, n) {
	if (t && t.light_xpos && t.light_xdir) for (let r of n) {
		let n = r.userData, i = n?.mjIndex, a = n?.mjType;
		if (i == null) continue;
		let o = t.light_xpos.slice(i * 3, i * 3 + 3), s = t.light_xdir.slice(i * 3, i * 3 + 3), c = D(o), l = D(s).normalize();
		if (a === e.mjtLightType.mjLIGHT_DIRECTIONAL.value) {
			let e = r;
			e.position.copy(c), e.target.position.copy(c).add(l), e.target.updateMatrixWorld?.();
		} else if (a === e.mjtLightType.mjLIGHT_SPOT.value) {
			let e = r;
			e.position.copy(c), e.target.position.copy(c.clone().add(l)), e.target.updateMatrixWorld?.();
		} else a === e.mjtLightType.mjLIGHT_POINT.value && r.position.copy(c);
	}
}
function me(e, t) {
	let n = new y(), r = new y();
	for (let i of t) {
		if (!i.userData?.isHeadlight) continue;
		let t = i;
		e.getWorldDirection(n), e.getWorldPosition(r), t.position.copy(r), t.target.position.copy(r).add(n), t.target.updateMatrixWorld?.();
	}
}
//#endregion
//#region src/core/scene/textures.ts
function he(e, t, n) {
	let r = t.length / 4;
	switch (n) {
		case 1:
			for (let n = 0; n < r; n++) {
				let r = e[n];
				t[n * 4 + 0] = r, t[n * 4 + 1] = r, t[n * 4 + 2] = r, t[n * 4 + 3] = 255;
			}
			break;
		case 2:
			for (let n = 0; n < r; n++) {
				let r = e[n * 2 + 0], i = e[n * 2 + 1];
				t[n * 4 + 0] = r, t[n * 4 + 1] = r, t[n * 4 + 2] = r, t[n * 4 + 3] = i;
			}
			break;
		case 3:
			for (let n = 0; n < r; n++) t[n * 4 + 0] = e[n * 3 + 0], t[n * 4 + 1] = e[n * 3 + 1], t[n * 4 + 2] = e[n * 3 + 2], t[n * 4 + 3] = 255;
			break;
		case 4:
			t.set(e);
			break;
		default: for (let n = 0; n < r; n++) {
			let r = n < e.length ? e[n] : 0;
			t[n * 4 + 0] = r, t[n * 4 + 1] = r, t[n * 4 + 2] = r, t[n * 4 + 3] = 255;
		}
	}
}
function ge(e, t) {
	let n = e.tex_width ? Number(e.tex_width[t]) : 0, r = e.tex_height ? Number(e.tex_height[t]) : 0;
	if (!n || !r) return null;
	let i = e.tex_adr ? Number(e.tex_adr[t]) : 0, a = e.tex_nchannel ? Number(e.tex_nchannel[t]) : 0;
	if (a < 1 || a > 4) return null;
	let s = n * r, l = s * a;
	if (!e.tex_data || e.tex_data.length < i + l) return null;
	let u = e.tex_data.subarray(i, i + l), p = new Uint8Array(s * 4);
	he(u, p, a);
	let m = new b(p, n, r, c, o);
	return m.needsUpdate = !0, m.flipY = !1, m.anisotropy = 4, m.magFilter = f, m.minFilter = d, m.generateMipmaps = !0, m;
}
function _e(e, t, n = [
	3,
	2,
	0,
	1,
	4,
	5
]) {
	let r = e.tex_width ? Number(e.tex_width[t]) : 0, i = e.tex_height ? Number(e.tex_height[t]) : 0;
	if (!r || !i) return null;
	let a = r, o, s;
	if (i === r) s = !0, o = i;
	else if (i === 6 * r) s = !1, o = r;
	else return null;
	if (a !== o) return null;
	let l = e.tex_adr ? Number(e.tex_adr[t]) : 0, u = e.tex_nchannel ? Number(e.tex_nchannel[t]) : 0, d = a * o, p = d * u, h = [];
	for (let t = 0; t < 6; t++) {
		let n = l + (s ? 0 : t * p);
		if (!e.tex_data || e.tex_data.length < n + p) return null;
		let r = e.tex_data.subarray(n, n + p), i = new Uint8Array(d * 4);
		he(r, i, u), h.push(i);
	}
	let g = n.map((e) => h[e]), _ = new m();
	if (!document.createElement("canvas").getContext("2d")) return null;
	let v = [];
	for (let e = 0; e < g.length; e++) {
		let t = g[e], n = document.createElement("canvas");
		n.width = a, n.height = o;
		let r = n.getContext("2d");
		if (!r) return null;
		let i = r.createImageData(a, o);
		i.data.set(t), r.putImageData(i, 0, 0), v.push(n);
	}
	return _.image = v, _.image.some((e) => e === null) ? null : (_.needsUpdate = !0, _.format = c, _.flipY = !1, _.magFilter = f, _.minFilter = f, _.generateMipmaps = !1, _);
}
function j(e, t, n) {
	let i = e.mjtColorSpace.mjCOLORSPACE_SRGB.value;
	return Number(t.tex_colorspace?.[n]) === i ? r : "";
}
function ve({ mujoco: e, mjModel: t, texId: n, cubeFaceOrder: r }) {
	if (!t || n < 0) return null;
	let i = t.tex_type ? Number(t.tex_type[n]) : e.mjtTexture.mjTEXTURE_2D.value, a = null;
	return i === e.mjtTexture.mjTEXTURE_2D.value ? a = ge(t, n) : i === e.mjtTexture.mjTEXTURE_CUBE.value && (a = _e(t, n, r)), a && (a.colorSpace = j(e, t, n)), a;
}
function ye(e, t) {
	if (!t.tex_type) return null;
	for (let n = 0; n < t.ntex; n++) if (Number(t.tex_type[n]) === e.mjtTexture.mjTEXTURE_SKYBOX.value) {
		let r = _e(t, n, [
			0,
			1,
			2,
			3,
			4,
			5
		]);
		if (r) {
			let i = r.image;
			for (let e = 0; e < i.length; e++) {
				let t = i[e], n = document.createElement("canvas");
				n.width = t.width, n.height = t.height;
				let r = n.getContext("2d");
				r.translate(t.width, 0), r.scale(-1, 1), r.drawImage(t, 0, 0), i[e] = n;
			}
			r.colorSpace = j(e, t, n), r.needsUpdate = !0;
		}
		return r;
	}
	return null;
}
function be(e) {
	let t = /* @__PURE__ */ new Uint16Array(256), n = new u();
	for (let e = 0; e < 256; e++) t[e] = ne.toHalfFloat(n.setRGB(e / 255, e / 255, e / 255, r).r);
	let i = e.image.map((e) => {
		let { data: n, width: r, height: i } = e.getContext("2d").getImageData(0, 0, e.width, e.height), a = new Uint16Array(n.length);
		for (let e = 0; e < n.length; e += 4) a[e] = t[n[e]], a[e + 1] = t[n[e + 1]], a[e + 2] = t[n[e + 2]], a[e + 3] = ne.toHalfFloat(n[e + 3] / 255);
		return new b(a, r, i, c, l);
	}), a = new m(i);
	return a.format = c, a.type = l, a.colorSpace = g, a.flipY = e.flipY, a.magFilter = f, a.minFilter = f, a.generateMipmaps = !1, a.needsUpdate = !0, a;
}
//#endregion
//#region src/core/scene/haze.ts
function xe(e, t, r) {
	let i = Math.atan2(1, t), a = [
		{
			h: 0,
			a: 0
		},
		{
			h: Math.sqrt(.5) * t * Math.sin(i) / Math.sin(.75 * Math.PI - i),
			a: 1
		},
		{
			h: 1,
			a: 0
		}
	], o = [], s = [];
	for (let { h: n, a: i } of a) {
		let a = 1 - t * (1 - n);
		for (let t = 0; t <= e; t++) {
			let c = 2 * Math.PI * t / e;
			o.push(Math.cos(c) * a, n - 1, -Math.sin(c) * a), s.push(r[0], r[1], r[2], i);
		}
	}
	let c = [];
	for (let t = 0; t < a.length - 1; t++) for (let n = 0; n < e; n++) {
		let r = t * (e + 1) + n, i = r + e + 1;
		c.push(r, r + 1, i + 1, r, i + 1, i);
	}
	let l = new n();
	return l.setAttribute("position", new p(o, 3)), l.setAttribute("color", new p(s, 4)), l.setIndex(c), l;
}
function Se(e, n, r) {
	let i = new t(xe(Math.max(3, e), n, r), new re({
		vertexColors: !0,
		transparent: !0,
		depthWrite: !1,
		side: 2
	}));
	return i.name = "Haze", i.renderOrder = -1, i.raycast = () => {}, i.userData.unbounded = !0, i;
}
var M = new y(), N = new y(), Ce = new y();
function we(e, t, n, r) {
	t.updateWorldMatrix(!0, !1), M.set(0, 1, 0).transformDirection(t.matrixWorld), N.setFromMatrixPosition(t.matrixWorld);
	let i = Ce.copy(n).sub(N).dot(M);
	return i < 0 ? !1 : (e.position.copy(n), e.quaternion.setFromRotationMatrix(t.matrixWorld), e.scale.set(r, i, r), !0);
}
//#endregion
//#region src/core/scene/mirror.ts
var Te = new h().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), Ee = class {
	constructor(t, n, r, a) {
		this.surface = t, this.hidden = n, this.height = r, this.reflectance = a, this.camera = new i(), this.target = new e(1, 1, {
			type: l,
			samples: 4
		}), this.uniforms = {
			mjMirror: { value: this.target.texture },
			mjMirrorMatrix: { value: new h() },
			mjReflectance: { value: 0 }
		}, this.size = new v(), this.normal = new y(), this.point = new y(), this.eye = new y(), this.view = new y(), this.look = new y(), this.rotation = new h(), this.plane = new ae(), this.clip = new s(), this.q = new s(), this.camera.layers.set(1);
		for (let e = 0; e < 3; e++) this.camera.layers.enable(k(e));
		let o = this.uniforms;
		C(t.material, "mjMirror", (e) => {
			Object.assign(e.uniforms, o), e.vertexShader = e.vertexShader.replace("#include <common>", "#include <common>\nuniform mat4 mjMirrorMatrix;\nvarying vec4 vMjMirrorUv;\nvarying float vMjOnMirror;").replace("#include <project_vertex>", "#include <project_vertex>\nvMjMirrorUv = mjMirrorMatrix * modelMatrix * vec4( transformed, 1.0 );\nvMjOnMirror = step( 0.99, objectNormal.y );"), e.fragmentShader = e.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D mjMirror;\nuniform float mjReflectance;\nvarying vec4 vMjMirrorUv;\nvarying float vMjOnMirror;").replace("#include <opaque_fragment>", "outgoingLight += mjReflectance * vMjOnMirror * texture2DProj( mjMirror, vMjMirrorUv ).rgb;\n#include <opaque_fragment>");
		});
	}
	render(e, t, n, r) {
		if (this.uniforms.mjReflectance.value = 0, !r) return;
		this.surface.updateWorldMatrix(!0, !1), n.updateWorldMatrix(!0, !1);
		let { normal: i, point: a, eye: o, view: s, look: c, rotation: l } = this;
		if (i.set(0, 1, 0).transformDirection(this.surface.matrixWorld), a.set(0, this.height, 0).applyMatrix4(this.surface.matrixWorld), o.setFromMatrixPosition(n.matrixWorld), s.subVectors(a, o), s.dot(i) > 0) return;
		s.reflect(i).negate().add(a), l.extractRotation(n.matrixWorld), c.set(0, 0, -1).applyMatrix4(l).add(o), c.subVectors(a, c).reflect(i).negate().add(a);
		let u = this.camera;
		u.position.copy(s), u.up.set(0, 1, 0).applyMatrix4(l).reflect(i), u.lookAt(c), u.updateMatrixWorld(), u.far = n.far, u.projectionMatrix.copy(n.projectionMatrix), this.uniforms.mjMirrorMatrix.value.copy(Te).multiply(u.projectionMatrix).multiply(u.matrixWorldInverse), this.obliqueNearPlane(), e.getDrawingBufferSize(this.size);
		let d = Math.max(1, Math.floor(this.size.x / 2)), f = Math.max(1, Math.floor(this.size.y / 2));
		(this.target.width !== d || this.target.height !== f) && this.target.setSize(d, f);
		let p = t.background, m = e.shadowMap.autoUpdate, h = e.getRenderTarget(), g = this.hidden.map((e) => e.visible);
		for (let e of this.hidden) e.visible = !1;
		t.background = null, e.shadowMap.autoUpdate = !1;
		try {
			e.setRenderTarget(this.target), e.render(t, u);
		} finally {
			e.setRenderTarget(h), e.shadowMap.autoUpdate = m, t.background = p, this.hidden.forEach((e, t) => e.visible = g[t]);
		}
		this.uniforms.mjReflectance.value = this.reflectance;
	}
	suspend() {
		let e = this.uniforms.mjReflectance.value;
		return this.uniforms.mjReflectance.value = 0, () => {
			this.uniforms.mjReflectance.value = e;
		};
	}
	dispose() {
		this.target.dispose();
	}
	obliqueNearPlane() {
		let { plane: e, clip: t, q: n } = this;
		e.setFromNormalAndCoplanarPoint(this.normal, this.point).applyMatrix4(this.camera.matrixWorldInverse), t.set(e.normal.x, e.normal.y, e.normal.z, e.constant);
		let r = this.camera.projectionMatrix.elements;
		n.set((Math.sign(t.x) + r[8]) / r[0], (Math.sign(t.y) + r[9]) / r[5], -1, (1 + r[10]) / r[14]), t.multiplyScalar(2 / t.dot(n)), r[2] = t.x, r[6] = t.y, r[10] = t.z + 1, r[14] = t.w;
	}
};
//#endregion
//#region src/core/scene/plane.ts
function P(e) {
	return e.vis.map.zfar * e.stat.extent;
}
function De(e, t, n) {
	let r = e.geom_matid[t], i = r >= 0 && !!e.mat_texuniform[r], a = [], o = [], s = [0, 0];
	for (let c = 0; c < 2; c++) {
		let l = e.geom_size[t * 3 + c], u = r >= 0 ? e.mat_texrepeat[r * 2 + c] : 0;
		if (l > 0) a.push(l);
		else {
			let e = u > 0 ? 2 / u : 2.1 * n / 198;
			a.push(1.05 * n + e), s[c] = 2 * e;
		}
		o.push(l > 0 && !i ? u / l : u);
	}
	let c = new _(a[0] * 2, a[1] * 2);
	c.rotateX(-Math.PI / 2);
	let l = c.getAttribute("position"), u = c.getAttribute("uv");
	for (let e = 0; e < l.count; e++) {
		let t = l.getX(e), n = -l.getZ(e);
		u.setXY(e, .5 * o[0] * t - .5, -.5 * o[1] * n - .5);
	}
	return {
		geometry: c,
		step: s
	};
}
var Oe = new y(1, 0, 0), ke = new y(0, 0, -1), Ae = new y(), F = new y();
function je(e, t) {
	let n = e.userData.recentre, r = e.parent;
	if (!n || !r) return;
	r.updateWorldMatrix(!0, !1);
	let i = r.worldToLocal(Ae.copy(t)).sub(n.origin);
	e.position.copy(n.origin);
	for (let t = 0; t < 2; t++) {
		let r = n.step[t];
		r !== 0 && (F.copy(t === 0 ? Oe : ke).applyQuaternion(e.quaternion), e.position.addScaledVector(F, r * Math.round(i.dot(F) / r)));
	}
}
//#endregion
//#region src/core/scene/graphicsSettings.ts
var Me = Object.freeze({
	shadows: !1,
	reflections: !1,
	haze: !1
}), I = Object.freeze({
	colorManagement: "classic",
	toneMapping: "neutral",
	exposure: 0,
	outputColorSpace: "srgb",
	baseColorType: "srgb",
	shadows: !0,
	reflections: !0,
	haze: !0
}), L = [
	"none",
	"linear",
	"reinhard",
	"cineon",
	"aces_filmic",
	"agx",
	"neutral",
	"aces",
	"filmic"
], R = {
	pbr_neutral: "neutral",
	aces_legacy: "aces_filmic"
};
function Ne(e) {
	return typeof e == "string" ? L.includes(e) ? e : Object.prototype.hasOwnProperty.call(R, e) ? R[e] : null : null;
}
var z = (e) => e === "srgb" || e === "linear" ? e : null, B = (e) => typeof e == "boolean" ? e : null, V = {
	colorManagement: (e) => e === "classic" || e === "filament" ? e : null,
	toneMapping: Ne,
	exposure: (e) => typeof e == "number" && Number.isFinite(e) ? e : null,
	outputColorSpace: z,
	baseColorType: z,
	shadows: B,
	reflections: B,
	haze: B
};
function Pe(e, t) {
	let n = { ...e };
	for (let [e, r] of Object.entries(t ?? {})) {
		if (r === void 0 || !Object.prototype.hasOwnProperty.call(V, e)) continue;
		let t = V[e](r);
		t !== null && (n[e] = t);
	}
	return n;
}
function H(e) {
	return e.colorManagement === "filament" && e.baseColorType === "srgb";
}
//#endregion
//#region src/core/scene/graphics.ts
var Fe = {
	none: 0,
	linear: 1,
	reinhard: 2,
	cineon: 3,
	aces_filmic: 4,
	agx: 6,
	neutral: 7,
	aces: 4,
	filmic: 5
};
oe.tonemapping_pars_fragment = oe.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", "vec3 CustomToneMapping( vec3 color ) {\n	color *= toneMappingExposure;\n	return saturate( ( color * ( 2.51 * color + 0.03 ) ) / ( color * ( 2.43 * color + 0.59 ) + 0.14 ) );\n}");
function Ie(e, t) {
	let n = t.colorManagement === "filament";
	e.toneMapping = n ? Fe[t.toneMapping] : 0, e.toneMappingExposure = 2 ** t.exposure * (t.toneMapping === "aces" ? .6 : 1), e.outputColorSpace = n && t.outputColorSpace === "srgb" ? r : g, W(e).value = H(t);
}
var U = /* @__PURE__ */ new WeakMap();
function W(e) {
	let t = U.get(e);
	return t || U.set(e, t = { value: !1 }), t;
}
function G(e) {
	return C(e, "mjRgba", (e, t) => {
		e.uniforms.mjDecodeRgba = W(t), e.fragmentShader = e.fragmentShader.replace("#include <common>", "#include <common>\nuniform bool mjDecodeRgba;").replace("#include <color_fragment>", "#include <color_fragment>\nif ( mjDecodeRgba ) diffuseColor = sRGBTransferEOTF( diffuseColor );");
	}), e;
}
function K(e, t) {
	let n = e.userData.rgba, i = e.color;
	n && i && i.setRGB(n[0], n[1], n[2], t ? r : g);
}
var Le = class {
	constructor(e, t, n, r, i) {
		this.root = n, this.scene = r, this.lights = i, this.settings = { ...I }, this.planes = [], this.mirror = null, this.haze = null, this.twins = /* @__PURE__ */ new Map(), this.cubes = [], this.linearSky = null, this.eye = new y();
		let a = /* @__PURE__ */ new Map();
		n.traverse((e) => {
			let t = e.userData.geomId;
			t !== void 0 && e.isMesh && (e.userData.recentre && this.planes.push(e), a.set(t, [...a.get(t) ?? [], e]));
		});
		let { mjGEOM_PLANE: o, mjGEOM_BOX: s } = e.mjtGeom, c = null;
		for (let e = 0; e < t.ngeom && !(this.mirror && c); e++) {
			let n = a.get(e), r = t.geom_type[e];
			if (!n || t.geom_group[e] >= 3 || (!c && r === o.value && !t.geom_size[e * 3] && !t.geom_size[e * 3 + 1] && (c = n[0]), this.mirror || r !== o.value && r !== s.value)) continue;
			let i = t.geom_matid[e], l = i >= 0 ? t.mat_reflectance[i] : 0, u = E(t, e)[3];
			if (l > 0 && u >= .995) {
				let i = r === s.value ? t.geom_size[e * 3 + 2] : 0;
				this.mirror = new Ee(n[0], n, i, l);
			}
		}
		this.forEachGeomMaterial((e) => {
			let t = T(e), n = t?.value;
			t && n?.colorSpace === "srgb" && this.cubes.push({
				texture: n,
				put: (e) => t.value = e
			});
			let r = e.envMap;
			r?.colorSpace === "srgb" && this.cubes.push({
				texture: r,
				put: (t) => e.envMap = t
			});
		}), this.sky = r.background instanceof m ? r.background : null;
		let l = !1;
		for (let n = 0; n < t.ntex; n++) l ||= Number(t.tex_type[n]) === e.mjtTexture.mjTEXTURE_SKYBOX.value;
		if (c && l) {
			let e = t.vis, r = Se(e.quality.numslices, e.map.haze, e.rgba.haze);
			G(r.material), n.add(r), this.haze = {
				mesh: r,
				plane: c,
				distance: .7 * P(t)
			};
		}
		this.available = {
			shadows: i.some((e) => !!e.userData.castShadow),
			reflections: this.mirror !== null,
			haze: this.haze !== null
		};
	}
	apply(e) {
		this.settings = e;
		let t = H(e), n = e.colorManagement === "classic";
		this.forEachGeomMaterial((e) => K(e, t));
		for (let e of this.cubes) e.put(n ? this.twin(e.texture) : e.texture);
		this.sky?.colorSpace === "srgb" && this.scene.background !== null && (this.scene.background = n ? this.twin(this.sky) : this.linearSky ??= be(this.sky));
		for (let t of this.lights) t.castShadow = !!t.userData.castShadow && e.shadows;
	}
	beforeRender(e, t, n) {
		t.updateWorldMatrix(!0, !1);
		let r = this.eye.setFromMatrixPosition(t.matrixWorld);
		for (let e of this.planes) je(e, r);
		if (this.haze) {
			let { mesh: e, plane: n, distance: i } = this.haze;
			e.visible = this.settings.haze && this.scene.background !== null && we(e, n, r, Math.min(i, .7 * t.far));
		}
		this.mirror?.render(e, this.scene, t, this.settings.reflections && !n);
	}
	asSensor(e, t) {
		let n = [], r = H(this.settings);
		this.root.traverse((e) => {
			e.userData.geomId === void 0 || e.visible || (e.visible = !0, n.push(() => e.visible = !1));
		}), this.forEachGeomMaterial((e) => {
			e.visible || (e.visible = !0, n.push(() => e.visible = !1));
			let { map: t, envMap: i } = e;
			t?.colorSpace === "srgb" && (e.map = this.twin(t), n.push(() => e.map = t)), i?.colorSpace === "srgb" && (e.envMap = this.twin(i), n.push(() => e.envMap = i));
			let a = T(e), o = a?.value;
			a && o?.colorSpace === "srgb" && (a.value = this.twin(o), n.push(() => a.value = o)), e.userData.rgba && (K(e, !1), n.push(() => K(e, r)));
		});
		let i = this.scene.background;
		this.sky?.colorSpace === "srgb" && i !== null && (this.scene.background = this.twin(this.sky), n.push(() => this.scene.background = i));
		for (let t of this.lights) {
			let r = t.castShadow;
			t.castShadow = !!t.userData.castShadow && e, n.push(() => t.castShadow = r);
		}
		let a = this.mirror?.suspend();
		try {
			return t();
		} finally {
			for (let e of n) e();
			a?.();
		}
	}
	dispose() {
		this.mirror?.dispose(), this.haze && (this.haze.mesh.removeFromParent(), this.haze.mesh.geometry.dispose(), this.haze.mesh.material.dispose());
		for (let e of this.twins.values()) e.dispose();
		this.twins.clear(), this.linearSky?.dispose();
	}
	twin(e) {
		let t = this.twins.get(e);
		return t || (t = e.clone(), t.colorSpace = "", t.needsUpdate = !0, this.twins.set(e, t)), t;
	}
	forEachGeomMaterial(e) {
		this.root.traverse((t) => {
			if (t.userData.geomId === void 0) return;
			let n = t.material;
			for (let t of Array.isArray(n) ? n : [n]) t?.isMeshPhysicalMaterial && e(t);
		});
	}
}, Re = 1e10, ze = /* @__PURE__ */ new Set([
	"distances",
	"hit_pos_w",
	"normals_w",
	"frame_pos_w",
	"frame_quat_w",
	"pos_w",
	"quat_w"
]);
function Be(e) {
	return ze.has(e);
}
function Ve(e) {
	let t = [
		e[0],
		e[3],
		e[6]
	], n = t[0], r = t[1];
	if (Math.hypot(n, r) < .1) {
		let t = [
			e[1],
			e[4],
			e[7]
		];
		n = t[1], r = -t[0];
	}
	let i = Math.hypot(n, r) || 1, a = n / i, o = r / i;
	return Float64Array.from([
		a,
		-o,
		0,
		o,
		a,
		0,
		0,
		0,
		1
	]);
}
function q(e, t) {
	return t === "world" ? Float64Array.from([
		1,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		1
	]) : t === "yaw" ? Ve(e) : e;
}
function J(e, t) {
	return [
		e[0] * t[0] + e[1] * t[1] + e[2] * t[2],
		e[3] * t[0] + e[4] * t[1] + e[5] * t[2],
		e[6] * t[0] + e[7] * t[1] + e[8] * t[2]
	];
}
function Y(e) {
	let t = e[0] + e[4] + e[8];
	if (t > 0) {
		let n = Math.sqrt(t + 1) * 2;
		return [
			.25 * n,
			(e[7] - e[5]) / n,
			(e[2] - e[6]) / n,
			(e[3] - e[1]) / n
		];
	}
	if (e[0] > e[4] && e[0] > e[8]) {
		let t = Math.sqrt(1 + e[0] - e[4] - e[8]) * 2;
		return [
			(e[7] - e[5]) / t,
			.25 * t,
			(e[1] + e[3]) / t,
			(e[2] + e[6]) / t
		];
	}
	if (e[4] > e[8]) {
		let t = Math.sqrt(1 + e[4] - e[0] - e[8]) * 2;
		return [
			(e[2] - e[6]) / t,
			(e[1] + e[3]) / t,
			.25 * t,
			(e[5] + e[7]) / t
		];
	}
	let n = Math.sqrt(1 + e[8] - e[0] - e[4]) * 2;
	return [
		(e[3] - e[1]) / n,
		(e[2] + e[6]) / n,
		(e[5] + e[7]) / n,
		.25 * n
	];
}
function X(e, t, n) {
	let r = new Uint8Array(e.names), i = new TextDecoder(), a = [];
	for (let e = 0; e < t; e++) {
		let t = n[e], o = t;
		for (; o < r.length && r[o] !== 0;) o++;
		a.push(i.decode(r.subarray(t, o)));
	}
	return a;
}
function Z(e) {
	if (!e) return null;
	let t = /* @__PURE__ */ new Uint8Array(6);
	for (let n of e) n >= 0 && n < t.length && (t[n] = 1);
	return t;
}
function He(e, t) {
	let n = e.indexOf(t);
	if (n >= 0) return n;
	let r = t.slice(t.lastIndexOf("/") + 1);
	return e.findIndex((e) => e === r || e.endsWith(`/${r}`));
}
var Ue = class {
	constructor(e, t) {
		this.mujoco = e, this.descriptor = t, this.frames = [], this.resolvedFor = null, this.geomId = /* @__PURE__ */ new Int32Array(1), this.normalOut = null, this.batch = null, this.batchNormals = null;
		let n = t.frames.length * t.local_offsets.length;
		this.distances = new Float32Array(n), this.hitPos = new Float32Array(n * 3), this.origins = new Float32Array(n * 3), this.directions = new Float32Array(n * 3), this.normals = new Float32Array(n * 3), this.geomGroup = Z(t.include_geom_groups);
		let [r, ...i] = t.local_offsets;
		this.oneOrigin = i.length > 0 && i.every((e) => e.every((e, t) => e === r[t]));
	}
	read(e, t, n) {
		if (!this.resolve(t)) return null;
		let r = this.framePoses(n);
		switch (e) {
			case "frame_pos_w": return We(r.map((e) => [
				e.pos[0],
				e.pos[1],
				e.pos[2]
			]));
			case "pos_w": return Float32Array.from(r[0].pos);
			case "frame_quat_w": return We(r.map((e) => Y(e.mat)));
			case "quat_w": return Float32Array.from(Y(r[0].mat));
			case "distances": return this.cast(r, t, n), this.distances;
			case "hit_pos_w": return this.cast(r, t, n), this.hitPos;
			case "normals_w": return this.cast(r, t, n, !0), this.normals;
			default: return null;
		}
	}
	trace(e, t, n = !1) {
		return this.resolve(e) ? (this.cast(this.framePoses(t), e, t, n), {
			origins: this.origins,
			directions: this.directions,
			distances: this.distances,
			hitPos: this.hitPos,
			normals: n ? this.normals : null
		}) : null;
	}
	dispose() {
		this.normalOut?.delete(), this.normalOut = null, this.batch?.geomIds.delete(), this.batch?.dists.delete(), this.batch = null, this.batchNormals?.delete(), this.batchNormals = null;
	}
	resolve(e) {
		if (this.resolvedFor === e) return this.frames.length > 0;
		this.resolvedFor = e, this.frames.length = 0;
		let t = {
			body: () => X(e, e.nbody, e.name_bodyadr),
			site: () => X(e, e.nsite, e.name_siteadr),
			geom: () => X(e, e.ngeom, e.name_geomadr)
		};
		for (let n of this.descriptor.frames) {
			let r = He(t[n.type](), n.name);
			if (r < 0) return this.frames.length = 0, !1;
			let i = n.type === "body" ? r : n.type === "site" ? e.site_bodyid[r] : e.geom_bodyid[r];
			this.frames.push({
				index: r,
				bodyId: i,
				pos: /* @__PURE__ */ new Float64Array(3),
				mat: /* @__PURE__ */ new Float64Array(9)
			});
		}
		return !0;
	}
	framePoses(e) {
		return this.descriptor.frames.forEach((t, n) => {
			let r = this.frames[n], { index: i } = r, [a, o] = t.type === "body" ? [e.xpos, e.xmat] : t.type === "site" ? [e.site_xpos, e.site_xmat] : [e.geom_xpos, e.geom_xmat];
			for (let e = 0; e < 3; e++) r.pos[e] = a[i * 3 + e];
			for (let e = 0; e < 9; e++) r.mat[e] = o[i * 9 + e];
		}), this.frames;
	}
	cast(e, t, n, r = !1) {
		if (this.oneOrigin) {
			this.castFromOrigins(e, t, n, r);
			return;
		}
		let { local_offsets: i, local_directions: a, ray_alignment: o } = this.descriptor;
		if (r && !this.normalOut) {
			let e = this.mujoco;
			this.normalOut = e.DoubleBuffer.FromArray([
				0,
				0,
				0
			]);
		}
		let s = r ? this.normalOut : null, c = i.length, l = 0;
		for (let r = 0; r < e.length; r++) {
			let u = e[r], d = q(u.mat, o), f = this.descriptor.exclude_parent_body ? u.bodyId : -1;
			for (let e = 0; e < c; e++, l++) {
				let r = J(d, i[e]), o = J(d, a[e]), c = [
					u.pos[0] + r[0],
					u.pos[1] + r[1],
					u.pos[2] + r[2]
				], p = this.mujoco.mj_ray(t, n, c, o, this.geomGroup, !0, f, this.geomId, s);
				this.record(l, c, o, 0, p, s?.GetView() ?? null, 0);
			}
		}
	}
	castFromOrigins(e, t, n, r) {
		let { local_offsets: i, local_directions: a, ray_alignment: o } = this.descriptor, s = i.length, c = this.mujoco;
		this.batch ??= {
			vec: Array(s * 3),
			geomIds: new c.IntBuffer(s),
			dists: new c.DoubleBuffer(s)
		}, r && (this.batchNormals ??= new c.DoubleBuffer(s * 3));
		let { vec: l, geomIds: u, dists: d } = this.batch, f = r ? this.batchNormals : null, p = 0;
		for (let r of e) {
			let e = q(r.mat, o), c = J(e, i[0]), m = [
				r.pos[0] + c[0],
				r.pos[1] + c[1],
				r.pos[2] + c[2]
			];
			for (let t = 0; t < s; t++) {
				let n = J(e, a[t]);
				for (let e = 0; e < 3; e++) l[t * 3 + e] = n[e];
			}
			this.mujoco.mj_multiRay(t, n, m, l, this.geomGroup, !0, this.descriptor.exclude_parent_body ? r.bodyId : -1, u, d, f, s, Re);
			let h = d.GetView(), g = f?.GetView() ?? null;
			for (let e = 0; e < s; e++, p++) this.record(p, m, l, e * 3, h[e], g, e * 3);
		}
	}
	record(e, t, n, r, i, a, o) {
		i > this.descriptor.max_distance && (i = -1), this.distances[e] = i;
		let s = Math.max(i, 0);
		for (let c = 0; c < 3; c++) this.origins[e * 3 + c] = t[c], this.directions[e * 3 + c] = n[r + c], this.hitPos[e * 3 + c] = t[c] + n[r + c] * s, a && (this.normals[e * 3 + c] = i >= 0 ? a[o + c] : 0);
	}
};
function We(e) {
	let t = e[0]?.length ?? 0, n = new Float32Array(e.length * t);
	return e.forEach((e, r) => n.set(Float32Array.from(e), r * t)), n;
}
//#endregion
//#region src/core/xr/grounding.ts
var Ge = Z([0]), Ke = [
	0,
	0,
	-1
], qe = 20, Je = 3, Ye = .15, Q = new y(), $ = [
	0,
	0,
	0
], Xe = /* @__PURE__ */ new Int32Array(1);
function Ze(e, t, n, r, i, a) {
	if (!r || !i) return;
	t.getWorldPosition(Q);
	let o = Q.y - e.position.y, s = Qe(n, r, i);
	if (s === null) return;
	let c = Je * a;
	e.position.y += ee.clamp(s - e.position.y, -c, c);
	let l = s + Ye - o;
	e.position.y < l && (e.position.y = l);
}
function Qe(e, t, n) {
	let r = O(Q);
	$[0] = r.x, $[1] = r.y, $[2] = r.z + qe;
	let i = e.mj_ray(t, n, $, Ke, Ge, !0, -1, Xe, null);
	return i < 0 ? null : $[2] - i;
}
//#endregion
export { pe as C, E as D, O as E, se as O, me as S, D as T, ye as _, Be as a, le as b, G as c, Me as d, L as f, De as g, P as h, Z as i, K as l, Pe as m, Ze as n, Le as o, H as p, Ue as r, Ie as s, Ge as t, I as u, ve as v, k as w, ce as x, fe as y };
