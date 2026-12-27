// Words that all plates share.
vec3 unocta(vec2 e){
  vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
  float t=max(-n.z,0.);
  n.xy-=t*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
  return normalize(n);
}
// A crystal here and there throws the sun right into the eye. Each has its place and its own tilt, so
// others light up as the sun goes on; they breathe slowly and never blink.
float glitter(vec2 p,vec3 n){
  const float cell=3.1;
  vec2 i=floor(p/cell),f=p-(i+.5)*cell;
  uvec2 q=uvec2(ivec2(i)+4096)*uvec2(1597334677u,3812015801u);
  uint h=(q.x^q.y)*1597334677u;h^=h>>15;h*=2246822519u;h^=h>>13;
  vec3 r=vec3(h&1023u,h>>10&1023u,h>>20&1023u)/1023.;
  if(r.z<.80)return 0.;
  float turn=dot(toLamp,vec3(37.,61.,23.))+r.x*6.283,tilt=max(0.,sin(turn)*.7+.3*sin(breeze.y*(.4+.1*floor(r.y*5.))+r.y*40.));
  vec2 d=(f-(r.xy-.5)*cell*.6)*pixels;
  return pow(tilt,14.)*exp(-dot(d,d)*1.7);
}
// Driven snow sticks to every stone and twig that sticks out, more of it on the side of the wind.
vec3 caked(vec3 stuff,vec3 n,float open,float green){
  float full=smoothstep(.3,1.,storm),grip=n.y*.8-n.x*.35+.25*(open-.6)+.4*(green-.45);
  return mix(stuff,vec3(.80,.81,.83),smoothstep(.52-.34*full,.62-.34*full,grip)*(.35+.5*full));
}
// The light of the four circuits of the fir on a point, from its map: v of e = v v / (1 - v v). Straight light.
uniform vec4 circuits[4];
vec3 garland(vec4 v){
  vec4 e=v*v/(1.-min(v*v,.996));
  return e.x*circuits[0].rgb+e.y*circuits[1].rgb+e.z*circuits[2].rgb+e.w*circuits[3].rgb;
}
// What is close to a lamp is bright, and not burnt.
vec3 soft(vec3 c){return c/(1.+.45*max(c.r,max(c.g,c.b)));}
