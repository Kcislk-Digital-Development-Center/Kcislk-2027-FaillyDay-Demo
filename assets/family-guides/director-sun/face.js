import { Color, Float32BufferAttribute, Group } from "three";
import { finish, form, oval, point, section, smooth, surface, tapered } from "./sculpt.js?v=2";

export const faceProfile = [
  [32,545,.4,.4,-3],[52,545,59,50,-3],[90,545,92,74,-2],[141,545,109,88,0],
  [184,545,116,94,2],[213,545,118,94,3],[237,545,114,89,5],[257,545,104,83,7],
  [277,545,87,73,10],[293,545,63,58,14],[303,545,39,39,17],[308,545,17,18,19],[310,545,.4,.4,19]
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

const directorFeatures = { spacing:44, eyeY:194, halfEye:20.8, tilt:2.4, upper:11.4, lower:8.1, browWeight:1 };

// 眼白、虹膜與高光貼合同一個眼瞼。校長的瞳孔與兩點反光另設視線關節。
export function almondEye(parent,side,palette,depthOfFace=front,features=directorFeatures,trackEye) {
  const eye=new Group(), cx=545+side*features.spacing, cy=features.eyeY, half=features.halfEye;
  eye.name=side<0 ? "right-almond-eye" : "left-almond-eye";
  parent.add(eye);
  function lids(x) {
    const s=(x-cx)/half, arc=Math.max(0,1-s*s)**.78, mid=cy-features.tilt*side*s;
    return [mid-features.upper*arc,mid+features.lower*arc];
  }
  function depth(x,y) {
    const [top,bottom]=lids(x);
    const v=(y-top)/Math.max(.001,bottom-top);
    return depthOfFace(x,y)+1.7+3.1*Math.max(0,1-((x-cx)/half)**2)*4*v*(1-v);
  }
  surface(eye,palette.white,48,20,(u,v)=>{
    const x=cx+half*(2*u-1), [top,bottom]=lids(x), y=top+(bottom-top)*v;
    return point(x,y,depth(x,y));
  },{wrap:false});
  function inlay(name,material,x0,y0,rx,ry,lift,layer=eye) {
    const part=surface(layer,material,48,24,(u,v)=>{
      const s=2*u-1, x=x0+rx*s, radius=ry*Math.sqrt(Math.max(0,1-s*s));
      const [top,bottom]=lids(x), a=Math.max(top,y0-radius), b=Math.min(bottom,y0+radius);
      const y=a+(b-a)*v;
      return point(x,y,depth(x,y)+lift);
    },{wrap:false});
    part.name=name;
    return part;
  }
  const irisX=cx-side*1.1, irisY=cy-1.9;
  const iris=inlay("iris",palette.iris,irisX,irisY,11.6,12.7,.55);
  const coords=iris.geometry.attributes.position, colors=[], tint=new Color();
  for(let i=0;i<coords.count;i++){
    const dx=(coords.getX(i)+545-irisX)/11.6, dy=(1317-coords.getY(i)-irisY)/12.7;
    tint.copy(palette.umber).lerp(palette.honey,smooth(-.36,.82,dy));
    tint.lerp(palette.umber,.83*smooth(.74,1,Math.hypot(dx,dy)));
    colors.push(tint.r,tint.g,tint.b);
  }
  iris.geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  let layer=eye;
  if (trackEye) {
    const joint=new Group();
    layer=new Group();
    const center=point(irisX,irisY,depth(irisX,irisY));
    joint.position.copy(center);layer.position.copy(center).negate();
    eye.add(joint);joint.add(layer);
    trackEye(joint,2.8,1.2,(x,y)=>depth(545+x,1317-y));
  }
  inlay("pupil",palette.ink,irisX,irisY-.5,6.7,7.9,1.01,layer);
  inlay("catchlight",palette.light,irisX-3.6,irisY-3.2,2.9,2.5,1.45,layer);
  inlay("reflected-light",palette.reflection,irisX+3.6,irisY+4.5,1.25,1.0,1.38,layer);
  const lash=[],widths=[];
  for(let i=0;i<=12;i++){
    const s=i/6-1, x=cx+half*s, y=lids(x)[0];
    lash.push([x,y,depth(x,y)+.85]);
    widths.push(.30+1.62*(1-s*s)**.72+.22*side*s);
  }
  tapered(eye,palette.lash,lash,widths,.66);
  const brow=[[26,176.2],[33,173.7],[43,172.0],[53,171.6],[61,172.8],[65,174.0]].map(([dx,y])=>{
    const x=cx+side*(dx-44), browY=y+(cy-194)+(features.browShift || 0);
    return [x,browY,depthOfFace(x,browY)+1.14];
  });
  tapered(eye,palette.brow,brow,[.46,1.46,1.85,1.53,.94,.18].map(r=>r*features.browWeight),.68);
}

function smile(parent) {
  const mouth=new Group();mouth.name="guide-mouth";parent.add(mouth);
  const half=20.5;
  const upper=s=>251.2-3.5*s*s;
  const lower=s=>upper(s)+8.9*Math.max(0,1-s*s)**.76;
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

export function eyePalette(browColor=0x705143,honeyColor=0xae7852) {
  return {
    white:finish(0xffecda,{roughness:.62}), iris:finish(0xffffff,{vertexColors:true,roughness:.54}),
    umber:new Color(0x51362e), honey:new Color(honeyColor), ink:finish(0x382925,{roughness:.61}),
    light:finish(0xfff3da,{emissive:0xffe9ce,emissiveIntensity:.38}),
    reflection:finish(0xe4bb91,{emissive:0xf4d4af,emissiveIntensity:.12}),
    lash:finish(0x503730), brow:finish(browColor)
  };
}

export function addFace(parent,skin) {
  const material=finish(0xffffff,{vertexColors:true,roughness:.65,emissive:0xf6c4a7,emissiveIntensity:.12});
  const face=form(parent,material,faceProfile,{
    columns:112,rings:100,shape(p,a){p.z+=smooth(.02,.64,Math.cos(a))*relief(p.x+545,1317-p.y);}
  });
  face.name="sculpted-face";
  const pts=face.geometry.attributes.position,colors=[],base=new Color(0xf2c9b2),blush=new Color(0xec9292),shade=new Color();
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),y=1317-pts.getY(i),f=smooth(10,62,pts.getZ(i));
    const pink=.65*bell(Math.abs(x)-65,y-221,27,15)+.14*bell(x,y-219,12,9);
    shade.copy(base).lerp(blush,f*pink);colors.push(shade.r,shade.g,shade.b);
  }
  face.geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  const eyes=eyePalette();
  for(const side of [-1,1]){
    oval(parent,skin,545+side*110,207,4,12.5,17,10);
    oval(parent,finish(0xe4a899),545+side*116,207,11,4.5,9,4);
    almondEye(parent,side,eyes);
  }
  const nose=oval(parent,finish(0xf0b59d,{roughness:.64,emissive:0xefbd9f,emissiveIntensity:.10}),
    545,219,front(545,219)-.8,8.3,5.9,6.9);
  nose.name="button-nose";
  smile(parent);
}
