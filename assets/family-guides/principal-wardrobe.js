import { CanvasTexture, CatmullRomCurve3, Group, LatheGeometry, MathUtils, RepeatWrapping, SRGBColorSpace, Vector2, Vector3 } from "three";
import { finish, section, surface, turn } from "./director-sun/sculpt.js?v=2";

export const principalColors = {
  elementary: { cloth:0x343f51, lapel:0x414f61, lower:0x293749, skin:0xf3cbb4, shoes:0x403731 },
  secondary: { cloth:0x283e5b, lapel:0x354e6c, lower:0x303b4c, skin:0xeec2a5, shoes:0x3b3738 }
};

const blouse = [[1.38,.54,.32,.02],[1.46,.57,.35,.02],[1.66,.62,.39,.025],
  [1.90,.72,.41,.015],[2.08,.77,.38,0],[2.16,.68,.345,-.01],[2.24,.39,.25,-.015],[2.27,.24,.19,-.01]];
const blazer = [[.95,.68,.325,.00],[1.00,.73,.365,0],[1.20,.72,.38,0],[1.48,.65,.37,0],
  [1.74,.68,.405,.01],[1.96,.77,.405,.015],[2.075,.82,.38,0],[2.16,.74,.34,0],[2.245,.38,.235,-.01],[2.27,.24,.19,-.01]];
const up=new Vector3(0,1,0);
const signedPow = (n,power) => Math.sign(n)*Math.abs(n)**power;

// 近看衣料能見到交錯斜紋；遠景由紋理的 mipmap 自然收斂為素色。
function twill(color) {
  const tile=document.createElement("canvas");tile.width=tile.height=96;
  const ctx=tile.getContext("2d");
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,96,96);
  for(let i=-96;i<192;i+=4){
    ctx.fillStyle="#e9eaeb";
    for(let y=0;y<96;y+=2) ctx.fillRect(i+y,y,1.4,1.2);
  }
  const map=new CanvasTexture(tile);map.colorSpace=SRGBColorSpace;
  map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(5,2);map.anisotropy=4;
  return finish(color,{map,roughness:.84});
}

function clothFront(profile,x,y) {
  const [rx,rz,z]=section(profile,y);
  return z+rz*Math.max(0,1-Math.abs(x/rx)**2.5)**.4;
}

function torso(parent,profile,color) {
  return surface(parent,twill(color),88,66,(u,v)=>{
    const y=MathUtils.lerp(profile.at(-1)[0],profile[0][0],v),[rx,rz,z]=section(profile,y);
    const a=(u-.5)*turn;
    return new Vector3(rx*signedPow(Math.sin(a),.8),y,z+rz*signedPow(Math.cos(a),.8));
  });
}

// 衣片依胸腹曲面貼合；翻領、袋蓋和領帶都能從側面看見厚度與層次。
function panel(parent,profile,color,rows,lift,side=1) {
  return surface(parent,finish(color,{roughness:.78}),30,Math.max(16,(rows.length-1)*10),(u,v)=>{
    const index=Math.min(rows.length-2,Math.floor(v*(rows.length-1))), t=v*(rows.length-1)-index;
    const a=rows[index],b=rows[index+1],y=MathUtils.lerp(a[0],b[0],t);
    const l=MathUtils.lerp(a[1],b[1],t),r=MathUtils.lerp(a[2],b[2],t);
    const x=side*MathUtils.lerp(l,r,side<0 ? 1-u : u);
    return new Vector3(x,y,clothFront(profile,x,y)+lift+.004*Math.sin(Math.PI*u));
  },{wrap:false});
}

function band(model,parent,y,rx,rz,height,color) {
  const piece=model.solid(parent,model.disk,color,0,y,.016,rx,height,rz);
  return piece;
}

