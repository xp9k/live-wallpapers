varying vec3 way;
uniform sampler2D noise;
uniform vec4 phase;
uniform float time;
// Thickness of the clouds above a point of the layer. Two sheets drift with different
// speed, so that the clouds slowly change their shape.
float cloud(vec2 p){
  vec2 drift=vec2(.0008,.00029)*(time+21805.);
  float shape=texture2D(noise,p*.37+drift).r;
  float billow=texture2D(noise,p*.94+drift*2.1+vec2(.31,.17)).g;
  return shape*.68+billow*.32;
}
float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 stars(vec3 dir){
  vec2 p=vec2(atan(dir.x,-dir.z)*cos(asin(dir.y)),asin(dir.y))*60.,cell=floor(p);
  float luck=grain(cell);
  vec2 at=cell+.25+.5*vec2(grain(cell+7.),grain(cell+19.));
  float size=length(p-at)/.04;
  return mix(vec3(1.,.86,.7),vec3(.75,.87,1.),grain(cell+31.))*pow(luck,7.)*exp(-size*size);
}
void main(){
  vec3 dir=normalize(way);
  float y=max(dir.y,0.),moon=phase.w;
  vec3 air=heaven(y),color=air+glow(dir);
  // A layer of clouds in perspective, flat at the horizon and open overhead.
  vec2 p=dir.xz/(y+.3);
  vec2 sunward=toLamp.xz/(max(toLamp.y,0.)+.3)-p;
  float thick=cloud(p),behind=cloud(p+.13*normalize(sunward));
  float cover=smoothstep(.42,.66,thick)*smoothstep(-.03,.05,y)*(.75+.22*smoothstep(0.,.1,y))*(1.-.4*moon);
  // Vapour turned to the sun shines, its own shadow stays in the light of sky and horizon.
  float lit=exp(-4.5*max(0.,behind-.38))*(1.15-.5*smoothstep(.55,.9,thick));
  color=mix(color,mix(dome,airLow,.45)*(.76-.34*moon)+lampLight*.13*lit,cover);
  if(moon>.001)color+=stars(dir)*moon*.6*(1.-cover)*smoothstep(.02,.2,y);
  float beside=1.-dot(dir,toLamp);
  color+=lampLight*(1.-cover*.9)*mix(1.3,3.2,moon)*(1.-smoothstep(.000005,.000026,beside));
  gl_FragColor=vec4(color,1.);
}
