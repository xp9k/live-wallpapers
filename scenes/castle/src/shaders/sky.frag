// The clear sky from the horizon to the top of the picture: air, moon and its glow, thin high ice clouds,
// the ceiling of snow clouds, and a trace of northern light.
in vec2 at;
out vec4 colour;
uniform vec3 top,high,low,rim;   // colours at 31, 16, 6 and 0 degrees
uniform vec4 moony;              // moon: point, how much of it is there, its radius
uniform vec3 moonDir,moonTone;
uniform vec3 lampHigh,soft;      // light of the lamp and of the sky up at the ice clouds
uniform vec4 weather;            // ice clouds, ceiling of snow clouds, northern light, dust of stars
uniform vec4 drift;              // way of the ice clouds and of the ceiling, metres of the wind
uniform sampler2D grain,moon;
// Straight lines between the four colours would show as edges: a smooth curve through them.
vec3 air_(float e){
  vec4 x=vec4(0.,6.,16.,34.);
  vec3 a,b,ma,mb;float s,w;
  vec3 k0=(low-rim)/6.,k1=(high-low)/10.,k2=(top-high)/18.;
  if(e<6.){a=rim;b=low;ma=k0*1.15;mb=mix(k0,k1,.62);s=0.;w=6.;}
  else if(e<16.){a=low;b=high;ma=mix(k0,k1,.62);mb=mix(k1,k2,.45);s=6.;w=10.;}
  else{a=high;b=top;ma=mix(k1,k2,.45);mb=k2*.8;s=16.;w=18.;}
  float t=clamp((e-s)/w,0.,1.),u=1.-t;
  return (1.+2.*t)*u*u*a+t*u*u*w*ma+t*t*(3.-2.*t)*b-t*t*u*w*mb;
}
float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec3 d=normalize(vec3((at.x-640.)/820.,(492.-at.y)/820.,-1.));
  float e=degrees(asin(d.y)),up=max(d.y,.012);
  vec3 c=air_(max(e,0.));
  // The low sun stands outside of the picture: its side of the sky is warmer.
  float side=.5+.5*dot(normalize(d.xz),toSide.xz);
  c+=sideTone*(1.6*side*side*exp(-max(e,0.)/6.5)+.35*side*exp(-max(e,0.)/18.));

  // Northern light, hardly to be seen: two folded curtains low over the mountains.
  if(weather.z>.003){
    float x=d.x/-d.z,sum=0.;
    for(int i=0;i<2;i++){
      float n=float(i),fold=texture(grain,vec2(x*.23+n*.37,breeze.y*.0015915*(1.+n))).r-.5,line=11.+n*5.5+fold*13.+x*(6.-n*9.);
      float rays=.55+.9*texture(grain,vec2(x*2.6+fold*1.1+n*.6,breeze.y*.0031831+n*.4)).g,over=e-line;
      sum+=smoothstep(-1.2,.6,over)*exp(-max(over,0.)/(3.+5.*rays))*rays*(.35+.65*smoothstep(.35,.7,texture(grain,vec2(x*.4-n*.2,.7+n*.13+breeze.y*.0015915)).b));
    }
    c+=weather.z*sum*vec3(.0032,.0105,.0068);
  }
  // Dust of far stars.
  if(weather.w>.01){
    float v=((at.x-560.)*.74+(at.y-240.)*.67)/120.;
    vec2 p=at/620.;
    float n=texture(grain,p*1.7).r*.6+texture(grain,p*4.3).g*.4;
    c+=weather.w*vec3(.0030,.0032,.0040)*exp(-v*v)*smoothstep(.22,.95,n)*smoothstep(2.,14.,e);
  }

  // The moon and its glow in the cold air: a close bright one, a wide faint one, and the ring of 22 degrees.
  if(moony.z>0.){
    float near=degrees(acos(clamp(dot(d,moonDir),-1.,1.)));
    float ring=smoothstep(21.2,22.2,near)*exp(-max(near-22.2,0.)*.55);
    vec3 glow=vec3(.98,1.04,1.16)*dot(moonTone,vec3(.3333));
    c+=moony.z*glow*(.16*exp(-max(near-1.,0.)*.95)+.050*exp(-near*.20)+.0050*ring*(.3+weather.x));
    vec2 q=(at-moony.xy)/moony.w;
    if(dot(q,q)<1.3){
      vec4 m=texture(moon,q*.46+.5);
      float edge=clamp((1.-length(q))*moony.w*pixels+.5,0.,1.);
      c+=moony.z*moonTone*7.4*m.r*edge;
    }
  }

  // Ice clouds: straight broken fibres on a plane high above, all in one direction, so that they run
  // together towards the horizon, and thin sheets between them. Faint.
  if(weather.x>.004){
    vec2 p=vec2(d.x,-d.z)/(up+.06)+vec2(drift.x,0.);
    vec2 q=vec2(p.x*.940+p.y*.342,p.y*.940-p.x*.342);      // along the fibres, across them
    q.y+=(texture(grain,q*vec2(.011,.023)).r-.5)*.55;
    float fine=texture(grain,q*vec2(.030,.62)).g*.5+texture(grain,q*vec2(.071,1.57)+.37).b*.32+texture(grain,q*vec2(.16,3.3)+.61).a*.18;
    float torn=texture(grain,q*vec2(.085,.19)+.13).a,where_=texture(grain,q*vec2(.027,.055)+.71).b;
    float fibre=smoothstep(.47,.86,fine+(torn-.5)*.34)*smoothstep(.40,.78,where_);
    float sheet=smoothstep(.45,.95,where_*.7+torn*.3)*.22;
    float veil=(fibre+sheet)*weather.x*smoothstep(3.,13.,e);
    vec3 ice=soft*.95+lampHigh*(.40+.7*pow(max(0.,dot(d,toLamp)),18.));
    c=mix(c,ice,min(veil*.34,.5));
  }

  // The ceiling of snow clouds: soft bellies in rows, darker below, without a hard edge anywhere.
  if(weather.y>.004){
    vec2 p=vec2(d.x,-d.z)/(up+.10)+vec2(drift.y,0.);
    vec2 bend=texture(grain,p*.035+vec2(0.,.2)).rg-.5;
    float a=texture(grain,p*vec2(.055,.085)+bend*.16).r,b=texture(grain,p*vec2(.17,.24)+bend*.40+.4).g,f=texture(grain,p*vec2(.55,.75)+bend*.9+.1).b;
    float belly=(a-.5)*.62+(b-.5)*.34+(f-.5)*.13*smoothstep(3.,14.,e);
    float fade=smoothstep(8.,27.,e);                      // behind the mountains everything is one grey
    vec3 grey=hazeTone;
    grey*=mix(1.,.80,fade)*(1.+belly*.55*(.25+.75*fade));
    c=mix(c,grey,weather.y);
  }
  // Falling snow fills the lowest air first.
  c=mix(c,hazeTone,(1.-exp(-storm*storm*9.))*exp(-max(e-11.,0.)/12.));
  // Grain finer than one step of the screen: no bands in the night sky.
  vec3 s=toScreen(c);
  colour=vec4(s+(dice(gl_FragCoord.xy)+dice(gl_FragCoord.xy+71.3)-1.)/255.,1.);
}
