// Known to every shader. Colours that things have on the painting are colours of its own hour, 14:00.
// relight() turns them into the colours of the present hour.
uniform vec4 cut;        // the part of the painting on the screen: left, top, width, height in shares
uniform float pixels;    // pixels of the screen for one pixel of the painting
uniform vec4 breeze;     // strength of the wind, time in seconds within the period, 0, 0
uniform vec4 phase;      // day, golden hour, twilight, night, each 0..1
uniform vec3 toLamp;     // unit vector to the sun or to the moon, metres of layout.js
uniform vec3 lampTone;   // its light now; dayLamp is what it is on the painting
uniform vec3 domeTone;   // light of the sky in the shade now; dayDome on the painting
uniform vec3 hazeTone;   // colour of the far air, straight (linear) light
uniform float haze;      // how thick it is
uniform float bright;    // brightness from the settings
const vec2 size=vec2(1280.,720.);
const vec3 dayLamp=vec3(.78,.72,.62),dayDome=vec3(.22,.28,.38);

vec3 toLinear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
// Straight light -> the screen. Below .8 nothing changes, above it bends softly.
vec3 toScreen(vec3 c){
  c=max(c*bright,0.);
  vec3 over=max(c-.8,0.);
  c=min(c,.8)+.2*(1.-exp(-over/.2));
  return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
}
// colour: straight light on the painting. was: share of the sun in it, 0 shade .. 1 full sun.
// now: the share that the lamp of this hour would give. far: 0 near .. 1 at the horizon.
vec3 relight(vec3 colour,float was,float now,float far){
  vec3 c=colour*(domeTone+lampTone*now)/(dayDome+dayLamp*was);
  return mix(c,hazeTone,clamp(far*haze,0.,1.));
}
// Pixel of the painting -> the screen, and back in a pass over the whole screen.
vec4 place(vec2 p){vec2 q=(p/size-cut.xy)/cut.zw*2.-1.;return vec4(q.x,-q.y,0.,1.);}
