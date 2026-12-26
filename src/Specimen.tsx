import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as T from "three";
import { loadFile, loadSystem } from "./assets";
import { resolve, colorOf, type Part } from "./data";
import { useMuseum, useT } from "./store";

type SpecimenProps = {
  id: string;
  motion?: boolean;
  playing?: boolean;
  rate?: number;
  phase?: number;
  onPhase?: (p: number) => void;
};
type Surface = {
  mesh: T.Mesh;
  origin: T.Vector3;
  kind: "atrium" | "ventricle" | "vessel" | "lung" | "diaphragm" | "fixed";
};
function Cabinet({
  id,
  motion = false,
  playing = false,
  rate = 72,
  phase = 0,
  onPhase,
  onStatus,
}: { onStatus: (state: string) => void } & SpecimenProps) {
  const parts = useMuseum((s) => s.parts);
  const { scene, camera, invalidate, size } = useThree();
  const specimens = useRef<Surface[]>([]),
    clock = useRef(phase),
    last = useRef(-1);
  const rows = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const viewport = useRef(size);
  viewport.current = size;
  const fit = useRef<((width: number, height: number) => void) | null>(null);
  useEffect(
    () => fit.current?.(size.width, size.height),
    [size.width, size.height],
  );
  useEffect(() => {
    clock.current = phase;
    invalidate();
  }, [phase, id, invalidate]);
  useEffect(() => {
    if (!parts.length) return;
    let live = true;
    const root = new T.Group(),
      materials = new Map<string, T.MeshStandardMaterial>();
    const allocated: T.Mesh[] = [];
    onStatus("loading");
    scene.add(root);
    async function mount() {
      const selected = resolve([id], parts);
      if (!selected.length) throw Error("Unknown structure");
      const curated = id === "heart" || id === "lungs";
      const ids = new Set(selected.map((x) => x.id));
      const meshes = curated
        ? await loadFile("studies/" + id + ".glb")
        : await loadSystem(selected[0].sys, false);
      const surfaces: Surface[] = [];
      for (const mesh of meshes) {
        const part = rows.get(mesh.name);
        if (
          !live ||
          !part ||
          (!curated && !ids.has(mesh.name)) ||
          (!motion && id === "lungs" && mesh.name === "FJ3131")
        ) {
          mesh.geometry.dispose();
          continue;
        }
        const col = colorOf(part);
        const color =
          part.name.includes("wall of") && part.sys === "cardiac"
            ? "#b95d50"
            : col;
        let mat = materials.get(color);
        if (!mat) {
          mat = new T.MeshStandardMaterial({
            color,
            vertexColors: !!mesh.geometry.attributes.color,
            roughness: part.sys === "skeletal" ? 0.78 : 0.5,
            metalness: 0.025,
            side: T.DoubleSide,
          });
          materials.set(color, mat);
        }
        mesh.material = mat;
        mesh.geometry.computeBoundingBox();
        const origin = mesh.geometry.boundingBox!.getCenter(new T.Vector3());
        mesh.geometry.translate(-origin.x, -origin.y, -origin.z);
        mesh.position.copy(origin);
        allocated.push(mesh);
        root.add(mesh);
        surfaces.push({ mesh, origin, kind: kindOf(part, id) });
      }
      if (!live) return;
      const box = new T.Box3().setFromObject(root);
      if (box.isEmpty()) throw Error("No surfaces");
      const center = box.getCenter(new T.Vector3()),
        dims = box.getSize(new T.Vector3());
      fit.current = (width, height) => {
        if (!width || !height) return;
        const aspect = width / height;
        const scale =
          1.9 /
          Math.max(
            dims.y,
            Math.max(dims.x, dims.z) / aspect,
            dims.z * 0.82,
            0.001,
          );
        root.scale.setScalar(scale);
        root.position.copy(center).multiplyScalar(-scale);
        invalidate();
      };
      fit.current(viewport.current.width, viewport.current.height);
      camera.position.set(0.94, 0.25, 3.35);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      specimens.current = surfaces;
      onStatus("ready");
      invalidate();
    }
    mount().catch(() => {
      if (live) onStatus("error");
    });
    return () => {
      live = false;
      fit.current = null;
      specimens.current = [];
      scene.remove(root);
      allocated.forEach((m) => m.geometry.dispose());
      materials.forEach((m) => m.dispose());
    };
  }, [id, parts, rows, motion, scene, camera, invalidate, onStatus]);
  useEffect(() => {
    invalidate();
  }, [playing, rate, invalidate]);
  useFrame((_, dt) => {
    if (!motion) return;
    if (playing) {
      clock.current = (clock.current + (Math.min(dt, 0.08) * rate) / 60) % 1;
      invalidate();
    }
    const f = clock.current,
      atr = f < 0.18 ? Math.sin((Math.PI * f) / 0.18) : 0,
      vent = f > 0.18 && f < 0.53 ? Math.sin((Math.PI * (f - 0.18)) / 0.35) : 0;
    // Timing and amplitude are illustrative. All geometry comes from the named specimen.
    const expansion = (1 - Math.cos(f * 2 * Math.PI)) / 2;
    for (const { mesh, kind, origin } of specimens.current) {
      mesh.position.copy(origin);
      mesh.scale.setScalar(1);
      if (kind === "atrium") mesh.scale.setScalar(1 - 0.065 * atr);
      if (kind === "ventricle")
        mesh.scale.set(1 - 0.055 * vent, 1 - 0.045 * vent, 1 - 0.055 * vent);
      if (kind === "lung") {
        mesh.scale.set(
          1 + 0.05 * expansion,
          1 + 0.07 * expansion,
          1 + 0.04 * expansion,
        );
        mesh.position.y -= 0.005 * expansion;
      }
      if (kind === "diaphragm") {
        mesh.position.y -= 0.012 * expansion;
        mesh.scale.y = 1 - 0.1 * expansion;
      }
    }
    const pct = Math.round(f * 100);
    if (pct !== last.current) {
      last.current = pct;
      onPhase?.(f);
    }
  });
  return (
    <>
      <hemisphereLight args={["#fff2da", "#738599", 1.05]} />
      <directionalLight
        position={[-2, 3.6, 4]}
        intensity={2.35}
        color="#fff3df"
      />
      <directionalLight position={[2, 1, -2]} intensity={1.6} color="#acd8e4" />
      <OrbitControls
        makeDefault
        enableZoom={motion}
        enablePan={false}
        minDistance={1.8}
        maxDistance={7}
        enableDamping
        dampingFactor={0.14}
        onChange={() => invalidate()}
      />
    </>
  );
}
function kindOf(p: Part, id: string): Surface["kind"] {
  if (id === "lungs") {
    if (p.id === "FJ3131") return "diaphragm";
    if (p.id.startsWith("FMA")) return "lung";
  }
  if (id === "heart") {
    if (/atrium/.test(p.name)) return "atrium";
    if (/ventricle/.test(p.name)) return "ventricle";
  }
  return "fixed";
}
export default function Specimen(props: SpecimenProps) {
  const [status, setStatus] = useState("loading");
  const t = useT();
  return (
    <div className="study-model" data-model={props.id} data-status={status}>
      <Canvas
        frameloop="demand"
        dpr={[1, 1.65]}
        camera={{ fov: 40, near: 0.05, far: 24, position: [0.94, 0.25, 3.35] }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
      >
        <Cabinet {...props} onStatus={setStatus} />
      </Canvas>
      {status !== "ready" && (
        <small className="model-status">
          {status === "error"
            ? t("此标本暂未载入", "Specimen unavailable")
            : t("载入标本…", "Loading specimen…")}
        </small>
      )}
    </div>
  );
}
