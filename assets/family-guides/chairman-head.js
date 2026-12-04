import { Color, DoubleSide, Float32BufferAttribute, Group, SRGBColorSpace, NoColorSpace, TextureLoader, Vector2 } from "three";
import { finish, point, section, smooth, surface, tapered, turn } from "./director-sun/sculpt.js?v=2";

// 正面以公仔原稿的像素定位。側面另量額頭、鼻尖、雙唇和下巴，讓正側輪廓各自成立。
const cx = 221, cy = 254, scale = 211, sideOrigin = 265, sideScale = 1.10;
const zOf = sx => (sx-sideOrigin)*sideScale;
const bell = (x,y,w,h) => Math.exp(-((x/w)**2+(y/h)**2));

// 高度、半臉寬、鼻樑以下的面部基底、後腦。額頭與下顎保留長輩的圓弧。
const skinSections = [[28,.2,278,278],[48,65,331,202],[94,119,384,137],[153,152,420,106],
  [210,166,433,97],[252,170,431,98],[287,171,425,103],[321,168,422.5,112],[347,162,421.8,125],
  [370,155,422.4,140],[393,142,423.5,156],[417,125,424.0,173],[439,107,424.0,188],
  [455,92,423.2,199],[467,77,419.7,207],[475,65,410.3,212],[480,57,397.5,215],
  [484,52,379,217.5],[489,49,353,220],[496,46,328,224],[504,43,309,230],[517,38,294,238]];

// 髮冠比頭骨寬；前額高梳，後頸收短。角度為穿過頭頂的經線。
const hairSections = [[12,.25,289,289],[15,24,312,261],[23,58,338,233],[38,93,365,203],
  [57,119,383,172],[80,148,389,147],[103,167,389,126],[130,184,411,107],
  [158,197,427,95],[187,204,434,88],[216,206,436,82],[244,204,434,83],
  [270,196,428,90],[290,187,429,93],[313,178,435,95],[338,171,430,103],
  [360,160,424,116],[383,148,420,130],[408,135,420,149],[431,114,419,172],
  [452,90,416,193],[467,65,411,209],[474,48,405,218]];
// 各經線最後一點決定前額分線、鬢角與耳後的髮際。
const hairEdge = [
  [-180,451],[-162,453],[-144,447],[-125,416],[-113,367],[-104,313],[-97,278],
  [-90,269],[-84,270],[-77,282],[-69,307],[-64,329],[-61,330],[-59,308],
  [-58,265],[-56.5,220],[-54,177],[-50,153],[-42,124],[-34,104],[-23,95],
  [-12,90],[0,86],[12,85],[20,87],[27,91],[30,94],[36,98],
  [43,110],[50,131],[55,151],[59,174],[61,204],[61.7,233],[62.1,265],
  [63,296],[64.1,326],[66,333],[70,312],[77,284],[84,271],[90,268],
  [97,279],[104,314],[113,365],[125,415],[144,447],[162,453],[180,451]
];
const hairY = a => section(hairEdge,a)[0];

function expression(px,py) {
  const dx=px-cx, x=Math.abs(dx);
  const lobes=22*bell(x-86,py-337,43,31)+5.5*bell(x-89,py-368,40,47);
  const orbit=4.8*bell(x-60,py-248,39,18)-4.2*bell(x-61,py-270,31,16)
    +4.5*bell(x-61,py-282,30,9)+3.2*bell(x-65,py-306,30,14);
  const bulb=((dx/27)**2+((py-348.5)/18.5)**2);
  const nose=14*bell(dx,py-314,17,44)+29.5*Math.exp(-(bulb**1.33))
    +13.4*bell(x-26,py-352,15,11.5)-4.4*bell(x-19,py-364,8.5,5.3);
  const groove=39+25*smooth(350,400,py);
  const smile=-4.9*bell(x-groove,py-378,6.8,26)+4.6*bell(x-groove-13,py-382,17,29)
    +9.8*bell(dx,py-393,45,10)-4.9*bell(dx,py-409,43,10)+6.2*bell(dx,py-425,41,8.5)
    +6.4*bell(dx,py-453,45,18);
  return lobes+orbit+nose+smile;
}

