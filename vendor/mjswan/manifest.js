//#region src/core/utils/bytes.ts
function e(e) {
	return typeof e == "function" ? e() : Promise.resolve(e);
}
//#endregion
//#region src/core/onnx/graphRefs.ts
var t = [
	"observations",
	"actions",
	"actuators",
	"terminations",
	"commands",
	"events"
];
function n(e, t) {
	if (Array.isArray(e)) {
		for (let r of e) n(r, t);
		return;
	}
	if (typeof e != "object" || !e) return;
	let r = e;
	for (let e of ["onnx", "fused"]) {
		let n = r[e];
		typeof n == "string" && t.add(n);
	}
	for (let e of Object.values(r)) n(e, t);
}
function r(e) {
	let r = /* @__PURE__ */ new Set();
	for (let i of t) n(e[i], r);
	return [...r].sort();
}
Object.freeze({
	shadows: !1,
	reflections: !1,
	haze: !1
});
var i = Object.freeze({
	colorManagement: "classic",
	toneMapping: "neutral",
	exposure: 0,
	outputColorSpace: "srgb",
	baseColorType: "srgb",
	shadows: !0,
	reflections: !0,
	haze: !0
}), a = [
	"none",
	"linear",
	"reinhard",
	"cineon",
	"aces_filmic",
	"agx",
	"neutral",
	"aces",
	"filmic"
], o = {
	pbr_neutral: "neutral",
	aces_legacy: "aces_filmic"
};
function s(e) {
	return typeof e == "string" ? a.includes(e) ? e : Object.prototype.hasOwnProperty.call(o, e) ? o[e] : null : null;
}
var c = (e) => e === "srgb" || e === "linear" ? e : null, l = (e) => typeof e == "boolean" ? e : null, u = {
	colorManagement: (e) => e === "classic" || e === "filament" ? e : null,
	toneMapping: s,
	exposure: (e) => typeof e == "number" && Number.isFinite(e) ? e : null,
	outputColorSpace: c,
	baseColorType: c,
	shadows: l,
	reflections: l,
	haze: l
};
function d(e, t) {
	let n = { ...e };
	for (let [e, r] of Object.entries(t ?? {})) {
		if (r === void 0 || !Object.prototype.hasOwnProperty.call(u, e)) continue;
		let t = u[e](r);
		t === null ? console.warn(`[mjswan] graphics: ${e} ${JSON.stringify(r)} cannot be drawn; keeping ${JSON.stringify(n[e])}.`) : n[e] = t;
	}
	return n;
}
//#endregion
//#region src/manifest/path.ts
var f = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;
function p(e, t, n) {
	return /* @__PURE__ */ Error(`mjswan/manifest: ${e} ${JSON.stringify(t)} ${n}.`);
}
function m(e, t) {
	if (typeof e != "string" || !f.test(e)) throw p(t, e, "is not a name a build writes");
	return e;
}
function h(e, t, n) {
	if (typeof t != "string") throw p(n, t, "is not a path");
	let r = e ? e.slice(0, -1).split("/") : [];
	for (let e of t.split("/")) if (e === "..") {
		if (!r.length) throw p(n, t, "climbs out of the document");
		r.pop();
	} else if (f.test(e)) r.push(e);
	else throw p(n, t, "is not a path inside the document");
	return r.join("/");
}
function g(e, t) {
	for (let e of t.split("/")) if (!f.test(e)) throw p("path", t, "is not a file of the document");
	let n = String(e).replace(/[?#][^]*$/, "");
	return `${n.endsWith("/") ? n : `${n}/`}${t}`;
}
function _(e) {
	return /^[A-Za-z][A-Za-z0-9+.-]*:/.test(e);
}
function v(e, t) {
	let n;
	try {
		n = typeof e == "string" ? new URL(e) : void 0;
	} catch {
		n = void 0;
	}
	if (n?.protocol !== "https:" && n?.protocol !== "http:") throw p(t, e, "is not an http(s) URL");
	return n;
}
//#endregion
//#region src/manifest/version.ts
var y = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.]+))?$/, b = "https://cdn.jsdelivr.net/npm/";
function x(e) {
	return typeof e == "string" && y.test(e);
}
function S(e) {
	let t = y.exec(e);
	if (!t) throw Error(`mjswan: ${JSON.stringify(e)} is not a release version.`);
	return [[
		Number(t[1]),
		Number(t[2]),
		Number(t[3])
	], t[4]?.split(".") ?? null];
}
function C(e, t) {
	let n = /^\d+$/;
	return n.test(e) && n.test(t) ? Math.sign(Number(e) - Number(t)) : n.test(e) === n.test(t) ? e < t ? -1 : +(e > t) : n.test(e) ? -1 : 1;
}
function w(e, t) {
	let [n, r] = S(e), [i, a] = S(t);
	for (let e = 0; e < 3; e++) if (n[e] !== i[e]) return Math.sign(n[e] - i[e]);
	if (!r || !a) return r ? -1 : +!!a;
	for (let e = 0; e < Math.min(r.length, a.length); e++) {
		let t = C(r[e], a[e]);
		if (t) return t;
	}
	return Math.sign(r.length - a.length);
}
function T(e, t = "mjswan.js", n = b) {
	if (!x(e)) throw Error(`mjswan: ${JSON.stringify(e)} is not a release version.`);
	return new URL(`mjswan@${e}/dist/${t}`, n.endsWith("/") ? n : `${n}/`);
}
//#endregion
//#region src/manifest/index.ts
function E(e) {
	return e.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
var D = 11;
function O(e) {
	let t = e.format;
	if (t === void 0) throw Error("mjswan/manifest: this build predates document format 1 (a root assets/config.json rather than manifest.json). Rebuild it with a current mjswan.");
	if (!x(e.version)) throw Error(`mjswan/manifest: version ${JSON.stringify(e.version)} is not one a release has (X.Y.Z or X.Y.Z-<prerelease>), so no mjswan build wrote this document.`);
	if (!Number.isInteger(t) || t < 1) throw Error(`mjswan/manifest: document format ${JSON.stringify(t)} is not a format number.`);
	if (t > 11) throw Error(`mjswan/manifest: this document is format ${t} (written by mjswan ${e.version}), but this engine reads up to format 11. Update the engine.`);
}
function k(e, t) {
	t?.license !== void 0 && h(e, t.license, "license"), t?.notice !== void 0 && h(e, t.notice, "notice");
}
function A(e) {
	e.plugins !== void 0 && h("", e.plugins, "plugins");
	for (let t of e.projects) {
		let e = `${m(t.id, "project id")}/`;
		k(e, t.work);
		for (let n of t.scenes ?? []) {
			let t = `${e}${m(n.id, "scene id")}/`;
			h(t, n.scene, "scene");
			for (let e of [...n.mdps ?? [], ...n.policies ?? []]) for (let n of r(e)) h(t, n, "graph");
			for (let e of n.policies ?? []) {
				h(t, e.onnx, "policy");
				for (let n of e.motions ?? []) h(t, n.path, "motion");
			}
			for (let e of n.splats ?? []) {
				e.path === void 0 ? v(e.url, "splat url") : h(t, e.path, "splat");
				let n = e.collider_url;
				n !== void 0 && (_(n) ? v(n, "collider_url") : h(t, n, "collider_url"));
			}
			for (let e of n.skins ?? []) h(t, e.path, "skin");
			for (let e of n.credits ?? []) k(t, e);
		}
	}
}
function j(t, n, r) {
	let i = (n) => async () => new TextDecoder().decode(await e(r(h(t, n, "license"))));
	return {
		spdx: n.spdx,
		restriction: n.restriction,
		copyright: n.copyright,
		license: n.license ? i(n.license) : void 0,
		notice: n.notice ? i(n.notice) : void 0
	};
}
function M(e, t, n) {
	let r = t.vrm && {
		name: t.vrm.name,
		authors: t.vrm.authors,
		license: t.vrm.license,
		otherLicenseUrl: t.vrm.other_license_url
	};
	return {
		...j(e, t, n),
		component: t.component,
		skin: t.skin,
		vrm: r
	};
}
function N(e, t) {
	if (!e) return;
	let n = {};
	return e.lookat !== void 0 && (n.lookat = e.lookat), e.distance !== void 0 && (n.distance = e.distance), e.fovy !== void 0 && (n.fovy = e.fovy), e.elevation !== void 0 && (n.elevation = e.elevation), e.azimuth !== void 0 && (n.azimuth = t < 3 ? e.azimuth + 180 : e.azimuth), e.origin_type !== void 0 && (n.originType = e.origin_type), e.entity_name !== void 0 && (n.entityName = e.entity_name), e.body_name !== void 0 && (n.bodyName = e.body_name), e.height !== void 0 && (n.height = e.height), e.width !== void 0 && (n.width = e.width), n;
}
function P(e) {
	return d(i, e && {
		colorManagement: e.color_management,
		toneMapping: e.tone_mapping,
		exposure: e.exposure,
		outputColorSpace: e.output_color_space,
		baseColorType: e.base_color_type,
		shadows: e.enable_shadows,
		reflections: e.enable_reflections,
		haze: e.enable_haze
	});
}
function F(e) {
	return {
		scale: e.scale,
		xOffset: e.x_offset,
		yOffset: e.y_offset,
		zOffset: e.z_offset,
		roll: e.roll,
		pitch: e.pitch,
		yaw: e.yaw
	};
}
function I(e, t, n, r) {
	let i = t.path === void 0 ? r(v(t.url, "splat url")) : n(h(e, t.path, "splat")), a = t.collider_url;
	return {
		data: i,
		collider: a === void 0 ? void 0 : _(a) ? r?.(v(a, "collider_url")) : n(h(e, a, "collider_url")),
		transform: F(t)
	};
}
function L(e, t, n) {
	let r = {};
	for (let i of e) r[i] = n(h(t, i, "graph"));
	return r;
}
function R(e, t) {
	let n = e.mdps.find((e) => e.id === t.mdp);
	if (!n) throw Error(`mjswan/manifest: policy "${t.name}" refers to mdp "${t.mdp}", which scene "${e.name}" does not declare.`);
	let r = Object.fromEntries(Object.entries(t).filter(([e]) => ![
		"id",
		"mdp",
		"onnx"
	].includes(e))), i = Object.fromEntries(Object.entries(n).filter(([e]) => e !== "id"));
	return {
		...r,
		...i
	};
}
function z(e, t, n, i) {
	let a = R(t, n), o = (n.motions ?? []).map((t) => ({
		name: t.name,
		data: i(h(e, t.path, "motion")),
		default: t.default
	}));
	return {
		config: a,
		onnx: i(h(e, n.onnx, "policy")),
		graphs: L(r(a), e, i),
		motions: o
	};
}
function B(e, t, n, r, i) {
	let a = `${e.id}/${t.id}/`, o = t.policies.map((e) => ({
		id: e.id,
		name: e.name,
		default: e.default ?? !1,
		motions: (e.motions ?? []).map((e) => ({
			name: e.name,
			default: e.default ?? !1,
			group: e.group
		})),
		build: async () => z(a, t, e, n)
	})), s = (t.splats ?? []).filter((e) => {
		let t = e.path !== void 0 || i !== void 0;
		return t ? !i && e.collider_url !== void 0 && _(e.collider_url) && console.warn(`mjswan/manifest: splat "${e.name}" has no collider: it loads from ${e.collider_url}.`) : console.warn(`mjswan/manifest: splat "${e.name}" is left out: it loads from ${e.url}.`), t;
	}), c = s.map((e) => ({
		id: e.id,
		name: e.name,
		control: e.control ?? !1,
		transform: F(e),
		build: async () => I(a, e, n, i)
	})), l = (e) => ({
		data: n(h(a, e.path, "skin")),
		config: e
	}), u = (t.skins ?? []).map((e) => ({
		id: e.id,
		name: e.name,
		build: async () => l(e)
	})), d = P(t.graphics);
	return {
		id: t.id,
		name: t.name,
		camera: N(t.camera, r),
		graphics: d,
		splatSection: t.splat_section ?? !1,
		policies: o,
		splats: c,
		skins: u,
		credits: (t.credits ?? []).map((e) => M(a, e, n)),
		buildScene: async (e) => {
			let o = e?.policy, c = o == null ? t.policies.find((e) => e.default) ?? t.policies[0] : t.policies.find((e) => e.id === o), u = e?.splat, f = u == null ? void 0 : s.find((e) => e.id === u), p = e?.skin, m = p == null ? void 0 : t.skins?.find((e) => e.id === p);
			return {
				model: n(h(a, t.scene, "scene")),
				modelFormat: t.scene.endsWith(".mjb") ? "mjb" : "mjz",
				policy: c ? z(a, t, c, n) : null,
				splat: f ? I(a, f, n, i) : null,
				skin: m ? l(m) : null,
				viewer: N(t.camera, r),
				graphics: d,
				terrainData: t.terrain_data,
				controlDt: t.control_dt,
				termDefaults: V(t.term_defaults)
			};
		}
	};
}
function V(e) {
	if (!e) return;
	let t = (e, t) => Object.fromEntries(Object.entries(e ?? {}).map(([e, n]) => [e, t(n)]));
	return {
		terminations: t(e.terminations, (e) => ({
			enabled: e.enabled,
			onFire: e.on_fire
		})),
		events: t(e.events, (e) => ({ enabled: e.enabled }))
	};
}
function H(e, t, n = {}) {
	let r = typeof e == "string" ? JSON.parse(e) : e;
	if (O(r), !r.projects?.length) throw Error("mjswan/manifest: manifest.json has no projects.");
	A(r);
	let i = r.projects.find((e) => e.default) ?? r.projects[0];
	return {
		projects: [i, ...r.projects.filter((e) => e !== i)].map((e) => ({
			id: e.id,
			name: e.name,
			default: e === i,
			work: e.work && j(`${e.id}/`, e.work, t),
			scenes: e.scenes.map((i) => B(e, i, t, r.format, n.remote))
		})),
		pluginsPath: r.uses_custom_js === !0 ? r.plugins : void 0,
		viewerGui: r.viewer_gui
	};
}
//#endregion
export { b as ENGINE_CDN, D as MAX_DOCUMENT_FORMAT, w as compareVersions, g as documentUrl, T as engineUrl, x as isReleaseVersion, H as parseManifest, E as sanitizeName };
