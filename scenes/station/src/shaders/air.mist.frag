in vec2 at;
flat in vec4 body;
flat in float cover;
out vec4 colour;
float chance(vec2 p){return fract(sin(dot(p,vec2(12.989,78.233)))*43758.545);}
float field(vec2 p){
  vec2 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  return mix(mix(chance(i),chance(i+vec2(1.,0.)),f.x),mix(chance(i+vec2(0.,1.)),chance(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  float u=at.x/body.x,h=body.y,seed=body.z,end=1.-u*u;
  // Thin to both ends, with a few soft humps on its back; the middle line rises and falls a little.
  float y=at.y+h*1.1*(field(vec2(u*1.7+seed,3.))-.5);
  float swell=field(vec2(u*2.6+seed,9.))*.65+field(vec2(u*7.+seed,17.))*.35;
  float thick=h*pow(max(end,0.),1.3)*(y<0.?.65+.8*swell:.45+.55*swell);
  // Hairs of the brush: long along the stroke, thin across it. To the ends the stroke runs dry.
  float hair=field(vec2(at.x*.04+seed,at.y*.42+seed))*.68+field(vec2(at.x*.12+seed*3.,at.y*1.1))*.32-.5;
  float inside=thick-abs(y)+hair*h*mix(.6,1.3,u*u)-h*.8*smoothstep(.6,1.,abs(u));
  // A feathered edge: water in the air has no rim.
  float e=max(1./pixels,min(1.3,h*.16));
  float outer=smoothstep(-e,e,inside),inner=smoothstep(-e*1.6,e*1.6,inside-h*.32-hair*h*.7),heart=smoothstep(-e*2.,e*2.,inside-h*.7-hair*h);
  float a=(outer*.24+inner*.2+heart*.16)*cover*smoothstep(0.,.5,end);
  if(a<.004)discard;
  // It gathers the light of the whole sky: always paler than the trees, warm when the sun is low.
  vec3 c=relight(vec3(.93,.93,.9),1.,.8,body.w)*mix(vec3(1.62,1.5,1.32),vec3(1.),phase.w);
  colour=vec4(toScreen(c),1.)*a;
}
