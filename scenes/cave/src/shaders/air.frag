#include <beam>
// Haze in the beam and near the hole, in half size. Every frame looks at other depths and is
// mixed with the frames before.
uniform highp sampler2D past;
uniform float keep;
uniform float turn;
uniform float haze;
uniform float shaft;           // how much thicker the haze is in the beam
uniform float hours;          // time in seconds, for the drifting haze
uniform vec3 skyHole,hole;
uniform vec2 holeRadius;
const int STEPS=AIR_STEPS;
float puff(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 h=fract(sin(vec4(0.,157.,113.,270.)+dot(i,vec3(1.,157.,113.)))*43758.5453);
  vec4 g=fract(sin(vec4(1.,158.,114.,271.)+dot(i,vec3(1.,157.,113.)))*43758.5453);
  vec4 x=mix(h,g,f.x);
  return mix(mix(x.x,x.y,f.y),mix(x.z,x.w,f.y),f.z);
}
void main(){
  float d=texture2D(depthMap,st).r;
  vec3 end=worldAt(st,min(d,.9999)),way=end-eye;
  float far=min(length(way),14.);
  way=normalize(way);
  float start=fract(dice(gl_FragCoord.xy)+turn);
  vec3 sum=vec3(0.);
  if(bodyLight.g>1e-5){
    // Only the part of the look inside the box of the beam.
    vec3 o=(bodyMatrix*vec4(eye,1.)).xyz-vec3(.5,.5,0.),w=(bodyMatrix*vec4(way,0.)).xyz;
    vec2 a=(-.5-o.xy)/w.xy,b=(.5-o.xy)/w.xy,lo=min(a,b),hi=max(a,b);
    float from=max(max(lo.x,lo.y),.2),to=min(min(hi.x,hi.y),far);
    if(to>from){
      float dt=(to-from)/float(STEPS),lit=0.;
      for(int i=0;i<STEPS;i++){
        vec3 at=eye+way*(from+(float(i)+start)*dt);
        if(at.y>hole.y+.6)continue;
        float s=beamThere(at);
        if(s>0.)lit+=s*(.72+.34*puff(at*vec3(1.7,1.1,1.7)+hours*vec3(.05,.035,.03))+.22*puff(at*4.3-hours*vec3(.04,-.05,.06)));
      }
      // Small drops scatter mostly forwards; a part goes everywhere.
      float c=dot(way,body);
      float phase=.0796*(.35+.65*(1.-.49)/pow(1.49-1.4*c,1.5));
      sum+=bodyLight*lit*dt*phase*haze*shaft;
    }
  }
  // The sky lights the air under the hole.
  float dt=far/4.;
  for(int i=0;i<4;i++){
    vec3 to=hole-(eye+way*(float(i)+start)*dt);
    float r2=dot(to,to)+.6;
    sum+=skyHole*max(to.y,0.)/(r2*sqrt(r2))*holeRadius.x*holeRadius.y*3.1416*.0796*haze*.6*dt;
  }
  gl_FragColor=vec4(mix(sum,texture2D(past,st).rgb,keep),1.);
}
