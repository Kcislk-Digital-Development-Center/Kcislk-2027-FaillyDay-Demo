import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute,
  Group, Mesh, MeshLambertMaterial, Shape, SphereGeometry, SRGBColorSpace
} from "three";

// 貼圖從尾柄展開到吻端，兩側的白眼斑、下顎與灰色鞍斑貼著身體曲面。
function coat() {
  const canvas=document.createElement("canvas");
  canvas.width=1024; canvas.height=512;
  const c=canvas.getContext("2d");
  c.scale(canvas.width,canvas.height);
  c.fillStyle="#202d39"; c.fillRect(0,0,1,1);
  for (const side of [1,-1]) {
    c.save();
    if (side<0) {c.translate(0,1);c.scale(1,-1);}
    c.fillStyle="#fff9e9"; c.beginPath(); c.moveTo(0,.44);
    c.bezierCurveTo(.21,.44,.31,.26,.42,.25);
    c.bezierCurveTo(.40,.31,.36,.34,.53,.35);
    c.bezierCurveTo(.71,.36,.80,.35,1,.27);
    c.lineTo(1,.502); c.lineTo(0,.502); c.fill();
    c.beginPath(); c.moveTo(.63,.20);
    c.bezierCurveTo(.62,.15,.70,.115,.775,.14);
    c.bezierCurveTo(.825,.164,.81,.196,.773,.206);
    c.bezierCurveTo(.71,.223,.65,.22,.63,.20); c.fill();
    c.fillStyle="#748693"; c.beginPath(); c.moveTo(.28,.0);
    c.bezierCurveTo(.29,.07,.34,.115,.405,.135);
    c.bezierCurveTo(.37,.08,.353,.025,.40,0); c.fill();
    c.fillStyle="#101a21"; c.beginPath(); c.ellipse(.84,.235,.026,.035,0,0,Math.PI*2); c.fill();
    c.fillStyle="#fffaf0"; c.beginPath(); c.ellipse(.848,.224,.008,.010,0,0,Math.PI*2); c.fill();
    c.strokeStyle="#34414a"; c.lineWidth=.006; c.beginPath(); c.moveTo(.84,.304);
    c.bezierCurveTo(.89,.332,.95,.30,1,.281); c.stroke(); c.restore();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  return map;
}

function torso() {
  // 每個橫切面依序給出前後位置、半寬、半高、中心高度。
  const rings=[[-5,.09,.13,.15],[-4.7,.32,.33,.16],[-4.0,.48,.53,.1],[-3,.78,.87,.12],
    [-2,1.19,1.20,.18],[-1,1.62,1.53,.22],[0,1.89,1.7,.24],[1,2.0,1.74,.24],
    [2,1.96,1.65,.22],[3,1.78,1.44,.20],[3.8,1.49,1.18,.13],[4.4,1.07,.85,.03],
    [4.76,.60,.50,-.07],[4.91,.02,.025,-.13]];
  const positions=[], uv=[], indices=[], sides=48;
  rings.forEach(([z,width,height,y],i)=>{
    for (let j=0;j<=sides;j++) {
      const a=j/sides*Math.PI*2;
      positions.push(width*Math.sin(a),y+height*Math.cos(a),z);
      uv.push((z+5)/9.91,1-j/sides);
      if (i===0 || j===sides) continue;
      const k=(i-1)*(sides+1)+j, next=k+sides+1;
      indices.push(k,next,k+1,k+1,next,next+1);
    }
  });
  const geo=new BufferGeometry();
  geo.setAttribute("position",new Float32BufferAttribute(positions,3));
  geo.setAttribute("uv",new Float32BufferAttribute(uv,2));
  geo.setIndex(indices); geo.computeVertexNormals();
  const map=coat(), ink=new MeshLambertMaterial({map});
  ink.addEventListener("dispose",()=>map.dispose());
  return new Mesh(geo,ink);
}

// 兩股船形波從吻端分流，浪脊捲白，尾端逐漸分成兩條細水痕。
function bowWave(side) {
  const positions=[], colors=[], indices=[];
  const palette=[0x82d6d8,0x3ba9b3,0x76dadd,0xfffcf0,0xa3e5e3,0x65c2c8].map(c=>new Color(c));
  const widths=[0,.48,.71,.77,.84,1];
  const heights=[0,.12,.80,1,.56,0];
  for (let i=0;i<=36;i++) {
    const t=i/36, arch=Math.sin(Math.PI*t);
    const outer=.08+3.78*Math.sin(Math.PI*t*.83)+.50*t;
    const inner=Math.max(0,(t-.52)/.48)*outer;
    const crest=arch*(.52+.22*Math.sin(t*11));
    for (let j=0;j<widths.length;j++) {
      positions.push(side*(inner+(outer-inner)*widths[j]),.04+heights[j]*crest,4.55-t*11.1);
      const ink=palette[j];
      colors.push(ink.r,ink.g,ink.b);
      if (i===0 || j===0) continue;
      const k=i*widths.length+j, prev=k-widths.length;
      const quad=[prev-1,k-1,prev,prev,k-1,k];
      indices.push(...(side===1 ? quad.reverse() : quad));
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute("position",new Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return new Mesh(geo,new MeshLambertMaterial({vertexColors:true,side:DoubleSide}));
}

export function createOrcaModel() {
  const group=new Group(), body=new Group(), tail=new Group(), wake=new Group();
  group.add(body,wake); body.add(torso(),tail);
  const dark=new MeshLambertMaterial({color:0x202d39});
  function fin(parent,outline) {
    const shape=new Shape();
    shape.moveTo(...outline[0]);
    for (const segment of outline.slice(1)) shape.bezierCurveTo(...segment);
    const mesh=new Mesh(new ExtrudeGeometry(shape,{depth:.09,bevelThickness:.07,bevelSize:.07,bevelSegments:2,curveSegments:8}),dark);
    parent.add(mesh);
    return mesh;
  }
  const dorsal=fin(body,[[0,0],[.2,.7,-.12,1.95,-.62,2.88],
    [-.75,3.05,-.86,2.91,-.83,2.60],[-.71,1.32,-1.15,.64,-1.84,0],[-1.2,-.2,-.6,-.2,0,0]]);
  dorsal.position.set(.045,1.44,-.05); dorsal.rotation.y=-Math.PI/2;
  tail.position.set(0,.18,-4.58);
  for (const side of [-1,1]) {
    const fluke=fin(tail,[[0,.42],[.92,.58,2.05,.30,2.68,-.55],
      [2.84,-.79,2.75,-.87,2.56,-.81],[1.62,-.49,.75,-1.02,0,-1.14],[-.1,-.6,-.1,.1,0,.42]]);
    fluke.rotation.x=Math.PI/2; fluke.scale.x=side;
    const flipper=fin(body,[[0,.52],[.92,.40,1.94,-.45,2.05,-1.52],
      [2.12,-1.96,1.78,-2.16,1.42,-2.0],[.76,-1.78,.22,-.84,0,-.51],[-.22,-.15,-.23,.3,0,.52]]);
    flipper.position.set(side*1.51,-.33,1.50);
    flipper.scale.x=side; flipper.rotation.set(Math.PI/2,0,-side*.35,"ZXY");
  }
  const foam=new MeshLambertMaterial({color:0xfffcf1}), water=new MeshLambertMaterial({color:0x61c7ca});
  const droplets=[], orb=new SphereGeometry(1,10,8);
  for (const side of [-1,1]) {
    wake.add(bowWave(side));
    for(let i=0;i<4;i++) {
      const drop=new Mesh(orb,i%2 ? water : foam);
      wake.add(drop); droplets.push({drop,side,i});
    }
  }
  function pose(time,riding) {
    const beat=Math.sin(time*2.9), swell=riding ? .76 : .20;
    body.position.y=1.94+swell*(.5+.5*beat);
    body.rotation.x=-Math.cos(time*2.9)*swell*.21;
    body.rotation.z=Math.sin(time*1.55)*swell*.09;
    tail.rotation.x=Math.sin(time*2.9-.8)*.22;
    wake.scale.setScalar(riding ? 1.18 : .90);
    for (const {drop,side,i} of droplets) {
      const t=(time*1.13+i/4)%1, arc=Math.sin(t*Math.PI);
      drop.position.set(side*(2.1+t*1.7),.18+arc*(riding ? 1.65 : .75),1.1-t*5.5);
      const r=.014+arc*(i%2 ? .115 : .145);
      drop.scale.set(r,r*(1.4+.5*arc),r); drop.rotation.z=-side*(.35+t*.6);
    }
  }
  return {group,body,pose};
}
