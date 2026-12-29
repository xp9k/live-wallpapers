// The grey deck of bad weather, lightning and the haze of rain, the same in both versions of the scene.
// Lengths are metres.
uniform vec4 weather;    // share of the sky that is covered, thickness of the deck, rain, wetness of the ground: 0..1
uniform vec4 weatherWay; // rim, rain shafts, unused, clock of the rain
uniform vec4 deckFlow[5]; // two tile offsets per vector, including shear
uniform vec4 weatherFlash; // unit vector to the lightning, its power
uniform vec3 weatherSpot;  // its place to the right and towards the viewer, how far it lights the clouds
const vec3 flashTint=vec3(.70,.82,1.);
const mat2 deckTurn=mat2(.829,.559,-.559,.829);
// How far the base hangs down at a place, 0..1. rough: size of the footprint of a pixel there.
float deckBase(vec2 q,float rough){
  // The upper layer travels across the lower current. Where they meet,
  // lobes deepen and break up at the bottom of the deck.
  vec2 bend=vec2(textureLod(cloudMap,q/23000.-deckFlow[0].xy+.31,5.).b,textureLod(cloudMap,q/19000.-deckFlow[0].zw+.77,5.).b)-.5;
  vec2 p=deckTurn*q+bend*3400.;
  float big=textureLod(cloudMap,p/19000.-deckFlow[1].xy,max(3.6,log2(rough/37.))).b;
  float lump=textureLod(cloudMap,p.yx/7600.-deckFlow[1].zw+vec2(.13,.57),max(3.,log2(rough/15.))).r;
  // The smaller curls ride a faster current below the main deck.
  float knob=textureLod(cloudMap,p/3300.-deckFlow[2].xy+vec2(.71,.22),max(2.4,log2(rough/6.4))).r;
  float torn=textureLod(cloudMap,p.yx/2100.-deckFlow[2].zw+vec2(.05,.63),max(2.4,log2(rough/4.1))).b;
  return smoothstep(.18,.82,big*.30+lump*.35+knob*.20+torn*.15);
}
// Curtains of rain that cross the view with the wind, near ones faster: how thick they are, 0..1. way: to the right and
// up, in shares of the distance. They hang as aslant as the drops fall.
float rainSheet(vec2 way){
  float x=way.x+way.y*.4;
  float near=textureLod(cloudMap,vec2(x*.16-weatherWay.w*.0075,.11+way.y*.13),4.4).b,far=textureLod(cloudMap,vec2(x*.37-weatherWay.w*.005,.67+way.y*.30),4.2).b;
  return smoothstep(.28,.72,.6*near+.4*far);
}
// Light of a flash that rain and air scatter, wide around it.
vec3 rainGlow(vec3 d){return flashTint*weatherFlash.w*(.05+.26*exp(-16.*(1.-dot(d,weatherFlash.xyz))));}
// Light of the sky under the deck at its rim, where rain and distance hide everything.
vec3 deckRim(vec3 d,vec3 light){
  float a=d.x/max(.2,length(d.xz))*.5,uneven=textureLod(cloudMap,vec2(a*.35-weatherWay.x,.37),4.).b-.5;
  float sheet=weather.z>0.?rainSheet(d.xy/max(.2,-d.z))-.45:0.;
  return light*(mix(1.,.60,weather.y)+.20*uneven*weather.y-.14*sheet*weather.z);
}
// The deck in a direction above the horizon, and the share of what is seen behind it. light: radiance
// below a thin deck, pixel: angle of a pixel, at: its place in the picture.
vec4 deck(vec3 d,vec3 light,float pixel,vec2 at){
  float up=max(d.y,.0025),thick=weather.y,high=mix(1300.,900.,thick),deep=mix(380.,520.,thick);
  float far=2.*high/(up+sqrt(up*up+2.*high/6360e3)),near=far*(1.-deep/high);
  vec2 way=d.xz;
  float rough=pixel*far/sqrt(up),part=(far-near)/float(DECK),open=1.,here=0.,bright=0.,base=0.;
  float wide=textureLod(cloudMap,way*mix(near,far,.4)/47000.-deckFlow[4].xy+vec2(.4,.1),4.).b,before=-1.,past=0.;
  // The view climbs through hanging parts of the base: soft at their rims, thick and dark inside.
  // Looks that begin a little apart from pixel to pixel leave no steps in it.
  float shift=(fract(52.9829189*fract(dot(at,vec2(.06711056,.00583715))))-.5)*.7;
  for(int i=0;i<=DECK;i++){
    float k=clamp((float(i)+shift)/float(DECK),0.,1.),t=mix(near,far,k),f=deckBase(way*t,max(rough,part*.85)),in_=f-1.+k;
    // How much of the cloud lies on the way from the last look to this one.
    float a=min(before,in_),b=max(before,in_),deep_=b<=0.||i==0?0.:a>=0.?.5*(a+b):.5*b*b/(b-a);
    float middle=a>=0.||b<=0.?.5:in_>before?1.-.5*b/(b-a):.5*b/(b-a),own=mix(past,f,middle);
    before=in_;past=f;
    if(deep_<=0.)continue;
    float cover=1.-exp(-deep_*150./float(DECK)),dark=1.05*own+1.*(wide-.4);
    float share=open*cover;
    bright+=share*exp(-max(0.,dark)*mix(.8,2.2,thick));
    here+=share*t;base+=share*f;
    open*=1.-cover;
    if(open<.02)break;
  }
  bright+=open*exp(-max(0.,wide-.4)*mix(.6,1.8,thick));
  here+=open*far;
  float thin=bright;
  float dark=clamp(1.-bright,0.,1.);
  // A storm is darkest overhead, its far rim lets some light in.
  bright*=1.-.52*thick*thick*smoothstep(.03,.27,up);
  // Diffuse illumination through the upper layer. Low lobes shade their neighbours
  // on the side opposite the sun, even when its disc has disappeared.
  vec2 sampleAt=way*here;
  float nearby=deckBase(sampleAt+toLamp.xz*480.,max(rough,175.));
  float relief=clamp(nearby-base,-.38,.38);
  float lit=(1.-thick)*smoothstep(-.05,.26,toLamp.y);
  bright*=1.+lit*(.72*relief+.24*(.55-wide))-.34*(base-.55);
  vec3 c=light*bright*mix(vec3(1.),vec3(.84,.94,1.04),dark*(.5+.5*thick));
  // Rags of cloud below the base, faster than the deck.
  float low=(high-deep)*.7/up,small=pixel*low/sqrt(up);
  vec2 r=way*low;
  float rag=textureLod(cloudMap,r/6400.-deckFlow[3].xy,max(1.8,log2(small/12.5))).b*.49
    +textureLod(cloudMap,r.yx/2200.-deckFlow[3].zw+.4,max(1.8,log2(small/4.3))).b*.51;
  float torn=smoothstep(.43,.78,rag+.2*(base-.5))*(.67+.33*smoothstep(.2,.9,thick))*smoothstep(.02,.10,up);
  c*=1.-.41*torn;
  if(weatherFlash.w>0.){
    // Lightning shines from inside: thin places near it glow, the hanging ones stay dark before them.
    vec2 off=(way*here-weatherSpot.xy)/weatherSpot.z;
    float away=length(off);
    c+=flashTint*weatherFlash.w*(.05+2.6*thin*thin*thin)*(1.1*exp(-1.3*away)+.10/(1.+.12*away*away));
  }
  // Air and falling rain before it.
  float sheet=weather.z>0.?rainSheet(d.xy/max(.2,-d.z)):0.;
  float seen=exp(-min(here,60e3)*mix(1./30e3,(.45+1.1*sheet)/7000.,weather.z*weather.z));
  c=mix(deckRim(d,light)+rainGlow(d),c,seen);
  // Far showers hang from the base, seen while it does not rain here.
  // Each one is ragged at its sides and fades into the cloud that it falls from.
  float aside=way.x/max(.2,-way.y)*.42-weatherWay.y+up*.3;
  float shaft=textureLod(cloudMap,vec2(aside,.83),4.6).b+.22*(textureLod(cloudMap,vec2(aside*3.7,.31+up*.6),3.).b-.5);
  c*=1.-.24*weather.z*smoothstep(.40,.95,shaft)*(1.-smoothstep(.02,.20,up+.10*(base-.5)))*smoothstep(.0,.03,up)*(1.-.7*weather.z);
  // Gaps close from the thin places last.
  float closed=smoothstep(1.,1.4,.55*wide+.45*base+1.5*weather.x);
  return vec4(c*closed,1.-closed);
}
// The deck from a picture of half the size. Four looks average the small shifts of deck(), which would be seen as dots.
vec4 deckFrom(sampler2D map,vec2 at){
  vec2 part=.8/vec2(textureSize(map,0));
  return .25*(texture(map,at+part)+texture(map,at-part)+texture(map,at+part*vec2(1.,-1.))+texture(map,at+part*vec2(-1.,1.)));
}
// The same without its relief, for mirrors on rough water. clear: what an open sky would send.
vec3 deckMirror(vec3 d,vec3 light,vec3 clear){
  float soft=textureLod(cloudMap,d.xz*900./max(d.y,.06)/17000.-deckFlow[4].zw,4.6).b;
  vec3 c=mix(deckRim(d,light),light*exp(-mix(.3,1.15,weather.y)*(.15+.8*soft)),smoothstep(0.,.3,d.y));
  c+=rainGlow(d)+flashTint*weatherFlash.w*.35*exp(-70.*(1.-dot(d,weatherFlash.xyz)));
  return mix(clear,c,smoothstep(.1,.85,weather.x));
}
// Light of a flash that comes to a sheet with this normal.
vec3 flashLight(vec3 n){return flashTint*weatherFlash.w*(.10+.14*max(0.,dot(n,normalize(weatherFlash.xyz+vec3(0.,.55,0.)))));}
// Rings that drops leave on still water: slopes to the right and out to sea. Two nets of cells, every
// cell has one ring after another, each in another place. width: footprint of a pixel.
float drops(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec2 rainRings(vec2 q,float width){
  vec2 sum=vec2(0.);
  float seen=weather.z*(1.-smoothstep(.006,.022,width));
  if(seen<=.01)return sum;
  for(int i=0;i<2;i++){
    vec2 at=i==0?q/.19:deckTurn*q/.27+7.3,cell=floor(at);
    float own=drops(vec3(cell,float(i)*17.+3.)),turn=weatherWay.w*(i==0?1.7:1.3)+own*31.,age=fract(turn),n=floor(turn);
    if(drops(vec3(cell,n+91.))>.35+.6*weather.z)continue;
    vec2 off=at-cell-.5-.34*(vec2(drops(vec3(cell,n)),drops(vec3(cell.yx,n+5.)))-.5);
    float far=length(off),r=.33*sqrt(age),x=(far-r)/.055;
    sum+=off/max(far,.01)*sin(x*2.2)*exp(-x*x*.5)*(1.-age)*(1.-smoothstep(.36,.42,far));
  }
  return sum*.55*seen;
}
// Share of the light that comes through falling rain over a distance: in a shower the horizon turns pale, in a
// storm the sea is lost in it after some hundred metres.
float rainPass(float far,vec2 way){
  if(weather.z<=0.)return 1.;
  return exp(-far*pow(weather.z,2.2)/230.*(.6+.8*rainSheet(vec2(way.x,0.))));
}
