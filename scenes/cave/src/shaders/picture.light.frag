// Mixes the light of an hour out of the parts that build/picture took from the three-dimensional cave.
uniform sampler2D sky,beam,facing,bounce,mist,plants;
uniform highp sampler2D times1,times2;
uniform vec3 skyLight,bodyLight;   // sky above the hole and the beam, exposed
uniform float angle,way;           // of the beam: from the south in radians, 0..1 of its times
uniform float haze,shaft,bounces,mists,plantBeam;
uniform float skyTop,beamTop,bounceTop,mistTop,mistSkyTop,plantsTop;
in vec2 st,at;
layout(location=0) out vec4 lit;
layout(location=1) out vec4 fogged;
layout(location=2) out vec4 leaves;
vec3 straight(vec3 c){return pow(c,vec3(2.2));}
float between(vec2 span){return span.y<=span.x?0.:smoothstep(-.0082,.0082,way-span.x)*smoothstep(-.0082,.0082,span.y-way);}
float reached(ivec2 p){
  vec3 a=texelFetch(times1,p,0).rgb*255.,b=texelFetch(times2,p,0).rgb*255.;
  vec4 low=floor(vec4(a.b,mod(a.b,16.)*16.,b.b,mod(b.b,16.)*16.)/16.);
  return max(between((a.rg*16.+low.xy)/4095.),between((b.rg*16.+low.zw)/4095.));
}
// The times of neighbours must not be mixed, only what follows from them.
float mixed(vec2 p){
  ivec2 size=textureSize(times1,0);
  vec2 f=fract(p);
  ivec2 a=ivec2(floor(p)),b=min(a+1,size-1);
  a=max(a,0);
  return mix(mix(reached(a),reached(ivec2(b.x,a.y)),f.x),mix(reached(ivec2(a.x,b.y)),reached(b),f.x),f.y);
}
// A little wider than a pixel, or edges in the sun would show steps on a large screen.
float share(){
  vec2 p=st*vec2(textureSize(times1,0))-.5;
  return .2*(mixed(p)+mixed(p+vec2(.6,.25))+mixed(p+vec2(-.25,.6))+mixed(p+vec2(-.6,-.25))+mixed(p+vec2(.25,-.6)));
}
// One picture of a sheet of columns x rows.
vec3 tile(sampler2D sheet,vec2 grid,float number){
  vec2 one=vec2(textureSize(sheet,0))/grid,p=clamp(st*one,vec2(.5),one-.5);
  return textureLod(sheet,(p/one+vec2(mod(number,grid.x),floor(number/grid.x)))/grid,0.).rgb;
}
// Very bright light is bent as in surface.js.
vec3 bend(vec3 c){
  float peak=max(c.r,max(c.g,c.b)),over=max(peak-.25,0.);
  c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.+.14*over/(over+.5)),0.);
  return c*(peak-over+.42*log(1.+over/.42))/max(peak,1e-6);
}
void main(){
  float key=clamp(way,0.,1.)*(bounces-1.),first=min(floor(key),bounces-2.);
  vec3 back=mix(straight(tile(bounce,vec2(4.,3.),first)),straight(tile(bounce,vec2(4.,3.),first+1.)),key-first)*bounceTop*bodyLight;
  vec3 soft=skyLight+back;
  float reach=bodyLight.g>1e-5?share():0.;
  float turned=(texture(facing,st).r-.5)*6.2831853;
  vec3 c=straight(texture(sky,st).rgb)*skyTop*soft+straight(texture(beam,st).rgb)*beamTop*max(cos(angle-turned),0.)*reach*bodyLight;
  key=clamp(way,0.,1.)*(mists-1.);first=min(floor(key),mists-2.);
  vec3 seen=vec3(tile(mist,vec2(8.,9.),first).r,tile(mist,vec2(8.,9.),first+1.).r,tile(mist,vec2(8.,9.),mists).r);
  seen*=seen;
  vec3 foggy=mix(seen.x,seen.y,key-first)*mistTop*shaft*haze*bodyLight;
  lit=vec4(bend(c),1.);
  fogged=vec4(foggy,1.);
  // Plants stand in the light of the wall behind them.
  vec4 leaf=vec4(straight(texture(plants,st).rgb)*plantsTop,1.);
  leaves=vec4(bend(leaf.rgb*(soft+plantBeam*reach*bodyLight)),1.);
  vec3 under=seen.z*mistSkyTop*haze*skyLight;
  lit.rgb+=under;leaves.rgb+=under;
}
