import {Vector as V,clamp} from './picture-vector.js'

// How the fish swim: shoals, clearance of the reef, turns of the body. amount: how many, 1 as usual.
export function shoals(rand,obstacles,amount=1){
  const fish=[],groups=[],shadows=[]
  const at=new V(),offset=new V(),align=new V(),avoid=new V(),center=new V()
  // The pair of butterflyfish stays a pair. Larger shoals take more room.
  const wide=Math.max(1,Math.sqrt(amount))
  function group(s,usual,u,v,d,width,height,dir){
    const n=usual===1?Math.ceil(Math.min(1,amount)):Math.round(usual*amount)
    width*=wide;height*=wide
    // poses: a matrix for every fish by columns. swim: beat, strength, hue.
    const batch={species:s,count:n,far:d>8,poses:new Float32Array(n*16),swim:new Float32Array(n*3)}
    groups.push(batch)
    for(let i=0;i<n;i++){
      const dx=(rand()-.5)*width,dy=(rand()-.5)*height
      const depth=d*(.87+.26*rand())
      const p=new V((u+dx-.5)*1.5,.5-v-dy-(s===2?dx*.27:0),-1).multiplyScalar(depth)
      const size=[.322,.138,.465,.154][s]*(.8+.41*rand())
      const speed=[.205,.185,.83,.246][s]*(.69+.61*rand())
      const phase=rand()*6.28
      fish.push({s,i,batch,p,size,speed,phase,dir,d,u,v,yaw:dir===1?0:Math.PI,pitch:0,beat:phase,offset:dx,
        vel:new V(dir*speed,0,0),goal:new V(),hue:.85+.3*rand(),rate:rand()*.21+.21})
    }
  }
  group(0,1,.177,.645,2.77,0,0,1)
  group(0,1,.247,.698,3.04,0,0,1)
  group(1,10,.719,.661,2.83,.285,.205,-1)
  group(1,6,.666,.532,2.02,.185,.126,1)
  group(1,8,.146,.535,3.14,.175,.124,1)
  group(3,8,.756,.405,3.1,.24,.122,1)
  group(3,9,.585,.487,6.45,.144,.086,-1)
  group(2,52,.286,.404,10.7,.365,.129,-1)
  group(2,26,.534,.43,16.3,.24,.079,1)
  // Steer on the predicted path. At very low frame rates, project any
  // remaining penetration out of the expanded crown and slide tangentially.
  const normal=new V()
  function clearance(f,resolve){
    if(f.d>10)return
    const pad=f.size*.43,lead=resolve?0:.83
    let x=f.p.x+lead*f.vel.x,y=f.p.y+lead*f.vel.y,z=f.p.z+lead*f.vel.z
    for(const o of obstacles){
      const rx=o.rx+pad,ry=o.ry+pad*.76,rz=o.rz+pad
      const dz=(z-o.z)/rz
      if(Math.abs(dz)>1.38)continue
      const dx=(x-o.x)/rx,dy=(y-o.y)/ry
      const dist=Math.sqrt(dx*dx+dy*dy+dz*dz)
      if(dist>=(resolve?1:1.38))continue
      normal.set(dx/rx,dy/ry,dz/rz)
      const length=normal.length()
      normal.normalize()
      if(resolve){
        f.p.addScaledVector(normal,(1-dist)*dist/Math.max(.0001,length))
        x=f.p.x;y=f.p.y;z=f.p.z
        f.vel.addScaledVector(normal,-Math.min(0,normal.dot(f.vel)))
      }else{
        f.goal.addScaledVector(normal,(1.38-dist)*(.71+f.goal.length()))
      }
    }
  }
  for(const f of fish)for(let pass=0;pass<4;pass++)clearance(f,true)
  function steer(f,t){
    const {p,vel,s,speed,d,u,v,phase,dir,rate}=f
    center.set(0,0,0);align.set(0,0,0);avoid.set(0,0,0)
    let count=0
    for(const g of fish){
      if(f===g)continue
      offset.subVectors(p,g.p)
      const l=offset.lengthSq()
      if(l>2.95)continue
      const space=(f.size+g.size)*.53
      if(l<space*space) avoid.addScaledVector(offset,(space/Math.sqrt(l+.00001)-1)/space)
      if(s===g.s && l<(s===2?2.84:.148)){
        center.add(g.p);align.add(g.vel);count++
      }
    }
    const a=rate*t+phase
    const travel=s===2?.418-u+.147*Math.sin(t*.254*dir+(dir<0?-.44:.55)+.13*Math.cos(a))+f.offset*.89:
      s===0?.105+.183*Math.sin(t*.185-.5)+.049*Math.sin(a):
      .109*Math.sin(a*.69)+.064*Math.sin(.82*a+1.6)+.036*dir
    const y=v+(s===2?.19*f.offset+.045*Math.sin(.52*a):.054*Math.sin(.71*a)+.028*Math.cos(a*1.12))
    const z=d*(1+(s===2?.057:s===0?.139:.186)*Math.sin(a*.59))
    at.set((u+travel-.5)*1.5,.5-y,-1).multiplyScalar(z)
    const goal=f.goal.subVectors(at,p)
    if(count){
      center.multiplyScalar(1/count).sub(p)
      align.multiplyScalar(1/count)
      goal.addScaledVector(center,s===2?.62:.35).addScaledVector(align,s===2?1.42:.38)
    }
    goal.addScaledVector(avoid,1.08)
    // Clearance above the sand and in front of the steep reef shoulders.
    goal.y+=Math.max(0,-1.29-p.y)*6
    const side=Math.abs(p.x)/-p.z
    if(d>5){
      const edge=p.x>0?.29:.48
      goal.x-=Math.sign(p.x)*Math.max(0,side-edge)*d*9
      goal.y+=Math.min(.4,Math.max(0,side-edge+.048)*d)*.65
    }else{
      goal.z+=Math.max(0,-p.z-3.68)*3
    }
    goal.y*=.54
    clearance(f,false)
    const cruise=speed*(.92+.19*Math.sin(1.37*a))
    goal.multiplyScalar(cruise/(.61*f.size+goal.length()))
  }
  function move(t,dt){
    const tall=Math.max(1,innerWidth/innerHeight*.49)
    for(const f of fish) steer(f,t)
    for(const f of fish){
      const {p,vel,batch,i,size,s}=f
      vel.lerp(f.goal,1-Math.exp(-dt*(s===2?1.35:2.08)))
      p.addScaledVector(vel,dt)
      clearance(f,true)
      const activity=vel.length()/f.speed
      f.beat+=dt*(4.2+activity*7.9+f.rate*4)*(s===0?.66:1)
      batch.swim.set([f.beat,.48+activity*.65,f.hue],i*3)
      const yaw=Math.atan2(-vel.z,vel.x)-f.yaw
      const turn=Math.atan2(Math.sin(yaw),Math.cos(yaw))
      f.yaw+=clamp(turn*dt*6,-dt*3.1,dt*3.1)
      const incline=Math.atan2(vel.y,.03+Math.hypot(vel.x,vel.z))
      f.pitch+=(clamp(incline,-.36,.36)-f.pitch)*dt*5
      pose(batch.poses,i*16,p,.09*Math.sin(f.phase+t)+.14*turn,f.yaw,f.pitch,size,size*tall)
    }
  }
  for(const f of fish)if(f.s===0)shadows.push(f.p)
  return {groups,shadows,move}
}
// Turned by roll x, then pitch z, then yaw y.
function pose(out,at,p,x,y,z,size,height){
  const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z)
  out.set([
    c*e*size,f*size,-d*e*size,0,
    (d*b-c*f*a)*height,e*a*height,(d*f*a+c*b)*height,0,
    (c*f*b+d*a)*size,-e*b*size,(c*a-d*f*b)*size,0,
    p.x,p.y,p.z,1],at)
}
