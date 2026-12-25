// Bubbles leave a hollow of the reef one after another and climb in small spirals.
attribute vec4 vent,seed;
uniform float rounds,lines;
varying vec2 disc;
varying vec3 at;
varying float shown;
void main(){
  float whole=628.31853/rounds,age=mod(pulse.y+vent.w*whole,whole)-seed.x;
  float radius=mix(.008,.026,seed.y),speed=mix(.2,.31,seed.y)+.03*seed.z,way=speed*max(age,0.);
  vec3 p=vent.xyz;
  p.y+=way;
  float a=6.2832*seed.w,wide=min(1.,way*1.6)*(.012+.02*seed.z);
  p.xz+=wide*vec2(cos(5.3*age+a),sin(5.3*age+a))+.05*way*(vec2(seed.z,fract(seed.w*7.7))-.5);
  p+=surge(p)*min(1.,way);
  // Larger ones are flat caps that wobble.
  float flat_=mix(1.,.68,smoothstep(.01,.026,radius))+.08*sin(11.7*age+a)*seed.y;
  // Not smaller than a pixel, but paler then.
  vec4 q=viewMatrix*vec4(p,1.);
  float least=-.75*1.046*q.z/lines,pale=min(1.,radius/least);
  radius=max(radius,least);
  shown=pale*pale*step(0.,age)*smoothstep(0.,.06,way)*step(p.y,seaLevel-.05);
  disc=position.xy;
  float tilt=.35*cos(5.3*age+a);
  vec2 c=position.xy*vec2(1.08,flat_);
  q.xy+=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*c*radius*step(.001,shown);
  at=p;
  gl_Position=projectionMatrix*q;
}
