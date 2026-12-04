import { DoubleSide, Group } from "three";
import { addFace } from "./face.js?v=2";
import { hairPaint } from "./materials.js";
import { cord, finish, form, oval, point, section, smooth, surface, turn } from "./sculpt.js";

const hairBody = [
  [19,551,.35,.35,-3],[23,551,27,23,-4],[37,550,59,51,-4],[65,549,91,76,-4],
  [102,550,116,94,-5],[146,550,135,108,-7],[191,550,146,114,-8],[237,550,150,116,-8],
  [271,550,147,113,-8],[298,550,137,106,-7],[317,550,122,97,-6],[329,550,106,86,-5],[340,550,88,73,-5]
];
// 從左側分線開始，逐層向兩側打開髮際，兩側的髮尾則順著下巴向內彎。
const opening = [[19,-.52,-.52],[81,-.52,-.52],[96,-.59,-.40],[119,-.66,-.15],[143,-.74,.21],
  [159,-.79,.48],[177,-.84,.72],[206,-.85,.79],[246,-.85,.81],[277,-.79,.77],
  [300,-.69,.70],[320,-.55,.57],[342,-.44,.47]];

function hairPoint(u,v,lift=0) {
  const end=315+7*Math.cos(turn*u)+3.7*Math.sin(3*turn*u+.55)+1.2*Math.cos(11*turn*u);
  const y=19.012+(end-19.012)*v**1.38, [cx,rx,rz,cz]=section(hairBody,y);
  const [left,right]=section(opening,y);
  const flow=.19*Math.sin(turn*u)*Math.sin(v*Math.PI);
  const a=right+(turn+left-right)*u+flow;
  const edge=1-smooth(0,.075,Math.min(u,1-u));
  const groove=(.8*Math.cos(17*u*turn+.7*Math.sin(3*u*turn))+.35*Math.cos(39*u*turn))*smooth(.09,.44,v);
  const tuck=edge*smooth(85,180,y)*(6+3*smooth(285,331,y));
  return point(cx+(rx+groove+lift)*Math.sin(a),y,cz+(rz+groove+lift)*Math.cos(a)-tuck);
}

function bob(parent) {
  const hair=finish(0xffffff,{map:hairPaint(),roughness:.54,side:DoubleSide});
  const inner=finish(0x403032,{roughness:.69,side:DoubleSide});
  form(parent,inner,[[122,549,65,48,-25],[200,549,119,69,-39],[249,549,124,63,-46],
    [282,548,111,54,-51],[305,549,88,45,-53],[315,549,68,34,-52],[320,549,44,23,-49],
    [322,549,13,10,-43]],{columns:80,rings:38});
  surface(parent,hair,176,70,(u,v)=>hairPoint(u,v),{wrap:false});
  for(const edge of [0,1]){
    surface(parent,inner,6,48,(u,v)=>{
      const p=hairPoint(edge,v), t=u*smooth(.18,.44,v);
      p.x=(p.x-5)*(1-.095*t)+5;p.z-=t*(9+8*v);p.y+=1.4*t;
      return p;
    },{wrap:false});
  }
  surface(parent,inner,144,9,(u,v)=>{
    const p=hairPoint(u,1);
    p.x=(p.x-5)*(1-.25*v)+5;p.z=(p.z+5)*(1-.28*v)-5;
    p.y+=10*v-3*Math.sin(v*Math.PI);
    return p;
  },{wrap:false});
  const shades=[0x473633,0x4b3935,0x443332,0x4e3a34];
  const locks=[[.017,.014],[.060,.022],[.113,.029],[.181,.030],[.264,.027],[.348,.031],[.435,.026],
    [.529,.031],[.614,.030],[.706,.030],[.798,.029],[.881,.026],[.942,.023],[.982,.014]];
  for(const [i,[mid,width]] of locks.entries()){
    const mat=finish(shades[i%shades.length],{roughness:.56,side:DoubleSide});
    surface(parent,mat,10,38,(u,v)=>{
      const t=.09+.904*v, taper=.015+.985*Math.sin(Math.PI*v)**.82;
      const lane=mid+(u*2-1)*width*taper+.0045*Math.sin(Math.PI*v*2+mid*turn)*taper;
      return hairPoint(lane,t,taper*(.07+2.6*Math.sin(Math.PI*u)));
    },{wrap:false});
  }
}

function spectacles(parent) {
  const metal = finish(0xa48160, { metalness: .48, roughness: .33 });
  const ends = finish(0x46362e, { roughness: .34 });
  const pins = finish(0xd6b688, { metalness: .76, roughness: .21 });
  const glazing = finish(0xf4efdf, { transparent: true, opacity: .034, depthWrite: false, roughness: .17, side: DoubleSide });
  const depth = (x,y) => 112 - .00325*(x-543)**2 - .035*(y-197);
  for (const side of [-1,1]) {
    const cx = side < 0 ? 492 : 593;
    function rim(a, r = 1) {
      const sn = Math.sin(a), cs = Math.cos(a);
      const x = cx + (38.1 + 1.8*sn)*cs*r;
      const y = 197 - (30.8*sn - 1.5*sn*sn)*r + side*1.3*cs*r;
      return [x,y,depth(x,y) + 1.4*(1-r*r)];
    }
    const loop = Array.from({length:48}, (_,i) => rim(i/48*turn));
    cord(parent, metal, loop, 1.38, true, 96);
    const lens = surface(parent, glazing, 56, 5, (u,v) => {
      const [x,y,z] = rim(u*turn,v); return point(x,y,z-.65);
    });
    lens.castShadow = lens.receiveShadow = false;
    const hinge = cx + side*38.3, hz = depth(hinge,185);
    cord(parent, metal, [[hinge-side,185,hz],[hinge+side*7,184,hz-2],
      [cx+side*54,180,52],[cx+side*63,176,16],[cx+side*57,181,-11]],1.65);
    cord(parent, ends, [[cx+side*58,176,35],[cx+side*62,177,13],[cx+side*57,185,-13]],2.1);
    oval(parent,pins,hinge+side*4,185,hz-1,2.2,1.55,1.5);
    oval(parent,finish(0xe3b892),cx-side*34,205,depth(cx-side*34,205)-5,2.4,4.6,2.8);
  }
  cord(parent, metal, [[529,186,depth(529,186)],[535,183,112.5],[542.5,182.5,114.5],
    [550,183,112.5],[556,186,depth(556,186)]],1.42);
}

export function addHead(parent, skin) {
  const group = new Group();
  group.name = "director-sun-head";
  parent.add(group);
  addFace(group,skin);
  bob(group);
  spectacles(group);
  return group;
}