function tailoredFront(model,parent,elementary,style) {
  const profile=elementary ? blouse : blazer;
  torso(parent,profile,style.cloth);
  const addPanel=(color,rows,lift,side=1)=>panel(parent,profile,color,rows,lift,side);
  const button=(color,x,y,r,lift=.032)=>model.oval(parent,color,x,y,clothFront(profile,x,y)+lift,r,r,.015);
  model.oval(parent,style.skin,0,2.275,-.005,.245,.245,.20);
  if(elementary) {
    addPanel(style.skin,[[2.265,-.21,.21],[2.19,-.235,.235],[1.985,-.135,.135],[1.83,-.004,.004]],.011);
    for(const side of [-1,1]){
      addPanel(style.lapel,[[2.245,.17,.27],[2.16,.16,.38],[2.025,.094,.237],
        [2.005,.089,.206],[1.835,.005,.012]],.025,side);
      addPanel(0x2e3948,[[1.91,.24,.59],[1.77,.25,.585],[1.725,.36,.49]],.025,side);
      addPanel(0x465365,[[1.915,.235,.592],[1.885,.24,.59],[1.85,.40,.47]],.039,side);
      button(0xc4bcad,side*.42,1.867,.023,.051);
    }
    for(const y of [1.765,1.60]) button(0xc9bfae,0,y,.032);
    band(model,parent,1.437,.603,.379,.095,0x3c3431);
    const gold=0xb3a086, buckleZ=.405;
    for(const side of [-1,1]){
      model.solid(parent,model.block,gold,side*.088,1.435,buckleZ,.016,.084,.025);
      model.solid(parent,model.block,gold,0,1.435+side*.041,buckleZ,.177,.015,.025);
    }
  } else {
    addPanel(0xf4eddf,[[2.257,-.25,.25],[2.175,-.34,.34],[1.91,-.245,.245],[1.46,-.018,.018]],.018);
    addPanel(0x3e607e,[[2.13,-.08,.08],[2.04,-.054,.054],[1.84,-.086,.086],[1.615,-.074,.074],[1.52,0,0]],.043);
    for(const y of [1.72,1.83,1.94]){
      addPanel(0x8597a5,[[y+.028,.047,.071],[y+.010,-.018,.068],[y-.012,-.070,.002],[y-.024,-.070,-.049]],.052);
    }
    for(const side of [-1,1]){
      addPanel(0xfff8e9,[[2.246,.19,.28],[2.194,.012,.29],[2.084,.085,.185],[2.035,.14,.145]],.050,side);
      addPanel(style.lapel,[[2.225,.242,.33],[2.112,.174,.485],[2.018,.148,.386],
        [2.005,.143,.456],[1.79,.092,.335],[1.46,.022,.043]],.030,side);
      addPanel(0x26374e,[[1.31,.41,.66],[1.275,.41,.658]],.027,side);
    }
    addPanel(0x912f35,[[2.065,.434,.474],[2.047,.425,.46],[2.029,.424,.435]],.044);
    button(0x293343,.055,1.445,.041,.047);
    button(0x293343,.055,1.226,.038,.04);
  }
}

function turned(model,parent,color,profile,x,y,z,depth=1) {
  const mesh=model.solid(parent,new LatheGeometry(profile.map(([height,r])=>new Vector2(r,height)),32),
    color,x,y,z,1,1,depth);
  return mesh;
}

function limb(model,parent,color,start,end,radius,endRadius=radius) {
  const from=new Vector3(...start),to=new Vector3(...end),axis=to.clone().sub(from), len=axis.length();
  const mesh=turned(model,parent,color,[[-len*.53,.001],[-len*.50,endRadius*.88],[-len*.45,endRadius],
    [-len*.12,(endRadius+radius)*.5],[len*.12,radius*.995],[len*.31,radius],[len*.425,radius*.82],
    [len*.485,radius*.48],[len*.515,.001]],0,0,0,.94);
  mesh.position.copy(to).lerp(from,.5);
  mesh.quaternion.setFromUnitVectors(up,axis.multiplyScalar(-1).normalize());
  return mesh;
}

function sculptSleeve(parent,color,sections) {
  const path=new CatmullRomCurve3(sections.map(([x,y,z])=>new Vector3(x,y,z)));
  const radii=sections.map(([,,,r],i)=>[i/(sections.length-1),r]);
  return surface(parent,finish(color,{roughness:.82}),52,54,(u,v)=>{
    const axis=path.getTangent(v), across=new Vector3(1,0,0).addScaledVector(axis,-axis.x).normalize();
    const front=new Vector3().crossVectors(axis,across).normalize(), angle=(u-.5)*turn;
    const r=section(radii,v)[0];
    return path.getPoint(v).addScaledVector(across,r*Math.sin(angle)).addScaledVector(front,r*.94*Math.cos(angle));
  });
}

