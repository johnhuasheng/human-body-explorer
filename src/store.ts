import { create } from "zustand";
import {
  systems,
  articles,
  resolve,
  superficial,
  type Sys,
  type Part,
  type Pt,
} from "./data";
export type Lang = "zh" | "en";
export type CameraPose = { position: Pt; target: Pt; framing?: string };
export type ViewDir = "front" | "back" | "side" | "top";
export type Scene = {
  visible: Sys[];
  opacity: Record<string, number>;
  partOpacity: Record<string, number>;
  hidden: string[];
  selected: string[];
  isolate: string[];
  layer: "exhibit" | "all" | "deep" | "skeleton";
  clip: "off" | "x" | "y" | "z";
  cut: number;
  explode: number;
  labels: boolean;
  reveal?: boolean;
  revealTarget?: string;
};
export const initial = (): Scene => ({
  visible: [
    "skeletal",
    "muscular",
    "cardiac",
    "respiratory",
    "digestive",
    "nervous",
    "sensory",
    "urinary",
    "immune",
    "reproductive",
  ],
  opacity: {},
  partOpacity: {},
  hidden: [],
  selected: ["heart"],
  isolate: [],
  layer: "exhibit",
  clip: "off",
  cut: 0,
  explode: 0,
  labels: true,
  reveal: false,
  revealTarget: undefined,
});
export function read<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("hb-museum-" + key) ?? "null") ?? fallback
    );
  } catch {
    return fallback;
  }
}
export function persist(key: string, value: unknown) {
  try {
    localStorage.setItem("hb-museum-" + key, JSON.stringify(value));
  } catch {
    /* storage may be disabled */
  }
}
type State = {
  tourOrbit: boolean;
  parts: Part[];
  lang: Lang;
  scene: Scene;
  history: Scene[];
  quality: number;
  fav: string[];
  seen: string[];
  pose: CameraPose | null;
  cmd: { type: string; id?: string; pose?: CameraPose; seq: number };
  dir: string;
  framing: string;
  notice: string;
  patch: (p: Partial<Scene>, undo?: boolean) => void;
  select: (id: string, multi?: boolean, focus?: boolean) => void;
  go: (type: string, id?: string, pose?: CameraPose) => void;
  undo: () => void;
  reset: () => void;
  solo: (sys: Sys) => void;
  star: (id: string) => void;
};
export const useMuseum = create<State>((set, get) => ({
  tourOrbit: false,
  parts: [],
  lang: read("lang", "zh"),
  scene: initial(),
  history: [],
  quality: read("quality", 2),
  fav: read("fav", []),
  seen: read("seen", []),
  pose: null,
  cmd: { type: "front", seq: 0 },
  dir: "front",
  framing: "whole",
  notice: "",
  patch: (p, undo = true) =>
    set((s) => ({
      scene: { ...s.scene, ...p },
      history: undo ? [...s.history.slice(-24), s.scene] : s.history,
    })),
  select: (id, multi = false, focus = false) => {
    const s = get();
    const selected = multi
      ? s.scene.selected.includes(id)
        ? s.scene.selected.filter((x) => x !== id)
        : [...s.scene.selected, id]
      : [id];
    const seen = [...new Set([...s.seen, id])];
    persist("seen", seen);
    const members = resolve([id], s.parts);
    let p: Partial<Scene> = { selected };
    if (focus) {
      p = {
        ...p,
        visible: [
          ...new Set([...s.scene.visible, ...members.map((x) => x.sys)]),
        ],
        hidden: s.scene.hidden.filter((x) => !members.some((m) => m.id === x)),
        isolate: s.scene.isolate.length ? [id] : [],
        layer: "all",
      };
    }
    s.patch(p);
    set({ seen });
    if (focus) s.go("focus", id);
  },
  go: (type, id, pose) =>
    set((s) => ({
      cmd: { type, id, pose, seq: s.cmd.seq + 1 },
      framing:
        type === "restore"
          ? (pose?.framing ?? (s.scene.isolate.length ? "detail" : "whole"))
          : type === "region"
            ? (id ?? "whole")
            : ["focus", "context"].includes(type)
              ? "detail"
              : ["front", "back", "side", "top"].includes(type)
                ? "whole"
                : s.framing,
      ...(["front", "back", "side", "top"].includes(type) ? { dir: type } : {}),
    })),
  undo: () => {
    const s = get();
    if (s.history.length)
      set({ scene: s.history.at(-1)!, history: s.history.slice(0, -1) });
  },
  reset: () => {
    get().patch(initial());
    get().go("front");
  },
  solo: (sys) => {
    const a = articles.find((x) => x.sys === sys);
    const s = get();
    s.patch({
      visible: [sys],
      isolate: [],
      hidden: [],
      layer: "all",
      reveal: false,
      selected: [a?.id ?? s.parts.find((p) => p.sys === sys)?.id ?? "heart"],
      clip: "off",
      opacity: {},
      partOpacity: {},
    });
    s.go("front");
  },
  star: (id) =>
    set((s) => {
      const fav = s.fav.includes(id)
        ? s.fav.filter((x) => x !== id)
        : [...s.fav, id];
      persist("fav", fav);
      return { fav };
    }),
}));
export function useT() {
  const lang = useMuseum((s) => s.lang);
  return (cn: string, en: string) => (lang === "zh" ? cn : en);
}
export function setLang() {
  const l = useMuseum.getState().lang === "zh" ? "en" : "zh";
  persist("lang", l);
  useMuseum.setState({ lang: l });
  document.documentElement.lang = l === "zh" ? "zh-CN" : "en";
}
export function shown(p: Part, s: Scene, isolated: Set<string>) {
  if (
    !s.visible.includes(p.sys) ||
    s.hidden.includes(p.id) ||
    (s.isolate.length && !isolated.has(p.id))
  )
    return false;
  if (s.layer === "skeleton") return p.sys === "skeletal";
  if (
    s.layer === "deep" &&
    (p.sys === "skin" || (p.sys === "muscular" && superficial.test(p.name)))
  )
    return false;
  if (s.layer === "exhibit") {
    if (p.sys === "skin") return false;
    // Remove selected anterior chest and abdominal wall structures for the introductory plate.
    if (
      p.name.includes("left") &&
      /pectoralis|external oblique|rectus abdominis|intercostal|serratus anterior/.test(
        p.name,
      )
    )
      return false;
    if (
      p.sys === "skeletal" &&
      /left (third|fourth|fifth|sixth|seventh) (rib|costal cartilage)/.test(
        p.name,
      )
    )
      return false;
    if (
      p.sys === "cardiac" &&
      /pulmonary/.test(p.name) &&
      !p.name.includes("trunk")
    )
      return false;
  }
  return true;
}
export const sysName = (s: Sys, en: boolean) => {
  const r = systems.find((x) => x[0] === s)!;
  return r[en ? 2 : 1];
};
export function speak(text: string, lang: Lang) {
  if (!("speechSynthesis" in window)) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "zh" ? "zh-CN" : "en-US";
  u.rate = 0.94;
  speechSynthesis.speak(u);
  return true;
}
