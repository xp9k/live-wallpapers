// Fair-weather clouds. The picture shows only the lowest sixteen degrees of the sky, where clouds are
// seen from the side: they stand on curtains behind each other that come nearer with the wind,
// up to forty kilometres away. Lengths are metres.
uniform vec4 cloudTime; // number of the nearest curtain, its way so far, way to the right, age
uniform vec4 iceWay;    // position of each layer of cirrus in its own tile
uniform sampler2D cirrusMap;
const float curtains=4300.;
// Thickness of a cloud at a place on a curtain, 0 outside. at: to the right, above the base.
// At the scale of a street the moisture sets the height. Smaller cells break
// the street into clusters and rise through them at different speeds.
float heap(vec2 at,float id,float lod,bool fine,out float relief){
  relief=0.;
  float x=(at.x-.19*at.y)/64000.,age=cloudTime.w;
  float w=textureLod(cloudMap,vec2(x,fract(id*.3819)),2.6).b;
  if(w<cloudCover.x-.25)return 0.;
  vec3 bank=textureLod(cloudMap,vec2(3.*x,fract(id*.631)+.0225+age*.0007),max(3.8,lod-1.)).rgb;
  // A new thermal starts at the base. Its supply peaks and fades locally,
  // with a delay at the top. One filtered sample serves the whole profile.
  vec2 phase=vec2(13.*x+fract(id*.733),fract(id*.417)+age*.0032-at.y/6700.);
  vec3 cell=textureLod(cloudMap,phase,max(3.6,lod+.4)).rgb-.5;
  float lift=.64*cell.r+.36*cell.b;
  float moisture=.68*w+.32*bank.b+.33*(bank.r-.5)+.28*lift;
  float tall=smoothstep(cloudCover.x,cloudCover.x+.36,moisture)*
    (.50+.45*fract(id*.7549))*cloudCover.y;
  if(tall<=0.)return 0.;
  vec2 uv=vec2(20.*x+fract(id*.569)-age*.0011,-at.y/2700.+fract(id*.231)+.135+age*.0041)
    +.13*(bank.br-.5)+vec2(.036*cell.b,.049*lift);
  vec3 body=textureLod(cloudMap,uv,max(lod,2.4)).rgb-.5;
  float high=smoothstep(-60.,320.,at.y),grown=smoothstep(.0,.38,tall);
  float top=tall*1020.+(body.r*460.+bank.r*110.-72.+210.*lift)*(.35+.65*high);
  float base=at.y+95.*(bank.g-.5)+body.b*74.+body.r*43.+88.*lift;
  float d=min(top-at.y,base*1.9+50.)-125.*(1.-grown);
  if(d<=-65.)return 0.;
  if(fine){
    vec3 crust=textureLod(cloudMap,uv*2.+body.br*.045+vec2(.37-age*.0025,.1125+age*.0036),lod+.5).rgb-.5;
    d+=(crust.r*102.+crust.g*54.+crust.b*(78.-85.*lift))*(.56+.44*high);
    // Knobs see more open sky than the recesses between them.
    relief=clamp(.65*body.g+.7*crust.r+.5*crust.g,-.65,.65);
  }
  return max(0.,d/430.)*grown*(1.+.64*lift);
}
// Adds all clouds in a direction. Returns their light and the share of the sky behind them.
vec4 clouds(vec3 d,vec3 air,float pixel){
  vec3 sum=vec3(0.);
  float open=1.,side=d.x/-d.z,slope=d.y/-d.z;
  float ahead=dot(d,toLamp),across=sqrt(max(0.,1.-ahead*ahead));
  vec2 toward=toLamp.xy+vec2(side,slope)*toLamp.z;
  toward/=max(.05,length(toward));
  float glow=2.2*haze(ahead)+.10;
  for(int i=0;i<CURTAINS;i++){
    float id=mod(cloudTime.x+float(i),4096.);
    // Intersect a tilted plane moving with the wind. Its orientation changes
    // from one bank to the next, so their bases recede towards different points.
    float lean=.82*(fract(id*.717)-.5);
    float row=(float(i)+1.)*curtains-cloudTime.y+2100.*(fract(id*.6180)-.5);
    float far=row/(1.+lean*side);
    if(far<1450.||far*slope>3500.)continue;
    float x=far*side+cloudTime.z;
    vec3 bend=textureLod(cloudMap,vec2(x/32000.,fract(id*.251+.47)),4.2).rgb-.5;
    float distance_=far*(1.+.29*bend.r+.14*bend.b),s=distance_*sqrt(1.+side*side);
    float base=795.+550.*(fract(id*.4142)-.5)+240.*bend.b;
    float y=distance_*slope+s*s/12740000.-base;
    if(y<-200.||y>1730.)continue;
    vec2 at=vec2(x,y);
    float lod=max(0.,log2(far*pixel/6.2));
    float relief,unused;
    float thick=heap(at,id,lod,true,relief);
    if(thick<=0.)continue;
    // How deep the light has come: the billows before this one, and a turn of the surface to the lamp.
    float before=heap(at+toward*95.,id,lod+.7,true,unused),above=heap(at+toward*320.,id,lod+1.8,false,unused);
    float turned=clamp((thick-before)*1.65+.46,0.,1.);
    float deep=thick*(.20+1.5*max(0.,ahead))+(before*.87+above*.68)*across;
    float high=smoothstep(-90.,540.,y);
    vec3 c=lampAloft*(glow*exp(-2.5*deep)+(.16+.66*turned*across)*(1.-.78*max(0.,ahead))*exp(-.47*deep))*(.55+.45*high);
    c+=mix(low*.55+sky*.29,sky*.96+low*.29,high);
    c*=1.+.32*relief;
    // Thin parts are wisps.
    float cover=1.-exp(-9.4*thick*thick/(thick+.18));
    // Fades in out of the haze at the far end and before it leaves over the top.
    float end=float(CURTAINS)*curtains;
    cover*=(1.-smoothstep(end-6200.,end-1100.,row))*smoothstep(1700.,3350.,far);
    c=mix(c,air,1.-exp(-s/27500.));
    sum+=open*cover*c;
    open*=1.-cover;
    if(open<.02)break;
  }
  // Distant congestus seen through marine haze. A single soft silhouette also
  // keeps the horizon populated when only the nearest banks are drawn.
  if(slope<.085&&open>.02){
    float x=side*.57+cloudTime.z/64000.;
    vec3 hills=textureLod(cloudMap,vec2(x,.555+cloudTime.w*.0005),.6).rgb;
    float height=smoothstep(cloudCover.x-.13,cloudCover.x+.24,hills.b*.52+hills.r*.48);
    float edge=.010+.025*height*cloudCover.y+.015*(hills.g-.5);
    float distant=smoothstep(.002,.021,slope)*(1.-smoothstep(edge-.005,edge+.004,slope))*height*.22;
    sum+=open*distant*(sky*.9+lampAloft*(.23+min(.9,.35*haze(ahead))));
    open*=1.-distant;
  }
  return vec4(sum,open);
}
// Ice clouds nine kilometres high, drawn out by the wind.
float cirrus(vec3 d){
  float up=d.y/length(d.xz),s=6370000.*(sqrt(up*up+2.*9200./6370000.)-up);
  vec2 q=vec2(d.x,-d.z)/length(d.xz)*s;
  float a=texture(cirrusMap,q/vec2(89600.,150000.)+vec2(.13,.2)+iceWay.xy).r;
  float b=texture(cirrusMap,q.yx/vec2(120000.,44800.)+vec2(.61,.37)+iceWay.zw).r;
  return max(0.,a*.75+b*.4+cloudCover.z)*cloudCover.w*smoothstep(.012,.09,up);
}
