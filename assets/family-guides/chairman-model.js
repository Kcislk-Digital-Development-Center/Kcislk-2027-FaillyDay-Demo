import * as THREE from 'three';

// 董事長造型以 +Z 為正面，笑眼與嘴角固定在同一臉型上。
export function createSmilingChairman() {
  const root=new THREE.Group(), head=new THREE.Group();
  root.name='董事長'; head.name='頭部'; root.add(head); head.position.y=3.52;
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const mat=(color,metalness=0,roughness=.60)=>new THREE.MeshStandardMaterial({color,metalness,roughness,side:THREE.DoubleSide});
  const skin=mat(0xe8ad89), earInk=mat(0xcb8f74), brow=mat(0x504039);
  const hair=mat(0x211e22,.05,.48), lip=mat(0xb87565);

  const gold=mat(0xe7b34f,.52,.35), lightGold=mat(0xffdc84,.38,.34), darkGold=mat(0xb97b32,.36,.46);
  const silk=mat(0xad282a,.10,.49), red=mat(0xcf3836,.12,.45), wine=mat(0x6d222c,.10,.56);
  const jade=mat(0x347f6d,.22,.32), boot=mat(0x352b30,.12,.48);
  const sphere=new THREE.SphereGeometry(1,24,16);
  function mesh(p,g,m){const o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;}
  function oval(p,m,x,y,z,rx,ry,rz){const o=mesh(p,sphere,m);o.position.set(x,y,z);o.scale.set(rx,ry,rz);return o;}
  function curve(p,m,coords,r=.014){const c=new THREE.CatmullRomCurve3(coords.map(a=>V(...a)));return mesh(p,new THREE.TubeGeometry(c,Math.max(12,coords.length*4),r,7,false),m);}
  function surface(p,m,cols,rows,point){
    const pos=[],uv=[],idx=[];
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows;pos.push(...point(u,v));uv.push(u,v);
      if(i<cols&&j<rows){const a=j*(cols+1)+i,b=a+cols+1;idx.push(a,a+1,b,a+1,b+1,b);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(p,g,m);
  }
  function ringProfile(p,m,rings){
    return surface(p,m,80,rings.length-1,(u,v)=>{
      const [y,rx,rz,cz=0]=rings[Math.round(v*(rings.length-1))],a=(u-.5)*Math.PI*2;
      return [rx*Math.sin(a),y,cz+rz*Math.cos(a)];
    });
  }
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
  }
  function stroke(c,color,width,path){c.beginPath();path();c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke();}
  function cloud(c,x,y,size,ink){
    c.save();c.translate(x,y);c.scale(size,size);
    stroke(c,ink,2.3,()=>{c.moveTo(-25,3);c.bezierCurveTo(-12,6,-12,-2,-8,-3);c.bezierCurveTo(-8,-14,8,-16,11,-6);
      c.bezierCurveTo(20,-8,26,0,19,5);c.bezierCurveTo(15,10,6,9,4,4);c.bezierCurveTo(0,-1,7,-6,9,-1);});
    stroke(c,ink,1.6,()=>{c.moveTo(-24,8);c.bezierCurveTo(-8,11,-6,2,-2,4);c.bezierCurveTo(2,12,12,13,18,10);});c.restore();
  }
  const robeTexture=texture(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024);g.addColorStop(0,'#c63a34');g.addColorStop(.49,'#b82e31');g.addColorStop(1,'#8c1e2a');c.fillStyle=g;c.fillRect(0,0,1024,1024);
    for(let y=0;y<1024;y+=48) for(let x=-48;x<=1024;x+=64){
      const a=x+(y%96?32:0);stroke(c,'#bf3b3a',1.65,()=>{c.moveTo(a,y-17);c.lineTo(a+25,y);c.lineTo(a,y+17);c.lineTo(a-25,y);c.closePath();});
    }
    // 前後襬各有一道團花與海水紋，背面旋轉時也能看到完整紋樣。
    for(const x of [0,512,1024]){
      c.save();c.translate(x,722);
      for(const r of [56,65])stroke(c,'#eab964',3,()=>c.arc(0,0,r,0,Math.PI*2));
      for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);stroke(c,'#edbe68',3,()=>{c.moveTo(0,-50);c.bezierCurveTo(27,-38,16,-20,0,-8);c.bezierCurveTo(-16,-20,-27,-38,0,-50);});c.restore();}
      c.fillStyle='#835032';c.beginPath();c.arc(0,0,18,0,Math.PI*2);c.fill();c.fillStyle='#f1cb74';c.beginPath();c.arc(0,0,16,0,Math.PI*2);c.fill();c.fillStyle='#963132';c.fillRect(-6,-6,12,12);c.restore();
    }
    for(let x=0;x<1024;x+=64){cloud(c,x+24,835+(x%128?14:0),.74,'#e4ac62');}
    c.fillStyle='#75222b';c.fillRect(0,890,1024,134);
    for(let row=0;row<3;row++)for(let x=-64;x<=1088;x+=64)for(const r of [16,22,28,32]){
      stroke(c,row===2?'#edc477':'#c09052',2,()=>c.arc(x+(row%2)*32,984-row*19,r,Math.PI,2*Math.PI));
    }
    for(const y of [888,895,994,1002]){c.fillStyle='#eac06e';c.fillRect(0,y,1024,y===895?3:6);}
    function neckline(points){for(const [color,w] of [['#81232c',31],['#f4c877',22],['#b73d36',13],['#e6ad5d',3]]){
      stroke(c,color,w,()=>{c.moveTo(...points[0]);c.bezierCurveTo(...points[1],...points[2],...points[3]);});}}
    neckline([[626,0],[604,50],[555,153],[505,195]]);
    neckline([[402,0],[425,77],[486,148],[574,232]]);
    neckline([[574,232],[593,264],[593,350],[625,443]]);
    for(const [x,y,s] of [[445,327,.88],[494,353,.57],[531,300,.67],[617,207,.7],[350,180,.77],[130,220,.88],[890,220,.88]])cloud(c,x,y,s,'#eab165');
  });
  const robe=mat(0xffffff,.12,.53);robe.map=robeTexture;
  const robeRings=[[.29,.62,.36],[.32,.68,.40],[.37,.70,.42],[.50,.68,.419],[.79,.63,.398],[1.08,.60,.38],[1.34,.56,.36],[1.48,.54,.35],[1.62,.55,.36],[1.86,.61,.40],[2.06,.67,.40],[2.18,.65,.36],[2.27,.51,.29],[2.36,.31,.245],[2.38,.23,.20]];
  // 衣襬外擺，摺線由腰帶以下才漸漸張開。
  const gown=ringProfile(root,robe,robeRings);
  const vertices=gown.geometry.getAttribute('position');
  for(let k=0;k<vertices.count;k++){
    const x=vertices.getX(k),y=vertices.getY(k),z=vertices.getZ(k);
    const a=Math.atan2(x/.68,z/.41),amount=1-THREE.MathUtils.smoothstep(y,.36,1.46);
    const fold=amount*(.052+.035*Math.cos(9*a+.26)+.018*Math.sin(5*a));
    vertices.setXYZ(k,x*(1+fold),y+amount*.014*Math.cos(9*a+.26),z*(1+1.4*fold));
  }
  gown.geometry.computeVertexNormals();
  // 如意雲肩沿袍身垂落，以壓金邊勾出前胸與雙肩的輪廓。
  function collarPoint(theta,t,lift=0){
    const edge=2.095-.086*Math.cos(theta*4)-.103*Math.cos(theta)**8;
    const y=THREE.MathUtils.lerp(2.35,edge,t);
    const i=robeRings.findIndex(r=>r[0]>=y),lo=robeRings[i-1],hi=robeRings[i];
    const f=(y-lo[0])/(hi[0]-lo[0]), extra=.014+.018*Math.sin(t*Math.PI)+lift;
    return [(THREE.MathUtils.lerp(lo[1],hi[1],f)+extra)*Math.sin(theta),y+.008,
      (THREE.MathUtils.lerp(lo[2],hi[2],f)+extra)*Math.cos(theta)];
  }
  const brocade=mat(0x98303a,.10,.66);
  for(const [low,high,ink] of [[0,.09,gold],[.09,.74,brocade],[.74,.80,darkGold],[.80,.87,wine],[.87,.96,lightGold],[.96,1,darkGold]]){
    surface(root,ink,80,5,(u,v)=>collarPoint((u-.5)*Math.PI*2,low+(high-low)*v));
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,[x,y,z]=collarPoint(a,.59,.012);
    const seed=oval(root,gold,x,y,z,.021,.018,.009);seed.rotation.y=a;
  }
  const knotY=1.879;
  curve(root,lightGold,[[-.118,knotY,.406],[-.069,knotY+.041,.416],[0,knotY+.009,.429],[.072,knotY+.042,.416],[.118,knotY,.406]],.015);
  oval(root,gold,0,knotY,.432,.035,.030,.017);

  for(const sign of [-1,1]){
    oval(root,wine,sign*.31,.31,.02,.22,.26,.22);
    oval(root,darkGold,sign*.32,.096,.14,.275,.085,.367);
    oval(root,boot,sign*.32,.174,.14,.269,.14,.365);
    curve(root,gold,[[sign*.48,.19,.38],[sign*.37,.23,.45],[sign*.29,.25,.45]],.015);
  }
  oval(root,skin,0,2.43,.015,.242,.34,.21);
  ringProfile(root,wine,[[2.28,.333,.257],[2.37,.292,.229],[2.41,.254,.214]]);
  ringProfile(root,gold,[[2.395,.263,.220],[2.414,.255,.216]]);
  ringProfile(root,wine,[[1.36,.564,.373],[1.40,.577,.382],[1.54,.566,.374],[1.57,.553,.368]]);
  for(const y of [1.39,1.535])ringProfile(root,gold,[[y,.575,.382],[y+.022,.575,.382]]);
  for(let i=0;i<11;i++){const a=i*Math.PI*2/11;const o=oval(root,gold,.568*Math.sin(a),1.472,.38*Math.cos(a),.064,.064,.023);o.rotation.y=a;}
  oval(root,darkGold,0,1.47,.393,.183,.145,.052);oval(root,lightGold,0,1.47,.422,.156,.12,.046);oval(root,jade,0,1.47,.456,.086,.074,.036);
  // 玉扣旁的盤長結與流蘇垂在袍面，讓正面和側面都看得出年節服飾。
  const cord=mat(0xf1be5c,.36,.47), thread=mat(0xe9ae47,.25,.58);
  curve(root,cord,[[.17,1.47,.38],[.29,1.41,.37],[.43,1.43,.32],[.49,1.48,.25]],.020);
  for(const [x,y,z,len] of [[.37,1.39,.346,.22],[.46,1.40,.294,.16]]){
    curve(root,cord,[[x,y,z],[x+.018,y-.08,z+.026],[x+.014,y-.115,z+.046]],.012);
    oval(root,jade,x+.014,y-.122,z+.047,.034,.043,.026);
    for(let i=-3;i<=3;i++){const tip=x+.015+i*.012;curve(root,thread,[[x+.014+i*.004,y-.151,z+.047],[tip,y-.19,z+.061],[tip+.009,y-.16-len+(i%2)*.008,z+.084]],.009);}
  }
  function sleeve(parent,path){
    const c=new THREE.CatmullRomCurve3(path.map(v=>V(...v))), end=c.getPoint(1), tan=c.getTangent(1), up=V(0,1,0);
    function point(u,t,extra=0){
      const center=c.getPoint(t),dir=c.getTangent(t),across=V(0,0,0).crossVectors(dir,up).normalize(),vertical=V(0,0,0).crossVectors(dir,across).normalize();
      const a=(u-.5)*Math.PI*2, radius=.229+.096*t+.02*Math.sin(t*Math.PI)+extra;
      return center.addScaledVector(across,Math.cos(a)*radius).addScaledVector(vertical,Math.sin(a)*radius).toArray();
    }
    surface(parent,silk,48,24,(u,v)=>point(u,v));
    for(const [start,finish,color] of [[.76,.81,darkGold],[.81,.94,red],[.94,1,lightGold]])surface(parent,color,48,3,(u,v)=>point(u,start+(finish-start)*v,.006));
    const cuff=oval(parent,wine,...end.toArray(),.30,.30,.03);cuff.quaternion.setFromUnitVectors(V(0,0,1),tan);
  }
  const offeringArm=new THREE.Group();root.add(offeringArm);
  sleeve(offeringArm,[[-.49,2.07,0],[-.72,1.99,.09],[-.86,1.80,.29],[-.91,1.82,.54]]);
  sleeve(root,[[.49,2.07,.01],[.72,1.94,.04],[.77,1.74,.185],[.62,1.71,.37]]);
  // 左手輕收身前，右手從寬袖伸出，拇指落在封套前緣。
  oval(root,skin,.56,1.71,.43,.155,.124,.145);
  for(let i=0;i<4;i++)oval(root,skin,.48+i*.04,1.66+i*.009,.48,.054,.058,.077);
  oval(root,skin,.51,1.77,.492,.083,.055,.07);
  oval(offeringArm,skin,-.90,1.85,.66,.175,.155,.17);
  const envelope=new THREE.Group();offeringArm.add(envelope);envelope.name='紅包';
  envelope.position.set(-.982,2.115,.77);envelope.rotation.set(-.16,-.09,-.225);envelope.scale.setScalar(1.22);
  const packetBody=new THREE.Group();envelope.add(packetBody);
  const packet=mat(0xbf201f,.10,.55);
  const outline=new THREE.Shape();outline.moveTo(-.21,-.31);outline.lineTo(.21,-.31);outline.quadraticCurveTo(.235,-.31,.235,-.278);outline.lineTo(.235,.294);outline.quadraticCurveTo(.235,.32,.207,.32);outline.lineTo(-.207,.32);outline.quadraticCurveTo(-.235,.32,-.235,.294);outline.lineTo(-.235,-.282);outline.quadraticCurveTo(-.235,-.31,-.21,-.31);
  mesh(packetBody,new THREE.ExtrudeGeometry(outline,{depth:.039,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:2}),packet);
  const print=texture(384,528,c=>{
    c.clearRect(0,0,384,528);
    c.strokeStyle='#f3c96b';c.lineWidth=3;c.strokeRect(16,16,352,496);c.lineWidth=1;c.strokeRect(23,23,338,482);
    for(const [x,y,sx,sy] of [[25,26,1,1],[359,26,-1,1],[25,502,1,-1],[359,502,-1,-1]]){c.save();c.translate(x,y);c.scale(sx,sy);stroke(c,'#f7cf7e',5,()=>{c.moveTo(0,37);c.lineTo(0,0);c.lineTo(35,0);c.lineTo(35,12);c.lineTo(12,12);c.lineTo(12,34);c.lineTo(25,34);});c.restore();}
    c.save();c.translate(192,257);c.rotate(Math.PI/4);c.strokeStyle='#f3c96b';c.lineWidth=3;c.strokeRect(-94,-94,188,188);c.restore();
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffe097';c.font='bold 174px "Microsoft JhengHei","PingFang TC",serif';c.fillText('福',192,259);
    cloud(c,192,77,1.2,'#f4c76e');cloud(c,192,443,1.0,'#f4c76e');
  });
  const decal=new THREE.MeshBasicMaterial({map:print,transparent:true,depthWrite:false});
  const letter=mesh(packetBody,new THREE.PlaneGeometry(.467,.627),decal);letter.position.set(0,.005,.048);letter.castShadow=false;
  curve(packetBody,darkGold,[[-.215,.23,-.009],[0,.087,-.010],[.215,.23,-.009]],.005);
  oval(envelope,skin,.165,-.155,.062,.097,.060,.059).rotation.z=.44;
  for(let i=0;i<3;i++)oval(envelope,skin,-.216,-.212+i*.055,.018,.042,.037,.049);
  const shoulder=V(-.49,2.07,0);
  offeringArm.rotation.set(-.20,-.075,-.21);
  offeringArm.position.copy(shoulder).sub(shoulder.clone().applyQuaternion(offeringArm.quaternion));
  // 用同一個橢球雕出鼓起的雙頰、鼻樑、鼻翼和短下巴；轉動時輪廓也會跟著變化。
  const H=1.025, pi=Math.PI;
  head.scale.set(1.075,1.04,1.06);head.rotation.set(-.024,-.065,.047);
  function gauss(x,y,cx,cy,wx,wy){return Math.exp(-(((x-cx)/wx)**2+((y-cy)/wy)**2));}
  function headRing(y){
    const t=THREE.MathUtils.clamp(y/H,-1,1),s=Math.sqrt(Math.max(.000001,1-t*t));
    const cheek=.064*Math.exp(-((t+.49)**2)/.10), chin=.04*Math.min(0,t);
    return [.874*s*(1+cheek+chin),.739*s*(1+.07*Math.min(t,0)),.045-.035*t];
  }
  function relief(x,y){
    const ax=Math.abs(x);
    return .095*gauss(ax,y,.401,-.304,.233,.188)+.040*gauss(ax,y,.30,.098,.23,.13)
      -.035*gauss(ax,y,.31,-.094,.18,.093)+.092*gauss(x,y,0,-.14,.086,.247)
      +.235*gauss(x,y,0,-.338,.145,.106)+.094*gauss(ax,y,.136,-.356,.063,.061)
      -.027*gauss(ax,y,.104,-.394,.032,.021)+.048*gauss(x,y,0,-.762,.197,.119)
      -.027*gauss(ax,y,.316,-.506,.048,.068)+.021*gauss(x,y,0,-.507,.24,.046);
  }
  function faceZ(x,y){
    const [rx,rz,cz]=headRing(y),front=Math.sqrt(Math.max(.001,1-(x/rx)**2));
    return cz+rz*front+relief(x,y)*front**2;
  }
  const skinFace=mat(0xffffff,0,.61);skinFace.vertexColors=true;
  const face=surface(head,skinFace,116,85,(u,v)=>{
    const a=(u-.5)*2*pi,y=-H*Math.cos(pi*v),[rx,rz,cz]=headRing(y),f=Math.cos(a),x=rx*Math.sin(a);
    return [x,y,cz+rz*f+(f>0?relief(x,y)*f*f:0)];
  });
  face.receiveShadow=false;
  const colors=[],baseTone=new THREE.Color(0xf2b991),rose=new THREE.Color(0xe99979),fold=new THREE.Color(0xc5896c),mix=new THREE.Color();
  const facePos=face.geometry.getAttribute('position');
  for(let i=0;i<facePos.count;i++){
    const x=Math.abs(facePos.getX(i)),y=facePos.getY(i),front=THREE.MathUtils.smoothstep(facePos.getZ(i),.18,.56);
    mix.copy(baseTone).lerp(rose,front*(.62*gauss(x,y,.478,-.31,.216,.148)+.16*gauss(x,y,0,-.36,.17,.10)));
    mix.lerp(fold,front*(.37*gauss(x,y,.327,-.09,.185,.084)+.60*gauss(x,y,.106,-.399,.039,.021)+.16*gauss(x,y,.342,-.515,.035,.064)));
    colors.push(mix.r,mix.g,mix.b);
  }
  face.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  function strip(m,x1,x2,top,bottom,lift,bump=.006){
    const o=surface(head,m,48,7,(u,v)=>{const x=x1+(x2-x1)*u,y=bottom(u)+(top(u)-bottom(u))*v;return [x,y,faceZ(x,y)+lift+bump*Math.sin(pi*u)*Math.sin(pi*v)];});
    o.castShadow=false;return o;
  }
  const smileInk=mat(0x352629,0,.53),smileFold=mat(0xe2a17b);
  for(const s of [-1,1]){
    const ear=oval(head,skin,s*.827,-.165,.030,.149,.220,.134);ear.rotation.z=-s*.18;
    oval(head,earInk,s*.881,-.154,.117,.068,.119,.030).rotation.z=-s*.18;
    const inside=curve(head,skin,[[s*.851,-.115,.145],[s*.889,-.086,.143],[s*.904,-.143,.141],[s*.872,-.202,.147]],.013);inside.castShadow=false;
    // 參考公仔的彎月笑眼，兩端收尖，從側面仍看得見飽滿的眼瞼。
    const eyeBase=u=>-.143+.075*Math.sin(pi*u)**.88-s*.008*(u-.5);
    strip(smileInk,s*.31-.149,s*.31+.149,u=>eyeBase(u)+.035*Math.sin(pi*u)**.65,u=>eyeBase(u)-.021*Math.sin(pi*u)**.74,.010,.010);
    const browY=u=>.092+.052*Math.sin(pi*u)-s*.048*(u-.5);
    strip(brow,s*.338-.158,s*.338+.158,u=>browY(u)+.044*Math.sin(pi*u)**.63,u=>browY(u)-.015*Math.sin(pi*u),.008,.012);
    for(let i=0;i<2;i++){
      const x0=s>0?.458:-.614,x1=s>0?.614:-.458;
      const foldY=u=>{const t=s>0?u:1-u;return -.154-i*.030+(.042-i*.075)*t-.010*Math.sin(pi*t);};
      strip(smileFold,x0,x1,u=>foldY(u)+.006*Math.sin(pi*u),u=>foldY(u)-.005*Math.sin(pi*u),.003,.004);
    }
  }
  const mouthMap=texture(512,160,c=>{
    const g=c.createLinearGradient(0,0,0,160);g.addColorStop(0,'#622e2c');g.addColorStop(.60,'#9a4340');g.addColorStop(1,'#cb7769');c.fillStyle=g;c.fillRect(0,0,512,160);
    for(let i=0;i<7;i++){
      const x=30+i*65,w=64,center=1-Math.abs(i-3)/4,h=37+29*center;
      c.fillStyle=i===0||i===6?'#e6c6a8':'#f9e6c9';
      c.beginPath();c.moveTo(x,-4);c.lineTo(x+w,-4);c.lineTo(x+w-1,h-8);c.quadraticCurveTo(x+w-2,h+1,x+w-12,h+2);
      c.quadraticCurveTo(x+w*.48,h+6,x+10,h+2);c.quadraticCurveTo(x+2,h,x+1,h-8);c.closePath();c.fill();
    }
  });
  const mouthMat=mat(0xffffff,0,.67);mouthMat.map=mouthMap;
  const wave=u=>Math.max(0,Math.sin(pi*u)),lipTop=u=>-.518+.026*(2*u-1)**2+.008*(u-.5);
  const lipBottom=u=>lipTop(u)-.143*wave(u)**.83;
  strip(lip,-.300,.305,u=>lipTop(u)+.009*wave(u),u=>lipBottom(u)-.016*wave(u),.006,.005);
  strip(mouthMat,-.299,.304,lipTop,lipBottom,.017,.002);
  // 以偏右分線為起點，兩側髮束往耳後梳。每一束有獨立隆起的外形與柔和髮根。
  const hairInk=mat(0xffffff,.04,.54);hairInk.vertexColors=true;
  const hairBase=new THREE.Color(0x211e23),hairLight=new THREE.Color(0x393137);
  for(const side of [-1,1]){
    const count=side<0?6:5,cols=84,rows=40,hairColors=[];
    function coiffure(u,v){
      const t=v,front=.84+.72*t*t-.085*Math.sin(pi*t),nape=-2.25-.18*t;
      const angle=front+(nape-front)*(.49*u+.51*u*u)+.105*Math.sin(pi*u)*Math.sin(pi*t);
      const part=.235+.085*Math.sin(angle+.3);
      const lateral=part+(side*pi/2-part)*t;
      const b=lateral+.14*side*Math.sin(pi*t)*Math.cos(angle-.5);
      const band=wave((u*count)%1)**.85;
      const swell=Math.sin(pi*t)**.60;
      const ridge=.014+.077*band*swell+.022*wave(u)*swell;
      return {point:[(.89+ridge)*Math.sin(b),(.997+ridge+.075*(1-t))*Math.cos(b)*Math.cos(angle)+.067-.092*t*t,
        (.779+ridge)*Math.cos(b)*Math.sin(angle)],shade:.19+.51*band*swell};
    }
    const cap=surface(head,hairInk,cols,rows,(u,v)=>{const h=coiffure(u,v);mix.copy(hairBase).lerp(hairLight,h.shade);hairColors.push(mix.r,mix.g,mix.b);return h.point;});
    cap.geometry.setAttribute('color',new THREE.Float32BufferAttribute(hairColors,3));cap.castShadow=false;
    // 髮際的圓唇將表層收回頭型，避免額角出現空縫。
    for(const edge of [0,1]){const rim=surface(head,hair,54,4,(u,v)=>{const p=coiffure(edge,u).point;return [p[0]*(1-.082*v),p[1]-.030*v,p[2]*(1-.095*v)];});rim.castShadow=false;}
  }

  // 側邊兩束黑髮從額角沿耳前收尖，延續參考公仔往後梳的輪廓。
  for(const s of [-1,1]){
    for(const [i,width] of [[0,.061],[1,.048]]){
      const temple=surface(head,hair,14,42,(u,v)=>{
        const y=.64-.82*v+.04*i,angle=s*(1.03+.23*v+.14*i);
        const [rx,rz,cz]=headRing(y),a=angle+(u-.5)*2*width/(.83)*(Math.sin(pi*v)**.6+.03);
        const raised=.005+.054*Math.sin(pi*u)*Math.sin(pi*v)**.65;
        return [(rx+raised)*Math.sin(a),y,cz+(rz+raised)*Math.cos(a)];
      });temple.castShadow=false;
    }
  }
  return {root,head,envelope,packetBody};
}
