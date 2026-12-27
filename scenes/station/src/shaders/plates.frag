// One painted plate in the light of the hour. BACK, MIDDLE or FRONT is defined by plates.js, PLATE is its picture.
uniform sampler2D PLATE,cover,soften,plan,lit,crown,heads;
uniform vec4 wood;       // box of the conifers behind the left branch
#ifdef CANOPY
uniform sampler2D conifers;
#endif
uniform float hour;     // 0..24
uniform float veil;     // how much of the land lies in the shadow of clouds
uniform vec4 lantern;   // the hanging lamp: pixel, light now, 0
in vec2 at;
out vec4 colour;

const float c=.94962,s=.31338;                       // the viewer looks this far to the right of the rails
const vec3 eye=vec3(0.,1.95,0.),lamp=vec3(8.2,3.95,-16.25);
const vec3 warm=vec3(1.,.56,.20);
vec3 ray(vec2 p){float side=(p.x-640.)/1000.;return vec3(s+side*c,(397.-p.y)/1000.,side*s-c);}
// A crisp edge one pixel wide. grain: the most that a pixel can span, for the seams between two planes.
float grain=1e3;
float even(float edge,float x){float w=clamp(fwidth(x)*.75,1e-5,grain);return smoothstep(edge-w,edge+w,x);}
float luma(vec3 v){return dot(v,vec3(.3,.59,.11));}
// Light that a face takes from a lamp at this cosine. Low light still shows, as painters do it.
float facing(float d){d=max(d,0.);return 1.35*d/(d+.35);}

// A moving plate is read between its pixels: a filter that keeps the edges sharp.
vec4 sharp(sampler2D plate,vec2 uv){
  vec2 all=vec2(textureSize(plate,0)),p=uv*all,mid=floor(p-.5)+.5,f=p-mid;
  vec2 a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),m=b+d;
  vec2 u=(mid-1.)/all,v=(mid+d/m)/all,w=(mid+2.)/all;
  vec4 sum=textureLod(plate,vec2(v.x,u.y),0.)*m.x*a.y+textureLod(plate,vec2(u.x,v.y),0.)*a.x*m.y
    +textureLod(plate,v,0.)*m.x*m.y+textureLod(plate,vec2(w.x,v.y),0.)*e.x*m.y+textureLod(plate,vec2(v.x,w.y),0.)*m.x*e.y;
  return clamp(sum/(m.x*a.y+a.x*m.y+m.x*m.y+e.x*m.y+m.x*e.y),0.,1.);
}

