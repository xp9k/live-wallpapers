in vec2 uv,at;
flat in vec4 kind,field;
flat in vec2 more;
out vec4 colour;
uniform sampler2D beasts;
float dice(float a,float b){return fract(sin(a*127.1+b*311.7)*43758.5453);}
// How much the plants of the painting hide of an animal that is "deep" in the thicket, 0..1. The map
// (build/picture/thicket.py) holds the hedge at the tree, the tall grass at the shelter and the meadow at the
// lower left; it moves with their paint.
uniform sampler2D thicket,soften;
float plants(vec2 p,float deep){
  if(deep<=0.)return 0.;
  vec3 give=textureLod(soften,p/size,0.).rgb;
  p-=sway(p,give.g,give.b);
  bool tree=p.x>1000.,meadow=p.y>560.;
  vec4 part=tree?vec4(1060.,430.,220.,150.):meadow?vec4(20.,580.,280.,140.):vec4(585.,395.,71.,55.);
  vec2 q=p-part.xy;
  if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,part.zw)))return 0.;
  q=clamp(q,vec2(.3),part.zw-.3)+vec2(0.,tree?0.:meadow?150.:290.);
  float order=textureLod(thicket,q/vec2(280.,345.),0.).r;
  return smoothstep(order-.014,order+.014,deep);
}
// Short grass before the feet of an animal: there it is not drawn.
float hidden(vec2 p){
  float up=field.z+field.x*.10+1.-p.y,wide=field.y,edge=.6/pixels,cover=smoothstep(-edge,edge,field.x*.12-up),push=wind(p).x*.05;
  for(float row=0.;row<4.;row++){
    float w=wide*(1.+row*.45);
    for(float i=-1.;i<=1.;i++){
      float cell=floor(p.x/w+row*.37)+i,a=dice(cell,row),b=dice(cell,row+7.);
      float tall=field.x*(.25+.95*a*a),h=up/tall;
      if(h>1.||h<0.)continue;
      float middle=(cell+.5-row*.37)*w+((b-.5)*.8+push*h)*up,side=.30*w*(1.-h*h);
      cover=max(cover,1.-smoothstep(-edge,edge,abs(p.x-middle)-side));
    }
  }
  return cover;
}
// A tuft of single blades, in the greens of the meadow around it: field.x high, box wide.
vec4 tuft(vec2 p,float half_){
  vec4 sum=vec4(0.);
  float edge=.6/pixels;
  for(float i=0.;i<15.;i++){
    float a=dice(i,field.w),b=dice(i+31.,field.w),c=dice(i+67.,field.w);
    float order=i/14.,off=(a*2.-1.)*half_*.55,tall=field.x*(.42+.58*b)*(1.-.35*abs(a*2.-1.));
    float up=field.z+order*2.4+(c-.5)*1.6-p.y,h=up/tall;
    if(h<0.||h>1.)continue;
    float lean=(a*2.-1.)*.42+(c-.5)*.35,bend=lean*.9+wind(vec2(field.w,field.z)).x*.16+breeze.x*.05*sin(breeze.y*3.+i*2.1);
    float middle=field.w+off+up*lean*.45+tall*bend*h*h,side=field.y*(.55+.45*c)*(1.-h)*(.55+1.5*h*(1.-h)+.45*(1.-h));
    float d=p.x-middle,cover=1.-smoothstep(-edge,edge,abs(d)-side);
    if(cover<=0.)continue;
    // Dark at the foot, bright where the light falls on one side of the blade.
    vec3 green=c<.4?vec3(.36,.50,.19):c<.8?vec3(.50,.63,.28):vec3(.64,.72,.38);
    green=mix(vec3(.25,.36,.15),green,smoothstep(.0,.42,h))*(d<side*.15?1.:.80);
    sum=mix(sum,vec4(green,1.),cover);
    sum.a=max(sum.a,cover);
  }
  return sum;
}
void main(){
  if(more.y>.5){
    vec4 c=tuft(at,more.y);
    if(c.a<.004)discard;
    colour=vec4(toScreen(relight(toLinear(c.rgb),1.,kind.y,kind.x)),1.)*c.a;
    return;
  }
  vec4 c=texture(beasts,uv);
  if(c.a<.004)discard;
  if(field.x>1.&&at.y>field.z-field.x*1.2-2.){
    c*=1.-hidden(at);
    if(c.a<.004)discard;
  }
  c*=1.-plants(at,-more.y);
  if(c.a<.004)discard;
  // The drawing is in the colours of full sun; its twin says how much of the lamp reaches it, what
  // shines by itself, and which rim the lantern of the shelter lights.
  vec4 twin=texture(beasts,uv+vec2(kind.z,0.));
  vec3 light=twin.rgb/max(twin.a,.004),paint=toLinear(clamp(c.rgb/c.a,0.,1.));
  vec3 now=relight(paint,1.,light.r*kind.y,kind.x)+paint*light.g*.55;
  // By night the painter keeps his figures readable.
  now+=paint*domeTone*(.85*phase.w+.45*phase.z)*(1.-kind.x*2.);
  now+=(paint*.8+.06)*vec3(1.,.56,.20)*light.b*more.x;
  colour=vec4(toScreen(now),1.)*c.a;
}
