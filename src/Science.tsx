import Specimen from "./Specimen";
import { physiology } from "./physiology";
import { useState, useRef, useEffect } from "react";
import {
  Play,
  Pause,
  ArrowUpRight,
  Focus,
  Microscope,
  Activity,
  ChevronRight,
} from "lucide-react";
import { micro, processes, type Exhibit } from "./exhibits";
import { useMuseum, useT } from "./store";
import { textBase } from "./data";
const tau = 2 * Math.PI;
export function Diagram({
  id,
  play = true,
  speed = 1,
  lang = "zh",
  zoom = 1,
  seek = 0,
  period = 1,
  onTime,
}: {
  id: string;
  play?: boolean;
  speed?: number;
  lang?: string;
  zoom?: number;
  seek?: number;
  period?: number;
  onTime?: (p: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    time = useRef(0);
  const listener = useRef(onTime);
  listener.current = onTime;
  useEffect(() => {
    time.current = seek * period;
  }, [id, seek, period]);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const c = ctx;
    let frame = 0,
      last = 0;
    const imgs: Record<string, HTMLImageElement> = {};
    for (const [key, src] of Object.entries({
      pulse: "heart",
      breath: "lungs",
      digestion: "FJ2564",
      signal: "brain",
      filtration: "FJ3145",
      defence: "FJ2561",
    })) {
      const image = new Image();
      image.src = "./plates/" + src + ".webp";
      imgs[key] = image;
      image.onload = () => {
        if (!play) draw(0);
      };
    }
    const text = (zh: string, en: string) => (lang === "zh" ? zh : en);
    function circle(
      x: number,
      y: number,
      r: number,
      col: string,
      stroke?: string,
    ) {
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fillStyle = col;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = 1.8;
        c.stroke();
      }
    }
    function line(pts: number[][], color: string, width = 2) {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.stroke();
    }
    function label(s: string, x: number, y: number, col = "#bfd0c8") {
      c.font = '13px "Segoe UI","Microsoft YaHei",sans-serif';
      c.fillStyle = col;
      c.textAlign = "center";
      c.fillText(s, x, y);
    }
    function flow(pts: number[][], color: string, t: number) {
      line(pts, color, 2);
      const seg = pts.length - 1;
      for (let i = 0; i < 4; i++) {
        const a = ((t * 0.23 + i / 4) % 1) * seg,
          k = Math.floor(a),
          f = a - k,
          [x, y] = pts[k],
          [xx, yy] = pts[k + 1];
        const px = x + (xx - x) * f,
          py = y + (yy - y) * f,
          dir = Math.atan2(yy - y, xx - x);
        c.save();
        c.translate(px, py);
        c.rotate(dir);
        line(
          [
            [-4, -3],
            [0, 0],
            [-4, 3],
          ],
          color,
          2.5,
        );
        c.restore();
      }
    }
    function cell(
      x: number,
      y: number,
      r: number,
      fill: string,
      border: string,
    ) {
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 3, x, y, r);
      g.addColorStop(0, fill);
      g.addColorStop(1, border);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fill();
    }
    function draw(now: number) {
      if (last && play)
        time.current += Math.min(0.06, (now - last) / 1000) * speed;
      last = now;
      const t = time.current;
      listener.current?.((t / period) % 1);
      const rect = canvas.getBoundingClientRect(),
        w = Math.max(2, Math.round(rect.width * Math.min(devicePixelRatio, 2))),
        h = Math.max(
          2,
          Math.round(rect.height * Math.min(devicePixelRatio, 2)),
        );
      if (w !== canvas.width || h !== canvas.height) {
        canvas.width = w;
        canvas.height = h;
      }
      c.resetTransform();
      c.clearRect(0, 0, w, h);
      const scale = Math.min(w / 550, h / 290);
      c.translate(w / 2, h / 2);
      c.scale(scale * zoom, scale * zoom);
      c.translate(-275, -145);
      const mint = "#88c9b3",
        coral = "#d88b79",
        blue = "#86b5c6";
      const im = imgs[id];
      const image = (x: number, y: number, sz: number, stretch = 1) => {
        if (im?.complete && im.naturalWidth)
          c.drawImage(im, x - sz / 2, y - sz / 2, sz, sz * stretch);
      };
      if (physiology(c, id, t, lang === "en")) {
        /* physiology module drew this process */
      } else if (id === "breath") {
        const a = (1 - Math.cos((t * tau) / 4)) * 0.5;
        image(275, 132, 140 + 18 * a, 1 + 0.045 * a);
        const y = 206 + a * 15;
        for (const side of [-1, 1]) {
          const x = 275 + side * (67 + 10 * a);
          line(
            [
              [x - side * 5, 88],
              [x + side * 10, 122],
              [x + side * 12, 163],
              [x, 191],
            ],
            "#c9b89e",
            2,
          );
        }
        line(
          Array.from({ length: 41 }, (_, i) => [
            190 + i * 4.25,
            y - 17 * Math.sin((i * Math.PI) / 40) * (1 - a),
          ]),
          mint,
          4,
        );
        flow(
          Math.sin((t * tau) / 4) >= 0
            ? [
                [275, 21],
                [275, 64],
                [243, 106],
              ]
            : [
                [243, 106],
                [275, 64],
                [275, 21],
              ],
          blue,
          t,
        );
        label(text("膈肌", "Diaphragm"), 275, 253);
        label("O₂ →", 150, 142, coral);
        label("← CO₂", 412, 142, blue);
      } else if (id === "motion") {
        const angle = 0.6 + 0.72 * (1 + Math.sin(t * 1.5));
        const joint = [282, 158],
          toe = [
            joint[0] + 97 * Math.sin(angle),
            joint[1] + 97 * Math.cos(angle),
          ];
        line([[224, 58], joint], "#d2c3a5", 16);
        line([joint, toe], "#d2c3a5", 12);
        line(
          [
            [214, 65],
            [225 + angle * 8, 111],
            [279, 164],
          ],
          coral,
          14 + angle * 2,
        );
        circle(...(joint as [number, number]), 13, "#d3c5a4");
        label(text("膝关节屈伸", "Knee flexion / extension"), 270, 271);
      } else if (id === "dna") {
        const x0 = 103;
        for (let i = 0; i < 48; i++) {
          const x = x0 + i * 7.3,
            a = i * 0.23 + t * 0.6,
            y = 145 + 49 * Math.sin(a);
          line(
            [
              [x, y],
              [x, 290 - y],
            ],
            Math.cos(a) > 0 ? "#bac1aa" : "#667c74",
            2.5,
          );
          circle(x, y, 4.8, coral);
          circle(x, 290 - y, 4.8, mint);
        }
        label(text("互补碱基对", "Complementary base pairs"), 274, 241);
      } else if (id === "rbc") {
        c.save();
        c.translate(274, 143);
        c.rotate(-0.23);
        c.scale(1, 0.68);
        const g = c.createRadialGradient(-9, -11, 3, 0, 0, 94);
        g.addColorStop(0, "#843f3c");
        g.addColorStop(0.37, "#a7574c");
        g.addColorStop(0.72, "#da8b77");
        g.addColorStop(1, "#85483e");
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, 94, 0, tau);
        c.fill();
        c.restore();
        label(text("双凹圆盘形", "Biconcave disc"), 276, 246);
      } else if (id === "wbc") {
        cell(275, 145, 76, "#d2c9c8", "#9e919e");
        line(
          Array.from({ length: 4 }, (_, i) => [
            275 + Math.cos(i * 1.8) * 28,
            145 + Math.sin(i * 1.8) * 19,
          ]),
          "#6a5778",
          9,
        );
        for (let i = 0; i < 4; i++) {
          const a = i * 1.8;
          cell(
            275 + Math.cos(a) * 28,
            145 + Math.sin(a) * 19,
            22,
            "#816c91",
            "#6a5778",
          );
        }
        for (let i = 0; i < 70; i++) {
          const a = i * 2.4,
            r = 67 * Math.sqrt(i / 70);
          circle(275 + Math.cos(a) * r, 145 + Math.sin(a) * r, 1.4, "#9d839d");
        }
        label(
          text("中性粒细胞 · 分叶核", "Neutrophil · segmented nucleus"),
          275,
          248,
        );
      } else if (id === "neuron") {
        for (let i = 0; i < 10; i++) {
          const a = 1.2 + i * 0.43,
            x = 178 + Math.cos(a) * 62,
            y = 145 + Math.sin(a) * 66;
          line(
            [
              [177, 145],
              [x, y],
              [x + Math.cos(a - 0.25) * 28, y + Math.sin(a - 0.25) * 26],
            ],
            mint,
            3,
          );
          line(
            [
              [x, y],
              [x + Math.cos(a + 0.7) * 25, y + Math.sin(a + 0.7) * 25],
            ],
            mint,
            2,
          );
        }
        cell(178, 145, 27, "#b9cba4", "#6a9585");
        circle(175, 145, 7, "#56777f");
        line(
          [
            [205, 145],
            [425, 145],
          ],
          mint,
          3,
        );
        for (let i = 0; i < 5; i++) {
          line(
            [
              [216 + i * 39, 145],
              [240 + i * 39, 145],
            ],
            "#c5b597",
            13,
          );
        }
        circle(205 + ((t * 0.45) % 1) * 220, 145, 4, "#fae0a0");
        line(
          [
            [416, 145],
            [446, 126],
            [456, 121],
          ],
          mint,
          2,
        );
        line(
          [
            [416, 145],
            [452, 164],
          ],
          mint,
          2,
        );
        label(text("树突", "Dendrites"), 119, 245);
        label(text("轴突", "Axon"), 348, 245);
      } else if (id === "fiber") {
        for (let j = 0; j < 8; j++)
          for (let i = 0; i < 20; i++) {
            const a = 9.5 + Math.sin(t) * 0.7;
            line(
              [
                [165 + i * a, 102 + j * 11],
                [171 + i * a, 102 + j * 11],
              ],
              i % 2 ? coral : "#e9b09a",
              8,
            );
          }
        label(text("重复排列的肌节", "Repeating sarcomeres"), 270, 240);
      } else if (id === "alveolus") {
        for (let i = 0; i < 6; i++) {
          const a = (i * tau) / 6;
          cell(
            275 + Math.cos(a) * 38,
            135 + Math.sin(a) * 34,
            35,
            "#c99f94",
            "#99756f",
          );
        }
        line(
          [
            [276, 51],
            [276, 101],
          ],
          "#d8bcb0",
          12,
        );
        flow(
          [
            [180, 189],
            [225, 209],
            [279, 217],
            [333, 209],
            [367, 182],
          ],
          blue,
          t,
        );
        label("O₂ ↓     ↑ CO₂", 275, 185, "#e5e0d3");
        label(text("肺泡与毛细血管", "Alveoli and capillary"), 275, 254);
      } else if (id === "nephron") {
        circle(196, 98, 39, "#7d6759", "#c4a98b");
        for (let i = 0; i < 7; i++) {
          const a = i * 2.3;
          circle(196 + Math.cos(a) * 13, 98 + Math.sin(a) * 14, 10, coral);
        }
        flow(
          [
            [232, 98],
            [257, 84],
            [268, 115],
            [269, 208],
            [283, 227],
            [298, 212],
            [301, 112],
            [331, 88],
            [341, 118],
            [353, 111],
            [353, 226],
          ],
          mint,
          t,
        );
        label(text("肾小体", "Renal corpuscle"), 178, 171);
        label(text("肾小管", "Renal tubule"), 338, 250);
      } else {
        c.save();
        c.translate(275, 145);
        c.rotate(-0.22);
        c.scale(1, 0.53);
        cell(0, 0, 102, "#d7a68b", "#a66e5e");
        c.restore();
        const pts = Array.from({ length: 140 }, (_, i) => [
          191 + i * 1.2,
          145 + Math.sin(i * 0.23) * 24 - (i - 70) * 0.16,
        ]);
        line(pts, "#985e55", 4);
        label(text("内膜嵴", "Inner membrane cristae"), 275, 242);
      }
      if (play) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      Object.values(imgs).forEach((i) => (i.onload = null));
    };
  }, [id, play, speed, lang, zoom, seek, period]);
  return (
    <canvas
      ref={ref}
      className="diagram"
      aria-label={id + " educational schematic"}
    />
  );
}
export function Science({
  kind,
  initial,
  onLocate,
}: {
  kind: "micro" | "process";
  initial?: string;
  onLocate: (id: string) => void;
}) {
  const list = kind === "micro" ? micro : processes;
  const [item, set] = useState<Exhibit>(
      list.find((x) => x.id === initial) ?? list[0],
    ),
    [play, run] = useState(true),
    [speed, rate] = useState(72),
    [zoom, magnify] = useState(1),
    [mode, setMode] = useState<"model" | "diagram">("model"),
    [phase, seek] = useState(0),
    [breaths, setBreaths] = useState(15);
  const slider = useRef<HTMLInputElement>(null),
    caption = useRef<HTMLSpanElement>(null),
    lastFraction = useRef(0);
  const canAnimateModel = item.id === "pulse" || item.id === "breath";
  const useModel = canAnimateModel && mode === "model";
  const report = (f: number) => {
    lastFraction.current = f;
    if (slider.current) slider.current.value = String(Math.round(f * 100));
    if (caption.current) {
      const name =
        item.id === "pulse"
          ? f < 0.16
            ? ["心房收缩", "Atrial contraction"]
            : f < 0.22
              ? ["等容收缩", "Isovolumetric contraction"]
              : f < 0.47
                ? ["心室射血", "Ventricular ejection"]
                : f < 0.61
                  ? ["等容舒张", "Isovolumetric relaxation"]
                  : ["心室充盈", "Ventricular filling"]
          : item.id === "breath"
            ? f < 0.5
              ? ["吸气 · 膈肌下降", "Inspiration · diaphragm descends"]
              : ["呼气 · 膈肌回升", "Expiration · diaphragm rises"]
            : null;
      caption.current.textContent = name ? name[l] : Math.round(f * 100) + "%";
    }
  };
  const period =
    item.id === "pulse"
      ? 1
      : item.id === "breath"
        ? 4
        : item.id === "digestion"
          ? 10
          : 6;

  const t = useT(),
    lang = useMuseum((s) => s.lang),
    l = lang === "zh" ? 0 : 1;
  return (
    <div className="science">
      <aside>
        {list.map((s, i) => (
          <button
            key={s.id}
            className={s.id === item.id ? "active" : ""}
            onClick={() => {
              set(s);
              magnify(1);
              seek(0);
              run(true);
              setMode("model");
            }}
          >
            <small>{String(i + 1).padStart(2, "0")}</small>
            {s.name[l]}
            <ChevronRight size={14} />
          </button>
        ))}
      </aside>
      <main>
        <div className="platehead">
          {kind === "micro" ? <Microscope size={15} /> : <Activity size={15} />}{" "}
          {t("教学示意", "Educational schematic")}
        </div>
        <h2>{item.name[l]}</h2>
        {canAnimateModel && (
          <div className="science-switch">
            {(["model", "diagram"] as const).map((key) => (
              <button
                key={key}
                aria-pressed={mode === key}
                onClick={() => {
                  seek(lastFraction.current);
                  setMode(key);
                }}
              >
                {key === "model"
                  ? t("三维标本", "3D specimen")
                  : t("原理示意", "Mechanism")}
              </button>
            ))}
          </div>
        )}
        <div
          key={item.id}
          className={"diagram-wrap " + (useModel ? "anatomical" : "")}
        >
          {useModel ? (
            <Specimen
              id={item.part}
              motion
              playing={play}
              rate={item.id === "pulse" ? speed : breaths}
              phase={phase}
              onPhase={report}
            />
          ) : (
            <Diagram
              zoom={zoom}
              id={item.id}
              play={play}
              speed={
                item.id === "pulse"
                  ? speed / 60
                  : item.id === "breath"
                    ? breaths / 15
                    : 1
              }
              seek={phase}
              period={period}
              onTime={report}
              lang={lang}
            />
          )}
        </div>
        {kind === "process" && (
          <div className="phase-strip">
            <span ref={caption} />
            <input
              ref={slider}
              type="range"
              min="0"
              max="99"
              defaultValue={0}
              aria-label={t("逐相位观察", "Inspect phase")}
              onChange={(e) => {
                run(false);
                seek(+e.target.value / 100);
              }}
            />
          </div>
        )}
        <div className="sim-controls">
          <button onClick={() => run(!play)}>
            {play ? <Pause size={15} /> : <Play size={15} />}{" "}
            {play ? t("暂停", "Pause") : t("继续", "Play")}
          </button>
          {item.id === "pulse" ? (
            <label>
              {t("示意心率", "Rate")}{" "}
              <input
                aria-label="BPM"
                type="range"
                min="40"
                max="140"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              />{" "}
              {speed} BPM
            </label>
          ) : item.id === "breath" ? (
            <label>
              {t("呼吸频率", "Breathing rate")}
              <input
                aria-label="呼吸频率"
                type="range"
                min="6"
                max="30"
                value={breaths}
                onChange={(e) => setBreaths(+e.target.value)}
              />
              {breaths} /min
            </label>
          ) : (
            <span>
              {item.scale?.[l] ??
                t("过程示意 · 时间未按比例", "Diagram · time not to scale")}
            </span>
          )}
        </div>
        {kind === "micro" && (
          <label className="micro-zoom">
            {t("图示放大", "Diagram zoom")}{" "}
            <input
              aria-label="图示放大"
              type="range"
              min="1"
              max="2.2"
              step=".1"
              value={zoom}
              onChange={(e) => magnify(+e.target.value)}
            />{" "}
            {zoom.toFixed(1)}×
          </label>
        )}
        {useModel && (
          <small className="motion-note">
            {t(
              "标本表面来自解剖数据，运动幅度为教学示意。拖动可旋转。",
              "Source anatomy with illustrative motion amplitudes. Drag to rotate.",
            )}
          </small>
        )}
        <p>{item.detail[l]}</p>
        <div className="modal-foot">
          <button onClick={() => onLocate(item.part)}>
            <Focus size={15} />
            {t("定位宏观结构", "Locate organ")}
          </button>
          <a href={textBase + item.source} target="_blank" rel="noreferrer">
            OpenStax <ArrowUpRight size={13} />
          </a>
        </div>
      </main>
    </div>
  );
}
