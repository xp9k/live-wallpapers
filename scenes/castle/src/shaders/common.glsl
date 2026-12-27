// Known to every shader. All light is counted straight (linear); only toScreen() makes a colour of the screen.
uniform vec4 cut;        // the part of the painting on the screen: left, top, width, height in shares
uniform float pixels;    // pixels of the screen for one point of the painting
uniform vec4 breeze;     // strength of the wind, time in seconds within the period, 0, 0
uniform vec4 phase;      // day, golden hour, twilight, night, each 0..1
uniform vec3 toLamp;     // unit vector to the sun or to the moon, metres of layout.js
uniform vec3 lampTone;   // its light now, 0 while the lamp changes from the one to the other
uniform vec3 domeTone;   // light of the open sky from above
uniform vec3 snowTone;   // light that comes back from the snow of the ground
uniform vec3 sideTone;   // glow of the sky where the sun has set or will rise
uniform vec3 toSide;     // level unit vector to that place
uniform vec3 hazeTone;   // colour of the far air, or of the falling snow
uniform float haze;      // how thick it is, for one kilometre: .2 on a clear day, 17 in the severe storm
uniform float warm;      // 0..1, are the lamps and windows lit
uniform float storm;     // 0..1, how thick the snow falls
uniform float bright;    // brightness from the settings
const vec2 size=vec2(1280.,720.);

vec3 toLinear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
// Straight light -> the screen, as a neutral film does it: a short toe, straight middle tones, and
// from .45 on a long shoulder, so that sunlit snow and lamps keep their drawing. light.js knows the way back.
vec3 toScreen(vec3 c){
  c=max(c*bright,0.);
  c=c*c/(c+.0025);
  c=min(c,.45)+.55*(1.-exp(-max(c-.45,0.)/.55));
  return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
}

// Light on a point of a plate, straight light in and out:
//   vec4 t=texture(tone,uv); vec3 stuff=toLinear(t.rgb/max(t.a,.001));
//   vec3 c=lit(stuff,normal,form.b,mask,toLinear(glow.rgb)*2.);
//   c=air(c,metres(texture(far,uv).r));
//   colour=vec4(toScreen(c),1.)*t.a;
// tone: the material without light. n: its unit normal, layout.js axes. open: share of the open sky, 0..1.
// mask: does the lamp reach the point, mix(station a, station b, share) from values.masks.
// glow: light of windows and lanterns on the point; it is multiplied by warm here.
vec3 around(vec3 n){
  vec3 sky=mix(snowTone,domeTone,n.y*.5+.5);
  return sky+sideTone*max(0.,.25+.75*dot(n,toSide));
}
vec3 lit(vec3 tone,vec3 n,float open,float mask,vec3 glow){
  return tone*(around(n)*open+lampTone*(max(0.,dot(n,toLamp))*mask))+glow*warm;
}
// Metres from a value of the far plate, the way back of depthOf() in layout.js.
float metres(float depth){return 3.*exp(depth*6.907755);}
// The air between the eye and a point that is so many metres away: the haze of the day and the falling
// snow, both are in haze and hazeTone. Plates without a far map give their mean distance.
vec3 air(vec3 c,float metres_){return mix(hazeTone,c,exp(-metres_*haze*.001));}
// The same for a thing that shines itself and is added to the picture.
float clear(float metres_){return exp(-metres_*haze*.001);}

// Point of the painting -> the screen, and back in a pass over the whole screen.
vec4 place(vec2 p){vec2 q=(p/size-cut.xy)/cut.zw*2.-1.;return vec4(q.x,-q.y,0.,1.);}
