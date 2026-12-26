import { publishDirection } from "./cameraLink";
import { sectionTriangles } from "./section";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitImpl } from "three-stdlib";
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  articles,
  colorOf,
  resolve,
  zhName,
  type Part,
  type Sys,
  type Pt,
} from "./data";
import { shown, useMuseum, type Scene, useT } from "./store";
import { loadSystem } from "./assets";
type Span = {
  p: Part;
  start: number;
  end: number;
  vstart: number;
  vend: number;
  offset: Pt;
};
type Packed = {
  mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  base: Float32Array;
  tone: Float32Array;
  window: { center: { value: T.Vector3 }; radius: { value: number } };
  indices: Uint32Array;
  spans: Span[];
  hits: { end: number; id: string }[];
  edge: T.LineSegments;
  cap: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  capHits: { end: number; id: string }[];
};
export const stats = {
  systems: 0,
  triangles: 0,
  frames: 0,
  ms: 0,
  renderer: "",
  cameraDistance: 0,
  windowRadius: 0,
  sectionSegments: 0,
  capTriangles: 0,
  visibleStructures: 0,
  selectedCount: 0,
};
function pack(meshes: T.Mesh[], parts: Map<string, Part>): Packed {
  let vertices = 0,
    indices = 0;
  const valid = meshes.filter((m) => parts.has(m.name));
  for (const m of valid) {
    vertices += m.geometry.attributes.position.count;
    indices += m.geometry.index!.count;
  }
  const base = new Float32Array(vertices * 3),
    tone = new Float32Array(vertices),
    normal = new Float32Array(vertices * 3),
    idx = new Uint32Array(indices),
    spans: Span[] = [];
  let v = 0,
    i = 0;
  for (const m of valid) {
    const g = m.geometry;
    const a = g.attributes.position,
      n = g.attributes.normal,
      ind = g.index!;
    const p = parts.get(m.name)!;
    for (let j = 0; j < a.count; j++) {
      tone[v + j] = g.attributes.color?.getX(j) ?? 1;
      base.set([a.getX(j), a.getY(j), a.getZ(j)], (v + j) * 3);
      normal.set([n.getX(j), n.getY(j), n.getZ(j)], (v + j) * 3);
    }
    for (let j = 0; j < ind.count; j++) idx[i + j] = ind.getX(j) + v;
    spans.push({
      p,
      start: i,
      end: i + ind.count,
      vstart: v,
      vend: v + a.count,
      offset: [0, 0, 0],
    });
    v += a.count;
    i += ind.count;
    g.dispose();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(base.slice(), 3));
  geometry.setAttribute("normal", new T.BufferAttribute(normal, 3));
  geometry.setAttribute(
    "color",
    new T.BufferAttribute(new Float32Array(vertices * 4), 4),
  );
  geometry.setIndex(new T.BufferAttribute(idx.slice(), 1));
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.68,
    metalness: 0.035,
    envMapIntensity: 0.22,
  });
  geometry.setAttribute(
    "protectedSurface",
    new T.BufferAttribute(new Float32Array(vertices), 1),
  );
  const window = { center: { value: new T.Vector3() }, radius: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.windowCenter = window.center;
    shader.uniforms.windowRadius = window.radius;
    shader.vertexShader =
      "attribute float protectedSurface; varying float protectedFragment; varying vec3 modelPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n modelPoint=(modelMatrix*vec4(transformed,1.)).xyz; protectedFragment=protectedSurface;",
      );
    shader.fragmentShader =
      "uniform vec3 windowCenter; uniform float windowRadius; varying vec3 modelPoint; varying float protectedFragment;\n" +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
      if(windowRadius>0.0 && protectedFragment<0.5){
        vec3 axis=normalize(cameraPosition-windowCenter);vec3 delta=modelPoint-windowCenter;float depth=dot(delta,axis);
        if(depth > -0.35*windowRadius && length(delta-depth*axis)<windowRadius)discard;
      }`,
      );
  };
  const mesh = new T.Mesh(geometry, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const edge = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: "#f6c485", depthTest: true }),
  );
  edge.frustumCulled = false;
  const cap = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  cap.frustumCulled = false;
  return {
    mesh,
    base,
    tone,
    window,
    indices: idx,
    spans,
    hits: [],
    edge,
    cap,
    capHits: [],
  };
}
function bounds(ps: Part[]) {
  const b = new T.Box3();
  for (const p of ps) {
    b.expandByPoint(new T.Vector3(...p.box[0]));
    b.expandByPoint(new T.Vector3(...p.box[1]));
  }
  return b;
}
const axisIndex = { x: 0, y: 1, z: 2 } as const;
function planeOf(s: Scene) {
  if (s.clip === "off") return null;
  const a = axisIndex[s.clip];
  let pos =
    s.clip === "y"
      ? 0.78 + s.cut * 0.89
      : s.cut * (s.clip === "x" ? 0.35 : 0.17);
  if (s.isolate.length) {
    const ps = resolve(s.isolate, useMuseum.getState().parts);
    if (ps.length) {
      const lo = Math.min(...ps.map((p) => p.box[0][a])),
        hi = Math.max(...ps.map((p) => p.box[1][a]));
      pos = (lo + hi + s.cut * (hi - lo)) / 2;
    }
  }
  const n = new T.Vector3().setComponent(a, -1);
  return new T.Plane(n, pos);
}
function applyState(
  b: Packed,
  s: Scene,
  sel: Set<string>,
  iso: Set<string>,
  windowParts: Set<string>,
  plane: T.Plane | null,
) {
  const g = b.mesh.geometry,
    pos = g.attributes.position.array as Float32Array,
    col = g.attributes.color.array as Float32Array,
    index = g.index!.array as Uint32Array;
  let count = 0,
    trans = false;
  const lines: number[] = [],
    caps: number[] = [],
    capColors: number[] = [];
  b.hits = [];
  b.capHits = [];
  const hue = new T.Color();
  for (const span of b.spans) {
    const { p, start, end, vstart, vend } = span;
    if (!shown(p, s, iso)) continue;
    const alpha = (s.opacity[p.sys] ?? 1) * (s.partOpacity[p.id] ?? 1);
    if (alpha <= 0.005) continue;
    trans ||= alpha < 0.995;
    const cx = (p.box[0][0] + p.box[1][0]) * 0.5,
      cy = (p.box[0][1] + p.box[1][1]) * 0.5,
      cz = (p.box[0][2] + p.box[1][2]) * 0.5;
    const offset: Pt = [
      cx * s.explode * 1.6,
      (cy - 0.78) * s.explode * 0.55,
      cz * s.explode * 1.8,
    ];
    span.offset = offset;
    hue.set(colorOf(p));
    if (p.sys === "muscular")
      hue.offsetHSL(
        0,
        0,
        ((parseInt(p.id.replace(/\D/g, "")) % 9) - 4) * 0.012,
      );
    if (sel.has(p.id)) hue.lerp(new T.Color("#f5bc85"), 0.22);
    (g.attributes.protectedSurface.array as Float32Array).fill(
      windowParts.has(p.id) ? 1 : 0,
      vstart,
      vend,
    );
    for (let j = vstart; j < vend; j++) {
      const k = j * 3;
      pos[k] = b.base[k] + offset[0];
      pos[k + 1] = b.base[k + 1] + offset[1];
      pos[k + 2] = b.base[k + 2] + offset[2];
      const c = j * 4;
      col[c] = hue.r * b.tone[j];
      col[c + 1] = hue.g * b.tone[j];
      col[c + 2] = hue.b * b.tone[j];
      col[c + 3] = alpha;
    }
    index.set(b.indices.subarray(start, end), count);
    count += end - start;
    b.hits.push({ end: count / 3, id: p.id });
    if (plane && s.clip !== "off") {
      const lineStart = lines.length;
      const a = axisIndex[s.clip],
        d = plane.constant;
      if (p.box[0][a] + offset[a] <= d && p.box[1][a] + offset[a] >= d) {
        for (let j = start; j < end; j += 3) {
          const t = [
            b.indices[j] * 3,
            b.indices[j + 1] * 3,
            b.indices[j + 2] * 3,
          ];
          const intersections: number[] = [];
          for (let k = 0; k < 3; k++) {
            const u = t[k],
              v = t[(k + 1) % 3],
              du = pos[u + a] - d,
              dv = pos[v + a] - d;
            if (du < 0 === dv < 0) continue;
            const f = du / (du - dv);
            for (let h = 0; h < 3; h++)
              intersections.push(pos[u + h] + (pos[v + h] - pos[u + h]) * f);
          }
          if (intersections.length === 6) lines.push(...intersections);
        }
        const triangles = sectionTriangles(lines.slice(lineStart), a);
        for (let n = 0; n < triangles.length; n += 3) {
          caps.push(triangles[n], triangles[n + 1], triangles[n + 2]);
          capColors.push(
            Math.min(1, hue.r * 0.75 + 0.12),
            Math.min(1, hue.g * 0.75 + 0.035),
            Math.min(1, hue.b * 0.75 + 0.02),
            alpha,
          );
        }
        if (triangles.length)
          b.capHits.push({ end: caps.length / 9, id: p.id });
      }
    }
  }
  g.index!.needsUpdate = true;
  g.attributes.position.needsUpdate = true;
  g.attributes.color.needsUpdate = true;
  g.attributes.protectedSurface.needsUpdate = true;
  g.setDrawRange(0, count);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  const m = b.mesh.material;
  m.transparent = trans;
  m.depthWrite = !trans;
  m.clippingPlanes = plane ? [plane] : [];
  m.needsUpdate = true;
  b.edge.geometry.dispose();
  b.edge.geometry = new T.BufferGeometry();
  b.edge.geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(lines, 3),
  );
  b.edge.visible = lines.length > 0;
  b.cap.geometry.dispose();
  b.cap.geometry = new T.BufferGeometry();
  b.cap.geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(caps, 3),
  );
  b.cap.geometry.setAttribute(
    "color",
    new T.Float32BufferAttribute(capColors, 4),
  );
  b.cap.material.transparent = trans;
  b.cap.material.depthWrite = !trans;
  b.cap.visible = caps.length > 0;
}
function World({
  labels,
  onLoad,
}: {
  labels: React.RefObject<HTMLDivElement | null>;
  onLoad: (n: number, err?: string) => void;
}) {
  const { scene: world, gl, camera, size, invalidate } = useThree();
  const controls = useRef<OrbitImpl>(null);
  const s = useMuseum((q) => q.scene),
    parts = useMuseum((q) => q.parts),
    quality = useMuseum((q) => q.quality),
    cmd = useMuseum((q) => q.cmd),
    framing = useMuseum((q) => q.framing),
    lang = useMuseum((q) => q.lang);
  const tourOrbit = useMuseum((q) => q.tourOrbit);
  const map = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const packs = useRef(new Map<Sys, Packed>());
  const [revision, bump] = useState(0);
  const lite =
    quality < 2 ||
    (quality === 2 &&
      s.isolate.length === 0 &&
      !s.reveal &&
      framing === "whole");
  const selected = useMemo(
    () => new Set(resolve(s.selected, parts).map((p) => p.id)),
    [s.selected, parts],
  );
  const isolated = useMemo(
    () => new Set(resolve(s.isolate, parts).map((p) => p.id)),
    [s.isolate, parts],
  );
  const flight = useRef<{ p: T.Vector3; t: T.Vector3 } | null>(null),
    lastLabels = useRef("");
  const latest = useRef(s);
  latest.current = s;
  useEffect(() => {
    const gen = new T.PMREMGenerator(gl),
      room = new RoomEnvironment(),
      env = gen.fromScene(room, 0.1);
    world.environment = env.texture;
    world.environmentIntensity = 0.29;
    room.dispose();
    gen.dispose();
    gl.localClippingEnabled = true;
    const context = gl.getContext(),
      ext = context.getExtension("WEBGL_debug_renderer_info");
    stats.renderer = ext
      ? context.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : context.getParameter(context.RENDERER);
    return () => {
      env.dispose();
      world.environment = null;
    };
  }, [gl, world]);
  const sysKey = s.visible.slice().sort().join("|");

  const desired = useRef(new Map<Sys, boolean>()),
    loadedLod = useRef(new Map<Sys, boolean>()),
    inFlight = useRef(new Map<Sys, symbol>());
  function release(b: Packed) {
    world.remove(b.mesh, b.edge, b.cap);
    b.cap.geometry.dispose();
    b.cap.material.dispose();
    b.mesh.geometry.dispose();
    b.mesh.material.dispose();
    b.edge.geometry.dispose();
    (b.edge.material as T.Material).dispose();
  }
  useEffect(
    () => () => {
      desired.current.clear();
      inFlight.current.clear();
      for (const b of packs.current.values()) release(b);
      packs.current.clear();
      loadedLod.current.clear();
    },
    [world],
  );
  useEffect(() => {
    if (!parts.length) return;
    const systems = sysKey.split("|").filter(Boolean) as Sys[];
    const prev = desired.current;
    desired.current = new Map(systems.map((sys) => [sys, lite]));
    for (const [sys, b] of packs.current) {
      if (!desired.current.has(sys)) {
        release(b);
        packs.current.delete(sys);
        loadedLod.current.delete(sys);
        inFlight.current.delete(sys);
      }
    }
    const report = () => {
      const all = [...desired.current];
      onLoad(
        all.length
          ? all.filter(([sys, want]) => loadedLod.current.get(sys) === want)
              .length / all.length
          : 1,
      );
      bump((r) => r + 1);
      invalidate();
    };
    report();
    for (const sys of systems) {
      if (
        loadedLod.current.get(sys) === lite ||
        (inFlight.current.has(sys) && prev.get(sys) === lite)
      )
        continue;
      const token = Symbol();
      inFlight.current.set(sys, token);
      loadSystem(sys, lite)
        .then((meshes) => {
          if (
            desired.current.get(sys) !== lite ||
            inFlight.current.get(sys) !== token
          ) {
            meshes.forEach((m) => m.geometry.dispose());
            return;
          }
          const next = pack(meshes, map);
          const old = packs.current.get(sys);
          if (old) release(old);
          packs.current.set(sys, next);
          loadedLod.current.set(sys, lite);
          inFlight.current.delete(sys);
          world.add(next.mesh, next.edge, next.cap);
          report();
        })
        .catch((e) => {
          if (inFlight.current.get(sys) === token) {
            inFlight.current.delete(sys);
            onLoad(-1, String(e));
          }
        });
    }
  }, [sysKey, lite, parts, world, map, invalidate]);
  useEffect(() => {
    const p = planeOf(s);
    const members = s.reveal
      ? resolve(s.revealTarget ? [s.revealTarget] : s.selected, parts)
      : [];
    const windowParts = new Set(members.map((p) => p.id));
    const box = bounds(members),
      center = box.getCenter(new T.Vector3());
    const r =
      s.reveal && !p && !s.isolate.length && members.length
        ? box.getSize(new T.Vector3()).length() * 0.54
        : 0;
    stats.windowRadius = r;
    for (const b of packs.current.values()) {
      b.window.center.value.copy(center);
      b.window.radius.value = r;
      applyState(b, s, selected, isolated, windowParts, p);
    }
    stats.selectedCount = selected.size;
    stats.sectionSegments = [...packs.current.values()].reduce(
      (n, b) => n + (b.edge.geometry.attributes.position?.count ?? 0) / 2,
      0,
    );
    stats.capTriangles = [...packs.current.values()].reduce(
      (n, b) => n + (b.cap.geometry.attributes.position?.count ?? 0) / 3,
      0,
    );
    stats.visibleStructures = [...packs.current.values()].reduce(
      (n, b) => n + b.hits.length,
      0,
    );
    stats.systems = packs.current.size;
    stats.triangles = [...packs.current.values()].reduce(
      (n, b) => n + b.mesh.geometry.drawRange.count / 3,
      0,
    );
    invalidate();
  }, [s, revision, selected, isolated, invalidate]);
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const fov = ((camera as T.PerspectiveCamera).fov * Math.PI) / 180;
    const distance =
      Math.max(1.98, 0.9 / (size.width / size.height)) /
      (2 * Math.tan(fov / 2));
    let target = new T.Vector3(0, 0.78, 0),
      dir = new T.Vector3(0, 0, 1),
      dist = distance;
    if (
      cmd.type !== "focus" &&
      ["front", "back", "side", "top"].includes(cmd.type) &&
      s.isolate.length
    ) {
      const ps = resolve(s.isolate, parts);
      if (ps.length) {
        const box = bounds(ps);
        target = box.getCenter(new T.Vector3());
        const dim = box.getSize(new T.Vector3());
        dist =
          Math.max(
            0.045,
            Math.max(dim.y, dim.x / (size.width / size.height), dim.z) *
              (cmd.type === "context" ? 3.25 : 1.48),
          ) /
          (2 * Math.tan(fov / 2));
      }
    }
    const regions: Record<string, [number, number]> = {
      head: [1.48, 0.39],
      thorax: [1.19, 0.62],
      abdomen: [0.96, 0.55],
      legs: [0.38, 1.08],
    };
    if (cmd.type === "region" && cmd.id && regions[cmd.id]) {
      const [y, h] = regions[cmd.id];
      target.set(0, y, 0);
      dir.set(0.16, 0.025, 1).normalize();
      dist =
        Math.max(h, 0.64 / (size.width / size.height)) /
        (2 * Math.tan(fov / 2));
    }
    if (cmd.type === "focus" || cmd.type === "context") {
      const ps = resolve([cmd.id ?? ""], parts);
      if (!ps.length) return;
      const box = bounds(ps);
      target = box.getCenter(new T.Vector3());
      const dim = box.getSize(new T.Vector3());
      dist =
        Math.max(
          0.045,
          Math.max(dim.y, dim.x / (size.width / size.height), dim.z) *
            (cmd.type === "context" ? 3.25 : 1.48),
        ) /
        (2 * Math.tan(fov / 2));
      dir.copy(camera.position).sub(c.target).normalize();
    } else if (cmd.type === "zoomIn" || cmd.type === "zoomOut") {
      target.copy(c.target);
      dir.copy(camera.position).sub(target);
      dist = T.MathUtils.clamp(
        dir.length() * (cmd.type === "zoomIn" ? 0.77 : 1.3),
        0.035,
        8,
      );
      dir.normalize();
    } else if (cmd.type === "restore" && cmd.pose) {
      target.set(...cmd.pose.target);
      dir.set(...cmd.pose.position).sub(target);
      dist = dir.length();
      dir.normalize();
    } else if (cmd.type === "back") dir.set(0, 0, -1);
    else if (cmd.type === "side") dir.set(1, 0, 0);
    else if (cmd.type === "top") dir.set(0, 1, 0.001);
    flight.current = {
      t: target,
      p: target.clone().addScaledVector(dir, dist),
    };
    invalidate();
  }, [cmd, size.width, size.height, parts, camera, invalidate]);
  useEffect(() => {
    const dom = gl.domElement;
    let x = 0,
      y = 0;
    const down = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      flight.current = null;
    };
    const hit = (e: MouseEvent) => {
      if (e.button !== 0 || Math.hypot(x - e.clientX, y - e.clientY) > 4)
        return;
      const r = dom.getBoundingClientRect(),
        ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        camera,
      );
      const plane = planeOf(latest.current);
      const list = [...packs.current.values()];
      const hits = ray
        .intersectObjects(
          list.flatMap((b) => (b.cap.visible ? [b.mesh, b.cap] : [b.mesh])),
          false,
        )
        .filter((h) => !plane || plane.distanceToPoint(h.point) >= -1e-6);
      const open = latest.current;
      const windowParts = new Set(
        open.reveal
          ? resolve(
              open.revealTarget ? [open.revealTarget] : open.selected,
              useMuseum.getState().parts,
            ).map((p) => p.id)
          : [],
      );
      let id: string | undefined;
      for (const h of hits) {
        const b = list.find((b) => b.mesh === h.object || b.cap === h.object)!;
        const candidate = (b.cap === h.object ? b.capHits : b.hits).find(
          (t) => t.end > (h.faceIndex ?? 0),
        )?.id;
        if (!candidate) continue;
        const r = b.window.radius.value;
        if (r > 0 && !windowParts.has(candidate)) {
          const axis = camera.position
              .clone()
              .sub(b.window.center.value)
              .normalize(),
            delta = h.point.clone().sub(b.window.center.value),
            depth = delta.dot(axis);
          if (
            depth > -0.35 * r &&
            delta.addScaledVector(axis, -depth).length() < r
          )
            continue;
        }
        id = candidate;
        break;
      }
      if (id) {
        useMuseum.getState().select(id, e.shiftKey || e.ctrlKey);
        if (e.type === "dblclick") useMuseum.getState().go("focus", id);
      }
    };
    dom.addEventListener("pointerdown", down);
    dom.addEventListener("click", hit);
    dom.addEventListener("dblclick", hit);
    return () => {
      dom.removeEventListener("pointerdown", down);
      dom.removeEventListener("click", hit);
      dom.removeEventListener("dblclick", hit);
    };
  }, [gl, camera]);
  const labelAnchors = useMemo(() => {
    const anchors: {
      id: string;
      v: T.Vector3;
      left: boolean;
      text: string;
      sub: string;
    }[] = [];
    if (!s.labels) return anchors;
    const ids =
      s.isolate.length || cmd.type === "focus"
        ? [s.selected.at(-1)]
        : ["FJ3200", s.selected.at(-1) ?? "heart", "FJ1433"];
    for (const id of [...new Set(ids)]) {
      if (!id) continue;
      const ps = resolve([id], parts).filter(
        (p) =>
          packs.current.has(p.sys) &&
          shown(p, s, isolated) &&
          (s.opacity[p.sys] ?? 1) * (s.partOpacity[p.id] ?? 1) > 0.05,
      );
      if (!ps.length) continue;
      const box = bounds(ps),
        v = box.getCenter(new T.Vector3());
      v.x *= 1 + s.explode * 1.6;
      v.y += (v.y - 0.78) * s.explode * 0.55;
      v.z *= 1 + s.explode * 1.8;
      const plane = planeOf(s);
      if (plane && plane.distanceToPoint(v) < -1e-5) continue;
      const art = articles.find((a) => a.id === id);
      const en = art?.en ?? ps[0].name;
      anchors.push({
        id,
        v,
        left: id === "FJ3200" || id === "FJ1433",
        text: lang === "zh" ? (art?.zh ?? zhName(ps[0])) : en,
        sub: lang === "zh" ? en : (art?.latin ?? ps[0].fma),
      });
    }
    return anchors;
  }, [s, cmd.type, parts, isolated, lang, revision]);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    const f = flight.current;
    if (f) {
      const a = 1 - Math.exp(-Math.min(dt, 0.09) * 9);
      camera.position.lerp(f.p, a);
      c.target.lerp(f.t, a);
      c.update();
      if (camera.position.distanceTo(f.p) + c.target.distanceTo(f.t) < 0.0003)
        flight.current = null;
      else invalidate();
    }
    if (tourOrbit) invalidate();
    stats.frames++;
    stats.ms = dt * 1000;
    stats.cameraDistance = camera.position.distanceTo(c.target);
    const pose = {
      framing,
      position: camera.position.toArray() as Pt,
      target: c.target.toArray() as Pt,
    };
    useMuseum.getState().pose = pose;
    const dir = camera.position.clone().sub(c.target).normalize();
    publishDirection(dir);
    const reading =
      dir.z > 0.993
        ? "front"
        : dir.z < -0.993
          ? "back"
          : Math.abs(dir.x) > 0.993
            ? "side"
            : dir.y > 0.993
              ? "top"
              : "oblique";
    if (useMuseum.getState().dir !== reading)
      useMuseum.setState({ dir: reading });
    if (!labels.current) return;
    const tags: {
      id: string;
      x: number;
      y: number;
      left: boolean;
      text: string;
      sub: string;
    }[] = [];
    for (const anchor of labelAnchors) {
      const v = anchor.v.clone();
      v.project(camera);
      const x = ((v.x + 1) * size.width) / 2,
        y = ((1 - v.y) * size.height) / 2;
      if (
        x < 8 ||
        x > size.width - 8 ||
        y < 14 ||
        y > size.height - 25 ||
        (size.width < 460 && y < 75) ||
        tags.some((o) => Math.abs(o.y - y) < 42)
      )
        continue;
      tags.push({
        id: anchor.id,
        left: anchor.left,
        text: anchor.text,
        sub: anchor.sub,
        x: Math.round(x),
        y: Math.round(y),
      });
    }
    const key = JSON.stringify(tags);
    if (key !== lastLabels.current) {
      lastLabels.current = key;
      labels.current.replaceChildren(
        ...tags.map((t) => {
          const d = document.createElement("div");
          d.className =
            "anchor " +
            (t.left ? "to-left" : "") +
            (s.selected.includes(t.id) ? " chosen" : "");
          d.style.left = t.x + "px";
          d.style.top = t.y + "px";
          const pin = document.createElement("i"),
            line = document.createElement("b"),
            btn = document.createElement("button"),
            name = document.createElement("strong"),
            sub = document.createElement("small");
          name.textContent = t.text;
          sub.textContent = t.sub;
          btn.append(name, sub);
          btn.onclick = () => useMuseum.getState().select(t.id);
          d.append(pin, line, btn);
          return d;
        }),
      );
    }
  });
  return (
    <>
      <hemisphereLight args={["#fff0d7", "#738ca2", 0.9]} />
      <directionalLight
        position={[-2, 3, 1.8]}
        intensity={2.25}
        color="#fff0de"
        castShadow={quality > 1}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-1.2}
        shadow-camera-right={1.2}
        shadow-camera-top={2}
        shadow-camera-bottom={-1}
        shadow-normalBias={0.0006}
        shadow-bias={-0.00035}
        shadow-camera-far={8}
      />
      <directionalLight
        position={[2, 1, -1.5]}
        intensity={1.25}
        color="#aad7db"
      />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.082, 0]}
        receiveShadow
      >
        <planeGeometry args={[5, 5]} />
        <shadowMaterial opacity={0.085} />
      </mesh>
      <OrbitControls
        ref={controls}
        makeDefault
        autoRotate={tourOrbit}
        autoRotateSpeed={0.62}
        enableDamping
        dampingFactor={0.13}
        minDistance={0.035}
        maxDistance={8}
        target={[0, 0.78, 0]}
        onChange={() => invalidate()}
        onStart={() => {
          flight.current = null;
        }}
      />
    </>
  );
}
export default function Viewer() {
  const labels = useRef<HTMLDivElement>(null);
  const [loading, set] = useState(0),
    [error, err] = useState("");
  const q = useMuseum((s) => s.quality),
    t = useT();
  return (
    <div className="viewer">
      <Canvas
        frameloop="demand"
        shadows={q > 1}
        dpr={[1, [1, 1.25, 1.6, 2][q]]}
        camera={{ fov: 30, position: [0, 0.78, 3.65], near: 0.005, far: 14 }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
        fallback={
          <div className="loading">
            {t("需要支持 WebGL 2 的浏览器", "WebGL 2 is required")}
          </div>
        }
      >
        <World
          labels={labels}
          onLoad={(v, e) => {
            set(v);
            if (e) err(e);
            else if (v === 0) err("");
          }}
        />
      </Canvas>
      <div className="tag-layer" ref={labels} />
      {loading < 1 && (
        <div className="load-meter">
          {error
            ? t("模型读取失败 · 刷新重试", "Model error · reload")
            : t("正在载入解剖标本", "Loading anatomy") +
              " " +
              Math.max(0, Math.round(loading * 100)) +
              "%"}
        </div>
      )}
    </div>
  );
}