const vec4 steel=vec4(0.,398.,720.,322.);            // the part of the painting in heads.webp
#ifndef BACK
// Posts of the shelter: where they stand.
const vec2 posts[4]=vec2[4](vec2(7.52,-20.78),vec2(7.22,-12.95),vec2(9.5,-20.3),vec2(9.5,-13.6));
// 1 where nothing of the shelter stands between a place and a light, l: way to it, longest: where it ends.
float free(vec3 p,vec3 l,float longest){
  float open=1.,flat1=length(l.xz)+1e-4,flat2=flat1*flat1;
  // All of it stands in a circle, most ways pass it by.
  vec2 mid=vec2(8.4,-17.)-p.xz;
  float ahead=dot(mid,l.xz)/flat1;
  if(abs(mid.x*l.z-mid.y*l.x)>4.8*flat1||ahead<-4.8||(ahead-4.8)*l.y>4.9*flat1)return 1.;
  for(int i=0;i<4;i++){
    vec2 to=posts[i]-p.xz;
    float t=dot(to,l.xz)/flat2,side=abs(to.x*l.z-to.y*l.x)/flat1;
    float hit=(1.-even(.13,side))*step(.25,t*flat1)*step(t,longest)*step(p.y+l.y*t,4.7);
    open*=1.-hit;
  }
  // The low wall at the far end.
  float t=(-21.-p.z)/(l.z-1e-5);
  vec3 q=p+l*t;
  open*=1.-step(.2,t)*step(t,longest)*even(7.5,q.x)*(1.-even(9.6,q.x))*(1.-even(2.35,q.y));
  return open;
}
// The roof: two sheets that fall to a valley in the middle. As wide as its painted shadow at 14:00.
float roofed(vec3 p,vec3 l){
  float open=1.;
  for(int i=0;i<2;i++){
    float slope=i==0?-.133:.117,x0=6.,y0=4.3;
    float t=(y0+slope*(p.x-x0)-p.y)/(l.y-slope*l.x);
    vec3 q=p+l*t;
    if(t<0.||abs(q.z+15.45)>5.9)continue;
    float on=even(-21.,q.z)*(1.-even(-9.9,q.z));
    if(i==0){
      // With the hole that the years have torn.
      vec2 hole=(q.xz-vec2(4.5,-13.6))/vec2(.62,.95);
      on*=even(1.95,q.x)*step(q.x,6.)*even(1.,length(hole)+.16*sin(atan(hole.y,hole.x)*5.));
    }else on*=step(6.,q.x)*(1.-even(10.4,q.x));
    open*=1.-on;
  }
  return open;
}
// Crowns above the place: leaf shapes of shade with sunny holes, which rock with the wind.
float crowns(vec3 p,vec3 l){
  if(l.y<.1)return 1.;
  float t=(9.-p.y)/l.y;
  vec2 h=p.xz+l.xz*t;
  float near=max(1.-length((h-vec2(11.5,-10.))/vec2(7.5,8.)),1.-length((h-vec2(-8.6,-23.))/vec2(6.,7.)));
  // Trees that stand behind the viewer.
  float behind=h.y>1.?smoothstep(.50,.74,textureLod(crown,h/46.+.21,0.).g)*smoothstep(1.,6.,h.y):0.;
  float thick=max(smoothstep(0.,.45,near),behind)*smoothstep(.1,.2,l.y);
  if(thick<=.01)return 1.;
  vec2 rock=breeze.x*.10*vec2(sin(breeze.y*1.3+h.y*.7),sin(breeze.y*1.7+h.x*.6));
  float leaves=textureLod(crown,(h+rock)/3.6,log2(max(1.,grain*70.))).r;
  return 1.-even(1.-.80*thick,leaves);
}
// The railcar.
float railcar(vec3 p,vec3 l){
  vec3 a=(vec3(-3.85,-.2,-50.)-p)/(l+1e-5),b=(vec3(-1.,3.6,-33.)-p)/(l+1e-5),near=min(a,b),far=max(a,b);
  float span=min(far.x,min(far.y,far.z))-max(near.x,max(near.y,max(near.z,0.)));
  return 1.-even(0.,span);
}
// Light of the hanging lamp on a place with a face, in four clear steps of a brush.
float glow(vec3 p,vec3 n){
  vec3 l=lamp-p;
  float d=dot(l,l),e=dot(n,l);
  if(e<=0.||d>83.)return 0.;       // too far for the first step
  e*=11./(sqrt(d)*(d+1.5))*smoothstep(-1.4,.7,l.y);
  float tone=e*3.2,low=floor(tone);
  return min((low+smoothstep(.42,.58,tone-low))/3.2,1.6);
}
#endif

