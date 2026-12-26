import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as T from "three";
import type { Sys } from "./data";
const worker = new Worker(new URL("./cache.worker.ts", import.meta.url), {
  type: "module",
});
let serial = 0;
const pending = new Map<
  number,
  { ok: (v: ArrayBuffer) => void; no: (e: Error) => void }
>();
worker.onmessage = (e) => {
  const p = pending.get(e.data.token);
  pending.delete(e.data.token);
  if (e.data.error) p?.no(new Error(e.data.error));
  else p?.ok(e.data.buf);
};
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const versions = fetch("./models/version.json").then((r) => r.json());
export async function loadSystem(sys: Sys, lite: boolean) {
  return loadFile(sys + (lite ? "-lite" : "") + ".glb");
}
export async function loadFile(name: string) {
  const url = new URL("./models/" + name, location.href).href;
  const rev = (await versions)[name];
  const buf = await new Promise<ArrayBuffer>((ok, no) => {
    const token = ++serial;
    pending.set(token, { ok, no });
    worker.postMessage({ url, rev, token });
  });
  const gltf = await loader.parseAsync(buf, "");
  const meshes: T.Mesh[] = [];
  gltf.scene.traverse((o) => {
    if (o instanceof T.Mesh) {
      meshes.push(o);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => m.dispose());
    }
  });
  return meshes;
}
