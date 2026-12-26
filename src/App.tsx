import StructureSearch from "./StructureSearch";
import SkeletonComparison from "./SkeletonComparison";
import Specimen from "./Specimen";
import TourClock from "./TourClock";
import { tourNotes } from "./tourNotes";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Bookmark,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  CircleHelp,
  Compass,
  Expand,
  Eye,
  EyeOff,
  Fingerprint,
  Focus,
  Globe2,
  GraduationCap,
  HeartPulse,
  Layers,
  Maximize2,
  Menu,
  Microscope,
  Minus,
  MousePointer2,
  Move,
  Music2,
  Orbit,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  ScanLine,
  Search,
  Settings2,
  SlidersHorizontal,
  Tag,
  Undo2,
  Volume2,
  VolumeX,
  Waypoints,
  X,
} from "lucide-react";
import Viewer, { stats } from "./Viewer";
import {
  articles,
  fieldNames,
  resolve,
  sourcePage,
  systems,
  textBase,
  zhName,
  sysChapter,
  type Part,
  type Sys,
} from "./data";
import {
  initial,
  persist,
  read,
  setLang,
  speak,
  sysName,
  useMuseum,
  useT,
  type CameraPose,
  type Scene,
} from "./store";
import { Diagram, Science } from "./Science";
import { micro, processes, tours } from "./exhibits";
type Modal =
  | ""
  | "search"
  | "settings"
  | "sources"
  | "fav"
  | "tours"
  | "process"
  | "micro"
  | "learn"
  | "help"
  | "detail"
  | "systems";
