// The hanging lamp of the shelter: an old tin shade with a bulb, and its glow at night.
uniform vec4 lantern;
in vec2 at;
out vec4 colour;
float fill(float d){return clamp(.5-d*pixels,0.,1.);}
void main(){
  vec2 p=at-lantern.xy;
  // It hangs from the beam and rocks a little.
  float turn=breeze.x*.035*sin(breeze.y*1.6)*(.5+.5*gust(at)),c=cos(turn),s=sin(turn);
  vec2 q=vec2(p.x*c-(p.y+16.)*s,p.x*s+(p.y+16.)*c-16.);
  float wide=mix(2.4,9.4,pow(clamp((q.y+7.5)/8.2,0.,1.),1.35));
  float shade=max(abs(q.x)-wide,max(-7.5-q.y,q.y-.7-.35*cos(q.x*.33)));
  float cap=max(abs(q.x)-1.9,max(-10.2-q.y,q.y+7.));
  float cord=max(abs(q.x)-.34,max(-17.-q.y,q.y+10.));
  float bulb=length(q-vec2(0.,1.6))-2.3;
  float body=min(shade,cap),ink=min(body-.45,cord);
  float on=lantern.z;
  vec3 tin=mix(vec3(.17,.24,.23),vec3(.075,.115,.12),smoothstep(-.4,.4,(q.x+1.5+q.y*.25)*pixels*.5));
  tin=mix(tin,vec3(.36,.43,.38),fill(max(abs(q.x+wide*.55)-.5,max(-6.-q.y,q.y+1.2))));
  tin=mix(tin,vec3(.30,.13,.05),fill(abs(q.y+.1)-.55)*.8);
  float cover=max(fill(ink),fill(bulb)*step(.6,q.y));
  vec3 paint=mix(vec3(.018,.014,.012),tin,fill(body));
  vec3 lit=relight(paint,.3,.25,0.);
  // The bulb looks out below the rim.
  float glass=fill(bulb)*step(.75,q.y);
  lit=mix(lit,mix(relight(vec3(.5,.5,.42),.4,.3,0.),vec3(1.9,1.35,.62),min(on,1.)),glass);
  lit+=vec3(1.,.5,.16)*on*.5*fill(abs(q.y+.1)-.6)*fill(shade);
  colour=vec4(toScreen(lit)*cover,cover);
  // A soft glow, open downwards.
  if(on>0.){
    vec2 r=p-vec2(0.,2.);
    float d=length(r*vec2(1.,r.y<0.?1.25:.9)),w=atan(r.y,r.x);
    d*=1.+.035*sin(w*7.+breeze.y*.4)+.025*sin(w*13.-breeze.y*.3);
    float glow=.22*exp(-d*d/160.)+.10*exp(-d*d/900.)+.035*exp(-d*d/5200.);
    colour.rgb+=vec3(1.,.66,.28)*glow*on*(1.-.7*cover)*(1.-smoothstep(110.,150.,length(p)));
  }
}