function arm(model,parent,elementary,style,bent) {
  const side=bent ? 1 : -1;
  const elbow=bent ? [.957,1.62,.125] : [-.902,1.60,.086];
  const wrist=bent ? [1.075,1.74,.535] : [-.968,1.28,.165];
  const shoulder=[[side*.69,2.133,-.005,.012],[side*.727,2.092,0,.164],[side*.77,2.014,.018,.220],
    [side*.828,1.89,.043,.208]];
  const hem=[side*(bent ? .917 : .88),1.71,bent ? .096 : .066];
  if(elementary){
    const mid=bent ? [1.012,1.65,.29,.125] : [-.937,1.445,.128,.127];
    sculptSleeve(parent,style.skin,[[hem[0],hem[1]+.07,hem[2],.125],[...elbow,.131],mid,[...wrist,.103]]);
    sculptSleeve(parent,style.cloth,[...shoulder,[hem[0],hem[1]+.024,hem[2],.189],[...hem,.183],
      [hem[0],hem[1]-.003,hem[2],.125]]);
    if(bent){
      limb(model,parent,0x82563e,[1.048,1.714,.421],[1.065,1.728,.49],.124,.121);
      model.oval(parent,0xbba382,1.065,1.831,.455,.066,.023,.061);
      model.oval(parent,0xffedcf,1.065,1.851,.455,.050,.012,.045);
    }
  } else {
    const mid=bent ? [1.017,1.64,.305,.162] : [-.938,1.445,.128,.154];
    sculptSleeve(parent,style.cloth,[...shoulder,[...elbow,.172],mid,[...wrist,.137]]);
    const cuffFrom=new Vector3(...elbow).lerp(new Vector3(...wrist),.93).toArray();
    const cuffTo=new Vector3(...elbow).lerp(new Vector3(...wrist),1.065).toArray();
    limb(model,parent,0xf0ecdf,cuffFrom,cuffTo,.132,.130);
  }
  if(!bent) {
    model.oval(parent,style.skin,-.98,1.225,.166,.138,.155,.12);
    model.oval(parent,style.skin,-.89,1.244,.23,.063,.086,.068);
  }
}

function skirt(model,parent,style) {
  const profile=[[0,.54],[.07,.61],[.36,.72],[.72,.82],[1.04,.89],[1.09,.89]];
  const hem=surface(parent,twill(style.lower),96,38,(u,v)=>{
    const a=(u-.5)*turn, height=-1.09*v;
    const [r]=section(profile,-height);
    const folds=1+(.009+.038*v)*Math.cos(8*a+.14*Math.sin(2*a));
    return new Vector3(r*folds*Math.sin(a),height+.011*v*v*Math.cos(4*a),r*folds*.66*Math.cos(a));
  });
  hem.name="formal-long-skirt";hem.position.y=1.435;
  model.solid(hem,model.disk,style.lower,0,-1.075,0,.872,.025,.57);
  return hem;
}

function legAndShoe(model,parent,elementary,style,side) {
  const leg=new Group();parent.add(leg);
  leg.position.set(side*(elementary ? .29 : .34),1.13,0);
  if(elementary) model.oval(leg,style.skin,0,-.73,-.01,.119,.315,.14);
  else turned(model,leg,style.lower,[[-.88,.16],[-.85,.183],[-.64,.175],[-.48,.196],[-.22,.21],[.03,.256],[.07,.20]],0,0,0,1.07);
  const shoe=new Group();shoe.position.set(0,-1.13,.053);shoe.rotation.y=side*.08;leg.add(shoe);
  model.oval(shoe,0x373135,0,.067,.079,.221,.056,.323);
  model.oval(shoe,style.shoes,0,.147,.081,.216,.119,.315);
  if(elementary){
    model.oval(shoe,style.skin,0,.227,-.03,.122,.053,.144);
    model.oval(shoe,style.shoes,0,.244,.043,.148,.022,.047);
  } else {
    for(const z of [.085,.143]) model.stroke(shoe,0x69625b,[[-.079,.233,z],[0,.256,z+.018],[.079,.233,z]],.008);
  }
  return leg;
}

/** 建立舞步、揮手及道具示範共用的服裝與四肢。 */
export function dressPrincipal(model,parent,elementary) {
  const style=elementary ? principalColors.elementary : principalColors.secondary;
  const legs=[-1,1].map(side=>legAndShoe(model,parent,elementary,style,side));
  const hem=elementary ? skirt(model,parent,style) : null;
  tailoredFront(model,parent,elementary,style);
  const rightArm=new Group(), leftArm=new Group();
  parent.add(rightArm,leftArm);
  arm(model,rightArm,elementary,style,false);arm(model,leftArm,elementary,style,true);
  return {legs,skirt:hem,rightArm,leftArm};
}
