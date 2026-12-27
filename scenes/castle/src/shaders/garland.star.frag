// Light behind frosted glass: strong at the heart, weaker to the tips, each half of a pane a little
// different, the ridge between them dark. It is only added, the plate has drawn the glass itself.
in vec2 at;
flat in vec4 ends[2];
flat in float metre;
uniform vec3 starTone;
out vec4 colour;
// Light on top of what the plate shows: bright places take less of it, as straight light would add up.
vec4 add(vec3 light,float solid){vec3 c=toScreen(light*clear(24.));return vec4(c,max(c.r,max(c.g,c.b))*.92)*solid;}
float edge(vec2 a,vec2 b,vec2 inside){vec2 d=normalize(b-a),n=vec2(d.y,-d.x);float s=sign(dot(inside-a,n));return dot(at-a,n)*s;}
void main(){
  float part=ends[1].z;
  if(part>2.5){
    float r=length(at)/metre;
    float rim=max(0.,1.-r/1.3);
    colour=add(starTone*(.10*exp(-r*r*7.)+.035*(1.+1.6*storm)*exp(-r*2.2))*rim*rim,1.);
    return;
  }
  if(part>1.5){
    // The heart: cut glass, eight facets round a flat table.
    vec2 u=ends[0].xy,v=ends[0].zw;
    float k=1./(u.x*v.y-u.y*v.x);
    vec2 q=vec2(at.x*v.y-at.y*v.x,u.x*at.y-u.y*at.x)*k;
    float r=length(q),turn=atan(q.x,q.y)/.785398,f=floor(turn),side=cos((fract(turn)-.5)*.785398)*r/.924;
    float solid=clamp((.97-side)*length(u)+.5,0.,1.);
    float facet=.86+.16*sin(f*2.4+1.)+(side<.68?.14*sin(f*1.7):0.);
    float seam=1.-.22*smoothstep(1.4,.3,abs(side-.68)*length(u))-.14*smoothstep(1.2,.2,(.5-abs(fract(turn)-.5))*.785*r*length(u));
    colour=add(starTone*1.45*facet*seam,solid);
    return;
  }
  vec2 b=ends[0].xy,c=ends[0].zw,d=ends[1].xy,m=c*.4;
  float in_=min(min(edge(vec2(0.),b,m),edge(b,c,m)),min(edge(c,d,m),edge(d,vec2(0.),m)))-.0068*metre;
  float solid=clamp(in_+.5,0.,1.);
  if(solid<=0.)discard;
  float l=length(c),y=dot(at,c)/(l*l),x=(at.x*c.y-at.y*c.x)/l;
  float ice=.93+.07*sin(y*31.+sin(x/metre*140.)*1.7)*sin(x/metre*90.+y*11.);
  float glow=(part<.5?mix(1.20,.36,pow(clamp(y,0.,1.),.8)):.62*(1.-.45*y))*(x>0.?1.:.80)*ice;
  glow*=1.-.45*smoothstep(.0028*metre+.6,.0028*metre-.2,abs(x))*step(.02,y);
  colour=add(starTone*glow,solid);
}
