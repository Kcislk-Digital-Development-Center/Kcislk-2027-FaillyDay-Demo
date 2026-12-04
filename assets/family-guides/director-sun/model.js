import { DoubleSide, ExtrudeGeometry, Group, Shape } from "three";
import { addHead } from "./head.js?v=2";
import { wardrobeMaterials } from "./materials.js?v=2";
import { attach, cord, finish, form, oval, point, section, smooth, surface, tapered, turn } from "./sculpt.js";

function roundedPlate(parent, material, w, h, radius, depth) {
  const x = -w/2, y = -h/2, r = radius, s = new Shape();
  s.moveTo(x+r,y); s.lineTo(-x-r,y); s.quadraticCurveTo(-x,y,-x,y+r);
  s.lineTo(-x,-y-r); s.quadraticCurveTo(-x,-y,-x-r,-y); s.lineTo(x+r,-y);
  s.quadraticCurveTo(x,-y,x,-y-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y);
  return attach(parent,new ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.75,bevelSize:.75,bevelSegments:3}),material);
}

function wristwatch(parent, m) {
  const watch = new Group();
  watch.name = "director-sun-watch";
  watch.position.copy(point(577,690,94));
  watch.rotation.set(-.18,.15,-.78,"ZXY");
  parent.add(watch);
  // 錶帶繞過手腕，錶殼、黑色玻璃和側邊按鈕各自保有厚度。
  const band = surface(watch,m.strap,64,8,(u,v) => {
    const a=(u-.5)*turn, edge=1-.035*(2*v-1)**4;
    const p=point(545+20.5*edge*Math.sin(a),1317+16*(v-.5),15.2*edge*Math.cos(a));
    return p;
  });
  band.material.side = DoubleSide;
  roundedPlate(watch,m.steel,22,25,5,3.0).position.z=13.5;
  roundedPlate(watch,m.watch,18.7,21.7,3.9,1.0).position.z=17.2;
  const crown = oval(watch,m.steel,558,1316,16.2,2,2.7,1.6);
  crown.name="watch-crown";
}

function hand(parent,m,left) {
  const palm=left
    ? [[561,708,98],[550,722,106],[531,739,112],[513,750,114],[501,752,113]]
    : [[471,702,73],[479,718,79],[493,737,83],[507,749,85],[517,749,84]];
  tapered(parent,m.skin,palm,[16.2,18.7,19.0,13.7,.6],.70);
  const thumb=left ? [[549,723,110],[539,729,120],[527,733,121],[520,737,119]]
    : [[479,719,80],[483,727,91],[490,733,92],[497,736,89]];
  tapered(parent,m.skin,thumb,[7.4,8.0,6.0,.5],.75);
}

function sleeve(parent, m, left) {
  const upper = left ? [
    [375,650,2,2,0],[383,654,27,27,-1],[402,663,42,43,-3],[440,670,48,45,-4],
    [478,672,52,45,-4],[516,666,48,43,1],[546,658,47,39,7],[573,652,42,37,13],
    [592,645,38,33,19],[610,639,37,32,24],[638,634,40,33,31],[661,632,45,36,35]
  ] : [
    [375,439,2,2,0],[384,435,27,26,-1],[405,425,39,39,-3],[442,419,45,41,-5],
    [476,416,43,40,-6],[506,414,39,37,-4],[533,414,40,36,2],[556,413,37,33,7],
    [582,410,33,30,13],[604,410,34,31,20],[626,410,38,31,26],[653,409,42,32,31]
  ];
  const cuffStart=left?587:578, cuffEnd=left?658:650;
  form(parent,m.skin,upper.map(([y,cx,rx,rz,cz])=>[y,cx,rx*.59,rz*.62,cz]),{columns:36,rings:28});
  const forearm=left
    ? [[631,635,17,15,27],[652,632,23,20,33],[663,627,24,21,39],[676,602,21,19,64],
      [690,577,17,15,94],[709,557,15,13,101]]
    : [[624,410,17,15,22],[646,411,23,20,29],[656,418,24,21,34],[672,438,21,20,48],
      [689,458,18,17,65],[707,474,15,14,76]];
  form(parent,m.skin,forearm,{columns:48,rings:36});
  form(parent,m.lace,upper,{ columns:96,rings:74,
    shape(p,a,t,cx,cz) {
      const gather=(.036+.048*(1-smooth(.18,.48,t)))*Math.sin(9*a+2.1*t)
        + .016*Math.cos(15*a-3.3*t);
      p.x += (p.x-cx+545)*gather; p.z += (p.z-cz)*gather;
      p.y += 2.5*Math.cos(16*a)*smooth(.92,1,t);
    }
  });
  const [endY,ex,er,ez,depth]=upper.at(-1);
  surface(parent,m.cuffLining,80,6,(u,v)=>{
    const a=(u-.5)*turn,fold=1+.036*Math.sin(9*a+2.1)+.016*Math.cos(15*a-3.3);
    return point(ex+(1-.37*v)*er*fold*Math.sin(a),endY-2.5*Math.cos(16*a)-2.8*v,
      depth+(1-.37*v)*ez*fold*Math.cos(a));
  });
  for(const [y,height] of [[cuffStart,8],[cuffEnd-5,3]]){
    const trimRows=[y,y+height*.24,y+height*.79,y+height].map((v,i)=>{
      const [cx,rx,rz,cz]=section(upper,v), swell=i===0||i===3 ? 1.012 : 1.025;
      return [v,cx,rx*swell,rz*swell,cz];
    });
    form(parent,m.rib,trimRows,{columns:80,rings:7,shape(p,a,t,cx,cz){
      const gather=.031*Math.sin(9*a+2.1)+.011*Math.cos(15*a-3.3);
      p.x+=(p.x-cx+545)*gather;p.z+=(p.z-cz)*gather;
    }});
  }
  hand(parent,m,left);
  if(left) wristwatch(parent,m);
}

