// 以觀眾看見的左右記錄掌心、手肘、手腕角度與張掌程度。
const arm = (hand, elbow, roll = 0, open = 0) => ({ hand, elbow, roll, open });
const gestures = {
  belt: [arm([-.33,1.34,.94],[-1.16,1.65,.52]), arm([.70,1.28,.70],[1.25,1.67,.46])],
  rub: [arm([.91,2.48,1.29],[-.13,1.84,1.00],-.69,.85), arm([1.04,2.39,1.44],[1.01,1.76,.77],-.69,.85)],
  wings: [arm([-1.35,1.60,.66],[-1.50,2.30,.44]), arm([1.35,1.60,.66],[1.50,2.30,.44])],
  push: [arm([-1.52,1.66,.86],[-1.05,1.75,.54],1.02,.92), arm([1.26,2.92,.92],[1.44,2.26,.54],-.42,.96)],
  frame: [arm([-1.18,3.01,.92],[-1.48,2.14,.51],.23,1), arm([1.21,3.01,.92],[1.48,2.14,.51],-.23,1)],
  fists: [arm([-1.05,2.68,.98],[-1.28,2.01,.57]), arm([1.05,2.68,.98],[1.28,2.01,.57])],
  scoop: [arm([-.61,1.02,1.03],[-1.01,1.50,.50],.12,.72), arm([.39,2.53,1.25],[.96,2.12,.80],-.55,.76)],
  sweep: [arm([.67,2.93,1.18],[-.15,2.12,1.00],-.65,.60), arm([.03,1.18,.95],[.80,1.54,.62])],
  crossed: [arm([.82,2.53,1.30],[-.78,1.84,.98],-.96,.74), arm([-.80,2.14,1.08],[.85,1.79,.88],1.06,.74)]
};

// 鞋子相對於各自原站位的橫移、抬高、前伸量，落地時由舞台座標固定支撐腳。
const steps = {
  wide: [[-.53,0,.05],[.53,0,.05]],
  together: [[.15,0,.06],[-.15,0,.07]],
  travel: [[.07,.20,.30],[.36,0,.04]],
  hop: [[-.16,.32,.15],[.08,.36,.25]],
  knee: [[.03,0,.03],[-.58,.92,.64]],
  kick: [[.06,.47,.96],[-.09,0,.05]],
  cross: [[.42,.14,.36],[-.16,0,.04]]
};

// 吉祥物的笑容位在軀幹中央，交臂與斜揮時把掌心落在笑容下方。
const mascotDrop = {rub:.42, crossed:.52, sweep:.28, scoop:.24};

// 附檔約 130 BPM。搓手、開掌、提膝與交叉手臂跟著這支屋頂翻跳的順序入拍。
// 每個落點依序是拍數、手勢、腳步、方向與重心；連續相同手勢會完成滑掌再換邊。
const score = [
  [-.37,"belt","hop",1,0], [0,"belt","wide",1,0],
  [.65,"rub","wide",1,.80], [1.45,"rub","wide",1,.96],
  [2.05,"rub","wide",-1,-.76], [2.85,"rub","wide",-1,-.95],
  [3.45,"wings","wide",1,.06], [4,"rub","wide",1,.80],
  [5.0,"rub","wide",1,.98], [5.75,"rub","wide",-1,-.82],
  [6.8,"rub","wide",-1,-.96], [7.45,"wings","wide",1,-.05],
  [8.10,"push","wide",1,.85], [9,"push","wide",-1,-.82],
  [10,"push","travel",1,.73], [11.25,"frame","together",1,-.16],
  [12.25,"frame","travel",-1,-.46], [13,"frame","together",1,.05],
  [13.65,"belt","hop",1,0], [14.2,"rub","wide",1,.83],
  [15.05,"rub","wide",1,.97], [15.8,"rub","wide",-1,-.78],
  [17,"rub","wide",-1,-.98], [17.75,"wings","wide",1,-.12],
  [18.3,"rub","wide",1,.80], [19.15,"rub","wide",-1,-.73],
  [20,"fists","wide",1,-.52], [21,"fists","wide",1,.79],
  [22,"fists","wide",-1,-.77], [23,"wings","together",1,.10],
  [24,"scoop","knee",1,-.68], [25,"belt","together",1,.10],
  [26,"scoop","knee",-1,.70], [27,"belt","together",-1,-.12],
  [28,"sweep","kick",1,.45], [29,"belt","together",1,-.15],
  [30,"sweep","kick",-1,-.49], [31,"fists","together",1,0],
  [32,"crossed","wide",1,-.70], [33,"crossed","wide",1,.68],
  [34,"crossed","travel",-1,-.64], [35,"crossed","together",-1,.50],
  [36,"crossed","wide",-1,.74], [37,"crossed","wide",-1,-.64],
  [38,"crossed","cross",1,.56], [39,"crossed","together",1,-.47],
  [40,"crossed","wide",1,.66], [40.9,"crossed","wide",1,.12]
];

