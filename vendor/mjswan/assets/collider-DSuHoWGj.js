import { t as e } from "./gltf-Bb3TiJk8.js";
//#region src/core/scene/collider.ts
async function t(t, n) {
	let r = (await e(t)).scene;
	return r.traverse((e) => {
		e.visible = !1;
	}), n.add(r), r;
}
function n(e, t) {
	t.remove(e), e.traverse((e) => {
		let t = e;
		t.geometry?.dispose(), Array.isArray(t.material) ? t.material.forEach((e) => e.dispose()) : t.material?.dispose();
	});
}
//#endregion
export { n as disposeCollider, t as loadCollider };
