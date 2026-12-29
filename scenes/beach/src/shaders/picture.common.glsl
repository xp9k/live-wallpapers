precision highp float;
precision highp int;
precision highp sampler2D;
// Pixels of the reference photo are the measure of the picture: 2720 x 1530, horizon at 521, a
// focal length of 1836. The eye is 3.6 m above the sea. q: metres to the right and out to sea.
uniform vec4 crop;           // the part of the reference on the screen: left, top, width, height
uniform vec2 canvas;         // size of the screen in pixels
uniform float clock,bright;  // time, brightness from the settings
uniform vec3 toLamp,toSun,toMoon;             // unit vectors, Y up, the sea towards -Z
uniform vec3 lamp,lampAloft,sky,low,starlight; // radiance of a white sheet: lamp here and at the clouds, whole and low sky
uniform vec4 cloudCover;                      // from which number of the map on there is a cloud, how tall it is, share of the ice clouds, their thickness
uniform vec3 moonLit;                         // unit vector from the moon to the sun
uniform vec2 disc;                            // power of the sun, how clear the moon is
uniform float dark;                           // how much the eye has given up colours, 0..1
uniform vec3 deckLight;                       // radiance below a thin deck of grey clouds
uniform sampler2D airMap,noiseMap,cloudMap,veilMap;
uniform sampler2D domeMap; // radiance before the discs and stars, transmission in alpha
uniform vec4 domePlace;   // left, width, height and texel size in the plane z=-1
vec2 domeUV(vec3 d){return (d.xy/max(.01,-d.z)-vec2(domePlace.x,0.))/domePlace.yz;}
// Mean transmission over the disc, with a fade to the offscreen estimate.
float discThrough(vec3 ray,float outside){
  vec2 uv=domeUV(ray);
  float inside=smoothstep(.0,.06,min(min(uv.x,1.-uv.x),1.-uv.y));
  float beam=textureLod(domeMap,uv,max(0.,log2(.009/domePlace.w))).a;
  return mix(outside,beam,inside*smoothstep(-.02,.0,ray.y));
}
const float PI=3.14159265;
out vec4 colour;

vec2 framePlace(){return (crop.xy+vec2(gl_FragCoord.x/canvas.x,1.-gl_FragCoord.y/canvas.y)*crop.zw)*vec2(2720.,1530.);}
// Size of a screen pixel in pixels of the photo.
float grainOf(){return crop.z*2720./canvas.x;}
vec3 look(vec2 px){return normalize(vec3((px.x-1360.)/1836.,(521.-px.y)/1836.,-1.));}

float noise(vec2 q){
  vec2 f=fract(q);
  return textureLod(noiseMap,(floor(q)+f*f*(3.-2.*f)+.5)/256.,0.).r;
}
float haze(float x){const float g=.78;return 3./(8.*PI)*(1.-g*g)*(1.+x*x)/((2.+g*g)*pow(1.+g*g-2.*g*x,1.5));}
vec3 airRow(vec3 d,vec3 to,float part){
  float up=sqrt(asin(clamp(d.y,0.,1.))/(.5*PI));
  float turn=acos(clamp(dot(normalize(d.xz),normalize(to.xz)),-1.,1.))/PI;
  return texture(airMap,vec2((turn*float(AIR_W-1)+.5)/float(AIR_W),(up*float(AIR_H-1)+.5+part*float(AIR_H))/float(3*AIR_H))).rgb;
}
// Radiance of the clear sky.
vec3 airAt(vec3 d){
  d.y=max(d.y,0.);
  vec3 c=airRow(d,toSun,0.)+airRow(d,toSun,1.)*haze(dot(d,toSun))+starlight*(.55+.9*exp(-6.*d.y));
  if(disc.y>0.)c+=airRow(d,toMoon,2.);
  return c;
}
// Share of the lamp that the clouds before it let through.
float veil(){return texelFetch(veilMap,ivec2(0),0).r;}
// Glare of the lamp in the eye and in the lens.
vec3 glare(vec3 d){
  float a=acos(clamp(dot(d,toLamp),-1.,1.));
  vec3 c=lamp*(.40*exp(-a/.010)+.075*exp(-a/.034)+.014*exp(-a/.13));
  return c*veil()*(disc.x>0.?1.:2.6);
}

// AgX by Troy Sobotka, the polynomial fit by Benjamin Wrensch, as in develop.frag.
vec3 film(vec3 c){
  c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*c;
  c=clamp((log2(max(c,1e-7))+12.47393)/16.5,0.,1.);
  vec3 a=c*c,b=a*a;
  c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  c=pow(max(c,0.),vec3(1.24));
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.3);
  c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return clamp(c,0.,1.);
}
vec3 develop(vec3 c){
  vec2 off=(gl_FragCoord.xy/canvas-.5)*vec2(1.,.75);
  c=mix(c,dot(c,vec3(.2126,.7152,.0722))*vec3(.74,.95,1.30),.6*dark);
  return film(c*bright*1.55/(1.+.5*dot(off,off)));
}
// Hides the steps between the levels of the screen.
vec3 dither(){return vec3((fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.);}
