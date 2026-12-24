// The surface of the plaster wall: two mapped parts, the rest continues them by reflection.
uniform sampler2D leftRelief,leftColour,rightRelief,rightColour,grain;
uniform vec4 leftPart,rightPart;
uniform vec3 door;
uniform float ceiling;
struct Plaster{vec3 colour;vec2 slope;float height,open,side;};

vec2 fold(vec2 u){return abs(mod(u+1.,2.)-1.);}
Plaster part(sampler2D relief,sampler2D colours,vec4 frame,vec2 p,vec2 dx,vec2 dy,float side){
  vec2 u=(p-frame.xy)/frame.zw,turn=1.-2.*step(1.,mod(u,2.)),at=fold(u);
  vec4 r=textureGrad(relief,at,dx/frame.zw,dy/frame.zw);
  vec2 n=(r.xy*2.008-1.008)*turn;
  return Plaster(textureGrad(colours,at,dx/frame.zw,dy/frame.zw).rgb*ceiling,n/sqrt(max(.04,1.-dot(n,n))),r.z*25.5-20.,r.w,side);
}
Plaster plaster(vec2 p){
  vec2 dx=dFdx(p),dy=dFdy(p);
  float side=smoothstep(2.45,2.95,p.x);
  Plaster s,r;
  if(side<1.)s=part(leftRelief,leftColour,leftPart,p,dx,dy,side);
  if(side>0.){
    r=part(rightRelief,rightColour,rightPart,p,dx,dy,side);
    if(side==1.)s=r;
    else s=Plaster(mix(s.colour,r.colour,side),mix(s.slope,r.slope,side),mix(s.height,r.height,side),mix(s.open,r.open,side),side);
  }
  return s;
}
// Share of the light of the room that reaches a facet of the relief: the left part
// is lit by the door behind the viewer.
float reached(Plaster s,vec3 n){
  return s.open*mix(clamp(dot(n,door)/door.z,0.,1.9),1.,.15+.85*s.side);
}
// Fine relief that repeats: x and y of the skin, z and w of the coarse earth. Two turned layers hide the period.
vec4 grit(vec2 p){
  const mat2 turn=mat2(.788,.616,-.616,.788);
  vec4 a=texture2D(grain,p*2.2222)*2.-1.,b=texture2D(grain,turn*p*3.61+.37)*2.-1.;
  return a+vec4(b.xy*turn,b.zw*turn)*.6;
}
