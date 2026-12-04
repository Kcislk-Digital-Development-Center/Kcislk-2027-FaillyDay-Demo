import { Vector3 } from "three";
import { insideOutline, distanceToEdge } from "./venue-tour.js?v=5";

const walkingSpeed = 2; // 校園座標單位／秒，與散步中的學生相近。

// 以屋簷輪廓建立可連通的校園步行網格。室內展區從最近的戶外入口迎賓。
export function createChairmanWalk(size, roofs, landmarks, position) {
  const step = 3, columns = Math.floor(size.width/step), rows = Math.floor(size.depth/step);
  const nodes = new Array(rows*columns);
  const outlines = roofs.map(({outline})=>({
    outline, minX:Math.min(...outline.map(p=>p[0]))-1.6, maxX:Math.max(...outline.map(p=>p[0]))+1.6,
    minZ:Math.min(...outline.map(p=>p[1]))-1.6, maxZ:Math.max(...outline.map(p=>p[1]))+1.6
  }));
  for (let z=0;z<rows;z++) for (let x=0;x<columns;x++) {
    const point = new Vector3((x-(columns-1)/2)*step,position.y,(z-(rows-1)/2)*step);
    const blocked = outlines.some(b => point.x>=b.minX && point.x<=b.maxX && point.z>=b.minZ && point.z<=b.maxZ &&
      (insideOutline(point.x,point.z,b.outline) || distanceToEdge(point.x,point.z,b.outline)<1.6));
    if (!blocked) nodes[z*columns+x]={point,neighbors:[]};
  }
  function node(x,z) { return x>=0 && x<columns && z>=0 && z<rows ? nodes[z*columns+x] : null; }
  nodes.forEach((cell,index)=>{
    const x=index%columns,z=Math.floor(index/columns);
    for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++) {
      if (!dx && !dz) continue;
      const next=node(x+dx,z+dz);
      if (next && (!dx || !dz || (node(x+dx,z) && node(x,z+dz)))) cell.neighbors.push(next);
    }
  });
  function nearest(point, cells) {
    let best=null,distance=Infinity;
    for(const cell of cells) {
      const d=(cell.point.x-point.x)**2+(cell.point.z-point.z)**2;
      if(d<distance){distance=d;best=cell;}
    }
    return best;
  }
  let current=nearest(position,nodes.filter(Boolean)), route=[], stops=[], totalDistance=0;
  function routesFrom(start,target) {
    const parents=new Map([[start,null]]), queue=[start];
    for(let i=0;i<queue.length;i++) {
      const here=queue[i];if(here===target)break;
      for(const next of here.neighbors) if(!parents.has(next)){parents.set(next,here);queue.push(next);}
    }
    return parents;
  }
  const reachable=current ? [...routesFrom(current,null).keys()] : [];
  const pick=items=>items[Math.floor(Math.random()*items.length)];
  const heading=new Vector3(0,0,1);
  let tourGoal=null, lastStop=null, visiting=false, nextVisitDistance=0;

  function pathBetween(start,end) {
    const parents=routesFrom(start,end), path=[];
    for(let n=end;n && n!==start;n=parents.get(n)) path.push(n);
    return path.reverse();
  }
  function plan(people) {
    if (!stops.length) {
      stops=[...landmarks.keys(),"campus","campus","people","people"];
      for(let i=stops.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[stops[i],stops[j]]=[stops[j],stops[i]];}
    }
    const stop=stops.pop();
    let end=pick(reachable);
    if (landmarks.has(stop)) {
      const center=landmarks.get(stop).model.position;
      const near=nearest(center,reachable), radius=Math.hypot(near.point.x-center.x,near.point.z-center.z)+6;
      end=pick(reachable.filter(({point})=>Math.hypot(point.x-center.x,point.z-center.z)<=radius));
    } else if(stop==="people") {
      const ground=people.filter(person=>!person.orcaRide && person.phase!=="carried" && Math.abs(person.root.position.y-position.y)<1.5);
      if(ground.length) end=nearest(pick(ground).root.position,reachable);
    }
    tourGoal=end;
    route=pathBetween(current,end);
    lastStop=stop;
  }

  // 順路拜年時沿既有步道靠近，之後接回原目的地。兩次繞道中間須先繼續走一段校園路線。
  function visitNearby(point, reach) {
    if(visiting || !route.length || totalDistance<nextVisitDistance) return;
    nextVisitDistance=totalDistance+2.5;
    const close=cell=>cell.point.distanceToSquared(point)<=(reach-.7)**2;
    if(route.slice(0,5).some(close)) return;
    const anchor=route[0];
    const toward=pathBetween(anchor,nearest(point,reachable));
    const stop=toward.findIndex(close);
    if(stop<0 || stop>=5) return;
    route=[anchor,...toward.slice(0,stop+1)];
    visiting=true;
  }
  function walk(delta,people,nearby=null,reach=0) {
    if(!delta || !current)return;
    if(!route.length) {
      if(visiting) {
        visiting=false;
        nextVisitDistance=totalDistance+16;
        route=pathBetween(current,tourGoal);
      }
      if(!route.length) plan(people);
    }
    if(nearby) visitNearby(nearby.root.position,reach);
    let remaining=delta*walkingSpeed;
    while(remaining>0 && route.length) {
      const next=route[0], distance=position.distanceTo(next.point);
      if(distance>.001)heading.subVectors(next.point,position).normalize();
      const stride=Math.min(remaining,distance);
      position.addScaledVector(heading,stride);remaining-=stride;totalDistance+=stride;
      if(stride>=distance) {current=route.shift();position.copy(current.point);}
    }
  }
  return {walk,heading,get distance(){return totalDistance;},get destination(){return visiting ? "people" : lastStop;}};
}
