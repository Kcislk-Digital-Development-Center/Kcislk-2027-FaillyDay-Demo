import { Color, Float32BufferAttribute, Group } from "three";
import { finish, form, oval, point, section, smooth, surface, tapered } from "./sculpt.js";

export const faceProfile = [
  [32,545,.4,.4,-3],[52,545,59,50,-3],[90,545,92,74,-2],[141,545,109,88,0],
  [184,545,116,94,2],[213,545,118,94,3],[237,545,115,89,5],[257,545,107,83,7],
  [277,545,91,73,10],[293,545,66,58,14],[303,545,40,39,17],[308,545,17,18,19],[310,545,.4,.4,19]
];
const bell = (x,y,w,h) => Math.exp(-((x/w)**2+(y/h)**2));

function relief(x,y) {
  const d=x-545;
  return 2.2*bell(d,y-208,17,28) + 5*bell(Math.abs(d)-60,y-220,28,22)
    + 2.5*bell(d,y-255,38,18) + 2*bell(d,y-284,31,14);
}

function front(x,y) {
  const [cx,rx,rz,cz]=section(faceProfile,y);
  const cos=Math.sqrt(Math.max(0,1-((x-cx)/rx)**2));
  return cz+rz*cos+smooth(.02,.64,cos)*relief(x,y);
}

// 笑眼是沿臉頰弧面雕出的實心月牙；兩端逐漸收細，中央微微隆起。
function smilingEye(parent,side,ink,browInk) {
  const cx=545+side*44, points=[], widths=[];
  for(let i=0;i<=12;i++){
    const s=i/6-1,x=cx+17*s;
    const y=194.5-8.0*(1-s*s)-1.4*side*s;
    points.push([x,y,front(x,y)+1.55]);
    widths.push(.36+2.40*(1-s*s)**.62);
  }
  const eye=tapered(parent,ink,points,widths,.75);
  eye.name=side<0 ? "right-smiling-eye" : "left-smiling-eye";
  const brow=[[27,164],[34,161.3],[43,159.8],[53,160.4],[60,162.4],[64,164.1]].map(([dx,y])=>{
    const x=545+side*dx;return [x,y,front(x,y)+1.14];
  });
  tapered(parent,browInk,brow,[.48,1.58,2.0,1.82,1.16,.20],.70);
}

function smile(parent) {
  const mouth=new Group();mouth.name="guide-mouth";parent.add(mouth);
  const half=20.5;
  const upper=s=>251.2-3.5*s*s;
  const lower=s=>upper(s)+10.4*Math.max(0,1-s*s)**.76;
  function fill(material,extent,edge,lift) {
    return surface(mouth,material,48,10,(u,v)=>{
      const s=(2*u-1)*extent,x=545+half*s,[a,b]=edge(s),y=a+(b-a)*v;
      return point(x,y,front(x,y)+lift+.46*(1-s*s)*Math.sin(Math.PI*v));
    },{wrap:false});
  }
  fill(finish(0x985857,{roughness:.72}),1,s=>[upper(s),lower(s)],1.45);
  fill(finish(0xf1a19a,{roughness:.71}),.71,s=>{
    const b=lower(s)-.48;return [b-3.8*(1-(s/.71)**2),b];
  },2.12);
}

export function addFace(parent,skin) {
  const material=finish(0xffffff,{vertexColors:true,roughness:.65,emissive:0xf6c4a7,emissiveIntensity:.12});
  const face=form(parent,material,faceProfile,{
    columns:112,rings:100,shape(p,a){p.z+=smooth(.02,.64,Math.cos(a))*relief(p.x+545,1317-p.y);}
  });
  face.name="sculpted-face";
  const pts=face.geometry.attributes.position,colors=[],base=new Color(0xf1c5ab),blush=new Color(0xec9292),shade=new Color();
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),y=1317-pts.getY(i),f=smooth(10,62,pts.getZ(i));
    const pink=.82*bell(Math.abs(x)-65,y-221,24,13.5)+.18*bell(x,y-219,12,9);
    shade.copy(base).lerp(blush,f*pink);colors.push(shade.r,shade.g,shade.b);
  }
  face.geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  const ink=finish(0x50392f,{roughness:.68}), brow=finish(0x6d4e3d);
  for(const side of [-1,1]){
    oval(parent,skin,545+side*110,207,4,12.5,17,10);
    oval(parent,finish(0xe4a899),545+side*116,207,11,4.5,9,4);
    smilingEye(parent,side,ink,brow);
  }
  const nose=oval(parent,finish(0xf0b59d,{roughness:.64,emissive:0xefbd9f,emissiveIntensity:.10}),
    545,219,front(545,219)-.8,8.3,5.9,6.9);
  nose.name="button-nose";
  smile(parent);
}
