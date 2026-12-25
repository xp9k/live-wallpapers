varying vec2 st;
uniform sampler2D frame,beams,depthMap;
uniform vec2 pixel,sun;
uniform vec2 viewSpan;
uniform vec4 cycle;
uniform vec3 sunTint;
uniform float direct;
float luma(vec3 x){return dot(x,vec3(.21,.72,.07));}
// The rays are smooth and computed at half size. Samples that belong to another
// object are left out, so that corals and fish keep sharp edges.
float rays(float nearness){
  ivec2 size=textureSize(beams,0);
  vec2 at=st*vec2(size)-.5,f=fract(at);
  vec2 sum=vec2(0);
  for(int i=0;i<4;i++){
    ivec2 corner=ivec2(i&1,i>>1);
    vec2 beam=texelFetch(beams,clamp(ivec2(floor(at))+corner,ivec2(0),size-1),0).rg;
    vec2 w=mix(1.-f,f,vec2(corner));
    sum+=vec2(beam.r,1.)*((w.x*w.y+.01)*exp(-40.*abs(beam.g-nearness))+1.e-5);
  }
  return 5.*sum.x/sum.y;
}
void main(){
  vec3 c=texture2D(frame,st).rgb;
  vec3 a=texture2D(frame,st+vec2(pixel.x,0)).rgb,b=texture2D(frame,st-vec2(pixel.x,0)).rgb;
  vec3 d=texture2D(frame,st+vec2(0,pixel.y)).rgb,e=texture2D(frame,st-vec2(0,pixel.y)).rgb;
  vec2 edge=vec2(luma(a-b),luma(d-e));
  float contrast=length(edge);
  if(contrast>.15){
    vec2 tangent=pixel*vec2(-edge.y,edge.x)/contrast*.68;
    c=mix(c,.5*(texture2D(frame,st+tangent).rgb+texture2D(frame,st-tangent).rgb),.42);
  }
  vec2 dir=(st-sun)*viewSpan;
  float r=length(dir);
  float depth=4./(40.-texture2D(depthMap,st).r*39.9);
  float beam=rays(min(1.,1./depth));
  // Integrate light in linear colour. Attenuation increases with the
  // optical path at low sun, while an exposed surface stays luminous.
  float day=cycle.x, gold=cycle.y, twilight=cycle.z, moon=cycle.w;
  float upper=smoothstep(.51,.91,st.y);
  float path=smoothstep(.5,11.,depth);
  float pool=exp(-abs(dir.x)*2.65)*min(1.,day+gold+twilight+moon);
  float sky=pool*(.21+.79*upper);
  vec3 transmittance=exp(-vec3(.86,.34,.18)*path*(1.-day));
  vec3 daylight=c*(.96+.12*sky)*transmittance;
  daylight*=mix(vec3(1.),vec3(1.34,.83,.66),gold);
  vec3 dusk=c*vec3(.32,.23,.29)+vec3(.03,.006,.02)*path;
  dusk+=c*sunTint*sky*(.52+gold*.49);
  vec3 blueHour=c*vec3(.12,.17,.35)+vec3(.014,.007,.032)*path;
  blueHour+=sunTint*sky*(.064+.19*upper)*min(1.,luma(c)*3.);
  vec3 night=mix(vec3(luma(c)),c,.39)*vec3(.026,.079,.17);
  night*=.49+.34*moon+moon*pool*(.24+.65*upper);
  night+=vec3(.0005,.002,.006)*path;
  vec3 lowLight=mix(night,blueHour,twilight);
  lowLight=mix(lowLight,dusk,gold);
  c=mix(lowLight,daylight,day);
  c+=beam*(sunTint*mix(vec3(.105,.205,.226),vec3(.21,.155,.095),gold)*direct
       +vec3(.002,.008,.019)*moon);
  c+=sunTint*(gold*.19+twilight*.067)*sky*sky*(.45+.55*path);
  if(r<.46){
    vec3 glow=vec3(0);
    for(int i=0;i<10;i++){
      float k=float(i);
      vec2 delta=vec2(cos(2.4*k),sin(2.4*k))*(1.+k*k*.42)*pixel;
      glow+=max(vec3(0),texture2D(frame,st+delta).rgb-.82);
    }
    c+=glow*.028*(direct+.07*moon)*(1.-smoothstep(.17,.46,r));
  }
  c*=vec3(1.015,1.008,1.);
  c=min(c,.88+(.12*(1.-exp(-max(c-.88,0.)*8.33))));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}
