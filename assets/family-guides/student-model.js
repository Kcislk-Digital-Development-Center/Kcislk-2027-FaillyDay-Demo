import {
  BufferGeometry, CanvasTexture, CylinderGeometry, Float32BufferAttribute, LatheGeometry,
  MeshLambertMaterial, Object3D, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace,
  SphereGeometry, TorusGeometry, Vector2
} from "three";

const cream = 0xfffaf2, skin = 0xf4bc94, tie = 0xa32633;
const charcoal = 0x424046, gold = 0xe7af32, shoe = 0x292724;

function joint(parent, x=0, y=0, z=0) {
  const pivot = new Object3D();
  pivot.position.set(x,y,z);
  parent.add(pivot);
  return pivot;
}

// 用同一顆頭的球面座標梳出瀏海。髮束兩端收尖，轉到側面仍貼著頭形。
function hairSurface(style) {
  const positions=[], indices=[];
  function patch(rows,columns,point) {
    const start=positions.length/3;
    for (let row=0; row<=rows; row++) {
      for (let col=0; col<=columns; col++) {
        positions.push(...point(row/rows,col/columns));
        if (row===rows || col===columns) continue;
        const a=start+row*(columns+1)+col, b=a+columns+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  function scalp(polar,azimuth,lift) {
    const ring=Math.sin(polar)*lift;
    return [Math.sin(azimuth)*ring,Math.cos(polar)*lift,Math.cos(azimuth)*ring];
  }
  patch(14,40,(t,u)=>{
    const a=(u*2-1)*Math.PI;
    const edge=1.04+.56*(1-Math.cos(a))+.35*Math.sin(a)**2;
    return scalp(.005+(edge-.005)*t,a,1.015);
  });
  function lock(start,tip,length,width) {
    patch(12,8,(t,u)=>{
      const arc=Math.sin(Math.PI*t);
      const halfWidth=width*(.025+.975*Math.pow(arc,.65));
      const a=start+(tip-start)*(t*t*(3-2*t))+(u*2-1)*halfWidth;
      const lift=1.023+.073*arc*Math.sin(u*Math.PI);
      return scalp(.28+(length-.28)*t,a,lift);
    });
  }
  if (style==="bowl") {
    for (let i=-3; i<=3; i++) lock(i*.36,i*.40,1.12+Math.abs(i)*.14,.27);
  } else if (style==="tousled" || style==="swept") {
    const part=style==="swept" ? .65 : .38;
    for (const [i,tip] of [-1.42,-1.02,-.60,-.19,.38,.85,1.39].entries()) {
      lock(part+(tip-part)*.5,tip,1.22+Math.abs(tip)*.26+(i%2)*.09,.37);
    }
  } else {
    for (const [tip,end] of [[-1.54,1.86],[-1.04,1.50],[-.55,1.18],[.92,1.32],[1.43,1.79]]) {
      lock(.40+tip*.13,tip,end,.42);
    }
  }
  const mesh=new BufferGeometry();
  mesh.setAttribute("position",new Float32BufferAttribute(positions,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function profile(points) {
  return new LatheGeometry(points.map(([radius,y])=>new Vector2(radius,y)),20);
}

function pleats() {
  const geometry=new CylinderGeometry(.71,1,1,64);
  const vertices=geometry.attributes.position;
  for (let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i), z=vertices.getZ(i);
    const angle=Math.round(Math.atan2(x,z)*64/(2*Math.PI));
    const fold=[1,1,.90,.94][(angle%4+4)%4];
    vertices.setXYZ(i,x*fold,vertices.getY(i),z*fold);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function patchShape(outline) {
  const shape=new Shape();
  shape.moveTo(...outline[0]);
  for (const point of outline.slice(1)) {
    if (point.length===2) shape.lineTo(...point);
    else shape.quadraticCurveTo(...point);
  }
  shape.closePath();
  return new ShapeGeometry(shape,10);
}

export function studentShapes() {
  const jacket=profile([[.02,-.5],[.83,-.50],[.94,-.44],[.94,-.26],[1,.19],[.99,.32],[.87,.42],[.54,.5],[.02,.5]]);
  const trouser=profile([[.02,-.50],[.84,-.50],[.90,-.46],[.85,-.37],[.89,.02],[1,.37],[.87,.5],[.02,.50]]);
  const face=new SphereGeometry(1,32,24);
  const vertices=face.attributes.position, uv=face.attributes.uv;
  for (let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i), y=vertices.getY(i), z=vertices.getZ(i);
    // 五官貼合前側曲面；後腦的 UV 只取膚色，轉身不會在背面出現第二張臉。
    uv.setXY(i,(x+1)/2,z<-.10 ? .993 : (y+1)/2);
    vertices.setX(i,x*(1-.07*Math.max(0,-y)));
  }
  face.computeVertexNormals();
  return {
    faceOpen:face,faceSmile:face,
    studentTop:jacket, trouser, checkShorts:trouser.clone(), pleats:pleats(), checkPleats:pleats(),
    checkBow:profile([[.30,-.50],[.88,-.38],[1,.18],[.65,.50]]),
    band:new TorusGeometry(1,.055,8,40,Math.PI),
    bib:patchShape([[-.5,.5],[.5,.5],[0,-.5]]),
    necktie:patchShape([[-.27,.5],[.27,.5],[.46,-.27],[0,-.5],[-.46,-.27]]),
    hairParted:hairSurface("parted"), hairSwept:hairSurface("swept"),
    hairTousled:hairSurface("tousled"), hairBowl:hairSurface("bowl")
  };
}

// 眼神、眉毛與笑容繪在立體臉部的表面，鼻耳另有體積，側看時五官仍在同一張臉上。
export function studentFace(smiling) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=384;
  const p=canvas.getContext("2d");
  p.scale(384/200,384/200);
  p.fillStyle="#ffd0aa";p.fillRect(0,0,200,200);
  function ellipse(x,y,rx,ry,ink) {
    p.fillStyle=ink;p.beginPath();p.ellipse(x,y,rx,ry,0,0,Math.PI*2);p.fill();
  }
  function arc(x1,y1,cx,cy,x2,y2,ink,width) {
    p.strokeStyle=ink;p.lineWidth=width;p.lineCap="round";
    p.beginPath();p.moveTo(x1,y1);p.quadraticCurveTo(cx,cy,x2,y2);p.stroke();
  }
  for (const side of [-1,1]) {
    const eye=100+side*36, cheek=100+side*53;
    const blush=p.createRadialGradient(cheek,120,1,cheek,120,20);
    blush.addColorStop(0,"#ef918589");blush.addColorStop(1,"#ef918500");
    ellipse(cheek,120,21,16,blush);
    arc(eye-12,80+side,eye,73,eye+12,80-side,"#5e4434",4);
    if (smiling) {
      arc(eye-13,104,eye,86,eye+14,103,"#4a312a",4);
      continue;
    }
    ellipse(eye,102,17.5,19,"#fff9ed");
    const iris=p.createLinearGradient(0,84,0,119);
    iris.addColorStop(0,"#2e231f");iris.addColorStop(.64,"#483222");iris.addColorStop(1,"#a47540");
    ellipse(eye-side*1.6,102,12.4,16.6,iris);
    ellipse(eye-side*1.6,100,8.3,12.9,"#241c19");
    ellipse(eye-4.5,94,4.0,4.5,"#fffdf6");
    ellipse(eye+4.1,109,1.45,1.6,"#ffe0aa");
    arc(eye-16,99,eye-3,72,eye+16,97,"#4a3028",2.7);
  }
  p.fillStyle="#923d35";p.beginPath();p.moveTo(81,135);
  p.quadraticCurveTo(100,142,119,134);p.quadraticCurveTo(115,152,101,153);
  p.quadraticCurveTo(88,153,81,135);p.fill();
  p.fillStyle="#fff3dc";p.beginPath();p.moveTo(84,136.3);
  p.quadraticCurveTo(101,141.5,116,135.7);p.quadraticCurveTo(105,145,88,140);p.fill();
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  const material=new MeshLambertMaterial({map,emissiveMap:map,emissive:0xffece1,emissiveIntensity:.12});
  material.addEventListener("dispose",()=>map.dispose());
  return material;
}

// 格紋隨裙子的褶面和短褲一起轉動，所有穿格紋的角色共用這張小紋理。
export function schoolPlaid() {
  const tile=document.createElement("canvas");
  tile.width=tile.height=64;
  const pen=tile.getContext("2d");
  pen.fillStyle="#ece0c2";
  pen.fillRect(0,0,64,64);
  for (const [x,width,color] of [[4,14,"#62524866"],[23,3,"#80644988"],[37,8,"#ac806a88"],[51,2,"#65594baa"]]) {
    pen.fillStyle=color;
    pen.fillRect(x,0,width,64);
    pen.fillRect(0,x,64,width);
  }
  const map=new CanvasTexture(tile);
  map.colorSpace=SRGBColorSpace;
  map.wrapS=map.wrapT=RepeatWrapping;
  map.repeat.set(6,1.5);
  const material=new MeshLambertMaterial({map});
  material.addEventListener("dispose",()=>map.dispose());
  return material;
}

function addHead(head,style,part) {
  const oval=(color,x,y,z,w,h,d)=>part("oval",head,color,x,y,z,w,h,d);
  const long=style==="long", bob=style==="bob", twin=style==="pigtails";
  const hair=long ? 0x49362c : bob || twin ? 0x493829 : 0x342d29;
  part(bob || twin ? "faceSmile" : "faceOpen",head,0xffffff,0,.72,.04,.90,.92,.73);
  for (const s of [-1,1]) {
    oval(skin,s*.846,.59,.052,.165,.218,.148);
    oval(0xdd9678,s*.921,.59,.149,.070,.109,.048);
  }
  if (long || bob) {
    const bottom=long ? .13 : .37;
    oval(hair,0,bottom,-.42,.92,long ? .96 : .69,.44);
    for (const s of [-1,1]) {
      oval(hair,s*.75,bottom+.08,-.22,.20,long ? .84 : .60,.39).rotation.z=-s*.10;
    }
  }
  const hairShape={swept:"hairSwept",tousled:"hairTousled",bowl:"hairBowl"}[style] || "hairParted";
  part(hairShape,head,hair,0,.74,.002,.947,.95,.793);
  if (twin) {
    part("band",head,0xc73a38,0,.75,-.008,.964,.989,.93);
    for (const s of [-1,1]) {
      oval(0xaa3941,s*.80,.42,-.31,.14,.15,.16);
      oval(hair,s*.89,.16,-.35,.265,.37,.25).rotation.z=s*.36;
    }
  }
  oval(0xf1b78f,0,.54,.748,.074,.068,.076);
}

export function createStudentFigure(root,design,part,drummer=false) {
  const {uniform,hair}=design;
  const blazer=uniform==="blazer", dress=uniform==="pinafore", shorts=uniform==="shorts";
  const skirt=dress || ["shirt","gold-skirt","dark-skirt"].includes(uniform);
  const bow=dress || shorts || uniform==="red-vest" || uniform==="dark-skirt";
  const vestColor=({ "gold-skirt":gold,"gold-trousers":gold,"red-vest":0xaa3430,"dark-skirt":0x393735 })[uniform];
  const cloth=blazer ? 0x57555a : dress ? 0xefbb43 : vestColor || cream;
  const body=joint(root), head=joint(body,0,2.69,0);
  const oval=(p,color,x,y,z,w,h,d)=>part("oval",p,color,x,y,z,w,h,d);
  if (shorts || dress) root.scale.setScalar(.84);
  addHead(head,hair,part);
  oval(body,skin,0,2.64,.012,.235,.23,.235);
  part("studentTop",body,cloth,0,skirt ? 2.14 : 2.01,0,.585,skirt ? 1.05 : 1.31,.382);
  if (blazer || vestColor || dress) {
    part("bib",body,cream,0,2.43,.364,.57,.44,1).rotation.x=-.26;
  }
  for (const s of [-1,1]) {
    const collar=part("bib",body,cream,s*.13,2.56,.359,.235,.22,1);
    collar.rotation.set(-.34,s*.16,s*.21);
    if (blazer) {
      const lapel=part("bib",body,0x69666a,s*.217,2.35,.365,.23,.40,1);
      lapel.rotation.set(-.13,s*.19,-s*.55);
    }
  }
  if (bow && !dress) {
    for (const s of [-1,1]) {
      part("checkBow",body,0xedcea0,s*.102,2.49,.43,.092,.165,.066).rotation.z=-s*.98;
    }
    oval(body,0x97794f,0,2.49,.44,.060,.065,.055);
  } else if (!dress) {
    const tucked=Boolean(vestColor || blazer);
    const length=tucked ? .25 : .60;
    part("necktie",body,tie,0,2.45-length/2,.395,.183,length,1);
    oval(body,tie,0,2.51,.410,.074,.063,.048);
  }
  if (dress || shorts || blazer) {
    for (const y of [2.16,1.94]) oval(body,dress || shorts ? 0xd5b580 : 0x39373a,0,y,.379,.031,.032,.020);
  }
  if (vestColor) part("studentTop",body,vestColor,0,skirt ? 1.64 : 1.46,0,.55,.13,.362);
  if (skirt) {
    const pattern=uniform==="gold-skirt";
    part(pattern ? "checkPleats" : "pleats",body,pattern ? 0xab9293 : dress ? gold : charcoal,
      0,1.27,0,.684,.76,.456);
    if (dress) {
      part("checkPleats",body,0xe2c799,0,.94,0,.68,.12,.452);
      part("cone",body,0xffe6a2,0,1.56,0,.56,.08,.374);
    }
  } else {
    oval(body,shorts ? 0xb6a17d : charcoal,0,1.42,0,.51,.23,.33);
  }
  const arms=[], legs=[];
  for (const s of [-1,1]) {
    const arm=joint(body,s*.518,2.46,0);
    const sleeveColor=blazer ? cloth : cream;
    const longSleeve=blazer || uniform==="red-vest" || uniform==="dark-skirt";
    oval(arm,sleeveColor,s*.086,-.19,.005,.207,.286,.210);
    oval(arm,longSleeve ? sleeveColor : skin,s*.113,-.47,.025,.149,.294,.151);
    if (longSleeve) oval(arm,cream,s*.113,-.67,.044,.148,.098,.15);
    oval(arm,skin,s*.124,-.738,.075,.161,.178,.160);
    oval(arm,skin,s*.032,-.695,.147,.074,.095,.074);
    if (drummer) {
      const stick=joint(arm,s*.11,-.74,.10);
      stick.rotation.x=.28;
      oval(stick,0xa36937,0,.23,.11,.038,.40,.038);
      oval(stick,0xf0c76d,0,.61,.11,.080,.086,.080);
    }
    arms.push(arm);
    const leg=joint(body,s*.252,1.40,0);
    if (skirt || shorts) {
      oval(leg,skin,0,-.39,0,.179,.47,.189);
      if (shorts) part("checkShorts",leg,0xe2c79c,0,-.19,0,.239,.56,.255);
      part("trouser",leg,0x353943,0,-.908,0,.162,.66,.177);
    } else {
      part("trouser",leg,charcoal,0,-.57,0,.233,1.23,.246);
    }
    const little=dress || shorts;
    oval(leg,little ? 0x29435c : shoe,0,-1.236,.084,.214,.149,.321);
    oval(leg,little ? 0x203a4b : 0x302e2d,0,-1.325,.093,.218,.057,.327);
    oval(leg,little ? 0x885bb3 : 0x494344,0,-1.173,.202,.155,.052,.105);
    legs.push(leg);
  }
  return {body,head,arms,legs};
}
