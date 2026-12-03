// 鏡面練習片 0:07–0:21。座標以觀眾看見的左右為準，四位嚮導同時往同一側換重心。
// 每個手位依序記錄掌心、手肘，以及食指或張掌的程度。
const arms = {
  across:   [[-.48,1.80,1.12], [.74,1.50,.66]],
  chin:     [[.15,2.79,1.17],  [1.00,2.03,.78]],
  shoulder: [[1.02,2.75,.95],  [1.21,1.90,.61]],
  low:      [[.10,1.00,.95],   [.56,1.55,.72]],
  swing:    [[.72,1.69,1.15],  [1.12,1.65,.56]],
  together: [[.23,1.05,1.06],  [.57,1.63,.69]],
  down:     [[1.02,1.08,.58],  [1.10,1.62,.37]],
  hip:      [[.81,1.44,.74],   [1.44,1.75,.40]],
  point:    [[.28,2.55,1.62],  [1.13,2.26,.87], 1],
  cheek:    [[.97,2.99,1.02],  [.80,2.06,.83], 0, 1],
  shoulderUp: [[1.19,3.20,.60], [1.62,2.71,.54], 0, .72],
  crown:    [[.76,4.14,.54],   [1.45,3.47,.48], 0, 1]
};
// 吉祥物的眼睛比校長的更靠近嘴邊，托下巴與前指時稍微降低掌心。
const mascotHandDrop = {chin:.38, point:.22};

// 腳掌相對於原站位的位移、抬膝高度與向前伸出的距離。
const stances = {
  closed: [[.14,0,.05],[-.14,0,.07]],
  wide:   [[-.48,0,.04],[.48,0,.04]],
  gather: [[-.14,0,.05],[.04,.24,.28]],
  step:   [[.14,.17,.25],[-.06,0,.06]],
  lift:   [[-.03,0,.02],[.01,.71,.49]],
  cross:  [[.32,.21,.37],[-.19,0,.02]]
};

// 時間相對於片段起點。用同一條時間軸銜接肩拳擺髖、併步前指、貼頰和舉手收拍。
const cues = [
  [0,    "across","chin","closed",-.22],
  [.53,  "across","chin","closed", .08],
  [.92,  "swing","swing","gather",.25],
  [1.32, "low","shoulder","wide", .9],
  [1.75, "low","shoulder","wide", .52],
  [2.02, "swing","swing","wide",0],
  [2.47, "shoulder","low","wide",-1],
  [2.91, "shoulder","low","wide",-.58],
  [3.21, "swing","swing","wide",0],
  [3.63, "low","shoulder","wide",1],
  [4.09, "low","shoulder","wide",.6],
  [4.48, "shoulder","low","wide",-.92],
  [5.01, "low","shoulder","wide",1],
  [5.51, "low","shoulder","wide",.53],
  [5.83, "swing","swing","wide",0],
  [6.18, "shoulder","low","wide",-.92],
  [6.62, "shoulder","low","wide",-.56],
  [6.94, "swing","swing","wide",.12],
  [7.43, "together","together","wide",.72],
  [7.86, "together","together","wide",-.52],
  [8.20, "down","down","gather",-.4],
  [8.53, "down","down","closed",.12],
  [8.98, "down","down","step",.43],
  [9.40, "down","chin","closed",-.30],
  [9.83, "hip","point","step",-.58],
  [10.13,"hip","chin","closed",.12],
  [10.50,"hip","point","cross",-.56],
  [10.91,"hip","point","closed",-.28],
  [11.33,"hip","chin","lift",.45],
  [11.70,"swing","down","gather",.15],
  [12.12,"cheek","down","wide",-.9],
  [12.55,"cheek","down","wide",-.62],
  [12.90,"cheek","swing","step",.20],
  [13.20,"shoulderUp","shoulderUp","cross",.41],
  [13.62,"crown","crown","closed",-.23],
  [14,   "crown","crown","cross",.38]
];

const end = cues[cues.length - 1][0];
const mix = (a,b,t) => a + (b-a)*t;

export function catchChorusPose(phase) {
  const time = Math.max(0, Math.min(1, phase))*end;
  const next = cues.findIndex(cue => cue[0] > time);
  const b = next < 0 ? cues.length - 1 : next;
  const from = cues[b-1], to = cues[b];
  const fraction = (time-from[0])/(to[0]-from[0]);
  const ease = fraction*fraction*(3-2*fraction);
  const blend = (a,b) => mix(a,b,ease);
  const weight = blend(from[4],to[4]);
  const pulse = (1-Math.cos(2*Math.PI*(time-.16)/.45))/2;
  const shift = .32*weight;
  const pose = {
    shift, rise:0, lean:.14*weight, turn:.18*weight,
    stretch:1-.052*pulse-.023*Math.abs(weight), gazeX:.44*weight,
    hands:[], elbows:[], feet:[], pointing:[], spread:[], mascotHandDrop:[], clenched:true, plantedFeet:true
  };
  for (const [i,side] of [-1,1].entries()) {
    const start=arms[from[i+1]], finish=arms[to[i+1]];
    for (const [j,joint] of [pose.hands,pose.elbows].entries()) {
      const [x,y,z]=start[j].map((value,k)=>blend(value,finish[j][k]));
      joint.push([side*x,y+.07*pulse,z]);
    }
    pose.pointing.push(blend(start[2]||0,finish[2]||0));
    pose.spread.push(blend(start[3]||0,finish[3]||0));
    pose.mascotHandDrop.push(blend(mascotHandDrop[from[i+1]]||0,mascotHandDrop[to[i+1]]||0));
    const foot=stances[from[3]][i].map((value,k)=>blend(value,stances[to[3]][i][k]));
    pose.feet.push(foot);
  }
  return pose;
}
