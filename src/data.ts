import { extraArticles } from "./extraArticles";
import {
  Bone,
  BicepsFlexed,
  HeartPulse,
  Brain,
  Wind,
  Utensils,
  Bean,
  Droplets,
  ShieldPlus,
  VenusAndMars,
  Layers,
  Eye,
} from "lucide-react";
export const systems = [
  ["skeletal", "骨骼系统", "Skeletal", Bone, "#d3c5a4"],
  ["muscular", "肌肉系统", "Muscular", BicepsFlexed, "#ce8d7e"],
  ["cardiac", "心血管系统", "Cardiovascular", HeartPulse, "#ea958b"],
  ["nervous", "神经系统", "Nervous", Brain, "#c8ab84"],
  ["respiratory", "呼吸系统", "Respiratory", Wind, "#9fbbc9"],
  ["digestive", "消化系统", "Digestive", Utensils, "#cca17b"],
  ["urinary", "泌尿系统", "Urinary", Bean, "#b89aaf"],
  ["endocrine", "内分泌系统", "Endocrine", Droplets, "#c1ab79"],
  ["immune", "淋巴与免疫", "Lymphatic", ShieldPlus, "#96b898"],
  ["reproductive", "生殖系统", "Reproductive", VenusAndMars, "#bfa1ad"],
  ["skin", "皮肤及附属结构", "Integumentary", Layers, "#cda993"],
  ["sensory", "感觉器官", "Sensory", Eye, "#a2bbc5"],
] as const;
export type Sys = (typeof systems)[number][0];
export type Pt = [number, number, number];
export type Part = {
  id: string;
  name: string;
  fma: string;
  sys: Sys;
  box: [Pt, Pt];
  tri: number;
  revision: string;
};
export const textBase =
  "https://openstax.org/books/anatomy-and-physiology-2e/pages/";
export const sourcePage =
  "https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/README_e.html";