const reflect = ([x,y,z], direction) => [direction*x,y,z];
const cues = score.map(([beat, gesture, step, direction, weight]) => {
  const arms = gestures[gesture], shoes = steps[step];
  const joints = [0,1].map(i => {
    const side = direction === 1 ? i : 1-i;
    const { hand, elbow, roll, open } = arms[side];
    return { hand:reflect(hand,direction), elbow:reflect(elbow,direction),
      foot:reflect(shoes[side],direction), roll:roll*direction, open };
  });
  return { beat, joints, weight, palmDrop:mascotDrop[gesture] ?? 0,
    rub:gesture === "rub" ? 1 : 0, jump:step === "hop" ? 1 : 0, kneeOut:step === "knee" ? .56 : 0 };
});

export function sorrySorryPose(phase) {
  // 時間軸含第一拍前約 0.17 秒的起跳，最後一拍定在寬站交臂。
  const beat = Math.max(0,Math.min(1,phase))*41.26-.37;
  let next = 1;
  while (next < cues.length-1 && cues[next].beat < beat) next++;
  const from = cues[next-1], to = cues[next];
  const t = (beat-from.beat)/(to.beat-from.beat);
  const ease = t*t*(3-2*t);
  const blend = (a,b) => a+(b-a)*ease;
  const weight = blend(from.weight,to.weight), rub = blend(from.rub,to.rub);
  const cycle = 2*Math.PI*beat, dip = (1+Math.cos(cycle))*.5;
  const palmDrop = blend(from.palmDrop,to.palmDrop);
  const pose = {
    shift:.33*weight, rise:.25*blend(from.jump,to.jump), turn:.27*weight, lean:.14*weight,
    pitch:.034+.072*rub, stretch:1-.068*dip-.036*rub, gazeX:.45*weight,
    hands:[], elbows:[], feet:[], palmRoll:[], spread:[], plantedFeet:true,
    mascotHandDrop:[palmDrop,palmDrop], mascotElbowDrop:palmDrop*.72,
    palmContact:rub, kneeOut:blend(from.kneeOut,to.kneeOut)
  };
  for (const [i,a] of from.joints.entries()) {
    const b = to.joints[i];
    const joint = key => a[key].map((value,k)=>blend(value,b[key][k]));
    const hand = joint("hand"), roll = blend(a.roll,b.roll);
    // 兩掌朝同一方向、沿掌面反向錯動，保持接觸；換邊時手肘跟著橫移。
    const slide = (i ? -1 : 1)*.115*Math.sin(cycle)*rub;
    hand[0] -= Math.sin(roll)*slide;
    hand[1] += Math.cos(roll)*slide+.035*dip;
    pose.hands.push(hand);
    pose.elbows.push(joint("elbow"));
    pose.feet.push(joint("foot"));
    pose.palmRoll.push(roll);
    pose.spread.push(blend(a.open,b.open));
  }
  return pose;
}
