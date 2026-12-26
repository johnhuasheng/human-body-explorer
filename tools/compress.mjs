import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { readdir, writeFile, readFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const manifest = {};
await mkdir("public/models/studies", { recursive: true });
for (const [raw, prefix] of [
  [".cache/glb", ""],
  [".cache/study-glb", "studies/"],
])
  for (const file of await readdir(raw)) {
    const doc = await io.read(raw + "/" + file);
    doc
      .createExtension(EXTMeshoptCompression)
      .setRequired(true)
      .setEncoderOptions({
        method: EXTMeshoptCompression.EncoderMethod.FILTER,
      });
    const path = "public/models/" + prefix + file;
    await io.write(path, doc);
    manifest[prefix + file] = createHash("sha256")
      .update(await readFile(path))
      .digest("hex")
      .slice(0, 16);
  }
await writeFile("public/models/version.json", JSON.stringify(manifest));
