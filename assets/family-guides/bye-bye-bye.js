// 以觀眾看到的方向編舞。第一記踢步在附檔的 4.38 秒，後面每兩拍約 1.39 秒。
const duration = 34.037551;
const firstKick = 4.383;
const beatSeconds = .69595;
const clamp = t => Math.max(0, Math.min(1, t));
const mix = (a,b,t) => a+(b-a)*t;
const smooth = t => { const u=clamp(t); return u*u*(3-2*u); };
const arc = t => Math.sin(Math.PI*clamp(t));
const tau = 2*Math.PI;

function standing() {
  return {
    hands:[[-.97,1.19,.34],[.97,1.19,.34]], elbows:[[-.97,1.74,.24],[.97,1.74,.24]],
    feet:[[-.02,0,.05],[.02,0,.06]], spread:[.18,.18], palmRoll:[0,0], palmPitch:[0,0], pointing:[0,0],
    shoulderLift:[0,0], shift:0, turn:0, rise:0, lean:0, pitch:0, headPitch:0, stretch:1,
    plantedFeet:true, pivotFeet:true, clenched:true
  };
}
function arm(pose,side,hand,elbow,open,roll=0,point=0) {
  const i=side<0 ? 0 : 1;
  pose.hands[i]=[side*hand[0],hand[1],hand[2]];
  pose.elbows[i]=[side*elbow[0],elbow[1],elbow[2]];
  pose.spread[i]=open; pose.palmRoll[i]=side*roll; pose.pointing[i]=point;
}
// 三個半拍各有一個重音，第四個半拍留給落地或收手。
function threeHits(progress) {
  const eighth=progress*4;
  return eighth<3 ? arc(eighth%1) : 0;
}

function countIn(p,t) {
  const point=smooth(t/.14)*(1-smooth((t-.34)/.19));
  const retreat=arc((t-.41)/.54), march=Math.sin(t*Math.PI*7)*retreat;
  for (const side of [-1,1]) {
    arm(p,side,[1.01+.19*point,1.29+2.00*point,.62+.16*side*march],[1.11+.23*point,1.67+.62*point,.38],.15,-.15*point,point);
  }
  p.pitch=.09*(1-t); p.turn=.24*march;
  p.feet=[[-.03,.32*Math.max(0,march),.22*march],[.03,.32*Math.max(0,-march),-.22*march]];
  p.shift=.16*march; p.stretch=1-.07*retreat;
}

function kickCross(p,t) {
  const kick=arc(t/.55), cross=smooth((t-.28)/.43);
  p.feet=[[-.12-.19*kick+.68*cross,.69*kick,.08+1.06*kick+.19*cross],[.02-.27*cross,0,.05]];
  p.shift=.24*kick+.08*cross; p.lean=.12*kick; p.turn=-.20*kick;
  arm(p,-1,[1.04+.19*kick,1.21+.28*kick,.39],[1.10,1.74,.19],.25);
}

function shoulders(p,t) {
  const hit=threeHits(t), side=Math.floor(t*4)%2 ? 1 : -1;
  p.feet=[[.56,0,.27],[-.25,0,.05]];
  for (const hand of [-1,1]) {
    const lift=hit*(side===hand ? .28 : .08);
    p.shoulderLift[hand<0 ? 0 : 1]=lift;
    arm(p,hand,[.97,1.18+lift,.34],[1.01,1.74+lift,.26],.22);
  }
  p.headPitch=.13*hit; p.lean=.08*side*hit; p.stretch=1-.035*hit;
}

function outInOut(p,t) {
  const open=clamp(1-Math.abs(4*t-1))+smooth((t-.54)/.28);
  const hop=threeHits(t);
  p.feet=[[-.43*open,.20*hop,.10],[.43*open,.20*hop,.08]];
  for(const side of [-1,1]) arm(p,side,[1.02+.85*open,1.27+.97*open,.57],[1.07+.38*open,1.66+.30*open,.31],.2+.56*open);
  p.rise=.14*hop; p.stretch=1-.055*open;
}