function frontDepth(px,py) {
  const [radius,front,back]=section(skinSections,py);
  const s=Math.min(.9999,Math.abs((px-cx)/radius)), c=Math.sqrt(1-s*s), middle=(front+back)/2;
  const roundness=.98-.19*bell(0,py-348,1,78);
  return zOf(middle+(front-middle)*c**roundness)+c**1.3*expression(px,py);
}

// 耳根略朝前，耳輪沿橢圓形向內收，讓耳垂在正面和側面都保有厚度。
function ears(parent) {
  const mat=finish(0xffffff,{vertexColors:true,roughness:.67,emissive:0xf6c4a7,emissiveIntensity:.095});
  const base=new Color(0xf1b790),warm=new Color(0xc8836a),light=new Color(0xf4c199),tint=new Color();
  for(const side of [-1,1]) {
    const colors=[];
    const ear=surface(parent,mat,80,52,(u,v)=>{
      const phi=.001+(Math.PI-.002)*v, a=(u-.5)*turn;
      const down=-Math.cos(phi), f=Math.sin(phi)*Math.sin(a), outward=Math.sin(phi)*Math.cos(a);
      const pad=smooth(.0,.62,outward), dx=f-.05,dy=down+.11;
      const bowl=bell(dx,dy,.46,.46), ridge=bell(f+.22,down+.16,.15,.31);
      const rim=Math.exp(-(((Math.hypot((f+.03)/.76,(down+.1)/.78)-.90)/.18)**2));
      const tragus=bell(f-.46,down-.03,.19,.23);
      const n=30*outward+pad*(5*rim-13.2*bowl+4.8*ridge+4*tragus+3.2*bell(f,down-.63,.50,.28));
      const forward=f*42.5 + down*9;
      const px=cx+side*(161.5+(n*.932-forward*.362));
      const z=zOf(245)+forward*.932+n*.362;
      tint.copy(base).lerp(warm,.68*pad*bowl+.12*pad*bell(f,down-.55,.65,.38)).lerp(light,.20*rim*pad);
      colors.push(tint.r,tint.g,tint.b);
      return point(px,348+down*54,z);
    });
    ear.name=side>0?"左耳":"右耳";ear.castShadow=false;ear.receiveShadow=false;
    ear.geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
    if(side>0) {
      const i=ear.geometry.index.array;
      for(let j=0;j<i.length;j+=3) [i[j],i[j+1]]=[i[j+1],i[j]];
      ear.geometry.computeVertexNormals();
    }
  }
}

function skin(parent) {
  const mat=finish(0xffffff,{vertexColors:true,roughness:.66,emissive:0xf6c4a7,emissiveIntensity:.105});
  const base=new Color(0xf2be98),blush=new Color(0xe58272),shade=new Color(0xb57960),lit=new Color(0xf8c49e),tint=new Color();
  const colors=[];
  let last, row;
  const mesh=surface(parent,mat,208,152,(u,v)=>{
    const py=28+(517-28)*v, a=(u-.5)*turn;
    if (py!==last) {last=py;row=section(skinSections,py);}
    const [radius,front,back]=row, c=Math.cos(a), sn=Math.sin(a), middle=(front+back)/2;
    const px=cx+radius*sn;
    let z;
    if(c>0) {
      const roundness=.98-.19*bell(0,py-348,1,78);
      z=zOf(middle+(front-middle)*c**roundness)+c**1.3*expression(px,py);
    } else z=zOf(middle+(middle-back)*c);
    const x=Math.abs(px-cx), f=Math.max(c,0), malar=bell(x-89,py-335,43,29);
    tint.copy(base).lerp(blush,f*(.69*malar+.22*bell(x,py-351,34,16)));
    tint.lerp(shade,f*(.65*bell(x-20,py-363,7.7,3.4)+.23*bell(x-62,py-273,34,12)+.16*bell(x-(39+25*smooth(350,400,py)),py-379,6.8,25))+.12*smooth(466,503,py));
    tint.lerp(lit,.16*f*bell(x-81,py-324,33,14));
    colors.push(tint.r,tint.g,tint.b);
    return point(px,py,z);
  });
  mesh.name="董事長臉龐";mesh.castShadow=false;mesh.receiveShadow=false;
  mesh.geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  return mat;
}

