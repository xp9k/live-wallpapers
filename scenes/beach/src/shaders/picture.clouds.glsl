// Fair-weather clouds. The picture shows only the lowest sixteen degrees of the sky, where clouds are
// seen from the side: they stand on curtains behind each other that come nearer with the wind,
// up to forty kilometres away. Lengths are metres.
uniform vec4 cloudTime; // number of the nearest curtain, its way so far, way to the right, age
uniform sampler2D cirrusMap;
const float curtains=4300.;
// Thickness of a cloud at a place on a curtain, 0 outside. at: to the right, above the base.
// core: the same without the flat cut below, over: how much of the cloud is above the place.
float core,over;
float heap(vec2 at,float id,float lod,bool fine){
  float w=textureLod(cloudMap,vec2(at.x/64000.,fract(id*.3819)),2.2).b;
  float tall=smoothstep(cloudCover.x,cloudCover.x+.43,w)*(.55+.45*fract(id*.7549))*cloudCover.y;
  if(tall<=0.)return 0.;
  vec2 uv=vec2(at.x/3200.+fract(id*.569),-at.y/2700.+fract(id*.231)+cloudTime.w*.00030);
  float body=textureLod(cloudMap,uv,max(lod+.6,4.2)).r-.5,high=smoothstep(-20.,260.,at.y);
  float d=(tall*1050.-at.y)/560.+body*.92*high-.45*(1.-smoothstep(.0,.34,tall));
  // Small billows only take away: added ones would float beside the cloud as crumbs.
  if(d<=0.)return 0.;
  if(fine)d-=((1.-textureLod(cloudMap,uv,max(lod+.6,2.)).r)*.32+(1.-textureLod(cloudMap,uv*3.1+vec2(.37,cloudTime.w*.0007),lod+2.4).g)*.17-.08)*(.35+.65*high);
  core=max(0.,d);
  over=max(0.,tall*1050.-at.y)/620.;
  // Flat below, where the rising air reaches its dew point.
  return core*smoothstep(-35.,45.,at.y+body*50.);
}
// Adds all clouds in a direction. Returns their light and the share of the sky behind them.
vec4 clouds(vec3 d,vec3 air,float pixel){
  vec3 sum=vec3(0.);
  float open=1.,up=d.y/length(d.xz),side=d.x/-d.z,flat_=length(vec2(d.x,d.z))/-d.z;
  float ahead=dot(d,toLamp),across=sqrt(max(0.,1.-ahead*ahead));
  vec2 toward=(toLamp-d*ahead).xy;
  toward/=max(.05,length(toward));
  float glow=2.2*haze(ahead)+.10;
  for(int i=0;i<CURTAINS;i++){
    float id=mod(cloudTime.x+float(i),4096.),far=(float(i)+1.)*curtains-cloudTime.y+1500.*(fract(id*.6180)-.5);
    if(far<2200.)continue;
    float s=far*flat_,base=820.+240.*(fract(id*.4142)-.5),y=s*up+s*s/12740000.-base;
    if(y<-80.||y>1700.)continue;
    vec2 at=vec2(far*side+cloudTime.z,y);
    float lod=max(0.,log2(far*pixel/6.2));
    float thick=heap(at,id,lod,true);
    if(thick<=0.)continue;
    float inner=core,above=over;
    // How deep the light has come: the billows before this one, and a turn of the surface to the lamp.
    float before=heap(at+toward*110.,id,lod+1.,true)*.8+heap(at+toward*330.,id,lod+2.2,false)*.9;
    float turned=clamp((inner-before*.62)*1.5+.35,0.,1.);
    float deep=inner*(.25+1.5*max(0.,ahead))+(before*1.2+above*max(0.,toward.y)*.9)*across;
    vec3 c=lampAloft*(glow*exp(-2.3*deep)+(.24+.52*turned*across)*(1.-.74*max(0.,ahead))*exp(-.36*deep));
    c+=mix(low*.33+lampAloft*.04,sky*1.25+low*.1,smoothstep(-50.,900.,y));
    // Thin parts are wisps.
    float cover=1.-exp(-8.5*thick*thick/(thick+.22));
    // Fades in out of the haze at the far end and before it leaves over the top.
    cover*=(1.-smoothstep(float(CURTAINS)*curtains-6000.,float(CURTAINS)*curtains,far))*smoothstep(2200.,3000.,far);
    c=mix(c,air,1.-exp(-s/34000.));
    sum+=open*cover*c;
    open*=1.-cover;
    if(open<.02)break;
  }
  return vec4(sum,open);
}
// Ice clouds nine kilometres high, drawn out by the wind.
float cirrus(vec3 d){
  float up=d.y/length(d.xz),s=6370000.*(sqrt(up*up+2.*9200./6370000.)-up);
  vec2 q=vec2(d.x,-d.z)/length(d.xz)*s;
  q.x+=cloudTime.z*1.4;
  float a=texture(cirrusMap,q/vec2(89600.,150000.)+vec2(.13,.2)).r,b=texture(cirrusMap,q.yx/vec2(120000.,44800.)+vec2(.61,.37)).r;
  return max(0.,a*.75+b*.4+cloudCover.z)*cloudCover.w*smoothstep(.012,.09,up);
}
