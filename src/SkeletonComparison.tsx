import { useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { loadSystem } from "./assets";
import { followDirection } from "./cameraLink";
import { useMuseum, useT } from "./store";
import { colorOf, zhName } from "./data";
function Skeleton({ ready }: { ready: (r: boolean) => void }) {
  const { camera, invalidate } = useThree();
  const [model, setModel] = useState<{
    geometry: T.BufferGeometry;
    ends: { end: number; id: string }[];
  } | null>(null);
  const parts = useMuseum((s) => s.parts);
  useEffect(() => {
    if (!parts.length) return;
    let live = true;
    let geometry: T.BufferGeometry | undefined;
    const rows = new Map(parts.map((p) => [p.id, p]));
    loadSystem("skeletal", true)
      .then((meshes) => {
        if (!live) {
          meshes.forEach((m) => m.geometry.dispose());
          return;
        }
        const ends: { id: string; end: number }[] = [];
        let count = 0;
        for (const m of meshes) {
          const p = rows.get(m.name)!;
          const col = new T.Color(colorOf(p));
          const attr = m.geometry.attributes.color;
          const rgb = new Float32Array(
            m.geometry.attributes.position.count * 3,
          );
          for (let i = 0; i < rgb.length / 3; i++) {
            const v = attr?.getX(i) ?? 1;
            rgb.set([v * col.r, v * col.g, v * col.b], i * 3);
          }
          m.geometry.setAttribute("color", new T.BufferAttribute(rgb, 3));
          count += m.geometry.index!.count / 3;
          ends.push({ id: m.name, end: count });
        }
        geometry = mergeGeometries(meshes.map((m) => m.geometry)) ?? undefined;
        meshes.forEach((m) => m.geometry.dispose());
        if (geometry) {
          geometry.computeBoundingSphere();
          setModel({ geometry, ends });
          ready(true);
          invalidate();
        }
      })
      .catch(() => {
        if (live) ready(false);
      });
    return () => {
      live = false;
      geometry?.dispose();
    };
  }, [parts, invalidate, ready]);
  useEffect(
    () =>
      followDirection((dir) => {
        const center = new T.Vector3(0, 0.78, 0);
        camera.position.copy(dir).multiplyScalar(3.55).add(center);
        camera.lookAt(center);
        invalidate();
      }),
    [camera, invalidate],
  );
  return (
    <>
      <hemisphereLight args={["#fff0d5", "#8091a1", 0.95]} />
      <directionalLight position={[-2, 3, 2]} intensity={2.1} />
      <directionalLight
        position={[2, 1, -1]}
        intensity={1.15}
        color="#b1ccd8"
      />
      {model && (
        <mesh
          geometry={model.geometry}
          onClick={(e) => {
            if (e.delta > 4) return;
            const id = model.ends.find((x) => x.end > (e.faceIndex ?? 0))?.id;
            if (id) useMuseum.getState().select(id);
          }}
        >
          <meshStandardMaterial
            vertexColors
            roughness={0.72}
            metalness={0.02}
          />
        </mesh>
      )}
    </>
  );
}
export default function SkeletonComparison() {
  const [loaded, set] = useState(false),
    t = useT();
  const id = useMuseum((s) => s.scene.selected.at(-1)),
    parts = useMuseum((s) => s.parts),
    lang = useMuseum((s) => s.lang);
  const p = parts.find((p) => p.id === id && p.sys === "skeletal");
  return (
    <div className="comparison-view" data-ready={loaded}>
      <div className="comparison-gl">
        <Canvas
          frameloop="demand"
          dpr={[1, 1.45]}
          camera={{ fov: 31, near: 0.05, far: 12, position: [0, 0.78, 3.55] }}
          gl={{ alpha: true, antialias: true }}
        >
          <Skeleton ready={set} />
        </Canvas>
      </div>
      <div className="comparison-caption">
        <strong>{t("骨骼对照", "Skeletal comparison")}</strong>
        <small>
          {p
            ? lang === "zh"
              ? zhName(p)
              : p.name
            : t("点击骨骼可选取", "Click a bone to inspect")}
        </small>
      </div>
    </div>
  );
}
