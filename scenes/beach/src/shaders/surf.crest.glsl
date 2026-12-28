// Every wave from the sea to the sand, six in a column of the tank. A wave keeps its slot along the whole crest.
const int CRESTS=6;
struct Crest{
  float s,speed,height,life; // place of the front, its speed towards shore, height to draw from trough to crest, 0..1: 0 no wave
  float tau,kind,roller,trough; // clock since the lip struck in units of sqrt(height/g), 0 spills..1 plunges, 0..1, level before the front
  float lean,clash,behind,contact; // ds/dx, 0..1 meets the backwash, level behind the front, metres from the front to where the lip lands
};
Crest crestOf(int column,int slot){
  vec4 a=texelFetch(CREST_MAP,ivec2(column,3*slot),0),b=texelFetch(CREST_MAP,ivec2(column,3*slot+1),0),c=texelFetch(CREST_MAP,ivec2(column,3*slot+2),0);
  return Crest(a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w,c.x,c.y,c.z,c.w);
}
// How far before the front the lip lands, in heights of the wave: breakerLip(kind).x of the computed sections.
float crestReach(float kind){return kind<.5?mix(-.23,.08,2.*kind):mix(.08,.55,2.*kind-1.);}
// The blow of the lip, 0..1.
float crestBlow(float tau){return smoothstep(0.,.22,tau)*(1.-smoothstep(.45,1.75,tau));}