const directions = [
  ["front", "正面", "Anterior"],
  ["back", "背面", "Posterior"],
  ["side", "侧面", "Lateral"],
  ["top", "顶部", "Superior"],
];
const tourCopy = [
  ["依次观察头部、胸腔与四肢。", "Explore the head, thorax and limbs."],
  [
    "沿着心脏与肺，追踪血液的流向。",
    "Trace blood through the heart and lungs.",
  ],
  [
    "从气道深入肺泡，观察气体交换。",
    "Follow air from the trachea to the alveoli.",
  ],
  ["跟随食物经过消化道。", "Follow food through the digestive tract."],
  ["探索脑的结构与神经信号。", "Discover brain structure and neural signals."],
  ["观察骨骼与肌纤维的配合。", "See bones and muscle fibers at work."],
  ["跨越器官、细胞与分子尺度。", "Move from organs to cells and molecules."],
];
function IconBtn({
  children,
  label,
  onClick,
  active = false,
  disabled = false,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={"ib " + (active ? "on" : "")}
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
function speakOff() {
  window.speechSynthesis?.cancel();
}
function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const old = document.activeElement as HTMLElement;
    const el = ref.current;
    const list = () =>
      Array.from(
        el?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,select,a[href]",
        ) ?? [],
      );
    (
      el?.querySelector<HTMLElement>("input[type=search]") ?? list()[0]
    )?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const a = list();
      if (e.shiftKey && document.activeElement === a[0]) {
        e.preventDefault();
        a.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === a.at(-1)) {
        e.preventDefault();
        a[0]?.focus();
      }
    };
    el?.addEventListener("keydown", trap);
    return () => {
      old?.focus();
      el?.removeEventListener("keydown", trap);
    };
  }, []);
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        className={"dialog " + (wide ? "wide" : "")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <h2>{title}</h2>
          <IconBtn label="关闭 / Close" onClick={close}>
            <X />
          </IconBtn>
        </header>
        {children}
      </div>
    </div>
  );
}
function organName(id: string, parts: Part[], en: boolean) {
  const a = articles.find((a) => a.id === id),
    p = parts.find((p) => p.id === id);
  return a ? (en ? a.en : a.zh) : p ? (en ? p.name : zhName(p)) : id;
}
function fullText(id: string, parts: Part[], en: boolean) {
  const a = articles.find((a) => a.id === id);
  return a
    ? (en ? a.enFields : a.zhFields).join(" ")
    : organName(id, parts, en);
}
function App() {
  const state = useMuseum(),
    { scene: s, parts, lang, patch, go } = state,
    t = useT(),
    en = lang === "en",
    l = en ? 1 : 0;
  const [modal, open] = useState<Modal>(""),
    [panel, setPanel] = useState(""),
    [tab, setTab] = useState(0),
    [toast, tell] = useState(""),
    [assetError, assetErr] = useState(""),
    [allSys, expandSys] = useState(false),
    [scienceStart, setScience] = useState("");
  const [route, setRoute] = useState(-1),
    [station, step] = useState(0),
    [playing, play] = useState(false),
    [voice, voiceOn] = useState(false),
    [music, musicOn] = useState(false);
  const [paired, pair] = useState(() => read("paired", true)),
    [wide, setWide] = useState(() => matchMedia("(min-width:1101px)").matches);
  useEffect(() => {
    const mq = matchMedia("(min-width:1101px)");
    const update = () => setWide(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const beforeIso = useRef<{ scene: Scene; pose: CameraPose | null } | null>(
    null,
  );
  const before = useRef<{ scene: Scene; pose: CameraPose | null } | null>(null);
  const [quiz, setQuiz] = useState(-1),
    [answered, answer] = useState(""),
    [score, setScore] = useState(() => read("score", { correct: 0, total: 0 }));
  const [quizMode, quizType] = useState("recognize");
  const id = s.selected.at(-1) ?? "",
    art = articles.find((a) => a.id === id),
    p = parts.find((p) => p.id === id),
    sys = art?.sys ?? p?.sys ?? "cardiac";
  const sysRow = systems.find((x) => x[0] === sys)!;
  const Icon = sysRow[3];
  const name = organName(id, parts, en),
    plate =
      art?.plate ??
      ([
        "FJ3149",
        "FJ2561",
        "FJ1796",
        "FJ3142",
        "FJ2810",
        "FJ1317",
        "FJ2573",
        "FJ2566",
        "FJ3200",
      ].includes(id)
        ? id
        : null);
  const selectedParts = resolve(s.selected, parts);
  const visibleCount = s.visible.length;
  const [readAloud, reading] = useState(false);
  useEffect(() => {
    reading(false);
    speakOff();
  }, [id]);
  useEffect(() => {
    if (!toast) return;
    const tm = setTimeout(() => tell(""), 2800);
    return () => clearTimeout(tm);
  }, [toast]);
  useEffect(() => {
    fetch("./models/catalog.json")
      .then((r) => {
        if (!r.ok) throw Error(r.statusText);
        return r.json();
      })
      .then((parts) => useMuseum.setState({ parts }))
      .catch((e) => assetErr(String(e)));
    Object.assign(window, { museumStats: stats });
  }, []);
  const canCompare =
    wide &&
    route < 0 &&
    quiz < 0 &&
    s.isolate.length === 0 &&
    s.visible.length > 1 &&
    !s.reveal &&
    s.clip === "off" &&
    s.explode === 0 &&
    s.layer === "exhibit" &&
    state.framing === "whole";
  const compareOn = canCompare && paired;
  function openModal(m: Modal) {
    if (["", "learn", "process", "micro", "search"].includes(m)) {
      if (route >= 0) endRoute();
      if (quiz >= 0) endQuiz();
    } else if (route >= 0) {
      play(false);
      speakOff();
    }
    setPanel("");
    setScience("");
    open(m);
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (modal) open("");
        else if (panel) setPanel("");
        else if (route >= 0) endRoute();
        else if (quiz >= 0) endQuiz();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openModal("search");
      }
      if (
        e.ctrlKey &&
        e.key.toLowerCase() === "z" &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        state.undo();
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [modal, panel, route, quiz]);
  function locate(key: string) {
    if (!s.isolate.length) beforeIso.current = { scene: s, pose: state.pose };
    open("");
    setPanel("");
    const ps = resolve([key], parts);
    patch({
      selected: [key],
      isolate: [key],
      visible: [...new Set(ps.map((x) => x.sys))],
      layer: "all",
      hidden: [],
      clip: "off",
      reveal: false,
      explode: 0,
      partOpacity: {},
      opacity: {},
    });
    state.select(key);
    go("focus", key);
  }
  function isolate() {
    if (s.isolate.length) {
      const prev = beforeIso.current;
      patch({
        ...(prev?.scene ?? initial()),
        selected: s.selected,
        isolate: [],
      });
      if (prev?.pose) go("restore", undefined, prev.pose);
      else go("front");
      beforeIso.current = null;
    } else if (id) {
      beforeIso.current = { scene: s, pose: state.pose };
      patch({
        isolate: s.selected,
        layer: "all",
        explode: 0,
        clip: "off",
        reveal: false,
      });
      go("focus", id);
    }
  }
  const returnFromWindow = useRef<{
    scene: Scene;
    pose: CameraPose | null;
  } | null>(null);
  function revealStructure() {
    if (!id) return;
    if (s.reveal) {
      const saved = returnFromWindow.current;
      patch(saved?.scene ?? { reveal: false });
      if (saved?.pose) go("restore", undefined, saved.pose);
      returnFromWindow.current = null;
      return;
    }
    returnFromWindow.current = { scene: s, pose: state.pose };
    const body = s.isolate.length ? (beforeIso.current?.scene ?? initial()) : s;
    patch({
      ...body,
      selected: [id],
      isolate: [],
      hidden: body.hidden.filter((k) => !selectedParts.some((p) => p.id === k)),
      visible: [...new Set([...body.visible, sys])],
      opacity: { ...body.opacity, [sys]: 1 },
      partOpacity: {},
      explode: 0,
      clip: "off",
      reveal: true,
      revealTarget: id,
    });
    go("context", id);
  }
  function regionView(key: string) {
    if (route >= 0) endRoute();
    if (quiz >= 0) endQuiz();
    setPanel("");
    if (s.isolate.length || route >= 0 || quiz >= 0) patch(initial());
    else patch({ reveal: false });
    go(key === "whole" ? "front" : "region", key);
  }
  function backup() {
    before.current = { scene: s, pose: state.pose };
  }
  function recover() {
    const b = before.current;
    if (b) {
      patch(b.scene);
      if (b.pose) go("restore", undefined, b.pose);
      before.current = null;
    }
  }
  function beginRoute(r: number) {
    if (route < 0 && quiz < 0) backup();
    setQuiz(-1);
    open("");
    setPanel("");
    setRoute(r);
    step(0);
    play(true);
  }
  function endRoute() {
    setRoute(-1);
    play(false);
    musicOn(false);
    speakOff();
    recover();
  }
  useEffect(() => {
    useMuseum.setState({ tourOrbit: route >= 0 && playing });
    return () => useMuseum.setState({ tourOrbit: false });
  }, [route, playing]);
  const routeKey = route < 0 ? "" : tours[route].stops[station];
  const microStop = micro.find((x) => x.id === routeKey);
  const tourProcess =
    route === 1
      ? "pulse"
      : route === 2
        ? "breath"
        : route === 3
          ? "digestion"
          : route === 4
            ? "signal"
            : route === 5
              ? "motion"
              : "";
  useEffect(() => {
    if (route < 0) return;
    const key = tours[route].stops[station];
    const microscopic = micro.find((x) => x.id === key);
    if (key === "overview") {
      patch(initial());
      go("front");
    } else locate(microscopic?.part ?? key);
    const spoken = tourNotes[route][station][l];
    if (voice && playing) speak(spoken, lang);
    return () => speakOff();
  }, [route, station, lang, voice]);
  useEffect(() => {
    if (!music || !playing || route < 0) return;
    const ac = new AudioContext(),
      gain = ac.createGain();
    gain.gain.value = 0.023;
    gain.connect(ac.destination);
    const tones = [146.83, 220, 293.66].map((f) => {
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(gain);
      o.start();
      return o;
    });
    return () => {
      tones.forEach((o) => o.stop());
      void ac.close();
    };
  }, [music, playing, route]);
  const questions = [
    "heart",
    "lungs",
    "FJ2564",
    "FJ3145",
    "FJ3259",
    "brain",
    "FJ1433",
  ];
  const qid = questions[Math.max(0, quiz) % questions.length],
    qArt = articles.find((a) => a.id === qid)!;
  function beginQuiz(mode: string) {
    if (quiz < 0 && route < 0) backup();
    setRoute(-1);
    play(false);
    musicOn(false);
    quizType(mode);
    setQuiz(0);
    answer("");
    locate(questions[0]);
    patch({ labels: false });
  }
  function endQuiz() {
    setQuiz(-1);
    answer("");
    recover();
  }
  function choose(a: string) {
    if (answered) return;
    answer(a);
    const n = {
      correct: score.correct + (a === qid ? 1 : 0),
      total: score.total + 1,
    };
    setScore(n);
    persist("score", n);
  }
  function quizNext() {
    const q = (quiz + 1) % questions.length;
    setQuiz(q);
    answer("");
    locate(questions[q]);
    patch({ labels: false });
  }
  function save() {
    persist("view", { scene: s, pose: state.pose });
    tell(t("当前解剖视图已保存", "Dissection view saved"));
  }
  function toggleSystem(key: Sys) {
    patch({
      visible: s.visible.includes(key)
        ? s.visible.filter((x) => x !== key)
        : [...s.visible, key],
      isolate: [],
      ...(key === "skin" ? { layer: "all" as const } : {}),
    });
  }
  function say() {
    if (readAloud) {
      speakOff();
      reading(false);
    } else {
      reading(speak(fullText(id, parts, en), lang));
      if (!window.speechSynthesis)
        tell(t("此浏览器缺少语音引擎", "Speech synthesis unavailable"));
    }
  }
  function setQuality(n: number) {
    persist("quality", n);
    useMuseum.setState({ quality: n });
  }
  function showScience(m: "process" | "micro", key = "") {
    setScience(key);
    open(m);
  }
  const systemPlates: Record<Sys, string> = {
    skeletal: "skull",
    muscular: "FJ1433",
    cardiac: "heart",
    nervous: "brain",
    respiratory: "lungs",
    digestive: "liver",
    urinary: "FJ3145",
    endocrine: "FJ1796",
    immune: "FJ2561",
    reproductive: "FJ3142",
    skin: "FJ2810",
    sensory: "FJ1317",
  };
  function showSystems(list = systems) {
    return list.map(([key, cn, eng, SI, color]) => (
      <div
        key={key}
        className={
          "sysrow " +
          (s.visible.length === 1 && s.visible[0] === key ? "solo" : "")
        }
      >
        <button
          className="sysselect"
          onClick={() => {
            state.solo(key);
            open("");
          }}
          title={t("单独观察", "Isolate system")}
        >
          <span className="sys-thumb">
            <img
              src={"./plates/" + systemPlates[key] + ".webp"}
              alt=""
              loading="lazy"
            />
          </span>
          <span className="sys-caption">
            <strong>{en ? eng : cn}</strong>
            <small>{en ? cn : eng}</small>
          </span>
        </button>
        <button
          className={"eye " + (s.visible.includes(key) ? "visible" : "")}
          onClick={() => toggleSystem(key)}
          aria-label={(s.visible.includes(key) ? "隐藏 " : "显示 ") + cn}
          title={t("切换可见性", "Toggle visibility")}
        >
          {s.visible.includes(key) ? <Eye size={15} /> : <EyeOff size={15} />}
        </button>
      </div>
    ));
  }
  const currentDir = directions.find((a) => a[0] === state.dir) ?? [
    "oblique",
    "自由",
    "Free",
  ];
  const label = (a: string, b: string) => t(a, b);
  function facts(full = false) {
    return art ? (
      <div className="facts">
        {(full ? [0, 1, 2, 3, 4, 5] : tab === 0 ? [2, 0] : [1, 3, 4, 5]).map(
          (i) => (
            <section key={i}>
              <h4>{fieldNames[i][l]}</h4>
              <p>{(en ? art.enFields : art.zhFields)[i]}</p>
            </section>
          ),
        )}
      </div>
    ) : p ? (
      <div className="facts">
        <section>
          <h4>{t("数据记录", "Source record")}</h4>
          <p>
            {p.name} · {p.fma}
          </p>
        </section>
        <section>
          <h4>{t("模型空间尺寸", "Mesh dimensions")}</h4>
          <p>
            {p.box[1]
              .map((v, i) => Math.round((v - p.box[0][i]) * 1000))
              .join(" × ")}{" "}
            mm
            <br />
            {t("左右宽度 × 上下高度 × 前后深度", "Width × height × depth")}
          </p>
        </section>
        <section>
          <h4>{t("参考网格", "Reference mesh")}</h4>
          <p>
            BodyParts3D {p.revision} · {p.tri.toLocaleString()}{" "}
            {t("三角面", "triangles")}
          </p>
        </section>
        <p>
          {t(
            "该结构的独立中文释义与拉丁名待补录。",
            "An individual clinical note and Latin entry are pending.",
          )}
        </p>
      </div>
    ) : null;
  }
  return (
    <div className="app">
      <header className="topbar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            open("");
            if (route >= 0) endRoute();
            if (quiz >= 0) endQuiz();
            state.reset();
          }}
        >
          <div className="brandmark">
            <Fingerprint size={27} />
          </div>
          <div>
            <b>生命之躯</b>
            <small>HUMAN BODY EXPLORER</small>
          </div>
        </a>
        <nav>
          {(
            [
              [Compass, "解剖图谱", "Atlas", ""],
              [Activity, "生理剧场", "Physiology", "process"],
              [Microscope, "微观探索", "Microscopy", "micro"],
              [GraduationCap, "学习中心", "Learning", "learn"],
            ] as const
          ).map(([I, a, b, m]) => (
            <button
              key={a}
              className={
                modal === m ||
                (m === "" && !["process", "micro", "learn"].includes(modal))
                  ? "current"
                  : ""
              }
              onClick={() => openModal(m)}
            >
              <I size={16} />
              {t(a, b)}
            </button>
          ))}
        </nav>
        <div className="head-actions">
          <IconBtn
            label={t("我的收藏", "Bookmarks")}
            onClick={() => openModal("fav")}
          >
            <Bookmark />
          </IconBtn>
          <button className="language" onClick={setLang}>
            <Globe2 size={15} />
            {en ? "中文" : "EN"}
          </button>
          <span className="vline" />
          <IconBtn
            label={t("显示设置", "Settings")}
            onClick={() => openModal("settings")}
          >
            <Settings2 />
          </IconBtn>
        </div>
      </header>
      <main className="museum">
        <div className="pagehead">
          <div>
            <div className="overline">
              <span /> HUMAN BODY EXPLORER
            </div>
            <h1>
              {t("人体解剖图谱", "Anatomical Atlas")}
              <i>{en ? "生命之躯" : "Anatomical Atlas"}</i>
            </h1>
          </div>
          <button className="primary" onClick={() => openModal("tours")}>
            <Play size={15} fill="currentColor" />
            {t("开始科普巡航", "Start guided tour")}
          </button>
        </div>
        <div className="workspace">
          <aside className="systems card">
            <div className="card-title">
              <Layers size={17} />
              <h3>{t("系统图层", "System layers")}</h3>
              <span className="count">12</span>
            </div>
            <button className="searchbox" onClick={() => openModal("search")}>
              <Search size={15} />
              <span>{t("搜索解剖结构", "Search structures")}</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className={"allmodel " + (s.visible.length > 1 ? "active" : "")}
              onClick={() => state.reset()}
            >
              <Box size={18} />
              {t("全身综合视图", "Whole-body atlas")}
              <ChevronRight size={14} />
            </button>
            <div className="sectionlabel">
              {t("人体系统", "Body systems")}
              <span>
                {visibleCount} {t("个可见", "visible")}
              </span>
            </div>
            <div className={"syslist " + (allSys ? "expanded" : "")}>
              {showSystems()}
            </div>
            <button
              className="more"
              onClick={() => {
                expandSys(!allSys);
                openModal("systems");
              }}
            >
              {t("管理全部图层", "Manage all layers")}
              <SlidersHorizontal size={13} />
            </button>
            <div className="layers-bottom">
              <label>
                <Layers size={14} />
                {t("解剖层级", "Dissection layer")}
              </label>
              <select
                aria-label="解剖层级"
                value={s.layer}
                onChange={(e) => {
                  const layer = e.target.value as Scene["layer"];
                  patch({
                    layer,
                    visible:
                      layer === "all"
                        ? systems.map((x) => x[0])
                        : systems
                            .filter((x) => x[0] !== "skin")
                            .map((x) => x[0]),
                    isolate: [],
                  });
                }}
              >
                <option value="exhibit">
                  {t("综合解剖", "Exhibition dissection")}
                </option>
                <option value="all">{t("完整外层", "All layers")}</option>
                <option value="deep">{t("深层结构", "Deep structures")}</option>
                <option value="skeleton">
                  {t("骨骼层", "Skeletal layer")}
                </option>
              </select>
            </div>
          </aside>
          <section
            className={"stage card " + (compareOn ? "compare-mode" : "")}
            id="stage"
          >
            <div className="stagegrid" />
            <div className="stage-meta">
              <div className="live">
                <span />
                {t("解剖观察台", "Anatomy studio")}
              </div>
              <small>
                BODY PARTS 3D <b>/</b> ADULT MALE
              </small>
            </div>
            <button
              className="viewselect"
              onClick={() => setPanel(panel === "view" ? "" : "view")}
            >
              <Box size={14} />
              {currentDir[en ? 2 : 1]}
              {en ? "" : "观"}
              <ChevronDown size={12} />
            </button>
            {quiz < 0 && route < 0 && (
              <div
                className="region-nav"
                aria-label={t("观察部位", "Regional views")}
              >
                {[
                  ["whole", "全身", "Whole body"],
                  ["head", "头颈", "Head"],
                  ["thorax", "胸部", "Chest"],
                  ["abdomen", "腹部", "Abdomen"],
                  ["legs", "下肢", "Legs"],
                ].map(([key, cn, eng]) => (
                  <button
                    key={key}
                    aria-pressed={
                      state.framing === key && !s.isolate.length && !s.reveal
                    }
                    onClick={() => regionView(key)}
                  >
                    {t(cn, eng)}
                  </button>
                ))}
              </div>
            )}
            {s.reveal && !s.isolate.length && s.clip === "off" && (
              <button className="window-status" onClick={revealStructure}>
                <Focus size={14} />
                {t("原位开窗", "In situ window")} <X size={12} />
              </button>
            )}
            <div className="ruler" />
            <div className="pedestal" />
            <Viewer />
            {compareOn && <SkeletonComparison />}
            {canCompare && (
              <button
                className="compare-toggle"
                aria-pressed={paired}
                onClick={() => {
                  persist("paired", !paired);
                  pair(!paired);
                }}
              >
                <Layers size={13} />
                {t("骨骼对照", "Compare skeleton")}
              </button>
            )}
            {assetError && <div className="load-meter">{assetError}</div>}
            <div className="zoom">
              <IconBtn
                label={t("放大", "Zoom in")}
                onClick={() => go("zoomIn")}
              >
                <Plus />
              </IconBtn>
              <IconBtn
                label={t("缩小", "Zoom out")}
                onClick={() => go("zoomOut")}
              >
                <Minus />
              </IconBtn>
              <span />
              <IconBtn
                label={t("重置相机", "Reframe")}
                onClick={() => go("front")}
              >
                <Focus />
              </IconBtn>
              <IconBtn
                label={t("全屏观察", "Fullscreen")}
                onClick={() => {
                  if (document.fullscreenElement)
                    void document.exitFullscreen();
                  else
                    void document.getElementById("stage")?.requestFullscreen();
                }}
              >
                <Expand />
              </IconBtn>
            </div>
            <div className="toolbar">
              {(
                [
                  [MousePointer2, "选择", "Select", "pick"],
                  [Tag, "标签", "Labels", "labels"],
                  [ScanLine, "剖切", "Section", "cut"],
                  [Layers, "拆解", "Explode", "explode"],
                  [SlidersHorizontal, "工具", "Tools", "tools"],
                ] as const
              ).map(([I, cn, eng, k]) => (
                <button
                  key={k}
                  className={
                    panel === k ||
                    (k === "labels" && s.labels) ||
                    (k === "pick" && !panel)
                      ? "active"
                      : ""
                  }
                  title={t(cn, eng)}
                  onClick={() => {
                    if (k === "labels") patch({ labels: !s.labels });
                    else setPanel(panel === k ? "" : k);
                  }}
                >
                  <I size={17} />
                  <span>{t(cn, eng)}</span>
                </button>
              ))}
            </div>
            {panel && (
              <div className={"toolpop " + (panel === "view" ? "views" : "")}>
                <header>
                  <b>
                    {
                      (
                        {
                          view: t("快捷视角", "Viewpoints"),
                          pick: t("结构选择", "Selection"),
                          cut: t("几何剖切", "Section plane"),
                          explode: t("爆炸拆解", "Exploded view"),
                          tools: t("虚拟解剖", "Dissection tools"),
                        } as Record<string, string>
                      )[panel]
                    }
                  </b>
                  <IconBtn label="关闭 / Close" onClick={() => setPanel("")}>
                    <X size={14} />
                  </IconBtn>
                </header>
                {panel === "view" && (
                  <div className="choices">
                    {directions.map((a) => (
                      <button
                        key={a[0]}
                        onClick={() => {
                          go(a[0]);
                          setPanel("");
                        }}
                      >
                        {a[en ? 2 : 1]}
                      </button>
                    ))}
                  </div>
                )}
                {panel === "pick" && (
                  <>
                    <p>
                      {t(
                        "单击选择结构，Shift + 单击多选，双击聚焦。",
                        "Click to select, Shift-click to add, double-click to focus.",
                      )}
                    </p>
                    <button onClick={() => openModal("search")}>
                      <Search size={14} />
                      {t("搜索并定位", "Find a structure")}
                    </button>
                  </>
                )}
                {panel === "cut" && (
                  <>
                    <select
                      value={s.clip}
                      onChange={(e) =>
                        patch({ clip: e.target.value as Scene["clip"], cut: 0 })
                      }
                    >
                      {[
                        ["off", "关闭", "Off"],
                        ["x", "矢状面", "Sagittal"],
                        ["y", "横断面", "Transverse"],
                        ["z", "冠状面", "Coronal"],
                      ].map((a) => (
                        <option key={a[0]} value={a[0]}>
                          {a[en ? 2 : 1]}
                        </option>
                      ))}
                    </select>
                    <input
                      onPointerDown={() => patch({})}
                      onKeyDown={() => patch({})}
                      aria-label="剖切位置"
                      type="range"
                      min="-1"
                      max="1"
                      step=".005"
                      value={s.cut}
                      disabled={s.clip === "off"}
                      onChange={(e) => patch({ cut: +e.target.value }, false)}
                    />
                    <small>
                      {t(
                        "金色轮廓为平面与网格的真实交线。",
                        "Gold contours trace mesh–plane intersections.",
                      )}
                    </small>
                  </>
                )}
                {panel === "explode" && (
                  <>
                    <input
                      onPointerDown={() => patch({})}
                      onKeyDown={() => patch({})}
                      aria-label="拆解距离"
                      type="range"
                      min="0"
                      max="1.5"
                      step=".025"
                      value={s.explode}
                      onChange={(e) =>
                        patch({ explode: +e.target.value }, false)
                      }
                    />
                    <button onClick={() => patch({ explode: 0 })}>
                      {t("复位结构", "Reassemble")}
                    </button>
                  </>
                )}
                {panel === "tools" && (
                  <>
                    <div className="choices">
                      <button onClick={isolate}>
                        <Focus size={14} />
                        {t("独立观察", "Isolate")}
                      </button>
                      <button
                        onClick={() =>
                          patch({
                            hidden: [
                              ...new Set([
                                ...s.hidden,
                                ...selectedParts.map((x) => x.id),
                              ]),
                            ],
                          })
                        }
                      >
                        <EyeOff size={14} />
                        {t("隐藏选中", "Hide selected")}
                      </button>
                      <button
                        onClick={state.undo}
                        disabled={!state.history.length}
                      >
                        <Undo2 size={14} />
                        {t("撤销", "Undo")}
                      </button>
                      <button
                        onClick={() => {
                          patch({
                            ...initial(),
                            layer: "all",
                            visible: systems.map((x) => x[0]),
                          });
                          go("front");
                        }}
                      >
                        <RotateCcw size={14} />
                        {t("全部恢复", "Restore all")}
                      </button>
                      <button onClick={save}>
                        <Save size={14} />
                        {t("保存视图", "Save view")}
                      </button>
                      <button
                        onClick={() => {
                          const b = read<{
                            scene: Scene;
                            pose: CameraPose;
                          } | null>("view", null);
                          if (b) {
                            patch(b.scene);
                            go("restore", undefined, b.pose);
                          } else
                            tell(t("尚无已保存的视图", "No saved view yet"));
                        }}
                      >
                        <BookOpen size={14} />
                        {t("读取视图", "Load view")}
                      </button>
                    </div>
                    <label>
                      {t("选中结构透明度", "Selected opacity")}
                      <input
                        onPointerDown={() => patch({})}
                        onKeyDown={() => patch({})}
                        type="range"
                        min="0"
                        max="1"
                        step=".05"
                        value={s.partOpacity[selectedParts[0]?.id] ?? 1}
                        onChange={(e) =>
                          patch(
                            {
                              partOpacity: {
                                ...s.partOpacity,
                                ...Object.fromEntries(
                                  selectedParts.map((p) => [
                                    p.id,
                                    +e.target.value,
                                  ]),
                                ),
                              },
                            },
                            false,
                          )
                        }
                      />
                    </label>
                  </>
                )}
              </div>
            )}
            <div className="stage-status">
              <span>
                <Orbit size={12} />
                {t("拖动旋转", "Drag to rotate")}
              </span>
              <span className="mouse-hint">
                {t("滚轮缩放", "Scroll to zoom")}
              </span>
              <span className="touch-hint">
                {t("双指缩放或平移", "Pinch to zoom · two fingers to pan")}
              </span>
              <span className="mouse-hint">
                {t("右键平移", "Right-drag to pan")}
              </span>
              <button
                aria-label={t("操作帮助", "Viewer help")}
                onClick={() => openModal("help")}
              >
                <CircleHelp size={13} />
              </button>
            </div>
          </section>
          <aside className="detail card">
            <div className="card-title">
              <BookOpen size={17} />
              <h3>
                {route >= 0
                  ? t("巡航导览", "Guided tour")
                  : quiz >= 0
                    ? t("识别练习", "Identification")
                    : t("结构档案", "Structure record")}
              </h3>
              <span className="smallmono">
                {route >= 0 ? "TOUR" : quiz >= 0 ? "QUIZ" : "SPECIMEN"}
              </span>
            </div>
            {route >= 0 ? (
              <div className="routebox">
                <div className="overline">GUIDED TOUR</div>
                <h2>{tours[route].name[l]}</h2>
                <div className="plate-art">
                  {microStop || tourProcess ? (
                    <Diagram
                      id={microStop?.id ?? tourProcess}
                      play={playing}
                      lang={lang}
                    />
                  ) : (
                    <img
                      src={
                        "./plates/" + (art?.plate ?? tours[route].art) + ".webp"
                      }
                    />
                  )}
                </div>
                <small>
                  {station + 1} / {tours[route].stops.length}
                </small>
                <h3>
                  {microStop?.name[l] ??
                    (routeKey === "overview"
                      ? t("人体全景", "Whole body")
                      : name)}
                </h3>
                <p>{tourNotes[route][station][l]}</p>
                {microStop && <small>{microStop.scale?.[l]}</small>}
                <input
                  aria-label="巡航进度"
                  type="range"
                  min="0"
                  max={tours[route].stops.length - 1}
                  value={station}
                  onChange={(e) => step(+e.target.value)}
                />
                <TourClock
                  station={route + "-" + station}
                  playing={playing}
                  onFinish={() =>
                    station < tours[route].stops.length - 1
                      ? step(station + 1)
                      : play(false)
                  }
                />
                <div className="tour-controls">
                  <IconBtn
                    label="上站 / Previous"
                    onClick={() => step(Math.max(0, station - 1))}
                  >
                    <ChevronLeft />
                  </IconBtn>
                  <IconBtn
                    label="暂停或继续 / Play pause"
                    onClick={() => {
                      play(!playing);
                      if (playing) speakOff();
                      else if (voice) speak(tourNotes[route][station][l], lang);
                    }}
                  >
                    {playing ? <Pause /> : <Play />}
                  </IconBtn>
                  <IconBtn
                    label="下站 / Next"
                    onClick={() =>
                      step(Math.min(station + 1, tours[route].stops.length - 1))
                    }
                  >
                    <ChevronRight />
                  </IconBtn>
                  <IconBtn
                    label="语音 / Narration"
                    active={voice}
                    onClick={() => voiceOn(!voice)}
                  >
                    <Volume2 />
                  </IconBtn>
                  <IconBtn
                    label="音乐 / Music"
                    active={music}
                    onClick={() => musicOn(!music)}
                  >
                    <Music2 />
                  </IconBtn>
                </div>
                <button className="outline" onClick={endRoute}>
                  {t("退出巡航", "End tour")}
                </button>
              </div>
            ) : quiz >= 0 ? (
              <div className="routebox">
                <div className="overline">STUDY LAB</div>
                <h2>
                  {quizMode === "recognize"
                    ? t("识别当前结构", "Identify this structure")
                    : t("结构与功能", "Structure and function")}
                </h2>
                <p>
                  {quizMode === "recognize"
                    ? t(
                        "旋转模型，从下列名称中选择答案。",
                        "Rotate the model and choose its name.",
                      )
                    : (en ? qArt.enFields : qArt.zhFields)[2]}
                </p>
                {[0, 2, 4, 6]
                  .map(
                    (_, i) =>
                      questions[
                        (quiz + [0, 2, 4, 6][(i + quiz + 1) % 4]) %
                          questions.length
                      ],
                  )
                  .map((key) => (
                    <button
                      className={
                        "quizchoice " +
                        (answered && key === qid ? "correct" : "")
                      }
                      key={key}
                      disabled={!!answered}
                      onClick={() => choose(key)}
                    >
                      {organName(key, parts, en)}
                    </button>
                  ))}
                {answered && (
                  <p>
                    {answered === qid
                      ? t("回答正确。", "Correct.")
                      : t("正确答案为 ", "Correct answer: ") +
                        organName(qid, parts, en)}
                    <br />
                    {(en ? qArt.enFields : qArt.zhFields)[2]}
                  </p>
                )}
                <button
                  className="outline"
                  disabled={!answered}
                  onClick={quizNext}
                >
                  {t("下一题", "Next")}
                </button>
                <button className="more" onClick={endQuiz}>
                  {t("结束练习", "Finish")}
                </button>
              </div>
            ) : (
              <>
                <div className="specplate">
                  {id && parts.length > 0 && <Specimen id={id} />}
                  <span className="turn-hint">
                    <Orbit size={12} />
                    {t("拖动旋转", "Drag to rotate")}
                  </span>
                  <small>
                    {art
                      ? "FIG. " +
                        String(articles.indexOf(art) + 1).padStart(3, "0")
                      : p?.fma}
                  </small>
                  <span className="plate-cross">+</span>
                  <i />
                </div>
                <div className="detail-scroll">
                  <div className="system-pill">
                    <i style={{ background: sysRow[4] }} />
                    {sysName(sys, en)}
                  </div>
                  <div className="specname">
                    <h2>{name || t("未选择结构", "No selection")}</h2>
                    <IconBtn
                      label={t("收藏结构", "Bookmark structure")}
                      active={state.fav.includes(id)}
                      onClick={() => id && state.star(id)}
                    >
                      <Bookmark
                        fill={state.fav.includes(id) ? "currentColor" : "none"}
                      />
                    </IconBtn>
                  </div>
                  <div className="latin">
                    {art ? art.en + "  /  " + art.latin : p?.name}
                  </div>
                  <div className="tabs">
                    {[t("概览", "Overview"), t("解剖学", "Anatomy")].map(
                      (v, i) => (
                        <button
                          key={i}
                          className={tab === i ? "active" : ""}
                          onClick={() => setTab(i)}
                        >
                          {v}
                        </button>
                      ),
                    )}
                    <button
                      className="read"
                      title={t("朗读档案", "Read aloud")}
                      onClick={say}
                    >
                      {readAloud ? (
                        <VolumeX size={15} />
                      ) : (
                        <Volume2 size={15} />
                      )}
                    </button>
                  </div>
                  {facts()}
                  <button
                    className="record-link"
                    onClick={() => openModal("detail")}
                  >
                    {t("完整结构档案", "Full structure record")}{" "}
                    <ArrowUpRight size={13} />
                  </button>
                </div>
                <div className="observe-actions">
                  <button
                    className={"isolate in-situ " + (s.reveal ? "active" : "")}
                    disabled={!id}
                    onClick={revealStructure}
                  >
                    <Eye size={15} />
                    {s.reveal
                      ? t("退出开窗", "Close window")
                      : t("原位观察", "View in situ")}
                  </button>
                  <button className="isolate" disabled={!id} onClick={isolate}>
                    <Focus size={15} />
                    {s.isolate.length
                      ? t("返回整体观察", "Return to body")
                      : t("独立观察结构", "Isolate structure")}
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
        <div className="shelfhead">
          <div>
            <span className="tiny-line" />
            <h2>{t("精选探索路线", "Curated journeys")}</h2>
            <small>GUIDED EXPLORATIONS</small>
          </div>
          <button onClick={() => openModal("tours")}>
            {t("全部路线", "All journeys")}
            <ArrowRight size={14} />
          </button>
        </div>
        <div className="shelf">
          {[1, 2, 4].map((r, i) => (
            <button
              key={r}
              className={"journey j" + i}
              onClick={() => beginRoute(r)}
            >
              <div className="journeytext">
                <small>
                  GUIDED TOUR <span>/</span> 0{i + 1}
                </small>
                <h3>
                  {
                    [
                      t("心血循环之旅", "The circulatory journey"),
                      t("一次呼吸的旅程", "A single breath"),
                      t("探秘大脑与神经", "Inside the nervous system"),
                    ][i]
                  }
                </h3>
                <span className="playlink">
                  <Play size={10} fill="currentColor" />
                  {tours[r].stops.length} {t("个观察站", "stations")}
                </span>
              </div>
              <img src={"./plates/" + tours[r].art + ".webp"} alt="" />
              <span className="jgo">
                <ArrowUpRight size={14} />
              </span>
            </button>
          ))}
        </div>
        <footer>
          <span>
            <i /> BodyParts3D · {parts.length.toLocaleString()}{" "}
            {t("个参考网格", "reference meshes")}
          </span>
          <button onClick={() => openModal("sources")}>
            {t("数据来源与授权", "Sources and credits")}
            <ArrowUpRight size={12} />
          </button>
        </footer>
      </main>
      {modal && (
        <Dialog
          wide={[
            "micro",
            "process",
            "tours",
            "systems",
            "learn",
            "detail",
          ].includes(modal)}
          close={() => open("")}
          title={
            (
              {
                search: t("搜索解剖结构", "Find a structure"),
                settings: t("显示设置", "Display settings"),
                sources: t("数据来源与授权", "Sources and credits"),
                fav: t("学习收藏", "Bookmarks"),
                tours: t("自动科普巡航", "Guided journeys"),
                process: t("生理剧场", "Physiology theatre"),
                micro: t("微观探索", "Microscopy"),
                learn: t("学习中心", "Learning center"),
                help: t("观察窗操作", "Viewport controls"),
                detail: t("完整结构档案", "Structure record"),
                systems: t("管理系统图层", "Manage system layers"),
              } as Record<string, string>
            )[modal]
          }
        >
          {modal === "search" && (
            <StructureSearch parts={parts} locate={locate} />
          )}
          {modal === "systems" && (
            <div className="manage">
              {systems.map(([key, cn, eng, SI, color]) => (
                <div key={key}>
                  <SI size={18} color={color} />
                  <button
                    onClick={() => {
                      state.solo(key);
                      open("");
                    }}
                  >
                    {en ? eng : cn}
                    <small>
                      {parts.filter((p) => p.sys === key).length}{" "}
                      {t("个网格", "meshes")}
                    </small>
                  </button>
                  <input
                    onPointerDown={() => patch({})}
                    onKeyDown={() => patch({})}
                    type="range"
                    aria-label={cn + "透明度"}
                    min="0"
                    max="1"
                    step=".05"
                    value={s.opacity[key] ?? 1}
                    onChange={(e) =>
                      patch(
                        { opacity: { ...s.opacity, [key]: +e.target.value } },
                        false,
                      )
                    }
                  />
                  <IconBtn
                    label={cn + " visibility"}
                    active={s.visible.includes(key)}
                    onClick={() => toggleSystem(key)}
                  >
                    {s.visible.includes(key) ? <Eye /> : <EyeOff />}
                  </IconBtn>
                </div>
              ))}
            </div>
          )}
          {modal === "systems" && (
            <p className="coverage-note">
              {t(
                "收录范围随系统而异。免疫层含脾和胸腺叶，内分泌层含垂体、松果体和肾上腺。神经层以脑和部分脑神经为主，完整脊髓、外周神经及淋巴管网待补。",
                "Coverage varies by system. Immune surfaces include spleen and thymic lobes. Endocrine surfaces include pituitary, pineal and adrenal glands. Nervous coverage emphasizes the brain and some cranial nerves. The full cord, peripheral nerves and lymphatic network are pending.",
              )}
            </p>
          )}
          {modal === "settings" && (
            <div className="modalbody">
              <h3>{t("渲染画质", "Rendering quality")}</h3>
              <div className="choices">
                {["Low", "Medium", "High", "Ultra"].map((v, i) => (
                  <button
                    className={state.quality === i ? "selected" : ""}
                    key={v}
                    onClick={() => setQuality(i)}
                  >
                    {en ? v : ["低", "中", "高", "极高"][i]}
                  </button>
                ))}
              </div>
              <p>
                {t(
                  "高画质在全身观察时使用轻量网格，聚焦时切换细节网格。极高画质始终载入细节网格。",
                  "High uses lighter geometry for whole-body views and detailed geometry when focusing. Ultra always loads detailed geometry.",
                )}
              </p>
              <h3>{t("参考标本", "Reference specimen")}</h3>
              <p>
                {t(
                  "成年男性，具体年龄未记录。女性模型尚未收录。",
                  "Adult male. Exact age unspecified. A female reference is pending.",
                )}
              </p>
              <button className="outline" onClick={() => openModal("sources")}>
                {t("查看来源与授权", "Review source credits")}
                <ArrowUpRight size={14} />
              </button>
            </div>
          )}
          {modal === "sources" && (
            <div className="modalbody">
              <h3>BodyParts3D</h3>
              <p>
                BodyParts3D, © The Database Center for Life Science licensed
                under CC Attribution 4.0 International.
              </p>
              <p>
                {t(
                  "4.0 原始 OBJ 经统一轴变换、简化与 Meshopt 压缩。3.0 补充肺叶与肌肉表面按 CC BY-SA 2.1 Japan 再分发。系统颜色为教学配色。",
                  "Version 4.0 OBJ surfaces are transformed, decimated and compressed. Supplementary 3.0 lung and muscle surfaces retain CC BY-SA 2.1 Japan. Colors are educational.",
                )}
              </p>
              <a href={sourcePage} target="_blank" rel="noreferrer">
                DBCLS · BodyParts3D ↗
              </a>
              <h3>OpenStax · Anatomy and Physiology 2e</h3>
              <p>
                {t(
                  "科普文字为教材内容的原创概述。器官条目与动态演示均提供章节链接。",
                  "Educational notes summarize textbook concepts. Articles and demonstrations link to their source chapters.",
                )}
              </p>
              <a href="./CREDITS.html" target="_blank">
                {t("完整来源、版本与署名", "Full credits and version details")}{" "}
                ↗
              </a>
            </div>
          )}
          {modal === "fav" && (
            <div className="resultlist">
              {!state.fav.length && (
                <div className="empty">
                  <Bookmark size={26} />
                  <p>
                    {t(
                      "在结构档案中点击书签，即可收藏。",
                      "Use the bookmark in a structure record to save it here.",
                    )}
                  </p>
                </div>
              )}
              {state.fav.map((key) => (
                <button key={key} onClick={() => locate(key)}>
                  {organName(key, parts, en)}
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          )}
          {modal === "detail" && (
            <div className="modalbody record">
              <div className="recordhero">
                {plate && <img src={"./plates/" + plate + ".webp"} alt="" />}
                <div>
                  <small>{sysName(sys, en)}</small>
                  <h2>{name}</h2>
                  <i>
                    {art?.en ?? p?.name} · {art?.latin ?? p?.fma}
                  </i>
                </div>
              </div>
              {facts(true)}
              <div className="choices related">
                {processes
                  .filter((e) => e.part === id)
                  .map((e) => (
                    <button
                      key={e.id}
                      onClick={() => showScience("process", e.id)}
                    >
                      <Activity size={14} />
                      {e.name[l]}
                    </button>
                  ))}
                {micro
                  .filter((e) => e.part === id)
                  .map((e) => (
                    <button
                      key={e.id}
                      onClick={() => showScience("micro", e.id)}
                    >
                      <Microscope size={14} />
                      {e.name[l]}
                    </button>
                  ))}
              </div>
              <h4>{t("资料来源", "Sources")}</h4>
              <a
                href={
                  textBase + (art?.page ?? sysChapter[sys] + "-introduction")
                }
                target="_blank"
                rel="noreferrer"
              >
                OpenStax · Anatomy and Physiology 2e ↗
              </a>
              <p>
                <a href={sourcePage} target="_blank" rel="noreferrer">
                  BodyParts3D · {selectedParts.length}{" "}
                  {t("个源网格", "source meshes")} ↗
                </a>
              </p>
              {art && (
                <details>
                  <summary>
                    {t("浏览组成网格", "Browse constituent meshes")}
                  </summary>
                  <div className="choices">
                    {resolve([id], parts).map((p) => (
                      <button key={p.id} onClick={() => locate(p.id)}>
                        {p.name} · {p.id}
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
          {modal === "tours" && (
            <div className="tourlist">
              {tours.map((r, i) => (
                <button key={i} onClick={() => beginRoute(i)}>
                  <img src={"./plates/" + r.art + ".webp"} alt="" />
                  <span>
                    <b>{r.name[l]}</b>
                    <small>{tourCopy[i][l]}</small>
                  </span>
                  <small>
                    {r.stops.length} {t("站", "stops")}
                  </small>
                  <Play size={15} />
                </button>
              ))}
            </div>
          )}
          {(modal === "process" || modal === "micro") && (
            <Science
              key={modal + scienceStart}
              kind={modal === "micro" ? "micro" : "process"}
              initial={scienceStart}
              onLocate={locate}
            />
          )}
          {modal === "learn" && (
            <div className="modalbody">
              <div className="study-stats">
                {[
                  [state.seen.length, t("已探索结构", "Explored")],
                  [state.fav.length, t("已收藏", "Saved")],
                  [
                    score.correct + "/" + score.total,
                    t("答对 / 已答", "Correct / answered"),
                  ],
                ].map(([v, k]) => (
                  <div key={k}>
                    <b>{v}</b>
                    <small>{k}</small>
                  </div>
                ))}
              </div>
              <div className="study-options">
                <button onClick={() => beginQuiz("recognize")}>
                  <Focus />
                  <b>{t("器官识别", "Organ identification")}</b>
                  <small>
                    {t("根据三维结构选择名称", "Name the isolated structure")}
                  </small>
                  <ArrowRight />
                </button>
                <button onClick={() => beginQuiz("function")}>
                  <GraduationCap />
                  <b>{t("功能问答", "Knowledge quiz")}</b>
                  <small>
                    {t(
                      "根据功能描述识别器官",
                      "Identify an organ from its function",
                    )}
                  </small>
                  <ArrowRight />
                </button>
              </div>
              <h3>{t("按系统学习", "Study a system")}</h3>
              <div className="choices">
                {systems.map((a) => (
                  <button
                    key={a[0]}
                    onClick={() => {
                      state.solo(a[0]);
                      open("");
                    }}
                  >
                    {a[en ? 2 : 1]}
                  </button>
                ))}
              </div>
            </div>
          )}
          {modal === "help" && (
            <div className="modalbody">
              <p>
                {t(
                  "左键拖动旋转人体，滚轮缩放，右键拖动平移。单击选择一个结构，Shift 或 Ctrl 加单击可多选。双击自动聚焦。",
                  "Drag to orbit, scroll to zoom and right-drag to pan. Click to select, Shift or Ctrl-click to select several, and double-click to focus.",
                )}
              </p>
              <p>
                {t(
                  "点击系统名称可单独观察该系统，眼睛按钮控制叠加显示。剖切展示源网格交线。使用工具栏保存视图或撤销解剖操作。",
                  "Select a system name to isolate it or use its eye to overlay it. Sections display mesh intersections. Save views or undo changes in Tools.",
                )}
              </p>
            </div>
          )}
        </Dialog>
      )}
      {toast && (
        <div className="toast">
          <Check size={15} />
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;
