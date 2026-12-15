import { Hn as e } from "./three.core-BuQsgnDA.js";
import { t } from "./GLTFLoader-Bde3uS77.js";
//#region src/core/scene/gltf.ts
var n = /^(?:data|blob):/i;
async function r(r, i) {
	let a = [], o = new e();
	o.setURLModifier((e) => {
		if (n.test(e)) return e;
		throw a.push(e), Error(`mjswan: a skin or collider may not load ${e}.`);
	});
	let s = new t(o);
	i && s.register(i);
	let c, l;
	try {
		c = await s.parseAsync(r, "");
	} catch (e) {
		l = e;
	}
	if (a.length) throw Error(`mjswan: this glTF names files outside itself (${a.join(", ")}). A skin or a collider must embed every buffer and image: export it as one .glb.`);
	if (c === void 0) throw l;
	return c;
}
//#endregion
export { r as t };