void main(){
  vec2 uv=at/size;
  // The level of detail is told, never guessed from the neighbours: a leaf ends in the middle of them.
  float fine=max(0.,log2(3./pixels));
#ifdef CONIFERS
  // Each crown responds to the gust at its tip. Bend sideways from a fixed base,
  // fading to zero before the first tower and the little tree on the railcar.
  float height=clamp((298.-at.y)/47.,0.,1.);
  float soft=height*height*(1.-smoothstep(246.,250.,at.x));
  float tip=196.+23.*smoothstep(208.,214.,at.x)+12.*smoothstep(224.,230.,at.x)+16.*smoothstep(236.,242.,at.x);
  float push=gust(vec2(tip,260.))-.65+.22*sin(breeze.y*1.3+tip*.17);
  vec2 from=at-vec2(soft*breeze.x*push,0.);
  uv=from/size;
#elif defined(MIDDLE)
  float soft=0.;
  vec2 from=at;
#else
  vec3 give=textureLod(soften,uv,0.).rgb;
#ifdef FRONT
  float soft=give.g;
#else
  float soft=give.r;
#endif
  vec2 from=at-sway(at,soft,give.b);
  uv=from/size;
#endif
  vec2 source=uv;
#ifdef CONIFERS
  source=(from-wood.xy)/wood.zw*vec2(1.,.5);
  if(source.y<.05)discard;  // leave a margin at the join between paint and masks
  vec2 masks=textureLod(PLATE,source+vec2(0.,.5),fine).gb;
  float shown=masks.x;
#elif defined(FRONT)
  float shown=textureLod(cover,uv,fine).b;
#elif defined(MIDDLE)
  float shown=textureLod(cover,uv,fine).g;
#else
  float shown=textureLod(cover,uv,fine).r;
#ifdef CANOPY
  // The cut follows the moving branch. Individual leaves already use this cut in leaves.py.
  vec2 local=(from-wood.xy)/wood.zw;
  if(local.y>.05&&all(lessThan(abs(local-.5),vec2(.5))))
    shown*=textureLod(conifers,vec2(local.x,.5+.5*local.y),fine).r;
#endif
#endif
  if(shown<.004)discard;
  vec3 paint=soft*breeze.x>.02&&pixels>2.4?sharp(PLATE,source).rgb:textureLod(PLATE,source,max(0.,fine-.4)).rgb;

  // Leaves tell their light by their tone, everything else by its plane.
  float tone=luma(paint),leafy=smoothstep(.02,.11,paint.g-max(paint.r,paint.b)),painted=smoothstep(.20,.62,tone);
  float ahead=toLamp.x*s-toLamp.z*c,behind=smoothstep(.35,.95,-ahead),against=smoothstep(.05,.8,ahead);
  float leaf=leafy,changed=smoothstep(0.,1.,abs(hour-14.)/.9),was=painted,now=painted,far=0.,open=1.,lampLight=0.,takes=0.,shine=0.;
  vec3 through=vec3(0.);
  // red: distance, green: rim of the crowns, blue: rim of the plants in front.
#ifdef BACK
  vec2 land=textureLod(lit,uv,0.).rg;
  float rim=land.g;
  far=land.r;
#ifdef CONIFERS
  rim=masks.y;
  far=max(.30,far);
#endif
  leaf=max(leafy,step(far,.7));       // nothing but plants, whatever their tone
#elif defined(FRONT)
  float rim=textureLod(lit,uv,0.).b;
#else
  float rim=.35;
#endif
  // Leaves: broad light from the front, dark masses with glowing edges against the light.
  float level=mix(painted,smoothstep(.02,.62,painted)*.98,behind);
  level*=1.-.78*against;
  vec2 sunward=(at-vec2(318.,372.))/vec2(520.,420.);
  float beside=.35+.65*exp(-dot(sunward,sunward));
  float edge=against*(rim*(.10+1.1*painted)+.15*painted*painted)*beside;
  now=mix(painted,level,smoothstep(0.,1.,abs(hour-14.)/2.));

#ifndef BACK
  vec2 face=textureLod(plan,uv,0.).rg;
  int plane=int(face.r*255./16.+.5);
#ifdef FRONT
  // Ivy before the shelter hangs from the roof, only the lowest of it climbs on the back wall.
  if(plane>3&&(plane!=9||at.y<364.)){
    if(plane>5)takes=1.;                       // its flowers and bits of wood see the lamp as well as its leaves
    plane=0;
  }
#endif
  if(plane>0){
    vec3 way=ray(from),n=vec3(0.,1.,0.),p;
    // Even in the painted shade there is some sun, thrown back by the ground.
    float share=max(face.g,.08);
    if(plane==1)p=way*(.845-eye.y)/way.y;                                          // top of the platform
    else if(plane==2)p=way*(-.1-eye.y)/way.y;                                      // ground
    else if(plane==3){p=way*3.36/way.x;n=vec3(-1.,0.,0.);}                         // wall of the platform
    else if(plane==9){p=way*9.4/way.x;n=vec3(-1.,0.,0.);}                          // back wall
#ifdef MIDDLE
    else if(plane==4){p=way*-33./way.z;n=vec3(0.,0.,1.);}                          // railcar
    else if(plane==5){p=way*-1./way.x;n=vec3(1.,0.,0.);}
    else if(plane<=8){
      vec2 post=plane==8?at.x<860.?posts[2]:posts[3]:at.x<740.?posts[0]:posts[1];
      p=way*(post.x*s-post.y*c);p=vec3(post.x,min(p.y,2.1),post.y);n=plane==6?vec3(-1.,0.,0.):vec3(0.,0.,1.);
    }
    else if(plane==10){p=way*-20.4/way.z;n=vec3(0.,0.,1.);}                        // side wall
    else if(plane==11){p=way*13.5;n=vec3(0.,-1.,0.);}                              // below the roof
    else if(plane==12){p=way*3.45/way.x;n=vec3(-1.,0.,0.);}                        // boards of the eaves
    else if(plane==13){p=way*-9.3/way.z;n=vec3(0.,0.,1.);}
    else if(plane==14){p=way*8.7/way.x;n=normalize(vec3(-.4,.8,.3));}              // bench
    else{p=way*11.;n=normalize(vec3(-.35,0.,.93));}                                // name of the station
#endif
    float away=length(p);
    grain=away*(1.+away*.7)/(800.*pixels);
    p+=eye;
#ifdef MIDDLE
    if(plane>5)leaf=leafy=0.;                  // ivy painted on the wood has its light
#endif
    float faced=dot(n,toLamp);
    if(max(lampTone.r,lampTone.b)>.004&&(faced>0.||leafy>0.)){
      // The first sun comes from behind the viewer so low that the shelter would throw nothing but slivers and bars.
      float falls=ahead>0.?1.:smoothstep(.18,.34,toLamp.y);
      if(falls>0.){
        if(plane!=2&&plane<11||plane==14)open=roofed(p,toLamp);
        if(plane!=3&&plane<11||plane==14)open*=free(p,toLamp,1e3);
        open=mix(1.,open,falls);
      }
      if(plane<=2)open*=railcar(p,toLamp);
      if(plane<=3)open*=crowns(p,toLamp);
    }
    // The hedge and the grass behind the platform stand higher than its floor.
    if(plane==1){
      float tall=at.x<664.?mix((1.-smoothstep(434.,441.,at.y)),(1.-smoothstep(440.,449.,at.y)),leafy):(1.-smoothstep(470.,520.,at.y))*step(850.,at.x)*leafy;
      open=mix(open,1.,tall);
    }
    // Walls and posts take more from the bright floor than the floor from the sky.
    float sun=mix(plane>5?.2:.08,1.,facing(faced)*open);
    if(plane==3)sun=min(sun,share*1.5);        // the hollow below the kerb
    if(plane==11)sun=.10*facing(toLamp.y);     // light thrown back by the ground
    was=mix(share,painted,leafy);
    now=mix(mix(share,sun,changed),now*mix(1.,open,changed),leafy);
    if(lantern.z>0.){
      if(plane==11)lampLight=.16*exp(-dot(at-lantern.xy,at-lantern.xy)/26000.);
      else if(plane!=12&&plane!=13){
        lampLight=glow(p,mix(n,normalize(lamp-p),leafy*.5));
        if(lampLight>0.)lampLight*=free(p,lamp-p,.98);
        if(plane==2||plane==3){float t=(3.36-p.x)/(lamp.x-p.x);lampLight*=even(.845,p.y+t*(lamp.y-p.y));}
        // The back wall keeps it from the bushes.
        lampLight*=(1.-smoothstep(9.3,10.6,p.x));
#ifdef FRONT
        if(plane==9)lampLight*=(1.-smoothstep(918.,952.,at.x));
#endif
#ifdef MIDDLE
        // The posts in front turn their backs to it: a little creeps round them, most of it at the near edge.
        if(plane==6||plane==7){
          vec3 to=p-lamp;
          float rim=(1.-even(1.7+.4*sin(at.y*.05)+.25*sin(at.y*.17),at.x-820.4))*step(800.,at.x)*step(262.,at.y);
          lampLight=max(lampLight,exp(-dot(to,to)/16.)*(.26+.9*rim));
        }
#endif
      }
    }
#ifdef MIDDLE
    if(plane==2&&against>0.){
      // Heads of the rails: bright lines against the light, just where they are painted.
      vec3 mirror=ray(from);
      float head=textureLod(heads,(from-steel.xy)/steel.zw,fine).r;
      mirror=normalize(vec3(mirror.x,-mirror.y,mirror.z));
      shine=head*(1.-leafy)*open*against*(.30+1.6*smoothstep(.90,.995,dot(mirror,toLamp)));
    }
#endif
  }
#endif
#ifdef BACK
  // Shadows of clouds wander over the land.
  if(veil>0.&&far>.04){
    float drift=breeze.y/628.3185;
    float shade=smoothstep(.52,.58,textureLod(crown,vec2(at.x*.00105-drift*3.,at.y*.0034+drift),0.).g);
    now*=1.-veil*shade*smoothstep(.06,.3,far)*(1.-smoothstep(.7,.85,far));
  }
#endif
  // The air of 14:00 is painted already.
  far*=smoothstep(0.,1.,abs(hour-14.)/2.5);
  // What stands around the shelter gets a little of the lamp.
  if(lantern.z>0.){
    vec2 d=(at-lantern.xy)/vec2(150.,130.);
    float close=max(1.-dot(d,d),0.);
    lampLight=max(lampLight,.42*close*max(leaf,takes)*(.25+.75*painted));
  }
  vec3 light=toLinear(paint);
  colour.rgb=relight(light,was,now,far);
  // Leaves let the light through: warmer and greener than their painted side.
  vec3 body=light/(dayDome+dayLamp*was);
  colour.rgb+=body*vec3(1.25,1.12,.55)*lampTone*edge*leaf*open*2.1*smoothstep(0.,1.,abs(hour-14.)/2.)*(1.-far*haze);
  colour.rgb+=(lampTone*1.1+hazeTone*.25*against)*shine;
  colour.rgb+=body*warm*lampLight*lantern.z*(1.-far*haze);
  colour=vec4(toScreen(colour.rgb)*shown,shown);
}
