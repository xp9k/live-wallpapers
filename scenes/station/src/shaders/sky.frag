// The empty sky of the hour, laid on in broad strokes, with the sun, the Milky Way and the moon.
in vec2 at;
out vec4 colour;
uniform vec3 zenith,high,low,rim;
uniform vec4 sunny;      // pixel of the sun, how clear its disc is, how strong its glow
uniform vec4 moony;      // pixel of the moon, how clear it is, its radius
uniform vec4 streak;     // shooting star: pixel of its head, way back along its tail
uniform vec3 glare;      // light of the sun in the air
uniform float starlight,streaking;
uniform sampler2D grain,galaxy,moon;
float stairs(float x){float f=fract(x);return floor(x)+smoothstep(.22,.78,f);}
void main(){
  vec2 p=at;
  // Strokes of a wide brush: long hills of noise that push the borders of the tones.
  vec4 broad=texture(grain,p*vec2(.00052,.0021)),hair=texture(grain,p*vec2(.0016,.0125)+.37);
  float push=(broad.r-.5)*.17+(hair.g-.5)*.028;
  float h=1.-p.y/360.+push*.55-.05*(p.x-560.)*(p.x-560.)/4.e5;
  h=mix(h,stairs(h*8.)/8.,.55);
  vec3 c=mix(rim,low,smoothstep(0.,.28,h));
  c=mix(c,high,smoothstep(.2,.68,h));
  c=mix(c,zenith,smoothstep(.6,1.05,h));

  // Glow of the sun: a wide warm lake at the horizon and rings of paint around the sun.
  vec2 s=p-sunny.xy;
  float far=length(s*vec2(1.,1.12));
  if(sunny.w>0.){
    float lake=exp(-max(330.-p.y,0.)/95.)*exp(-s.x*s.x/1.5e5);
    float ring=exp(-far/92.)*(1.+push*2.);
    float g=lake*.42+ring*1.05;
    g=mix(g,stairs(g*6.)/6.,.6);
    c=mix(c,glare,clamp(g*sunny.w*.82,0.,.92));
  }

  // The night: painted light on the dark.
  if(starlight>0.){
    vec3 way=toLinear(texture(galaxy,p/vec2(1024.,352.)).rgb);
    c+=way*vec3(.50,.70,1.)*smoothstep(.3,1.,starlight)*.74*(1.-smoothstep(215.,345.,p.y))*(1.-.75*moony.z*exp(-length(p-moony.xy)/58.));
  }
  if(moony.z>0.){
    vec2 m=p-moony.xy;
    float d=length(m),r=moony.w,wave=(texture(grain,p*.011).b-.5)*9.;
    // Halo: two rings with a brushed edge, then a breath.
    float halo=.20*(1.-smoothstep(-1.4,1.4,d-r*1.75-wave*.30))+.13*(1.-smoothstep(-3.,3.,d-r*3.1-wave))+.34*exp(-d/62.);
    c+=vec3(.10,.20,.40)*halo*moony.z;
    float disc=clamp((r-d)*pixels+.5,0.,1.);
    float face=texture(moon,m/r/2.2+.5).r;
    vec3 stone=mix(vec3(.40,.50,.66),vec3(1.02,.99,.88),smoothstep(.48,.93,face));
    // In the dusk its light only adds to the light of the air: the seas are as blue as the sky.
    vec3 pale=c+vec3(.62,.58,.50)*(.22+.78*smoothstep(.45,1.,face))*smoothstep(0.,.3,moony.z);
    c=mix(c,mix(pale,stone,smoothstep(.35,.95,moony.z)),disc);
  }

  // The disc of the sun and its star of light.
  if(sunny.z>0.){
    float r=11.5,edge=(texture(grain,p*.019).b-.5)*5.;
    float corona=.55*(1.-smoothstep(-1.2,1.2,far-r*1.6-edge*.4))+.30*(1.-smoothstep(-2.,2.,far-r*2.6-edge));
    // Four long and four short needles, thin at the end.
    vec2 q=abs(s),k=abs(vec2(s.x+s.y,s.x-s.y))*.7071;
    float n1=min(q.x,q.y)-1.35*max(0.,1.-max(q.x,q.y)/72.),n2=min(k.x,k.y)-1.0*max(0.,1.-max(k.x,k.y)/40.);
    float star=max(clamp(.5-n1*pixels,0.,1.)*step(max(q.x,q.y),72.)*.8,clamp(.5-n2*pixels,0.,1.)*step(max(k.x,k.y),40.)*.6);
    c=mix(c,mix(glare,vec3(1.35,1.2,.86),.45),max(corona,star)*sunny.z);
    c=mix(c,vec3(1.9,1.72,1.3),clamp((r-far)*pixels+.5,0.,1.)*sunny.z);
  }

  if(streaking>0.){
    vec2 w=p-streak.xy;
    float l=length(streak.zw),t=clamp(dot(w,streak.zw)/(l*l),0.,1.),d=length(w-streak.zw*t);
    float body=clamp((mix(1.05,.12,sqrt(t))-d)*pixels+.5,0.,1.)*(1.-t)*(1.-t*.4);
    c=mix(c,vec3(.92,.98,1.05),body*streaking);
  }
  c=toScreen(c);
  // A grain finer than one step of the screen hides the steps.
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  colour=vec4(c,1.);
}
