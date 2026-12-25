// The cumulus as matter and light. Positions are metres: x and z from the eye, y the height.
uniform sampler2D skyWeather;
uniform highp sampler3D skyNoise,skyFine;
uniform vec4 skyDrift;      // way of the clouds so far: x, rise of the billows, z
uniform vec4 skyCover;      // metres that clouds are taller, how free the low lamp is, share of the sky with ice clouds, their thickness
uniform vec3 skyLampHigh,skyLampLow,skyAbove,skyBelow; // light of the lamp at tops and bases, of the sky from above and from below
const float BASE=760.,CEILING=2350.,EARTH=6360e3,DENSE=.075,TILE=TILE_SIZE;

float reachTo(float s,float h){float c=(1.-s*s)/(2.*EARTH);return 2.*h/(s+sqrt(s*s+4.*c*h));}
vec3 along(vec3 d,float t){return vec3(d.x*t,d.y*t+(1.-d.y*d.y)/(2.*EARTH)*t*t,d.z*t);}
// Far clouds stand lower, and those that come near dissolve. Only above the frame they are whole
// again and throw their shadows on beach and sea. Where the low lamp shines through only thin
// ones are left: the picture is a fair day, with the sun mostly free.
float thinner(vec2 q){
  float far=length(q),low=1.-smoothstep(.2,.42,toLamp.y);
  vec2 way=q/max(far,1.),to=normalize(toLamp.xz);
  float beside=dot(way,vec2(to.y,-to.x)),front=smoothstep(.2,.7,dot(way,to));
  return mix(-95.,25.+760.*(1.-smoothstep(3200.,11e3,far)),smoothstep(1500.,2400.,far))+130.*smoothstep(14e3,40e3,far)
    -skyCover.x+skyCover.y*low*front*640.*exp(-beside*beside/.014)*smoothstep(1500.,6000.,far);
}
// How deep a point lies in a cloud, metres, negative outside. more: the way that is surely free,
// the width of the edge, and how much the point lies on a bulge (1) or in a crease (0). Young
// clouds are crisp, old ones dissolve into shreds.
float inside(vec3 p,float pixel,bool crust,out vec3 more){
  float y=p.y-BASE,less=thinner(p.xz);
  // The wind is stronger above: towers lean over.
  vec4 w=textureLod(skyWeather,(p.xz-skyDrift.xz-vec2(.42,.9)*.22*max(0.,y))/TILE,0.);
  float big=w.b,bulge=min(.62*big,265.)+26.,edge=-w.a-less*.45;
  more.yz=vec2(12.,.5);
  if(edge<-bulge-40.){more.x=-edge-bulge;return edge;}
  // The body narrows down to its base.
  float side=min((w.r-less-y)*w.g,edge-.13*big*(1.-smoothstep(0.,.4*big,y)));
  more.x=min((-min(side,y)-bulge)*.6,.4*big);
  if(more.x>0.)return min(side,y);
  // High above a steep wall there is nothing, although the wall is near.
  float over=y+less-w.r;
  side=min(side,-over*clamp(over/(.7*big),w.g,1.));
  vec3 q=p-skyDrift.xyz;
  vec4 n=textureLod(skyNoise,q/2560.,0.);
  // Bulges as wide as the towers, on them smaller ones, and so on, each half as high.
  float add=(n.r-.52)*min(big*.5,300.)+(n.g-.5)*min(big*.42,140.)*(1.-smoothstep(60.,130.,pixel))
    +(n.b-.5)*min(big*.36,64.)*(1.-smoothstep(25.,60.,pixel));
  float old=1.-smoothstep(.36,.56,n.a+.0004*(big-260.-less));
  more.y=mix(9.,64.,old);
  if(crust){
    vec4 m=textureLod(skyFine,(q+n.a*60.)/320.,0.);
    float small=1.-smoothstep(14.,30.,pixel);
    more.z=.5+.7*(n.g-.5)+1.1*(n.b-.5)+(1.*(m.r-.5)+.6*(m.g-.5))*small;
    add+=(m.r-.5)*36.*small+(m.g-.5)*17.*(1.-smoothstep(7.,14.,pixel))-more.y*(1.1-1.3*m.a);
    if(pixel<5.){
      m=textureLod(skyFine,q/71.1,0.);
      add+=((m.r-.5)*8.+(m.g-.5)*4.)*(1.-smoothstep(2.5,5.,pixel))*(1.+old);
    }
  }else add-=.45*more.y;
  // The base is flat: air condenses at one height.
  float d=min(side+add,y*.9+add*.2);
  more.x=max(0.,-d*.5);
  return d;
}
// Matter between a point and the lamp. facing: 1 where the surface looks at the lamp, -1 behind.
float shade(vec3 p,float here,float pixel,out float facing){
  float sum=0.,way=12.;
  vec3 more;
  facing=0.;
  for(int i=0;i<LIGHT_STEPS;i++){
    p+=toLamp*way;
    if(p.y>CEILING||p.y<BASE-30.)break;
    // The nearest bulges throw shadows of their own.
    float d=inside(p,pixel+way*.3,i==0,more);
    if(i==0)facing=clamp((here-d)/12.,-1.,1.);
    // The farther, the wider the look: single steps must not show as terraces.
    sum+=smoothstep(-.3*way,max(more.y,.45*way),d)*way;
    way*=1.8;
  }
  return sum*DENSE;
}
// Light that a point of a cloud sends to the eye, for one unit of scattering.
vec3 glowOf(vec3 p,float d,float bump,float c,float pixel){
  float facing,y=p.y-BASE,depth=shade(p,d,pixel,facing),high=clamp(y/900.,0.,1.),sum=0.,part=1.,wide=1.;
  // Light scattered many times goes deeper and forgets its direction.
  for(int i=0;i<5;i++){
    sum+=part*exp(-depth*wide)*mix(lobe(c,-.18*wide),lobe(c,.86*wide),.62);
    part*=.7;wide*=.32;
  }
  vec3 light=mix(skyLampLow,skyLampHigh,high)*PI*sum*1.6*(1.+.22*facing),more;
  // Bulges are open to the sky, little light finds its way into the creases and under ledges.
  float crease=smoothstep(-.05,.8,bump),up=clamp((d-inside(p+vec3(0.,30.,0.),max(pixel,15.),false,more))/30.,-1.,1.);
  float open=exp(-max(0.,d)/70.)*crease;
  vec3 around=mix(skyBelow,skyAbove,clamp(.5+.5*up,0.,1.)*(.3+.7*smoothstep(-60.,500.,y)));
  return light*(.55+.45*crease)+around*(.2+.8*open);
}
// Walks along a view. Returns light with the share of the background in alpha, and the distance.
vec4 cumulus(vec3 d,float pixelAngle,float jitter,out float where){
  float from=reachTo(d.y,BASE-20.),to=min(reachTo(d.y,CEILING),82e3),t=from,c=dot(d,toLamp),pass=1.,seen=0.,step_;
  vec3 light=vec3(0.);
  where=0.;
  float inner=0.;
  for(int i=0;i<VIEW_STEPS;i++){
    if(t>to||pass<.012)break;
    vec3 p=along(d,t);
    vec3 more;
    float pixel=t*pixelAngle,deep=inside(p,pixel,true,more),dense=smoothstep(0.,more.y,deep);
    if(dense>.001){
      // Fine steps on the crust, longer ones where little light comes from.
      step_=max(9.,pixel*1.1)*(1.+inner*.35);
      if(inner==0.)step_*=.4+.6*jitter;
      inner+=1.;
      float left=exp(-dense*DENSE*step_),share=pass*(1.-left);
      light+=share*glowOf(p,deep,more.z,c,pixel);
      where+=share*t;seen+=share;
      pass*=left;
      t+=step_;
    }else{
      inner=0.;
      t+=clamp(more.x,max(9.,pixel*1.5),2600.);
    }
  }
  where=seen>.002?where/seen:reachTo(d.y,BASE+350.);
  return vec4(light,pass<.02?0.:pass);
}
// The air between the eye and a cloud: it takes light away and adds its own.
vec4 throughAir(vec4 cloud,vec3 d,float where,vec3 air){
  float y=max(20.,along(d,where).y);
  vec3 gone=where*(RAYLEIGH*1e-3*8000./y*(1.-exp(-y/8000.))+MIE_LOSS*1e-3*1200./y*(1.-exp(-y/1200.)));
  vec3 left=exp(-gone),all=lightAt(GROUND+.02,d.y);
  return vec4(cloud.rgb*left+(1.-cloud.a)*air*min(vec3(1.),(1.-left)/max(vec3(.02),1.-all)),cloud.a);
}