function blouse(parent,m) {
  form(parent,m.skin,[[302,546,23,23,1],[327,546,34,30,1],[358,547,35,30,0],
    [377,548,45,34,0],[403,549,52,35,0],[417,549,28,22,0]]);
  form(parent,m.blouse,[[366,546,43,29,0],[377,546,77,40,-1],[391,545,105,54,-1],
    [417,543,111,62,0],[456,542,107,66,1],[493,541,101,62,0],[541,538,95,57,-1],
    [574,537,93,54,-3],[595,536,96,56,-2],[613,535,91,51,0],[651,533,87,49,0]],
    {shape(p,a,t,cx,cz){
      const fold=.023*Math.cos(9*a+4*t)*(smooth(.53,.89,t)+.3);
      p.x+=(p.x-cx+545)*fold; p.z+=(p.z-cz)*fold;
      p.y-=26*((1+Math.cos(a))*.5)**1.7*(1-smooth(0,.22,t));
    }});
  form(parent,m.rib,[[595,536,90,50,0],[602,536,94,55,0],[612,535,92,54,0],
    [644,534,89,51,0],[654,533,89,51,0],[659,533,85,48,0]],{rings:28});
  surface(parent,m.rib,96,9,(u,v)=>{
    const a=(u-.5)*turn, front=(1+Math.cos(a))*.5;
    return point(548+(46+14*v)*Math.sin(a),365+28*front**1.7+14*v,
      1+(33+23*v)*Math.cos(a));
  });
  const collarStitch = finish(0xdba975);
  for(const v of [.14,.95]) {
    const points=Array.from({length:64},(_,i)=>{
      const a=i/64*turn, f=(1+Math.cos(a))*.5;
      return [548+(46+14*v)*Math.sin(a),365+28*f**1.7+14*v,1+(34+23*v)*Math.cos(a)];
    });
    cord(parent,collarStitch,points,1.15,true,80);
  }
  // 一枚別在左襟的珍珠葉形胸針，葉面順著衣料弧度貼合。
  const leafMetal=finish(0xc5a06c,{metalness:.52,roughness:.36,side:DoubleSide});
  for(const [dx,dy] of [[-10,-11],[10,-17]]) {
    surface(parent,leafMetal,12,18,(u,v)=>{
      const vein=3.5*Math.sin(Math.PI*v), x=595+dx*v+(2*u-1)*vein;
      return point(x,431+dy*v,59-.33*(x-595)+1.8*Math.sin(Math.PI*u)*Math.sin(Math.PI*v));
    },{wrap:false});
  }
  oval(parent,finish(0xf6e5c8,{roughness:.31}),595,432,60.5,3.9,4.2,2.8);
}

function skirt(parent,m) {
  const rows=[[648,533,76,42,0],[660,533,85,47,0],[690,534,106,61,-1],
    [760,533,124,75,-2],[893,531,151,94,-3],[1012,530,176,111,-4],
    [1090,529,188,123,-4],[1113,529,194,128,-4],[1119,529,193,127,-4]];
  function folds(p,a,t,cx,cz) {
    const pleat = (.011+.056*t**.85)*(Math.cos(11*a+.48*Math.sin(a*3)+.31*t)+.25*Math.cos(20*a+.6*t));
    p.x+=(p.x-cx+545)*pleat; p.z+=(p.z-cz)*pleat;
    p.y+=(3.8*Math.sin(5*a+.4)+2.4*Math.cos(3*a))*smooth(.42,1,t);
  }
  const fabric = form(parent,m.skirt,rows,{columns:160,rings:65,shape:folds});
  fabric.name="director-sun-skirt";
  const inside=finish(0xc9b59b,{side:DoubleSide});
  surface(parent,inside,144,4,(u,v)=>{
    const a=(u-.5)*turn, scale=1-.08*v;
    const p=point(529+193*scale*Math.sin(a),1119-10*v,-4+127*scale*Math.cos(a));
    folds(p,a,1,529,-4); return p;
  });
}

