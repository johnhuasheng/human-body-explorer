import assert from "node:assert/strict";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const base = "public/models/",
  catalog = JSON.parse(await readFile(base + "catalog.json", "utf8")),
  versions = JSON.parse(await readFile(base + "version.json", "utf8"));
const byId = new Map(catalog.map((p) => [p.id, p]));
assert.equal(byId.size, catalog.length);
const report = {
  structures: catalog.length,
  highTriangles: 0,
  liteTriangles: 0,
  files: [],
  studies: [],
  boundsToleranceMeters: 0.004,
};
const detailedHashes = new Map();
function surfaceHash(prim) {
  const hash = createHash("sha256");
  for (const accessor of [
    prim.getAttribute("POSITION"),
    prim.getAttribute("NORMAL"),
    prim.getAttribute("COLOR_0"),
  ]) {
    const array = accessor.getArray();
    hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  }
  // Meshopt can rotate the first vertex within a triangle while preserving its winding.
  const idx = prim.getIndices().getArray();
  const canonical = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2];
    const start = a <= b && a <= c ? 0 : b <= c ? 1 : 2;
    canonical[i] = idx[i + start];
    canonical[i + 1] = idx[i + ((start + 1) % 3)];
    canonical[i + 2] = idx[i + ((start + 2) % 3)];
  }
  hash.update(Buffer.from(canonical.buffer));
  return hash.digest("hex");
}
for (const f of (await readdir(base)).filter((n) => n.endsWith(".glb"))) {
  const system = f.replace(/(-lite)?\.glb$/, ""),
    lite = f.includes("-lite"),
    bytes = await readFile(base + f);
  assert.equal(
    createHash("sha256").update(bytes).digest("hex").slice(0, 16),
    versions[f],
  );
  const doc = await io.readBinary(new Uint8Array(bytes)),
    nodes = doc.getRoot().listNodes();
  assert.equal(nodes.length, catalog.filter((p) => p.sys === system).length);
  assert.equal(new Set(nodes.map((n) => n.getName())).size, nodes.length);
  let tri = 0;
  for (const n of nodes) {
    const part = byId.get(n.getName());
    assert.equal(part.sys, system);
    const prim = n.getMesh().listPrimitives()[0];
    const pos = prim.getAttribute("POSITION"),
      arr = pos.getArray(),
      idx = prim.getIndices().getArray(),
      norm = prim.getAttribute("NORMAL").getArray();
    assert(arr.every(Number.isFinite) && norm.every(Number.isFinite));
    assert(idx.every((i) => i >= 0 && i < pos.getCount()));
    assert.equal(idx.length % 3, 0);
    assert(idx.length > 0);
    if (!lite) {
      assert.equal(idx.length / 3, part.tri);
      detailedHashes.set(part.id, surfaceHash(prim));
    }
    const lo = pos.getMin([]),
      hi = pos.getMax([]);
    for (let i = 0; i < 3; i++) {
      assert(lo[i] <= hi[i]);
      assert(
        lo[i] >= part.box[0][i] - 0.004 && hi[i] <= part.box[1][i] + 0.004,
        n.getName() + " bounds",
      );
    }
    tri += idx.length / 3;
  }
  report[lite ? "liteTriangles" : "highTriangles"] += tri;
  report.files.push({
    file: f,
    bytes: bytes.length,
    meshes: nodes.length,
    triangles: tri,
  });
}
assert.equal(report.files.length, 24);
for (const name of ["heart", "lungs"]) {
  const file = "studies/" + name + ".glb";
  const bytes = await readFile(base + file);
  assert.equal(
    createHash("sha256").update(bytes).digest("hex").slice(0, 16),
    versions[file],
  );
  const nodes = (await io.readBinary(new Uint8Array(bytes)))
    .getRoot()
    .listNodes();
  const ids = nodes.map((n) => n.getName());
  assert.equal(new Set(ids).size, nodes.length);
  for (const required of name === "heart"
    ? ["FJ2428", "FJ3413"]
    : ["FMA7333", "FMA7337", "FMA7370", "FMA7371", "FMA7383", "FJ3131"])
    assert(ids.includes(required));
  let triangles = 0;
  for (const node of nodes) {
    const prim = node.getMesh().listPrimitives()[0];
    assert.equal(
      surfaceHash(prim),
      detailedHashes.get(node.getName()),
      file + " " + node.getName(),
    );
    triangles += prim.getIndices().getCount() / 3;
  }
  report.studies.push({
    file,
    bytes: bytes.length,
    meshes: ids.length,
    triangles,
    geometryMatchesSystemFiles: true,
  });
}
assert(report.liteTriangles < report.highTriangles);
await writeFile("docs/model-audit.json", JSON.stringify(report, null, 2));
console.log(
  report.structures,
  "elements;",
  report.files.length,
  "GLB files;",
  report.highTriangles,
  "high and",
  report.liteTriangles,
  "lite triangles.",
);
