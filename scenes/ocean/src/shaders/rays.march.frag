// How much the beam between the eye and the first thing behind a pixel differs from its mean.
varying vec2 st;
uniform sampler2D depthMap;
uniform mat4 unproject;
uniform vec3 eyeAt;
uniform int steps;
uniform float fine,strength;
void main(){
  vec4 q=unproject*vec4(vec3(st,textureLod(depthMap,st,0.).r)*2.-1.,1.);
  vec3 v=q.xyz/q.w-eyeAt;
  float s=length(v);
  vec3 dir=v/s;
  if(dir.y>.001)s=min(s,(seaLevel-eyeAt.y)/dir.y);
  // Sixteen neighbours look at sixteen different places: rays.calm.frag takes their mean.
  ivec2 at=ivec2(gl_FragCoord.xy)&3;
  int x=at.x^at.y;
  float shift=(float((x&1)<<3|(at.y&1)<<2|(x&2)|(at.y&2)>>1)+.5)/16.;
  // Every step stands for the same share of the light that arrives.
  vec3 k=max(waterLoss-waterFall*dir.y,vec3(.006));
  float mean=max(k.g,.05),far=min(s,30.),whole=1.-exp(-mean*far);
  vec2 slope=toLight.xz/toLight.y;
  vec3 sum=vec3(0.);
  for(int i=0;i<steps;i++){
    float t=-log(1.-whole*(float(i)+shift)/float(steps))/mean;
    vec3 p=eyeAt+dir*t;
    float depth=max(0.,seaLevel-p.y);
    float beam=causticSoft(p);
    // Long waves gather the beam in broad bundles.
    if(fine>.5){
      vec2 foot=(p.xz+slope*depth)*.31;
      beam*=.45+.55*causticSoft(vec3(foot-slope*2.5,seaLevel-2.5).xzy);
    }
    // Under the surface itself the beam has not been gathered yet.
    beam=mix(1.,beam,smoothstep(0.,1.6,depth));
    // A shaft right before the lens would only be a pale veil over the reef.
    sum+=(beam*shadeSoft(p)-1.)*exp(-(k-mean)*t)*mix(.12,1.,smoothstep(1.,7.,t));
  }
  vec3 more=glowLamp*lampLobe(dir)*sum*whole/(mean*float(steps));
  gl_FragColor=vec4(more*strength*2.2,s);
}