function shoe(parent,m,x,base,side) {
  const shoeGroup=new Group(), parts=new Group(), pivot=point(x,base,0);
  parent.add(shoeGroup); shoeGroup.add(parts);
  shoeGroup.position.copy(pivot); parts.position.copy(pivot).multiplyScalar(-1);
  shoeGroup.rotation.y=side*.22;
  const rows=(profile)=>profile.map(([dy,rx,rz,cz])=>[base+dy,x,rx,rz,cz]);
  form(parts,m.skin,rows([[-137,19,17,-8],[-93,18,16,-8],[-64,19,18,-7],[-49,22,24,-2],
    [-35,24,34,6],[-23,27,42,13],[-11,27,42,13]]));
  form(parts,m.sole,rows([[-13,33,57,17],[-10,35,60,17],[-4,35,60,17],[-1,34,59,17],[0,.2,.2,17]]));
  form(parts,m.welt,rows([[-15,32,55,17],[-13,35,60,17],[-10,35.1,60.2,17],[-9,34,59,17]]));
  surface(parts,m.leather,80,18,(u,v)=>{
    const a=(u-.5)*turn, front=(1+Math.cos(a))*.5;
    const rise=Math.sin(v*Math.PI/2), bulge=1.7*Math.sin(v*Math.PI);
    return point(x+(21.2+13*rise+bulge)*Math.sin(a),
      base-14-(1-v**1.5)*(41-19*front**2)-4*Math.sin(Math.PI*v),
      (27+32*rise+bulge)*Math.cos(a)+3+14*rise);
  });
  const piping=Array.from({length:52},(_,i)=>{
    const a=i/52*turn, f=(1+Math.cos(a))*.5;
    return [x+21.2*Math.sin(a),base-55+19*f*f,3+27*Math.cos(a)];
  });
  cord(parts,m.welt,piping,1.15,true,68);
  surface(parts,m.leather,36,5,(u,v)=>{
    const a=(u-.5)*Math.PI;
    return point(x+25.5*Math.sin(a),base-35-23*Math.cos(a),9+10*v+2*Math.cos(a));
  },{wrap:false}).material.side=DoubleSide;
  oval(parts,m.gold,x+side*24,base-41,16,2.5,4.2,5.8);
}

// 雕件沿用同一套設計稿座標，轉動時改以髖部或裙腰為軸。
function atPivot(parent,name,center,build) {
  const joint=new Group(), parts=new Group();
  joint.name=name; joint.position.copy(center); parts.position.copy(center).negate();
  parent.add(joint); joint.add(parts); build(parts);
}

/** 建立慧璟總監的 Q 版公仔，原點在鞋底，正面朝向 +Z。 */
export function createDirectorSun({ detail = "portrait" } = {}) {
  const figure=new Group(), body=new Group(), m=wardrobeMaterials();
  figure.name="director-sun"; figure.scale.setScalar(1/181);figure.add(body);
  figure.userData.directorDetail=detail;
  body.scale.set(.82,.47,.82);
  for(const [x,base,side] of [[496,1317,-1],[562,1317,1]]) {
    atPivot(body,side<0 ? "right-leg" : "left-leg",point(x,996,-8),parts=>{
      form(parts,m.skin,[[1044,x-1,29,26,-8],[1107,x-2,31,28,-9],[1144,x-1,26,23,-9],
        [1192,x,21,18,-8],[1246,x,18,16,-8],[1274,x,20,18,-7]]);
      shoe(parts,m,x,base,side);
    });
  }
  atPivot(body,"skirt-waist",point(533,650,0),parts=>skirt(parts,m));
  blouse(body,m);
  sleeve(body,m,false); sleeve(body,m,true);
  const neckPivot=new Group();
  neckPivot.name="neck-pivot";
  neckPivot.position.y=body.scale.y*(1317-344);
  neckPivot.rotation.set(-.025,-.027,.022,"YXZ");
  figure.add(neckPivot);
  const head=addHead(neckPivot,m.skin);
  head.scale.set(1.23,1.12,1.08);
  head.position.y=-head.scale.y*(1317-305);
  return figure;
}