export const sysChapter: Record<Sys, number> = {
  skeletal: 6,
  muscular: 11,
  cardiac: 19,
  nervous: 13,
  respiratory: 22,
  digestive: 23,
  urinary: 25,
  endocrine: 17,
  immune: 21,
  reproductive: 27,
  skin: 5,
  sensory: 14,
};
type Article = {
  id: string;
  zh: string;
  en: string;
  latin: string;
  sys: Sys;
  page: string;
  zhFields: string[];
  enFields: string[];
  plate: string;
  match: (p: Part) => boolean;
};
export const articles: Article[] = [];
function entry(
  id: string,
  zh: string,
  en: string,
  latin: string,
  sys: Sys,
  page: string,
  cn: string,
  english: string,
  match?: (p: Part) => boolean,
  plate = id,
) {
  articles.push({
    id,
    zh,
    en,
    latin,
    sys,
    page,
    zhFields: cn.split("|"),
    enFields: english.split("|"),
    match: match ?? ((p) => p.id === id),
    plate,
  });
}
const num = (p: Part) => Number(p.id.substring(2));
entry(
  "heart",
  "心脏",
  "Heart",
  "Cor",
  "cardiac",
  "19-1-heart-anatomy",
  "位于胸腔纵隔内，两肺之间，心尖朝向左下方。|由左右心房和左右心室组成，瓣膜随压力差开闭。|推动血液在肺循环与体循环中流动，为组织输送氧和营养物质。|右心室连接肺动脉干，左心室连接主动脉。|心房收缩后，心室收缩射血，随后舒张充盈。|冠状动脉血流受限时，心肌可能缺血。",
  "In the mediastinum between the lungs, with its apex pointing inferiorly and to the left.|Four chambers work with pressure-operated valves.|Pumps blood through the pulmonary and systemic circuits, supplying tissues with oxygen and nutrients.|The right ventricle feeds the pulmonary trunk and the left ventricle feeds the aorta.|Atrial contraction precedes ventricular ejection and relaxation.|Reduced coronary blood flow can cause myocardial ischemia.",
  (p) =>
    p.id.startsWith("FJ") &&
    ((num(p) >= 2417 && num(p) <= 2439) ||
      (num(p) >= 2631 && num(p) <= 2737)) &&
    p.sys === "cardiac",
);
entry(
  "brain",
  "脑",
  "Brain",
  "Encephalon",
  "nervous",
  "13-2-the-central-nervous-system",
  "位于颅腔内，与脊髓连续。|包含大脑、间脑、脑干和小脑等部分。|整合感觉输入，调节运动及多种生命活动。|脑干向下延续为脊髓。|不同神经回路共同完成感觉整合与运动控制。|脑组织供血中断可能造成卒中。",
  "Inside the cranial cavity, continuous with the spinal cord.|Includes the cerebrum, diencephalon, brainstem and cerebellum.|Integrates sensory input and regulates movement and vital functions.|The brainstem continues into the spinal cord.|Neural circuits coordinate sensory integration and motor output.|Interruption of cerebral blood flow can cause a stroke.",
  (p) =>
    p.sys === "nervous" &&
    num(p) >= 1730 &&
    num(p) <= 1842 &&
    !/spinal cord|optic nerve/.test(p.name),
);
entry(
  "lungs",
  "肺",
  "Lungs",
  "Pulmones",
  "respiratory",
  "22-2-the-lungs",
  "位于胸腔两侧，膈肌上方。|右肺分三叶，左肺分两叶。|肺泡与肺毛细血管之间交换氧和二氧化碳。|气管经左右主支气管连接肺内气道。|吸气时膈肌收缩下降，胸腔容积增加。|肺气肿会损伤肺泡壁并减少交换面积。",
  "On either side of the mediastinum, above the diaphragm.|The right lung has three lobes and the left has two.|Alveoli exchange oxygen and carbon dioxide with pulmonary capillaries.|Main bronchi connect the trachea to the intrapulmonary airways.|Diaphragm contraction increases thoracic volume during inspiration.|Emphysema damages alveolar walls and reduces exchange area.",
  (p) => p.sys === "respiratory" && p.id.startsWith("FMA"),
);
entry(
  "liver",
  "肝脏",
  "Liver",
  "Hepar",
  "digestive",
  "23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
  "主要位于右上腹，紧贴膈肌下方。|由多个肝段组成，肝细胞排列为细胞板。|加工吸收的营养物质，生成胆汁。|经门静脉接收消化道回流的血液。|胆盐参与脂肪乳化。|肝纤维化进展可形成肝硬化。",
  "Mostly in the upper right abdomen beneath the diaphragm.|Hepatic segments contain plates of hepatocytes.|Processes absorbed nutrients and produces bile.|Portal venous blood arrives from the digestive tract.|Bile salts help emulsify lipids.|Progressive hepatic fibrosis can lead to cirrhosis.",
  (p) => num(p) === 2816 || (num(p) >= 2818 && num(p) <= 2824),
);
entry(
  "FJ2564",
  "胃",
  "Stomach",
  "Gaster",
  "digestive",
  "23-4-the-stomach",
  "位于左上腹，在食管与十二指肠之间。|肌性囊状器官，空虚时黏膜形成皱襞。|储存和搅拌食物，开始消化蛋白质。|幽门控制食糜进入十二指肠。|肌壁收缩使食物与胃液混合。|黏膜受损可形成胃溃疡。",
  "In the upper left abdomen between the esophagus and duodenum.|A muscular sac with mucosal folds.|Stores and mixes food and begins protein digestion.|The pylorus regulates delivery to the duodenum.|Mixing waves combine food with gastric juice.|Mucosal injury can produce gastric ulcers.",
);
entry(
  "FJ3145",
  "左肾",
  "Left kidney",
  "Ren sinister",
  "urinary",
  "25-3-gross-anatomy-of-the-kidney",
  "位于腹膜后、脊柱左侧。|肾皮质包绕肾髓质，尿液汇入肾盂。|调节水、电解质与酸碱平衡，并排泄代谢废物。|肾盂向下与输尿管相连。|滤过、重吸收和分泌共同形成尿液。|结石可阻碍尿液引流。",
  "Retroperitoneal, on the left side of the vertebral column.|A renal cortex surrounds the medulla.|Regulates fluid, electrolyte and acid–base balance and excretes waste.|The renal pelvis connects to the ureter.|Filtration, reabsorption and secretion produce urine.|Stones can obstruct drainage.",
);
entry(
  "FJ3259",
  "左股骨",
  "Left femur",
  "Femur sinistrum",
  "skeletal",
  "8-4-bones-of-the-lower-limb",
  "位于左侧大腿内。|近端有股骨头和股骨颈，远端形成内外侧髁。|承受体重，为髋、膝运动提供杠杆。|近端与髋臼相接，远端参与构成膝关节。|肌肉通过肌腱牵拉骨，使关节产生运动。|股骨颈骨折会影响负重。",
  "In the left thigh.|A proximal head and neck lead to a shaft and paired distal condyles.|Supports weight and provides leverage for hip and knee motion.|Articulates with the acetabulum proximally and at the knee distally.|Muscles apply force to bones through tendons.|A femoral neck fracture impairs weight bearing.",
);
entry(
  "FJ1781",
  "小脑",
  "Cerebellum",
  "Cerebellum",
  "nervous",
  "13-2-the-central-nervous-system",
  "位于脑干后方。|表面有密集的小脑叶片。|协调动作和维持平衡。|与脑干通过小脑脚联系。|对运动误差进行校正。|损伤可引起共济失调。",
  "Behind the brainstem.|Its cortex forms narrow folia.|Coordinates movement and balance.|Connected to the brainstem by cerebellar peduncles.|Supports motor error correction.|Damage can cause ataxia.",
);
entry(
  "FJ2541",
  "气管",
  "Trachea",
  "Trachea",
  "respiratory",
  "22-1-organs-and-structures-of-the-respiratory-system",
  "位于食管前方。|由软骨环支撑的管道。|将空气输送至支气管。|下端分为左右主支气管。|纤毛将黏液向咽部运送。|气道狭窄可增加气流阻力。",
  "Anterior to the esophagus.|A tube supported by cartilage rings.|Conducts air to the bronchi.|Divides into the main bronchi.|Cilia move mucus toward the pharynx.|Narrowing increases airflow resistance.",
);
entry(
  "FJ1433",
  "右股直肌",
  "Right rectus femoris",
  "Musculus rectus femoris dexter",
  "muscular",
  "11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
  "位于大腿前面。|股四头肌中跨越髋、膝两关节的肌肉。|伸膝并协助屈髋。|通过股四头肌腱与髌骨连接。|收缩时对膝关节产生伸展力矩。|剧烈牵拉可造成肌肉拉伤。",
  "In the anterior thigh.|A quadriceps muscle crossing hip and knee.|Extends the knee and assists hip flexion.|Connects to the patella through the quadriceps tendon.|Contraction generates knee extension torque.|Excessive stretch may cause a strain.",
);
for (const [id, zh, en, latin, sys, page, cn, english] of extraArticles) {
  entry(id, zh, en, latin, sys, page, cn, english);
}
export const fieldNames = [
  ["解剖位置", "Location"],
  ["形态结构", "Structure"],
  ["主要功能", "Function"],
  ["器官关系", "Relations"],
  ["生理过程", "Physiology"],
  ["疾病科普", "Clinical context"],
];
const translations: Record<string, string> = {
  left: "左",
  right: "右",
  pancreas: "胰腺",
  jejunum: "空肠",
  ileum: "回肠",
  "transverse colon": "横结肠",
  "sigmoid colon": "乙状结肠",
  rectum: "直肠",
  cecum: "盲肠",
  "wall of left atrium": "左心房壁",
  "wall of right atrium": "右心房壁",
  "cavity of left ventricle": "左心室腔",
  "cavity of right ventricle": "右心室腔",
  "cavity of left atrium": "左心房腔",
  "cavity of right atrium": "右心房腔",
  "anterior leaflet of mitral valve": "二尖瓣前瓣",
  "posterior leaflet of mitral valve": "二尖瓣后瓣",
  "anterior leaflet of tricuspid valve": "三尖瓣前瓣",
  "posterior leaflet of tricuspid valve": "三尖瓣后瓣",
  "septal leaflet of tricuspid valve": "三尖瓣隔瓣",
  "pulmonary trunk": "肺动脉干",
  "superior vena cava": "上腔静脉",
  "inferior vena cava": "下腔静脉",
  "abdominal aorta": "腹主动脉",
  "basilar artery": "基底动脉",
  "internal carotid artery": "颈内动脉",
  "vertebral artery": "椎动脉",
  "renal artery": "肾动脉",
  "femoral artery": "股动脉",
  "popliteal artery": "腘动脉",
  "upper lobe of right lung": "右肺上叶",
  "middle lobe of lung": "右肺中叶",
  "lower lobe of right lung": "右肺下叶",
  "upper lobe of left lung": "左肺上叶",
  "lower lobe of left lung": "左肺下叶",
  atlas: "寰椎",
  axis: "枢椎",
  "zygomatic bone": "颧骨",
  "parietal bone": "顶骨",
  "occipital bone": "枕骨",
  maxilla: "上颌骨",
  "temporal bone": "颞骨",
  "sphenoid bone": "蝶骨",
  talus: "距骨",
  calcaneus: "跟骨",
  scaphoid: "手舟骨",
  lunate: "月骨",
  "orbicularis oris": "口轮匝肌",
  "zygomaticus major": "颧大肌",
  "zygomaticus minor": "颧小肌",
  buccinator: "颊肌",
  nasalis: "鼻肌",
  brachialis: "肱肌",
  brachioradialis: "肱桡肌",
  anconeus: "肘肌",
  soleus: "比目鱼肌",
  sartorius: "缝匠肌",
  "tibialis anterior": "胫骨前肌",
  "gluteus maximus": "臀大肌",
  "gluteus medius": "臀中肌",
  "gluteus minimus": "臀小肌",
  femur: "股骨",
  kidney: "肾",
  ureter: "输尿管",
  "urinary bladder": "膀胱",
  testis: "睾丸",
  "adrenal gland": "肾上腺",
  spleen: "脾",
  sclera: "巩膜",
  tibia: "胫骨",
  fibula: "腓骨",
  humerus: "肱骨",
  radius: "桡骨",
  ulna: "尺骨",
  scapula: "肩胛骨",
  patella: "髌骨",
  clavicle: "锁骨",
  "frontal bone": "额骨",
  mandible: "下颌骨",
  skin: "皮肤",
  trachea: "气管",
  esophagus: "食管",
  gallbladder: "胆囊",
  prostate: "前列腺",
  "ascending aorta": "升主动脉",
  "arch of aorta": "主动脉弓",
  diaphragm: "膈肌",
  "pituitary gland": "垂体",
  "ascending colon": "升结肠",
  "descending colon": "降结肠",
  duodenum: "十二指肠",
  cerebellum: "小脑",
  tendon: "肌腱",
  deltoid: "三角肌",
  "wall of ventricle": "心室壁",
  stomach: "胃",
  "external oblique": "腹外斜肌",
  "rectus abdominis": "腹直肌",
  "rectus femoris": "股直肌",
  sternum: "胸骨",
  sacrum: "骶骨",
  tongue: "舌",
  eye: "眼",
  trapezius: "斜方肌",
  thalamus: "丘脑",
  pons: "脑桥",
  "optic nerve": "视神经",
  masseter: "咬肌",
  temporalis: "颞肌",
};
const ordinal = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
  "eleventh",
  "twelfth",
];
const ordinalZh = [
  "一",
  "二",
  "三",
  "四",
  "五",
  "六",
  "七",
  "八",
  "九",
  "十",
  "十一",
  "十二",
];
for (const [i, word] of ordinal.entries()) {
  const n = "第" + ordinalZh[i];
  translations[word + " rib"] = n + "肋骨";
  translations[word + " costal cartilage"] = n + "肋软骨";
  for (const [en, cn] of [
    ["cervical", "颈"],
    ["thoracic", "胸"],
    ["lumbar", "腰"],
  ])
    translations[word + " " + en + " vertebra"] = n + cn + "椎";
}
export function zhName(p?: Part) {
  if (!p) return "";
  const a = articles.find((a) => a.id === p.id);
  if (a) return a.zh;
  const side = p.name.match(/^(left|right) (.+)$/);
  return (
    translations[p.name] ??
    (side && translations[side[2]]
      ? translations[side[1]] + translations[side[2]]
      : p.name)
  );
}
export function resolve(ids: string[], parts: Part[]) {
  const key = new Set(ids);
  const sets = articles.filter((a) => key.has(a.id));
  return parts.filter((p) => key.has(p.id) || sets.some((a) => a.match(p)));
}
export const colors: Record<Sys, string> = {
  skeletal: "#c4b19a",
  muscular: "#964b40",
  cardiac: "#ae5146",
  nervous: "#cbab88",
  respiratory: "#bc8284",
  digestive: "#b3866a",
  urinary: "#995944",
  endocrine: "#c4a064",
  immune: "#956878",
  reproductive: "#ac8271",
  skin: "#d3ab8d",
  sensory: "#d8c4b7",
};
export function colorOf(p: Part) {
  if (/vein|vena cava|venous|coronary sinus/.test(p.name)) return "#586e86";
  if (/cartilage|ligament|tendon|disk/.test(p.name)) return "#c5b6a3";
  if (/bronch|trachea/.test(p.name)) return "#c5a998";
  if (p.name.includes("iris")) return "#655542";
  return colors[p.sys];
}
export const superficial =
  /deltoid|gastrocnemius|pectoralis major|external oblique|rectus abdominis|trapezius|latissimus|biceps brachii|gluteus maximus|sartorius|rectus femoris|sternocleidomastoid|platysma|orbicularis|zygomaticus|temporalis|masseter|nasalis/;