// 輕薄的弧面貼合眼窩與嘴形，沿用孫總監的眼瞼和微笑造型方式。
function ribbon(parent,mat,name,from,to,top,bottom,lift,bulge=0) {
  const mesh=surface(parent,mat,48,8,(u,v)=>{
    const px=from+(to-from)*u,py=top(u)+(bottom(u)-top(u))*v;
    return point(px,py,frontDepth(px,py)+lift+bulge*Math.sin(Math.PI*v)*Math.sin(Math.PI*u));
  },{wrap:false});
  mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;
  return mesh;
}

function features(parent) {
  const lash=finish(0x382b2b,{roughness:.75,side:DoubleSide});
  const brow=finish(0x6e5143,{roughness:.73,side:DoubleSide});
  const crease=finish(0xd5a080,{roughness:.78,side:DoubleSide});
  const upperLid=finish(0xecaf8a,{roughness:.67,side:DoubleSide,emissive:0xf6c4a7,emissiveIntensity:.105});
  const wave=u=>Math.max(0,Math.sin(Math.PI*u));
  for(const side of [-1,1]) {
    const eyeX=cx+side*61, offset=u=>side*(u-.5);
    const eye=u=>295-13.8*wave(u)**.87+2.6*offset(u)+side*.65;
    ribbon(parent,upperLid,"笑眼皮",eyeX-28,eyeX+28,u=>eye(u)-10*wave(u),u=>eye(u)+1.5*wave(u),.6,2.5);
    ribbon(parent,lash,"瞇眼",eyeX-30,eyeX+30,u=>eye(u)-5.25*wave(u)**.66,u=>eye(u)+2.4*wave(u)**.73,2.4,1.25);
    const browX=cx+side*65, eyebrow=u=>246-7.5*wave(u)+8.8*offset(u);
    ribbon(parent,brow,"眉毛",browX-32,browX+32,u=>eyebrow(u)-(10.2-5*offset(u))*wave(u)**.70,
      u=>eyebrow(u)+1.3*wave(u),1.35,1.7);
    for(const row of [0,1]) {
      const points=[],radii=[.07,.90,1.12,.80,.07];
      for(let i=0;i<5;i++) {
        const f=i/4,px=cx+side*(91+26*f);
        const py=295+row*7+(-5+row*16)*f+1.7*Math.sin(Math.PI*f);
        points.push([px,py,frontDepth(px,py)+.4]);
      }
      const line=tapered(parent,crease,points,radii,.47);
      line.castShadow=false;line.receiveShadow=false;
    }
  }
  const inside=finish(0x844440,{roughness:.79,side:DoubleSide});
  const tooth=finish(0xffedda,{roughness:.66,side:DoubleSide});

  const upper=u=>397-9.4*(2*u-1)**2+.8*(u-.5), lower=u=>upper(u)+26.4*wave(u)**.78;

  ribbon(parent,inside,"笑口",cx-54,cx+54,upper,lower,1.7,.35);
  const rose=finish(0xc77f73,{roughness:.72,side:DoubleSide});
  const mid=u=>(u-.5)*.78+.5;
  ribbon(parent,rose,"下唇內緣",cx-42.12,cx+42.12,u=>lower(mid(u))-.9-5.1*wave(u),u=>lower(mid(u))-.45,2.8,.45);
  // 上齒共用一段圓弧，只有靠近齒緣才顯出淺淺的齒縫。
  const teethWidth=47.2, toothU=u=>(.5+(u-.5)*teethWidth/54);
  const upperTeeth=u=>upper(toothU(u))+.32;
  const edge=u=>upperTeeth(u)+wave(u)**.47*(10.8+1.8*Math.sin(6*Math.PI*u)**2);
  ribbon(parent,tooth,"微露上齒",cx-teethWidth,cx+teethWidth,upperTeeth,edge,3.15,.32);
}

