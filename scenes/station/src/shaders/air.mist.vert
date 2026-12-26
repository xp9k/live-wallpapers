layout(location=0) in vec4 wisp;   // middle, half length, half height
layout(location=1) in vec4 own;    // seed, lives in a period, density, share of far haze
uniform vec4 air;                  // how much 0..1, share of the period
out vec2 at;                       // pixels from the middle
flat out vec4 body;                // half length, half height, seed, share of far haze
flat out float cover;
void main(){
  float age=air.y*own.y+own.x*7.,life=fract(age),turn=mod(floor(age),own.y);
  float full=smoothstep(0.,.3,life)*(1.-smoothstep(.7,1.,life));
  body=vec4(wisp.z*(.8+.2*full),wisp.w*(.55+.45*full)*mix(.6,1.,air.x),fract(own.x*7.31+turn*.37)*40.,own.w);
  cover=own.z*full*mix(.12,1.,air.x);
  vec2 k=(corner()*2.-1.)*vec2(body.x,body.y*2.6+3.);
  at=k;
  // The way of a life: about its own length, as slow as mist is.
  gl_Position=cover<.01?vec4(2.,2.,0.,1.):place(wisp.xy+k+vec2((life-.5)*min(70.,wisp.z*.6),0.));
}
