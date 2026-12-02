import { BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from "three";

// 從正面看，角度 0 是額頭。以每一側的髮際高度決定耳朵、鬢角與後頸露出的範圍。
const bobLine = [[-3.15,2.53],[-2.35,2.50],[-1.65,2.43],[-1.29,2.20],[-1,1.72],[-.76,1.30],[-.54,.97],
  [-.38,.89],[-.14,1.03],[.16,1.12],[.48,1.18],[.77,1.26],[1.04,1.36],[1.38,1.45],
  [1.67,1.58],[1.93,2.14],[2.20,2.52],[3.15,2.53]];
const shortLine = [[-3.15,2.08],[-2.37,1.99],[-1.76,1.79],[-1.36,1.60],[-1.04,1.28],[-.74,1.13],
  [-.31,1.04],[.12,.93],[.39,.92],[.73,1.06],[1.01,1.23],[1.36,1.55],[1.70,1.71],[2.31,1.95],[3.15,2.08]];

function rimAngle(stops,theta) {
  const i=stops.findIndex(([angle])=>angle>theta);
  if (i<1) return stops[0][1];
  const [a,y]=stops[i-1], [b,z]=stops[i];
  return MathUtils.lerp(y,z,MathUtils.smoothstep(theta,a,b));
}

function surface(vertices,indices,colors) {
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
  if(colors) geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function hairCap(bob) {
  const vertices=[], indices=[], colors=[];
  const columns=bob ? 96 : 64,rows=bob ? 28 : 22, crown=new Color(bob ? 0x342729 : 0x30383f);
  const temple=new Color(bob ? 0x4e3935 : 0xb4b8b4), shade=new Color();
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const theta=Math.PI*(2*i/columns-1);
    const phi=.004+rimAngle(bob?bobLine:shortLine,theta)*j/rows;
    const s=Math.sin(phi),c=Math.cos(phi),side=Math.abs(Math.sin(theta));
    const x=(bob ? 1.065 : 1.06)*s*Math.sin(theta);
    const crownLift=bob ? .045 : .095*(1-.3*x);
    const y=3.07+(bob?1.15:1.10)*c+crownLift*Math.max(0,c);
    const z=(bob ? .97 : .94)*s*Math.cos(theta)-.035;
    vertices.push(x,y,z);
    const blend=bob ? .27+.15*side : MathUtils.smoothstep(side,.55,.96)*MathUtils.smoothstep(phi,.68,1.54);
    const grain=bob ? .075*Math.cos(25*(theta-.45*Math.sin(phi)) + .6*Math.cos(7*theta))
      : .050*Math.sin(theta*69+phi*3.7);
    shade.copy(crown).lerp(temple,MathUtils.clamp(blend+grain,0,1));
    colors.push(shade.r,shade.g,shade.b);
    if(j<rows&&i<columns){const a=j*(columns+1)+i,b=a+columns+1;indices.push(a,b,a+1,a+1,b,b+1);}
  }
  return new Mesh(surface(vertices,indices,colors),new MeshStandardMaterial({vertexColors:true,roughness:bob ? .63 : .8,side:DoubleSide}));
}

// 扁平的髮束沿頭型收尖；側面與俯視仍有髮量，分線也不會跟著鏡頭翻轉。
function lock(points,width,depth,material,bob) {
  const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
  const vertices=[],indices=[],steps=18, sides=8;
  const center=new Vector3(),dir=new Vector3(),normal=new Vector3(),across=new Vector3(),v=new Vector3();
  for(let j=0;j<=steps;j++){
    const t=j/steps;
    curve.getPoint(t,center);curve.getTangent(t,dir);
    // 髮束順著頭皮貼合，側面觀察時髮根、髮尾都收回底層髮型。
    const rx=bob ? 1.065 : 1.06, rz=bob ? .97 : .94;
    const ry=(bob ? 1.15 : 1.10)+(center.y>3.07 ? (bob ? .045 : .095*(1-.3*center.x)) : 0);
    normal.set(center.x/rx,(center.y-3.07)/ry,(center.z+.035)/rz).normalize();
    const contact=.994+.012*Math.sin(t*Math.PI);
    center.set(normal.x*rx*contact,3.07+normal.y*ry*contact,normal.z*rz*contact-.035);
    normal.set(center.x,(center.y-3.07)*.85,center.z+.035).normalize();
    across.crossVectors(dir,normal).normalize();
    normal.crossVectors(across,dir).normalize();
    const taper=.025+.975*Math.pow(Math.sin(t*Math.PI),.63);
    for(let i=0;i<=sides;i++){
      const a=i/sides*Math.PI*2;
      v.copy(center).addScaledVector(across,Math.cos(a)*width*taper).addScaledVector(normal,Math.sin(a)*depth*taper);
      vertices.push(v.x,v.y,v.z);
      if(j<steps&&i<sides){const n=j*(sides+1)+i,m=n+sides+1;indices.push(n,n+1,m,n+1,m+1,m);}
    }
  }
  return new Mesh(surface(vertices,indices),material);
}

export function addPrincipalHair(head,elementary) {
  head.add(hairCap(elementary));
  const finishes=new Map();
  function sweep(points,w,d,tint) {
    if(!finishes.has(tint)) finishes.set(tint,new MeshStandardMaterial({color:tint,roughness:.68,side:DoubleSide}));
    head.add(lock(points,w,d,finishes.get(tint),elementary));
  }

  if(elementary) {
    // 陳思玎校長：從畫面左側分線，瀏海順著右眉外側往耳後收；另一側保留及下顎的短鮑伯。
    sweep([[-.44,4.14,.22],[-.31,4.05,.55],[-.02,3.84,.80],[.38,3.64,.85],[.70,3.46,.70]],.15,.024,0x423230);
    sweep([[-.42,4.18,.14],[-.1,4.12,.49],[.36,3.93,.71],[.72,3.65,.68],[.94,3.34,.48]],.14,.029,0x493733);
    sweep([[-.45,4.15,.21],[-.67,3.97,.46],[-.90,3.62,.59],[-1.04,3.12,.39],[-.88,2.44,.26]],.125,.032,0x42322f);
    sweep([[-.27,4.16,.26],[.05,4.05,.57],[.48,3.80,.77],[.82,3.54,.62]],.046,.023,0x634c43);
    sweep([[-.45,4.16,.20],[-.49,4.11,.32],[-.52,4.02,.48]],.017,.010,0x765b50);
    for (const [shift,tint] of [[-.085,0x53413a],[.070,0x60493f],[.135,0x493833]]) {
      sweep([[-.46,4.15,.18],[-.22+shift,4.05,.56],[.15+shift,3.87,.77],[.55+shift,3.63,.75],[.89,3.41,.56]],
        .013,.009,tint);
    }
  } else {
    // 陳智源校長：前額留高，頭頂往後梳起，從炭灰髮根逐漸過渡到兩側銀灰鬢髮。
    sweep([[.26,3.91,.58],[.20,4.13,.50],[-.12,4.29,.31],[-.51,4.19,.04],[-.80,3.91,-.19]],.18,.051,0x3b444d);
    sweep([[.15,3.84,.67],[-.08,4.08,.60],[-.37,4.23,.37],[-.70,4.09,.12],[-.89,3.88,-.14]],.145,.045,0x384049);
    sweep([[.35,3.91,.54],[.50,4.11,.43],[.69,4.10,.19],[.86,3.94,-.17]],.125,.036,0x454d55);
    sweep([[-.12,3.87,.67],[-.38,4.02,.59],[-.63,4.06,.40],[-.85,3.86,.17]],.07,.04,0x616970);
    sweep([[.18,4.10,.51],[-.10,4.25,.38],[-.41,4.24,.18],[-.61,4.13,.02]],.034,.02,0x727a80);
    for(const side of [-1,1]) {
      for(let i=0;i<4;i++) {
        const z=.38-i*.145;
        sweep([[side*.87,3.74,z],[side*.98,3.54,z+.01],[side*1.024,3.33,z-.04],[side*1.01,3.16,z-.12]],
          .025,.02,i%2?0x96a0a3:0xb9bdb9);
      }
    }
  }
}
