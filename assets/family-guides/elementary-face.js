import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils,
  Mesh, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3
} from "three";

const middle=3.075, height=1.095;
const mound=(x,y,cx,cy,rx,ry)=>Math.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2));
function jawRadius(y) {
  return .965*(.77+.23*MathUtils.smoothstep(y,-1,.08));
}
function relief(x,y) {
  return .095*mound(x,y,0,.045,.132,.34)+.165*mound(x,y,0,-.14,.14,.13)
    +.06*mound(Math.abs(x),y,.46,-.20,.23,.28)-.045*mound(Math.abs(x),y,.35,.17,.22,.13)
    +.048*mound(x,y,0,-.45,.28,.14);
}
function faceDepth(x,y) {
  const latitude=(y-middle)/height;
  const front=Math.sqrt(Math.max(0,1-latitude**2-(x/jawRadius(latitude))**2));
  return .07+.83*front+MathUtils.smoothstep(front,.04,.76)*relief(x,y-middle);
}

// 五官全由曲面與曲線構成；顴骨、眼窩與鼻樑直接塑入頭型，轉到側面仍有輪廓。
export function addElementaryFace(parent,skin,oval,lips = parent,trackEye) {
  const head=new SphereGeometry(1,48,40);
  const position=head.attributes.position,source=new Vector3(),colors=[];
  const base=new Color(skin),cheek=new Color(0xe49e8a),shade=new Color();
  for(let i=0;i<position.count;i++) {
    source.fromBufferAttribute(position,i);
    const x=source.x*jawRadius(source.y),y=source.y*height,z=source.z;
    position.setXYZ(i,x,y+middle,.07+.83*z+MathUtils.smoothstep(z,.04,.76)*relief(x,y));
    shade.copy(base).lerp(cheek,.22*MathUtils.smoothstep(z,.12,.78)*mound(Math.abs(x),y,.52,-.18,.22,.15));
    colors.push(shade.r,shade.g,shade.b);
  }
  head.setAttribute("color",new Float32BufferAttribute(colors,3));
  head.computeVertexNormals();
  parent.add(new Mesh(head,new MeshStandardMaterial({vertexColors:true,roughness:.88})));

  const materials=new Map();
  function material(color) {
    if (!materials.has(color)) materials.set(color,new MeshStandardMaterial({color,side:DoubleSide,roughness:.80}));
    return materials.get(color);
  }
  // 每條帶面沿臉弧向外隆起，端點收尖，避免平面眼白或懸空的眉毛。
  function band(color,sample,offset,roundness,target = parent) {
    const vertices=[],indices=[],columns=22,rows=4;
    for(let j=0;j<=rows;j++) for(let i=0;i<=columns;i++) {
      const u=i/columns,v=j/rows,[x,bottom,top]=sample(u),y=MathUtils.lerp(bottom,top,v);
      vertices.push(x,y,faceDepth(x,y)+offset+roundness*Math.sin(u*Math.PI)*Math.sin(v*Math.PI));
      if (i<columns && j<rows) { const a=j*(columns+1)+i,b=a+columns+1;indices.push(a,a+1,b,b,a+1,b+1); }
    }
    const geometry=new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    target.add(new Mesh(geometry,material(color)));
  }

  for (const side of [-1,1]) {
    oval(parent,skin,side*.925,3.025,.10,.145,.215,.14);
    oval(parent,0xd69775,side*.98,3.02,.185,.058,.107,.047);
    function eye(u) {
      const q=side<0 ? 1-u : u, arc=Math.sin(Math.PI*q), x=side*(.135+.43*q), center=3.225+.028*q;
      return [x,center-.079*arc,center+.119*arc];
    }
    band(0xfff1db,eye,.018,.037);
    const x=side*.348,y=3.253,z=faceDepth(x,y)+.052;
    const iris=new Group();
    iris.position.set(x,y,z);
    parent.add(iris);
    oval(iris,0x634339,0,0,0,.092,.086,.028);
    oval(iris,0x36292a,0,0,.018,.058,.065,.023);
    oval(iris,0xfff1d8,-.023,.032,.039,.018,.017,.010);
    trackEye?.(iris,.088,.023,(px,py)=>faceDepth(px,py)+.052);
    const lid=Array.from({length:13},(_,i)=>{
      const [x,,y]=eye(i/12);return new Vector3(x,y,faceDepth(x,y)+.029);
    });
    parent.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(lid),18,.018,6,false),material(0x503632)));
    band(0x57403a,u=>{
      const q=side<0 ? 1-u : u, x=side*(.13+.47*q), y=3.438+.068*Math.sin(Math.PI*q)-.023*q;
      return [x,y,y+.065*Math.sin(Math.PI*u)**.60];
    },.018,.016);
  }
  const smile=u=>{const arc=Math.sin(Math.PI*u);return [(u-.5)*.66,2.684-.172*arc,2.684-.044*arc];};
  band(0x8c4841,smile,.018,.008,lips);
  band(0xffebcf,u=>{const [x,,top]=smile(u),arc=Math.sin(Math.PI*u);return [x,top-.074*arc,top-.011*arc];},.031,.006,lips);
  band(0xc87b6b,u=>{const [x,bottom]=smile(u);return [x,bottom-.037*Math.sin(Math.PI*u),bottom+.005];},.02,.013,lips);
}
