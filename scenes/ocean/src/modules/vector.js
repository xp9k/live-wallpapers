// The few vector operations of the fish. The 2.5D version runs without three.js.
export class Vector{
  constructor(x=0,y=0,z=0){this.set(x,y,z)}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
  copy(a){return this.set(a.x,a.y,a.z)}
  add(a){return this.addScaledVector(a,1)}
  sub(a){return this.addScaledVector(a,-1)}
  subVectors(a,b){return this.set(a.x-b.x,a.y-b.y,a.z-b.z)}
  addScaledVector(a,s){return this.set(this.x+a.x*s,this.y+a.y*s,this.z+a.z*s)}
  multiplyScalar(s){return this.set(this.x*s,this.y*s,this.z*s)}
  dot(a){return this.x*a.x+this.y*a.y+this.z*a.z}
  lengthSq(){return this.dot(this)}
  length(){return Math.sqrt(this.lengthSq())}
  normalize(){return this.multiplyScalar(1/(this.length()||1))}
  lerp(a,s){return this.set(this.x+(a.x-this.x)*s,this.y+(a.y-this.y)*s,this.z+(a.z-this.z)*s)}
}
export const clamp=(x,low,high)=>Math.max(low,Math.min(high,x))
export const smoothstep=(x,a,b)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}
