// Diagrams use arbitrary spatial and temporal units. Heart phase fractions are illustrative.
export function physiology(
  c: CanvasRenderingContext2D,
  id: string,
  t: number,
  en: boolean,
): boolean {
  const red = "#d58b77",
    blue = "#81afc4",
    mint = "#a1ccb2",
    cream = "#c8b997";
  const tr = (cn: string, english: string) => (en ? english : cn);
  function line(pts: number[][], color: string, width = 2) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }
  function text(s: string, x: number, y: number, col = "#d4dfd6", size = 12) {
    c.font = size + 'px "Segoe UI","Microsoft YaHei",sans-serif';
    c.textAlign = "center";
    c.fillStyle = col;
    c.fillText(s, x, y);
  }
  function ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    stroke?: string,
  ) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 2;
      c.stroke();
    }
  }
  function conveyor(pts: number[][], color: string, p: number, arrows = 3) {
    line(pts, color, 2);
    for (let j = 0; j < arrows; j++) {
      const k = ((p + j / arrows) % 1) * (pts.length - 1),
        i = Math.floor(k),
        f = k - i,
        a = pts[i],
        b = pts[i + 1];
      c.save();
      c.translate(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
      c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      line(
        [
          [-5, -3],
          [0, 0],
          [-5, 3],
        ],
        color,
        2,
      );
      c.restore();
    }
  }
  if (id === "pulse") {
    const ph = t % 1,
      atrial = ph < 0.16,
      ventricular = ph >= 0.16 && ph < 0.51,
      fill = ph < 0.16 || ph > 0.61,
      eject = ph > 0.22 && ph < 0.47;
    const chamber = (x: number, y: number, up: boolean, right: boolean) => {
      const amount = up
        ? atrial
          ? Math.sin((ph / 0.16) * Math.PI) * 0.14
          : 0
        : ventricular
          ? Math.sin(((ph - 0.16) / 0.35) * Math.PI) * 0.16
          : 0;
      ellipse(
        x,
        y,
        (up ? 30 : 35) * (1 - amount),
        (up ? 19 : 28) * (1 - amount),
        right ? "#354f5a" : "#68443c",
        right ? blue : red,
      );
      text(
        up
          ? right
            ? tr("右房", "RA")
            : tr("左房", "LA")
          : right
            ? tr("右室", "RV")
            : tr("左室", "LV"),
        x,
        y + 4,
      );
    };
    chamber(219, 99, true, true);
    chamber(333, 99, true, false);
    chamber(219, 167, false, true);
    chamber(333, 167, false, false);
    const valve = (x: number, y: number, open: boolean) => {
      line(
        [
          [x - 10, y],
          [x - (open ? 7 : 0), y + (open ? 10 : 2)],
        ],
        cream,
        2.5,
      );
      line(
        [
          [x + 10, y],
          [x + (open ? 7 : 0), y + (open ? 10 : 2)],
        ],
        cream,
        2.5,
      );
    };
    valve(219, 125, fill);
    valve(333, 125, fill);
    valve(172, 152, eject);
    valve(381, 152, eject);
    conveyor(
      [
        [185, 168],
        [160, 168],
        [160, 55],
        [236, 55],
      ],
      blue,
      t * 0.42,
    );
    conveyor(
      [
        [310, 55],
        [333, 55],
        [333, 80],
      ],
      red,
      t * 0.42,
    );
    conveyor(
      [
        [369, 168],
        [403, 168],
        [403, 216],
        [310, 216],
      ],
      red,
      t * 0.42,
    );
    conveyor(
      [
        [241, 216],
        [128, 216],
        [128, 99],
        [188, 99],
      ],
      blue,
      t * 0.42,
    );
    text(tr("肺毛细血管", "Pulmonary capillaries"), 276, 45, mint, 11);
    line(
      [
        [237, 55],
        [307, 55],
      ],
      mint,
      3,
    );
    text(tr("组织毛细血管", "Systemic capillaries"), 276, 235, mint, 11);
    line(
      [
        [241, 216],
        [309, 216],
      ],
      mint,
      3,
    );
    text(
      atrial
        ? tr("心房收缩", "Atrial systole")
        : ventricular
          ? tr("心室收缩", "Ventricular systole")
          : tr("心室舒张", "Ventricular diastole"),
      275,
      17,
    );
    text(
      tr("房室瓣", "AV valves") +
        " " +
        (fill ? tr("开放", "open") : tr("关闭", "closed")) +
        "    ·    " +
        tr("半月瓣", "Semilunar valves") +
        " " +
        (eject ? tr("开放", "open") : tr("关闭", "closed")),
      275,
      271,
      cream,
      12,
    );
    return true;
  }
  if (id === "digestion") {
    const path = [
      [95, 58],
      [147, 75],
      [177, 121],
      [219, 159],
      [274, 141],
      [291, 172],
      [320, 137],
      [339, 170],
      [362, 144],
      [394, 138],
      [412, 100],
      [451, 99],
      [459, 176],
    ];
    line(path, "#a47666", 12);
    const p = ((t * 0.1) % 1) * (path.length - 1),
      i = Math.floor(p),
      f = p - i;
    ellipse(
      path[i][0] + (path[i + 1][0] - path[i][0]) * f,
      path[i][1] + (path[i + 1][1] - path[i][1]) * f,
      5,
      5,
      "#efd3a3",
    );
    const labels = [
      [95, 42, tr("口腔", "Mouth")],
      [149, 54, tr("食管", "Esophagus")],
      [214, 190, tr("胃", "Stomach")],
      [316, 111, tr("小肠", "Small intestine")],
      [435, 75, tr("大肠", "Colon")],
    ];
    for (const [x, y, s] of labels) text(String(s), Number(x), Number(y));
    conveyor(
      [
        [307, 177],
        [307, 197],
        [331, 213],
      ],
      mint,
      t * 0.3,
    );
    text(
      tr("营养吸收 → 血液或淋巴", "Nutrients → blood or lymph"),
      321,
      239,
      mint,
    );
    conveyor(
      [
        [452, 173],
        [472, 189],
      ],
      blue,
      t * 0.35,
      1,
    );
    text(tr("水分吸收", "Water uptake"), 465, 214, blue, 10);
    return true;
  }
  if (id === "signal") {
    const nodes = [
      [82, 158],
      [156, 116],
      [243, 155],
      [320, 112],
      [394, 151],
      [464, 178],
    ];
    conveyor(nodes, mint, t * 0.34);
    for (const [x, y] of [nodes[1], nodes[3]]) {
      ellipse(x, y, 12, 11, "#547866", mint);
      for (let j = 0; j < 3; j++)
        line(
          [
            [x - 8, y + j * 3],
            [x - 24, y - 20 + j * 20],
            [x - 35, y - 18 + j * 21],
          ],
          mint,
          2,
        );
    }
    ellipse(82, 158, 8, 8, "#8fb3c1");
    line(
      [
        [453, 170],
        [473, 183],
        [481, 172],
      ],
      red,
      8,
    );
    text(tr("受体", "Receptor"), 80, 190);
    text(tr("感觉传入", "Sensory input"), 148, 79);
    text(tr("脊髓 / 脑", "Spinal cord / brain"), 274, 194);
    text(tr("运动传出", "Motor output"), 383, 114);
    text(tr("效应器", "Effector"), 468, 213);
    text(
      tr("箭头表示信号传递方向", "Arrows indicate signal direction"),
      275,
      258,
      cream,
    );
    return true;
  }
  if (id === "filtration") {
    ellipse(158, 95, 43, 36, "#4c4038", cream);
    for (let j = 0; j < 8; j++) {
      const a = j * 0.9;
      ellipse(
        158 + Math.cos(a) * 18,
        96 + Math.sin(a) * 12,
        9,
        8,
        "#935e55",
        red,
      );
    }
    conveyor(
      [
        [76, 81],
        [110, 81],
        [127, 91],
      ],
      red,
      t * 0.35,
    );
    conveyor(
      [
        [161, 118],
        [170, 137],
        [202, 137],
      ],
      cream,
      t * 0.3,
    );
    const tubule = [
      [201, 136],
      [231, 112],
      [254, 127],
      [254, 196],
      [271, 216],
      [290, 194],
      [290, 132],
      [310, 107],
      [332, 121],
      [349, 118],
      [349, 216],
    ];
    conveyor(tubule, cream, t * 0.22, 5);
    line(
      [
        [207, 64],
        [286, 68],
        [329, 82],
        [376, 95],
      ],
      blue,
      4,
    );
    conveyor(
      [
        [232, 110],
        [239, 78],
      ],
      mint,
      t * 0.3,
      2,
    );
    conveyor(
      [
        [306, 74],
        [310, 99],
      ],
      red,
      t * 0.3,
      2,
    );
    text(tr("重吸收", "Reabsorption"), 221, 53, mint);
    text(tr("分泌", "Secretion"), 331, 56, red);
    text(tr("肾小球滤过", "Filtration"), 138, 174);
    text(tr("尿液流出", "Urine outflow"), 351, 245, cream);
    return true;
  }
  if (id === "defence") {
    const phase = (t * 0.14) % 1;
    const x = 150 + Math.min(1, phase * 3) * 58;
    ellipse(221, 136, 41, 34, "#5d7768", mint);
    ellipse(225, 132, 13, 11, "#a3afa1");
    if (phase < 0.55) ellipse(x, 143, 7, 7, red);
    for (let j = 0; j < 5; j++) {
      const a = j * 1.17;
      ellipse(
        217 + Math.cos(a) * 15,
        146 + Math.sin(a) * 8,
        2.8,
        2.8,
        phase > 0.26 ? red : "#536b60",
      );
    }
    ellipse(356, 135, 29, 30, "#5a576a", "#b1a0be");
    ellipse(355, 134, 20, 21, "#786884");
    if (phase > 0.49) {
      conveyor(
        [
          [254, 136],
          [285, 136],
          [320, 136],
        ],
        mint,
        phase,
        2,
      );
      line(
        [
          [253, 126],
          [264, 133],
          [253, 141],
        ],
        cream,
        3,
      );
    }
    text(tr("外来抗原", "Antigen"), 141, 187);
    text(tr("抗原呈递细胞", "Antigen-presenting cell"), 232, 204);
    text(tr("T 淋巴细胞", "T lymphocyte"), 362, 190);
    text(
      phase < 0.27
        ? tr("识别与摄取", "Recognition and uptake")
        : phase < 0.55
          ? tr("处理抗原", "Antigen processing")
          : tr("呈递抗原片段", "Presentation of antigen fragments"),
      275,
      249,
      mint,
    );
    return true;
  }
  return false;
}