function openPalms(p,t) {
  const fan=smooth(t/.73), lower=smooth((t-.64)/.33), flick=threeHits(t);
  for (const side of [-1,1]) {
    arm(p,side,[mix(.35,1.98,fan),2.57+.45*flick-.91*lower,.88+.18*flick],
      [mix(.87,1.55,fan),1.87+.18*fan,.44],.94,-.12+.74*fan);
  }
  p.palmPitch=[.10+1.22*(1-flick),.10+1.22*(1-flick)];
  p.feet=[[.36,0,.22],[-.24,0,.05]]; p.lean=.055*fan;
}

// 單手「Bye」由畫面左側橫掃到右側。依序記錄橫移、手高、前伸、翻腕與掌心側轉。
// 掌心三度立起再垂下，手臂一路繼續前進。
const wavePath = [
  [0,1.02,1.21,.38,.12,.08], [.12,1.83,2.01,.88,1.74,.35],
  [.24,1.64,2.86,1.28,1.94,.59], [.30,1.39,3.56,1.52,.02,.45],
  [.40,.72,3.42,1.63,2.04,.38], [.51,.10,3.71,1.60,.03,.25],
  [.61,-.51,3.37,1.53,1.97,.20], [.70,-1.04,2.80,1.41,.05,.75],
  [.82,-.19,1.80,1.07,1.20,.92], [.95,1.01,1.19,.39,.12,.06], [1,1.01,1.19,.39,.12,.06]
];
function byeWave(p,t) {
  let i=1;
  while(i<wavePath.length-1 && t>wavePath[i][0]) i++;
  const a=wavePath[i-1], b=wavePath[i], u=smooth((t-a[0])/(b[0]-a[0]));
  const at=k=>mix(a[k],b[k],u);
  const x=at(1), y=at(2);
  arm(p,-1,[x,y,at(3)],[.51+.46*x,1.59+.42*(y-1.2),.55+.29*(y-1.2)],.94,at(5));
  p.palmPitch[0]=at(4);
  const reach=arc(t/.86);
  p.feet=[[-.41,0,.11],[.41,0,.07]]; p.lean=.10*reach; p.shift=.17*reach;
  p.turn=.18*reach; p.headPitch=-.08*reach;
}

function tripleStep(p,t,direction) {
  // 兩遍「左、右、左」再反向。腳跟離地換重心，第二個方向把拳頭帶到肩側。
  const shifts=[0,1,-.44,.92,1,-.50,.94];
  const step=Math.min(5,Math.floor(t*6)), u=t*6-step;
  const weight=direction*mix(shifts[step],shifts[step+1],smooth(u));
  const lift=arc(u), lead=direction*(step%3===1 ? -1 : 1);
  p.shift=.43*weight; p.turn=.31*weight; p.lean=-.14*weight; p.pitch=.115;
  p.stretch=1-.105*(1-lift);
  p.feet=[-1,1].map(side=>[side*(.26+.18*Math.abs(weight))+.27*weight,side===lead ? .36*lift : 0,side===lead ? .08+.34*lift : .02]);
  for(const side of [-1,1]) arm(p,side,[.67,1.24,-.27],[1.07,1.67,-.29],.12);
  if(direction>0) arm(p,-1,[1.22,2.65+.33*lift,.71],[1.42,2.10,.42],.07,.28);
}

function sideStep(p,t,direction) {
  const step=arc(t), lead=direction<0 ? 0 : 1;
  p.shift=.48*direction*step; p.lean=-.22*direction*step; p.turn=.18*direction*step;
  p.feet[lead]=[direction*.63*step,.47*step,.40*step];
  arm(p,-direction,[.97+.94*step,1.29+1.00*step,.55], [1.02+.39*step,1.74+.31*step,.35],.25);
}
function hops(p,t) {
  const jump=threeHits(t), side=Math.floor(t*4)%2 ? 1 : -1;
  p.rise=.43*jump; p.shift=.12*side*jump; p.stretch=.97+.055*jump;
  p.feet=[[-.07,.43*jump,.08+.28*jump],[.07,.51*jump,.05-.17*jump]];
  arm(p,-1,[1.16+.25*jump,1.74+1.70*jump,.60],[1.35,1.83+.67*jump,.34],.30,.2);
}