function comb(angle,py) {
  const polar=1-2*(py-12)/483, parallel=Math.sqrt(Math.max(0,1-polar*polar));
  const x=parallel*Math.sin(angle),z=parallel*Math.cos(angle);
  const along=.29*x+.671*polar+.682*z;
  const meridian=Math.atan2(-.262*x+.742*polar-.617*z,.920*x-.391*z);
  const lane=meridian+.50*(1-along)+.076*Math.sin(3*meridian+.6*along);
  const wave=.5+.5*Math.cos(12*lane+.42*Math.sin(3*lane));
  return (wave**.78-.43)*smooth(0,.24,1-Math.abs(along));
}

function hair(parent) {
  const mat=finish(0xffffff,{roughness:.63,metalness:.015,side:DoubleSide});
  const underside=finish(0x352f31,{roughness:.70,side:DoubleSide});
  function capPoint(u,v,inset=0) {
    const a=(u-.5)*turn, end=hairY(a*180/Math.PI), py=12.005+(end-12.005)*v;
    const [rx,front,back]=section(hairSections,py), c=Math.cos(a), sn=Math.sin(a);
    const middle=(front+back)/2;
    let width=rx, depth=zOf(middle+(front-middle)*c);
    if(py>28) {
      const [skinWidth,sf,sb]=section(skinSections,py), mid=(sf+sb)/2;
      const targetZ=c>0 ? zOf(mid+(sf-mid)*c**(.98-.19*bell(0,py-348,1,78))) : zOf(mid+(mid-sb)*c);
      const sideSeat=smooth(91,239,py), backSeat=smooth(295,456,py);
      const rear=smooth(.05,.85,-c);
      const seated=.82*(sideSeat+(backSeat-sideSeat)*rear);
      const taper=seated+(1-seated)*(1-smooth(0,42,end-py));
      width+=(skinWidth+2.6-rx)*taper;
      depth+=(targetZ+2.6*c-depth)*taper;
    }
    const ridge=comb(a,py);
    const relief=6.7*ridge*(1-.85*smooth(.78,1,v))*(smooth(.002,.10,v));
    width+=relief-inset;
    depth+=(relief-inset)*c;
    const underHat=smooth(.50,.65,.11+(cy-py)/scale);
    width-=12*underHat;
    depth-=17*c*underHat;
    return point(cx+width*sn,py+.35*inset,depth);
  }
  const cap=surface(parent,mat,192,92,(u,v)=>capPoint(u,v),{uvAt:(u,v)=>new Vector2(u,1-v)});
  cap.name="側分黑髮";cap.castShadow=false;cap.receiveShadow=false;
  const hem=surface(parent,underside,192,4,(u,v)=>capPoint(u,1,4*v));
  hem.castShadow=false;hem.receiveShadow=false;
  mat.bumpScale=.70;
  return [
    paint(mat,new URL("./chairman-hair.webp",import.meta.url).href,"map",SRGBColorSpace,0x362f31),
    paint(mat,new URL("./chairman-hair-relief.webp",import.meta.url).href,"bumpMap",NoColorSpace)
  ];
}

function paint(mat,url,slot,space,fallback) {
  return new Promise(resolve => {
    const map = new TextureLoader().load(url, () => resolve(true), undefined, () => {
      map.dispose();
      mat[slot] = null;
      if (fallback) mat.color.setHex(fallback);
      mat.needsUpdate = true;
      resolve(false);
    });
    map.colorSpace = space;
    map.anisotropy = 4;
    mat[slot] = map;
  });
}

export function addChairmanHead(head) {
  head.scale.set(1.035,1.025,1.015);head.rotation.set(.022,.008,-.013);
  const frame=new Group();
  frame.scale.setScalar(1/scale);
  frame.position.set((545-cx)/scale,(cy-1317)/scale+.11,0);
  head.add(frame);
  const complexion=skin(frame);
  ears(frame);features(frame);
  return Promise.all([
    paint(complexion,new URL("./chairman-complexion.webp",import.meta.url).href,"map",SRGBColorSpace),
    ...hair(frame)
  ]);
}
