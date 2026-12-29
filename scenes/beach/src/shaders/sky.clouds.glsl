// The cumulus as matter and light. Positions are metres: x and z from the eye, y the height.
uniform sampler2D skyWeather;
uniform highp sampler3D skyNoise,skyFine;
uniform vec3 skyDrift;      // way of the clouds so far: x, rise of the billows, z
uniform vec3 skyFlow;       // phase of rising thermals, rise and slip of small eddies
uniform vec4 skyCover;      // extra height, density, extent and thickness of the ice clouds
uniform vec3 skyLampHigh,skyLampLow,skyAbove,skyBelow; // light of the lamp at tops and bases, of the sky from above and from below
const float BASE=760.,CEILING=2350.,EARTH=6360e3,DENSE=.038,TILE=TILE_SIZE;

float reachTo(float s,float h){float c=(1.-s*s)/(2.*EARTH);return 2.*h/(s+sqrt(s*s+4.*c*h));}
vec3 along(vec3 d,float t){return vec3(d.x*t,d.y*t+(1.-d.y*d.y)/(2.*EARTH)*t*t,d.z*t);}
// The sea breeze breaks up the bases near the shore. Beyond the bay only the tallest
// towers show through the haze. Their shape is independent of the position of the sun.
float thinner(vec2 q){
  float far=length(q);
  return mix(-65.,30.+370.*(1.-smoothstep(2400.,7700.,far)),smoothstep(1400.,2600.,far))
    +240.*smoothstep(12e3,35e3,far)-skyCover.x;
}
// How deep a point lies in a cloud, metres, negative outside. more: the way that is surely free,
// the width of the edge, and how much the point lies on a bulge (1) or in a crease (0). Young
// clouds are crisp, old ones dissolve into shreds.
float inside(vec3 p,float pixel,bool crust,out vec3 more){
  vec3 q=p-skyDrift;
  float y=p.y-BASE,less=thinner(p.xz);
  // The wind is stronger above: towers lean over.
  vec2 lean=vec2(.19,.13)*max(0.,y);
  vec4 w=textureLod(skyWeather,(q.xz-lean)/TILE,0.);
  float big=w.b,bulge=min(.65*big,290.)+65.,edge=-w.a-less*.40;
  more.yz=vec2(25.,.5);
  if(edge<-bulge-125.){more.x=(-edge-bulge-100.)*.8;return edge;}
  // The street only locates likely cloud. Separate updrafts replenish it.
  // A pulse of moist air reaches the base first and the cap later. When its
  // supply runs out, the base evaporates while the detached cap still rises.
  vec4 cell=textureLod(skyNoise,vec3(q.x,skyFlow.x-.67*y,q.z)/2560.,0.);
  float wet=cell.a+.48*(cell.r-.67)+.24*(cell.g-.67);
  float growth=smoothstep(.22,.80,wet),lift=growth-.48;
  float humidity=textureLod(skyNoise,vec3(q.x,BASE+skyFlow.y,q.z)/10240.,0.).a-.5;
  y+=humidity*190.+lift*92.;
  less-=humidity*175.+lift*min(big*.85+90.,510.);
  edge+=lift*min(big*.38+38.,206.);
  // The body narrows down to its base.
  float wall=(w.r-less-y)*w.g;
  float side=min(wall,edge-.13*big*(1.-smoothstep(0.,.4*big,y)));
  // At a steep wall the height can change much faster than the distance
  // to the outline. Bound the empty step by the latter on both sides.
  float safe=max(max(13.,pixel*1.6),-edge*.5);
  more.x=min((-min(side,y)-bulge)*.5,safe);
  if(more.x>0.)return min(side,y);
  // High above a steep wall there is nothing, although the wall is near.
  float over=y+less-w.r;
  side=min(side,-over*clamp(over/(.7*big),w.g,1.));
  q.xz-=lean*.65+vec2(skyFlow.z*.5,0.);
  q+=vec3(cell.g-.67,.5-growth,cell.a-.5)*vec3(100.,85.,110.);
  vec4 n=textureLod(skyNoise,q/2560.,0.);
  // Bulges as wide as the towers, on them smaller ones, and so on, each half as high.
  float add=(n.r-.56)*min(big*.6,320.)+(n.g-.56)*min(big*.5,180.)*(1.-smoothstep(60.,130.,pixel))
    +(n.b-.55)*min(big*.46,92.)*(1.-smoothstep(25.,60.,pixel));
  float old=1.-smoothstep(.21,.72,n.a+.48*lift+.00038*(big-240.-less));
  more.y=mix(24.,108.,old)+.5*pixel;
  if(crust){
    // At the boundary the air mixes more quickly and curls away downwind.
    q.xy-=vec2(skyFlow.z*.5,skyFlow.y);
    vec4 m=textureLod(skyFine,(q+(n.agb-.5)*vec3(114.,36.,62.))/320.,0.);
    float small=1.-smoothstep(14.,30.,pixel);
    more.z=.5+.7*(n.g-.5)+1.1*(n.b-.5)+(1.*(m.r-.5)+.6*(m.g-.5))*small;
    add+=(m.r-.55)*42.*small+(m.g-.55)*21.*(1.-smoothstep(7.,14.,pixel))
      +(m.a-.5)*(48.+100.*old)-old*54.;
    if(pixel<5.){
      m=textureLod(skyFine,(q+12.*m.arg)*(576./TILE),0.);
      add+=((m.r-.55)*10.+(m.g-.55)*5.+(m.a-.5)*17.)*(1.-smoothstep(2.5,5.,pixel))*(1.+old);
    }
  }else add-=old*54.;
  float d=min(side+add,y*.85+add*.32+(n.a-.5)*105.);
  more.x=min(safe,max(0.,-d*.32));
  return d;
}
// Matter between a point and the lamp. facing: 1 where the surface looks at the lamp, -1 behind.
float shade(vec3 p,float here,float pixel,out float facing){
  float sum=0.,way=16.;
  vec3 more;
  facing=0.;
  for(int i=0;i<LIGHT_STEPS;i++){
    p+=toLamp*way;
    if(p.y>CEILING||p.y<BASE-150.)break;
    // The nearest bulges throw shadows of their own.
    float d=inside(p,pixel+way*.3,i==0,more);
    if(i==0)facing=clamp((here-d)/way,-1.,1.);
    // The farther, the wider the look: single steps must not show as terraces.
    sum+=smoothstep(-.25*way,max(more.y,.42*way),d)*way;
    way*=1.98;
  }
  return sum*DENSE*skyCover.y;
}
// Light that a point of a cloud sends to the eye, for one unit of scattering.
vec3 glowOf(vec3 p,float d,float bump,float c,float pixel){
  float facing,y=p.y-BASE,depth=shade(p,d,pixel,facing),high=clamp(y/900.,0.,1.),sum=0.,part=1.,wide=1.;
  // Light scattered many times goes deeper and forgets its direction.
  for(int i=0;i<5;i++){
    sum+=part*exp(-depth*wide)*mix(lobe(c,-.23*wide),lobe(c,.82*wide),.63);
    part*=.66;wide*=.36;
  }
  // A thin rim seen against the sun lights up, while the thick interior stays in shadow.
  float powder=1.-.33*exp(-max(0.,d)*.045)*(1.-smoothstep(.45,1.,c));
  vec3 light=mix(skyLampLow,skyLampHigh,high)*PI*sum*1.55*powder*(1.+.28*facing),more;
  // Bulges are open to the sky, little light finds its way into the creases and under ledges.
  float crease=smoothstep(-.1,.95,bump),up=clamp((d-inside(p+vec3(0.,75.,0.),max(pixel,18.),false,more))/75.,-1.,1.);
  float open=exp(-max(0.,d)/110.)*(.62+.38*crease);
  vec3 around=mix(skyBelow*.54,skyAbove,clamp(.5+.5*up,0.,1.)*(.32+.68*smoothstep(-30.,450.,y)));
  return light*(.68+.32*crease)+around*(.32+.68*open);
}
// Walks along a view. Returns light with the share of the background in alpha, and the distance.
vec4 cumulus(vec3 d,float pixelAngle,float jitter,out float where){
  if(skyCover.y==0.){where=1e4;return vec4(0.,0.,0.,1.);}
  float from=reachTo(d.y,BASE-155.),to=min(reachTo(d.y,CEILING),55e3),t=from,c=dot(d,toLamp),pass=1.,seen=0.,step_;
  vec3 light=vec3(0.);
  where=0.;
  bool inner=false;
  for(int i=0;i<VIEW_STEPS;i++){
    if(t>to||pass<.012)break;
    vec3 p=along(d,t);
    vec3 more;
    float pixel=t*pixelAngle,deep=inside(p,pixel,true,more),dense=smoothstep(0.,more.y,deep);
    if(dense>.001){
      // Lengthen steps only as the light is extinguished. Counting samples
      // instead makes grazing rays skip the bright rim behind a thin wisp.
      step_=max(7.,pixel*.95)*(1.+2.6*seen*seen);
      if(!inner)step_*=.65+.35*jitter;
      inner=true;
      float left=exp(-dense*DENSE*skyCover.y*step_),share=pass*(1.-left);
      light+=share*glowOf(p,deep,more.z,c,pixel);
      where+=share*t;seen+=share;
      pass*=left;
      t+=step_;
    }else{
      inner=false;
      t+=clamp(more.x,max(7.,pixel*1.3),2600.);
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
  vec3 lit=cloud.rgb*left+(1.-cloud.a)*air*min(vec3(1.),(1.-left)/max(vec3(.02),1.-all));
  // Marine haze fills the gaps in the distant banks and erases their outlines at the horizon.
  float mist=exp(-where/46000.)*(1.-smoothstep(21000.,49000.,where));
  return vec4(mix((1.-cloud.a)*air,lit,mist),cloud.a);
}