function lasso(p,t,direction,fromTurn) {
  // 抬膝兩次，同一隻手在頭頂繞兩圈，落地時轉到下一段點頭的方向。
  const angle=t*tau*2, lift=Math.abs(Math.sin(angle/2));
  const side=-direction, reach=Math.cos(angle);
  arm(p,side,[1.03+.56*reach,4.30+.28*Math.sin(angle),1.08+.38*Math.sin(angle)],
    [1.39+.14*reach,3.11+.16*Math.sin(angle),.46],.12,-.62+.76*reach,.44);
  arm(p,direction,[.74,1.30,.65],[1.10,1.66,.32],.14);
  p.turn=mix(fromTurn,direction*1.45,smooth((t-.10)/.88));
  p.shift=.18*side*lift; p.rise=.27*lift; p.lean=.10*side*lift; p.stretch=.99+.035*lift;
  p.feet=[[-.17,(.40+.26*Math.sin(angle/2))*lift,.20+.25*lift],[.17,(.40-.26*Math.sin(angle/2))*lift,.12+.17*lift]];
}

function sideNods(p,t,direction) {
  const hit=threeHits(t);
  p.turn=direction*1.45; p.headPitch=-.15+.52*hit; p.pitch=.035*hit;
  p.feet=[[-.035,0,.13],[.035,0,-.06]];
  for(const side of [-1,1]) arm(p,side,[.76,1.19,-.25],[.99,1.65,-.14],.28);
}

function stepOut(p,t) {
  const slide=arc(t), step=Math.sin(t*Math.PI*3);
  p.shift=-.52*slide; p.turn=-.45*slide; p.lean=-.15*slide;
  p.feet=[[-.55*slide,.32*Math.max(0,step),.13+.42*slide],[.36*slide,.25*Math.max(0,-step),.09]];
  arm(p,-1,[1.09+.42*slide,1.25+1.20*smooth(t),.71],[1.15,1.74+.24*slide,.44],.75);
}

const beat = n => firstKick+n*beatSeconds;
const schedule = [
  [0,countIn], [beat(0),kickCross], [beat(2),shoulders], [beat(4),outInOut],
  [beat(6)-.25,openPalms], [beat(8)-.22,tripleStep,-1], [beat(12)-.16,tripleStep,1],
  [beat(16)-.10,sideStep,-1], [beat(18)-.12,sideStep,1], [beat(20)-.12,hops], [beat(22)-.29,byeWave],
  [beat(24)-.21,lasso,1,0], [beat(26),sideNods,1], [beat(28),lasso,-1,1.45],
  [beat(30),sideNods,-1], [beat(32),lasso,1,-1.45], [beat(34),sideNods,1],
  [beat(36)-.12,hops], [beat(38)-.29,byeWave], [beat(40)-.21,stepOut]
];
function sample([,move,...args],progress) {
  const pose=standing();
  move(pose,clamp(progress),...args);
  return pose;
}
const landings=schedule.map(cue=>sample(cue,1));

export function byeByeByePose(phase) {
  const time=clamp(phase)*duration;
  let index=0;
  while(index+1<schedule.length && time>=schedule[index+1][0]) index++;
  const cue=schedule[index], elapsed=time-cue[0], end=schedule[index+1]?.[0] ?? duration;
  const pose=sample(cue,elapsed/(end-cue[0]));
  if(index && elapsed<.14) {
    const rest=landings[index-1], u=smooth(elapsed/.14);
    for(const key of ["turn","shift","rise","lean","pitch","headPitch","stretch"]) pose[key]=mix(rest[key],pose[key],u);
    for(const key of ["hands","elbows","feet"]) for(let i=0;i<2;i++) {
      pose[key][i]=pose[key][i].map((v,j)=>mix(rest[key][i][j],v,u));
    }
    for(const key of ["spread","palmRoll","palmPitch","pointing","shoulderLift"]) pose[key]=pose[key].map((v,i)=>mix(rest[key][i],v,u));
  }
  // 吉祥物的臉在扁平的身體上，以四分之三側身呈現點頭，保留表情的輪廓。
  pose.mascotTurn=.76*pose.turn; pose.gazeX=.44*Math.sin(pose.turn);
  // 思玎校長穿長裙，抬膝時讓鞋尖從裙襬下往前踢出。
  pose.skirtFeet=pose.feet.map(([x,y,z])=>[x,Math.min(y,pose.rise+.13),z]);
  return pose;
}
