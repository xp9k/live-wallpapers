#version 300 es
// One tile of foam, a channel at a time, see foam.cjs.
precision highp float;
out vec4 colour;
uniform int channel;
uniform float size;
uvec3 mixer(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
vec3 random(vec2 c,float n,float seed){return vec3(mixer(uvec3(ivec3(ivec2(mod(c,n)),int(seed)))))/4294967295.;}
float noise(vec2 p,float n,float seed){
  p*=n;
  vec2 i=floor(p),f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(random(i,n,seed).x,random(i+vec2(1.,0.),n,seed).x,f.x),mix(random(i+vec2(0.,1.),n,seed).x,random(i+1.,n,seed).x,f.x),f.y)-.5;
}
vec2 swirl(vec2 p,float n,float seed){
  const float e=.002;
  return vec2(noise(p+vec2(0.,e),n,seed)-noise(p-vec2(0.,e),n,seed),noise(p-vec2(e,0.),n,seed)-noise(p+vec2(e,0.),n,seed))/(2.*e*n);
}
// Bubbles of mixed sizes. x: depth into a bubble from its wall, in cells; the walls are curved and
// their corners filled, as surface tension makes them. y: distance to its middle, z: its number.
vec3 cells(vec2 p,float n,float seed,float mixed,float round_){
  p*=n;
  vec2 i=floor(p),f=fract(p);
  float first=9.,id=0.,middle=0.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec3 h=random(i+vec2(x,y),n,seed);
    float d=length(vec2(x,y)+h.xy-f),w=d-mixed*h.z*h.z;
    if(w<first){first=w;id=h.z;middle=d;}
  }
  float sum=0.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec3 h=random(i+vec2(x,y),n,seed);
    if(h.z!=id)sum+=exp(-(length(vec2(x,y)+h.xy-f)-mixed*h.z*h.z-first)/round_);
  }
  return vec3(max(0.,-.5*round_*log(sum+1e-9)),middle,id);
}
void main(){
  vec2 st=gl_FragCoord.xy/size;
  vec2 p=st+.034*swirl(st,3.,11.)+.016*swirl(st,7.,12.);
  float v;
  if(channel==0){
    // Holes open in a raft of bubbles and grow until only the walls between them are left. Small
    // cells burst first, the walls between the large ones stay the longest and tear at last.
    vec2 q=p+.006*swirl(p,19.,13.);
    float wear=noise(q,4.,21.)+.6*noise(q,9.,22.)+.5*noise(q,21.,23.)+.35*noise(q,47.,24.);
    vec3 a=cells(q,10.,1.,.55,.16),b=cells(q+.37,27.,2.,.5,.13),c=cells(q+.11,66.,3.,.4,.1),d=cells(q,170.,4.,.3,.08);
    float large=1.-.95*pow(min(1.,a.x*1.7),.5)+.42*wear;
    float middle=.80-.75*pow(min(1.,b.x*1.8),.55)+.5*wear+.2*(b.z-.5);
    float small=.56-.5*pow(min(1.,c.x*1.9),.6)+.5*wear+.25*(c.z-.5);
    v=max(large,max(middle,small));
    // A ragged edge of single bubbles, and pores in what is left.
    v+=.10*(d.z-.5)-.12*smoothstep(.05,.3,d.x);
  }else if(channel==1){
    // Domes of bubbles, few large ones among many small ones.
    vec3 a=cells(st+.004*swirl(st,30.,51.),150.,4.,.5,.06),b=cells(st,72.,5.,.55,.06);
    v=.55*sqrt(min(1.,a.x*2.6))+.45*pow(min(1.,b.x*2.4),.6)*step(.45,b.z)+.25*noise(st,40.,52.);
  }else{
    // Billows of water beaten to foam.
    float share=.5;
    vec2 w=st+.012*swirl(st,6.,31.);
    v=0.;
    for(int k=0;k<5;k++){
      float n=floor(8.*pow(2.07,float(k)));
      vec3 c=cells(w,n,40.+float(k),.5,.12);
      v+=share*sqrt(min(1.,c.x*2.2));
      share*=.62;
      w+=.004*swirl(w,n,60.+float(k));
    }
  }
  uint bits=uint(clamp(v*.35+.3,0.,1.)*65535.);
  colour=vec4(float(bits>>8u)/255.,float(bits&255u)/255.,0.,1.);
}
