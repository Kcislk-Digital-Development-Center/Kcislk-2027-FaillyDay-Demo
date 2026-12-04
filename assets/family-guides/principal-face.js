import { Color, Float32BufferAttribute, Group } from "three";
import { almondEye, eyePalette, faceProfile } from "./director-sun/face.js?v=2";
import { cord, finish, form, oval, point, section, smooth, surface } from "./director-sun/sculpt.js?v=2";

const faces = {
  elementary: {
    spacing: 45, eyeY: 191, halfEye: 23, tilt: 2.7, upper: 11.8, lower: 8.8, browWeight: 1.12, browShift: -1,
    skin: 0xf3cbb4, blush: 0xe59b99, brow: 0x66483c, honey: 0xb07e56,
    cheek: 3.7, jaw: -.046, width: .00794, nose: [8.6, 6.0, 7.3], smile: [23, 247, 9.4, 3.1]
  },
  secondary: {
    spacing: 43, eyeY: 194, halfEye: 22.4, tilt: 1.2, upper: 10.7, lower: 7.6, browWeight: 1.75, browShift: -4,
    skin: 0xeec2a5, blush: 0xd99780, brow: 0x55504c, honey: 0x9a704d,
    cheek: 5.0, jaw: .055, width: .00814, nose: [10.7, 7.6, 8.8], smile: [27, 249, 11.7, 3.8]
  }
};

const bell = (x,y,w,h) => Math.exp(-((x/w)**2+(y/h)**2));
const headHeight=.00725, headDepth=.00815, chinY=2.245, centerZ=.077;
for(const style of Object.values(faces)){
  // 髮冠內的頭骨向內收，側分髮旋和瀏海在俯視、轉頭時都能完整覆蓋頭皮。
  style.profile=faceProfile.map(([y,x,rx,rz,z])=>{
    const crown=1-smooth(50,148,y), scale=1-.24*crown;
    return [y+12*crown,x,rx*scale*(1+style.jaw*smooth(210,284,y)),rz*scale,z-12*crown];
  });
}

/** 同高度的頭部截面，讓鬢角、後頸與髮緣的內襯貼合實際頭型。 */
export function principalScalpSection(elementary,modelY) {
  const style=elementary ? faces.elementary : faces.secondary;
  const [,rx,rz,z]=section(style.profile,310-(modelY-chinY)/headHeight);
  return [rx*style.width,rz*headDepth,centerZ+z*headDepth];
}

function smilingMouth(head, front, [half,cy,opening,lift]) {
  const joint=new Group(), lips=new Group();
  joint.name="guide-mouth";
  joint.position.copy(point(545,cy,front(545,cy)));
  lips.position.copy(joint.position).negate();
  head.add(joint); joint.add(lips);
  const top = s => cy-lift*s*s;
  const gap = s => opening*Math.max(0,1-s*s)**.85;
  function ribbon(color,extent,edge,depth) {
    surface(lips,finish(color,{roughness:.68}),52,12,(u,v)=>{
      const s=(2*u-1)*extent, x=545+half*s;
      const [a,b]=edge(s), y=a+(b-a)*v;
      return point(x,y,front(x,y)+depth+.28*(1-s*s)*Math.sin(Math.PI*v));
    },{wrap:false});
  }
  ribbon(0x8d4e48,1,s=>[top(s),top(s)+gap(s)],1.6);
  // 只露出一小段連續的齒光；兩端藏進笑弧，不會出現一排方牙。
  ribbon(0xffebd7,.83,s=>[top(s)+.30,top(s)+.36+.44*gap(s)*Math.max(0,1-(s/.83)**2)**.6],2.12);
  ribbon(0xe59489,.65,s=>{
    const low=top(s)+gap(s)-.35;
    return [low-2.8*(1-(s/.65)**2),low];
  },2.24);
}

