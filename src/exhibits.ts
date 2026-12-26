export type B = [string, string];
export type Exhibit = {
  id: string;
  name: B;
  steps: B[];
  detail: B;
  source: string;
  part: string;
  scale?: B;
};
export const processes: Exhibit[] = [
  {
    id: "pulse",
    name: ["心脏与血液循环", "Cardiac circulation"],
    part: "heart",
    steps: [
      ["腔静脉 → 右心", "Venae cavae → right heart"],
      ["肺动脉 → 肺", "Pulmonary arteries → lungs"],
      ["肺静脉 → 左心", "Pulmonary veins → left heart"],
      ["主动脉 → 全身", "Aorta → body"],
    ],
    detail: [
      "右心将血液送往肺部，左心将富氧血送入体循环。瓣膜两侧的压力差决定开放和关闭。",
      "The right heart supplies the lungs and the left supplies the body. Pressure differences across valves determine their opening and closure.",
    ],
    source: "19-3-cardiac-cycle",
  },
  {
    id: "breath",
    name: ["一次呼吸", "A single breath"],
    part: "lungs",
    steps: [
      ["鼻腔 → 气管", "Nasal cavity → trachea"],
      ["支气管 → 细支气管", "Bronchi → bronchioles"],
      ["肺泡 ⇄ 毛细血管", "Alveoli ⇄ capillaries"],
      ["呼气排出二氧化碳", "CO₂ leaves on expiration"],
    ],
    detail: [
      "吸气时膈肌收缩下移，胸廓扩大。氧和二氧化碳沿各自分压梯度穿过呼吸膜。",
      "The diaphragm descends and the thorax expands during inspiration. Oxygen and carbon dioxide diffuse down their respective partial pressure gradients.",
    ],
    source: "22-4-gas-exchange",
  },
  {
    id: "digestion",
    name: ["食物的旅程", "The journey of food"],
    part: "FJ2564",
    steps: [
      ["口腔咀嚼", "Mastication"],
      ["食管蠕动", "Esophageal propulsion"],
      ["胃内搅拌", "Gastric mixing"],
      ["小肠消化与吸收", "Intestinal absorption"],
      ["大肠吸收水分", "Colonic water absorption"],
    ],
    detail: [
      "食团进入胃后与胃液混合。大部分营养吸收发生在小肠，大肠继续吸收水和电解质。",
      "Food mixes with gastric juice. Most nutrient absorption takes place in the small intestine, followed by water and electrolyte absorption in the colon.",
    ],
    source: "23-2-digestive-system-processes-and-regulation",
  },
  {
    id: "signal",
    name: ["神经信号传递", "Neural transmission"],
    part: "brain",
    steps: [
      ["感觉受体", "Sensory receptor"],
      ["传入神经", "Afferent neuron"],
      ["脊髓与脑整合", "Spinal and brain integration"],
      ["运动神经输出", "Motor output"],
    ],
    detail: [
      "轴突上传播动作电位，神经递质在化学突触传递信号。反射回路可以在脊髓内整合。",
      "Action potentials travel along axons. Neurotransmitters carry signals across chemical synapses. Reflex circuits can integrate in the spinal cord.",
    ],
    source: "12-4-the-action-potential",
  },
  {
    id: "motion",
    name: ["关节与肌肉运动", "Muscles in motion"],
    part: "FJ1433",
    steps: [
      ["运动神经激活", "Motor activation"],
      ["肌丝相对滑动", "Filament sliding"],
      ["肌腱传递拉力", "Tendon tension"],
      ["膝关节伸展", "Knee extension"],
    ],
    detail: [
      "股四头肌收缩时，通过髌骨及髌韧带牵拉胫骨，伸展膝关节。图中角度仅用于说明屈伸。",
      "The quadriceps extend the knee by transmitting force to the tibia through the patella and patellar ligament. Angles illustrate movement.",
    ],
    source: "10-3-muscle-fiber-contraction-and-relaxation",
  },
  {
    id: "filtration",
    name: ["肾脏过滤", "Renal filtration"],
    part: "FJ3145",
    steps: [
      ["肾小球滤过", "Glomerular filtration"],
      ["肾小管重吸收", "Tubular reabsorption"],
      ["肾小管分泌", "Tubular secretion"],
      ["集合管引流", "Collecting duct drainage"],
    ],
    detail: [
      "血浆中的水和小分子进入肾小囊。肾小管与周围毛细血管交换物质，最终形成尿液。",
      "Water and small solutes enter the glomerular capsule. Exchange between tubules and capillaries modifies the filtrate to form urine.",
    ],
    source: "25-5-physiology-of-urine-formation",
  },
  {
    id: "defence",
    name: ["免疫应答", "Immune response"],
    part: "FJ2561",
    steps: [
      ["识别外来抗原", "Antigen recognition"],
      ["吞噬与处理", "Phagocytosis"],
      ["抗原呈递", "Antigen presentation"],
      ["淋巴细胞应答", "Lymphocyte response"],
    ],
    detail: [
      "吞噬细胞摄取异物。部分抗原呈递细胞能激活特异性淋巴细胞，连接先天与适应性免疫。",
      "Phagocytes engulf foreign material. Antigen-presenting cells can activate specific lymphocytes, linking innate and adaptive immunity.",
    ],
    source: "21-2-barrier-defenses-and-the-innate-immune-response",
  },
];
export const micro: Exhibit[] = [
  [
    "neuron",
    "神经元",
    "Neuron",
    "胞体约 10–100 μm",
    "Soma ~10–100 μm",
    "树突接收输入，轴突传导动作电位。",
    "Dendrites receive input and the axon conducts action potentials.",
    "12-2-nervous-tissue",
    "brain",
  ],
  [
    "rbc",
    "红细胞",
    "Erythrocyte",
    "直径约 7–8 μm",
    "Diameter ~7–8 μm",
    "成熟红细胞呈双凹圆盘形，血红蛋白参与运输氧。",
    "Mature red cells are biconcave discs. Hemoglobin carries oxygen.",
    "18-3-erythrocytes",
    "heart",
  ],
  [
    "wbc",
    "白细胞",
    "Leukocyte",
    "约 7–20 μm，依类型而异",
    "~7–20 μm, varies by type",
    "此图以分叶核中性粒细胞为例。它可吞噬微生物。",
    "A neutrophil illustrates a leukocyte with a segmented nucleus and phagocytic activity.",
    "18-4-leukocytes-and-platelets",
    "FJ2561",
  ],
  [
    "fiber",
    "骨骼肌纤维",
    "Skeletal muscle fiber",
    "直径约 10–100 μm",
    "Diameter ~10–100 μm",
    "肌原纤维由重复排列的肌节组成。肌丝相对滑动使肌节缩短。",
    "Myofibrils contain repeating sarcomeres. Sliding filaments shorten a sarcomere.",
    "10-2-skeletal-muscle",
    "FJ1433",
  ],
  [
    "alveolus",
    "肺泡",
    "Alveolus",
    "直径约 200 μm",
    "Diameter ~200 μm",
    "薄的肺泡上皮和毛细血管内皮构成气体交换屏障的主要部分。",
    "Thin alveolar epithelium and capillary endothelium form most of the gas exchange barrier.",
    "22-4-gas-exchange",
    "lungs",
  ],
  [
    "nephron",
    "肾单位",
    "Nephron",
    "滤过结构约 0.2 mm（肾小体）",
    "Renal corpuscle ~0.2 mm",
    "肾小体负责滤过，肾小管继续调整滤液成分。全长在此图中压缩。",
    "The renal corpuscle filters plasma and tubules modify the filtrate. Tubule length is compressed here.",
    "25-4-microscopic-anatomy-of-the-kidney",
    "FJ3145",
  ],
  [
    "dna",
    "DNA 双螺旋",
    "DNA double helix",
    "双螺旋直径约 2 nm",
    "Helix diameter ~2 nm",
    "两条反向平行的链通过互补碱基配对形成双螺旋。",
    "Two antiparallel strands pair through complementary bases to form a double helix.",
    "3-3-the-nucleus-and-dna-replication",
    "brain",
  ],
  [
    "organelle",
    "线粒体",
    "Mitochondrion",
    "宽约 0.5–1 μm",
    "Width ~0.5–1 μm",
    "内膜形成嵴，为氧化磷酸化提供膜表面。",
    "Cristae fold the inner membrane, providing surface for oxidative phosphorylation.",
    "3-2-the-cytoplasm-and-cellular-organelles",
    "FJ1433",
  ],
].map((a) => ({
  id: a[0],
  name: [a[1], a[2]],
  scale: [a[3], a[4]],
  detail: [a[5], a[6]],
  source: a[7],
  part: a[8],
  steps: [],
}));
export const tours = [
  {
    name: ["人体全景探索", "Whole-body overview"],
    stops: ["overview", "heart", "lungs", "FJ3259"],
    art: "skull",
  },
  {
    name: ["从心脏开始的血液之旅", "A journey through the heart"],
    stops: ["heart", "lungs", "heart", "rbc"],
    art: "heart",
  },
  {
    name: ["一次呼吸的全过程", "The path of a breath"],
    stops: ["FJ2541", "lungs", "alveolus"],
    art: "lungs",
  },
  {
    name: ["食物在人体内的旅程", "Through the digestive tract"],
    stops: ["FJ2563", "FJ2564", "FJ2573", "FJ2566"],
    art: "FJ2564",
  },
  {
    name: ["大脑与神经系统", "Inside the nervous system"],
    stops: ["brain", "FJ1781", "neuron"],
    art: "brain",
  },
  {
    name: ["人体运动的秘密", "The mechanics of motion"],
    stops: ["FJ3259", "FJ1433", "fiber"],
    art: "FJ3259",
  },
  {
    name: ["从人体到细胞和 DNA", "From body to DNA"],
    stops: ["overview", "heart", "wbc", "dna"],
    art: "heart",
  },
];
