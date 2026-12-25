// A flake: where it floats, how large it looks through the lens and how much light it catches.
attribute vec4 seed;
uniform vec3 carried;
uniform float lines;
varying vec2 disc;
varying vec3 light;
varying float dense;
void main(){
  // Every third one is near the lens.
  bool close=fract(seed.w*7.31)<.34;
  vec3 room=close?vec3(2.4,1.8,1.6):vec3(9.6,5.4,9.6),low=close?vec3(-1.2,.45,-1.85):vec3(-4.8,-.1,-9.9);
  float a=6.2832*seed.w,t=pulse.y,slow=min(pulse.x,1.);
  vec3 own=slow*vec3(.05*sin(.23*t+a)+.02*sin(.71*t+9.*a),.045*sin(.19*t+5.*a),.05*sin(.27*t+3.*a));
  vec3 share=fract(seed.xyz+(carried+own)/room),p=low+share*room;
  p+=surge(p);
  vec3 rim=smoothstep(vec3(0.),vec3(.12),share)*smoothstep(vec3(1.),vec3(.88),share);
  vec4 q=viewMatrix*vec4(p,1.);
  float s=max(.05,-q.z),pixel=1.046*s/lines;
  // Many are dust, few are flakes. The lens is sharp from a metre on.
  float grain=mix(.0006,.0021,pow(fract(seed.w*13.7),4.)),blur=.0042*max(0.,1./s-1.1)*s,least=.62*pixel;
  float radius=sqrt(grain*grain+blur*blur+least*least);
  // Never as crisp as a star.
  radius*=1.25;
  dense=grain*grain/(radius*radius)*rim.x*rim.y*rim.z*smoothstep(.22,.4,s)*step(bed(p.xz).x,p.y);
  // Oblong flakes tumble.
  float turn=a*3.+slow*sin(.37*t+a),long_=mix(1.,.45,fract(seed.w*31.1)*step(blur,grain));
  vec2 c=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*(position.xy*vec2(1.,long_));
  disc=position.xy;
  vec3 dir=normalize(p-cameraPosition);
  // They shine most before the light, like dust in a beam.
  float focus=min(causticSoft(p),1.7);
  vec3 beam=lampTint*lampFall(p.y)*focus*focus*shadeSoft(p)*(.4+.8*lampLobe(dir));
  light=(.26*beam+.5*skyTint*skyFall(p.y))*exp(-waterLoss*s)*vec3(.8,1.,.98)*(1.-.55*phase.w);
  q.xy+=c*radius;
  gl_Position=projectionMatrix*q;
}