function rectangularGlasses(head,front) {
  const frame=finish(0x343338,{roughness:.36,metalness:.18});
  const hinge=finish(0x9a8a74,{roughness:.35,metalness:.46});
  const rimDepth = (dx,y) => 112-.00375*dx*dx-.018*(y-194);
  const signed=(n,p)=>Math.sign(n)*Math.abs(n)**p;
  for(const side of [-1,1]){
    const loop=Array.from({length:56},(_,i)=>{
      const a=i/56*2*Math.PI, co=signed(Math.cos(a),.55), si=signed(Math.sin(a),.66);
      const dx=side*44+(33.5-1.6*si)*co, y=194+20.5*si+side*.8*co;
      return [545+dx,y,rimDepth(dx,y)];
    });
    cord(head,frame,loop,2.2,true,90);
    const end=545+side*78;
    cord(head,frame,[[end,189,rimDepth(78,189)],[end+side*8,189,84],[545+side*105,189,55],
      [545+side*119,188,24],[545+side*121,189,6],[545+side*117,195,-12]],2.05);
    oval(head,hinge,end+side*2,187.6,rimDepth(80,188)+1,2.2,1.05,1.3);
  }
  const z=Math.max(front(545,188)+8,112);
  cord(head,frame,[[533,190,rimDepth(12,190)],[539,186.3,z],[545,185.5,z+1.2],
    [551,186.3,z],[557,190,rimDepth(12,190)]],1.9);
}

/** 將校長的肖像雕件對齊既有公仔骨架，讓眼神、嘴型和點頭沿用地圖與舞台的動作。 */
export function addPrincipalFace(parent,elementary,trackEye) {
  const style=elementary ? faces.elementary : faces.secondary;
  const head=new Group();
  head.name=elementary ? "sding-sculpt" : "chih-yuan-sculpt";
  head.scale.set(style.width,headHeight,headDepth);
  head.position.set(0,chinY-(1317-310)*head.scale.y,centerZ);
  parent.add(head);
  const rows=style.profile;
  const relief=(dx,y)=>2.6*bell(dx,y-208,17,27)+style.cheek*bell(Math.abs(dx)-58,y-220,27,19)
    +2.7*bell(dx,y-250,35,19)+2.3*bell(dx,y-285,32,15);
  const front=(x,y)=>{
    const [center,rx,rz,z]=section(rows,y), dx=x-center;
    const cos=Math.sqrt(Math.max(0,1-(dx/rx)**2));
    return z+rz*cos+smooth(.02,.64,cos)*relief(dx,y);
  };
  const flesh=finish(style.skin,{roughness:.72,emissive:style.skin,emissiveIntensity:.10});
  const face=form(head,finish(0xffffff,{vertexColors:true,roughness:.69,emissive:style.skin,emissiveIntensity:.10}),rows,{
    columns:104,rings:90,shape(p,a){p.z+=smooth(.02,.64,Math.cos(a))*relief(p.x,1317-p.y);}
  });
  face.name="sculpted-face";
  const pts=face.geometry.attributes.position, colors=[];
  const base=new Color(style.skin), blush=new Color(style.blush), temp=new Color();
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),y=1317-pts.getY(i), weight=smooth(15,62,pts.getZ(i));
    temp.copy(base).lerp(blush,weight*(.57*bell(Math.abs(x)-64,y-220,25,15)+.12*bell(x,y-220,11,9)));
    colors.push(temp.r,temp.g,temp.b);
  }
  face.geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  const eyes=eyePalette(style.brow,style.honey), ear=finish(elementary ? 0xe8aa98 : 0xdfa18a);
  for(const side of [-1,1]){
    oval(head,flesh,545+side*112,205,4,14,19,12);
    oval(head,ear,545+side*118,206,12.5,5.5,10,3.4);
    almondEye(head,side,eyes,front,style,trackEye);
  }
  const nose=oval(head,finish(elementary ? 0xf0b69f : 0xe8ae92,{roughness:.68}),
    545,218,front(545,218)-.8,...style.nose);
  nose.name="button-nose";
  smilingMouth(head,front,style.smile);
  if(!elementary) rectangularGlasses(head,front);
}
