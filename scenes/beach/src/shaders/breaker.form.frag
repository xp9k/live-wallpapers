// Every point of the strips once: columns from left to right, the sections of the waves one above another. All of them
// twice: as they are up to the blow of the lip, and from the blow on. The marks of the library move at that moment, so no
// triangle may join the two. A column stands still at the blow in the half that it has left or has not reached yet.
layout(location=0) out vec4 spot;  // world place, share of the wave's own shape
layout(location=1) out vec4 inner; // air, thickness in metres, clock, way along the section in metres, with the roll of the bore
layout(location=2) out vec4 wave;  // height, 0..1 the lip hangs over, life, height of the splash above the heap
uniform vec4 breakerSpan; // left and right end, world x, number of columns, time
uniform highp sampler2D breakerLine; // see breaker.crest.frag
float toss(ivec2 at,int seed){
  uvec3 v=uvec3(at.x+4096,at.y+4096,seed)*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;
  return float(v.x)/4294967296.;
}
float noise(vec2 p,int seed){
  ivec2 i=ivec2(floor(p));
  vec2 f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(toss(i,seed),toss(i+ivec2(1,0),seed),f.x),mix(toss(i+ivec2(0,1),seed),toss(i+1,seed),f.x),f.y);
}
void main(){
  spot=inner=wave=vec4(0.);
  ivec2 at=ivec2(gl_FragCoord.xy);
  int strip=at.y/ROWS,r=at.y-strip*ROWS,slot=strip%CRESTS;
  bool over=strip>=CRESTS;
  vec4 line=texelFetch(breakerLine,ivec2(at.x,4*slot),0);
  if(line.z<=.02)return;
  vec4 nature=texelFetch(breakerLine,ivec2(at.x,4*slot+1),0),relief=texelFetch(breakerLine,ivec2(at.x,4*slot+2),0);
  vec4 more=texelFetch(breakerLine,ivec2(at.x,4*slot+3),0);
  // Which half is needed here the columns beside have a say in.
  float early=line.w,later=line.w;
  for(int i=-1;i<=1;i+=2){
    int k=int(floor((i<0?more.y:more.z)+.5)),x=at.x+i;
    if(k<0||x<0||x>=int(breakerSpan.z))continue;
    float one=texelFetch(breakerLine,ivec2(x,4*k),0).w;
    early=min(early,one);
    later=max(later,one);
  }
  if(over?later<0.:early>0.)return;
  float roller=floor(more.w*.25)/15.,strong=mod(more.w,4.)-.5;
  float x=mix(breakerSpan.x,breakerSpan.y,(gl_FragCoord.x-.5)/(breakerSpan.z-1.)),u=along[r];
  float H=line.y,tau=over?max(0.,line.w):min(-1e-4,line.w),kind=nature.x,after=max(0.,tau);
  vec4 own=breakerAt(u,tau,kind);
  vec2 p=own.xy;
  // Wherever the section ends, the strip reaches as far as the sea is hidden under it, see water.vert.
  float out0=smoothstep(.16,0.,u),out1=smoothstep(.88,1.,u);
  p.x+=out0*min(0.,-6.2-breakerAt(0.,tau,kind).x)+out1*max(0.,4.4-breakerAt(1.,tau,kind).x);
  // Until the lip hangs over the wave is a hill: the lower, the more water to look through.
  float before=min(-1e-4,tau),hang=smoothstep(.02,.26,breakerAt(.6,before,kind).x-breakerAt(.8,before,kind).x);
  own.w=mix(min(2.,.03+1.5*max(0.,breakerAt(.4,tau,kind).y-own.y)),own.w,max(hang,smoothstep(0.,1.5,tau)));
  if(over){
    // At the blow the lip is still the thin clear sheet that it was. Only then does it fill with air and close.
    vec4 sheet=breakerAt(u<.5?2.*u-.4:.6,-1e-4,kind);
    float falls=smoothstep(.36,.42,u)*(1.-smoothstep(.50,.62,u))*(1.-smoothstep(0.,1.1,tau));
    own.zw=mix(own.zw,sheet.zw,falls);
  }else{
    // The lip hangs farther out in one place than in another, and just before it lands it grows fingers.
    float lip=smoothstep(.43,.60,u)*(1.-smoothstep(.60,.76,u))*smoothstep(-1.5,-.2,tau)*(1.-smoothstep(-.20,0.,tau)),fingers=relief.z*smoothstep(-.9,-.25,tau);
    p+=lip*vec2(.42*relief.y+.62*fingers,-.20*relief.y-.28*fingers);
  }
  // Splashes are single jets and fans. The strip itself keeps a low heap, the rest is a curtain of its own.
  float throw_=smoothstep(.50,.57,u)*(1.-smoothstep(.74,.84,u))*smoothstep(0.,.25,tau)*(1.-smoothstep(3.6,5.4,tau));
  float up=max(0.,p.y-.22);
  p.y-=up*throw_*(1.-clamp(.9*relief.w-.20,.06,.55));
  // The white water does not live as long everywhere. Where it is weak it falls in and opens after half a second, where it
  // is strong it tumbles on for up to three. What is left is the low step that the tank has there.
  float age=after*sqrt(H/9.81),alive=1.-smoothstep(.25,1.55,age/more.x),late=smoothstep(1.,3.2,after);
  p.y*=mix(1.,(1.+.3*strong)*mix(.40,1.,smoothstep(.05,.95,alive)),late); // it sags before it goes
  // The bore is a heap of lumps. They roll down its front, and it does not advance as fast everywhere.
  float white=own.z*smoothstep(.1,.9,after)*mix(.35,1.,roller),arc=(p.x-.6*p.y)*H,roll=.13*after;
  vec2 ahead=breakerAt(min(1.,u+.012),tau,kind).xy-breakerAt(max(0.,u-.012),tau,kind).xy;
  vec2 out_=length(ahead)>1e-4?normalize(vec2(-ahead.y,ahead.x)):vec2(0.,1.);
  if(out_.y<0.)out_=vec2(max(out_.x,.4),.3);
  float lumps=.45*noise(vec2(x*2.1+3.7*nature.w,(arc-roll)*2.4),6)+.35*noise(vec2(x*4.9+8.6*nature.w,(arc-1.3*roll)*5.2),7)+.2*noise(vec2(x*7.6+13.*nature.w,(arc-1.2*roll)*8.),11);
  p+=white*(.50*(lumps-.42)*normalize(out_+vec2(0.,.35))+vec2(.45*(relief.x+.6*relief.y)+.55*strong*late,0.));
  // Far from the front, for small waves and at the ends of a crest the strip lies on the sea as the tank has it.
  float wide=max(H,.3),share=line.z*mix(1.,smoothstep(0.,.8,alive),late)*smoothstep(.035,.10,H)*smoothstep(-6.,-2.2,tau)*smoothstep(-6.2,-1.3,p.x)*(1.-smoothstep(2.4,4.3,p.x));
  float still=over?0.:BREAKER_FIRST,flat_=breakerAt(u,still,0.).x+out0*min(0.,-6.2-breakerAt(0.,still,0.).x)+out1*max(0.,4.4-breakerAt(1.,still,0.).x),go=mix(flat_*wide,p.x*H,share);
  float turned=clamp(nature.z/sqrt(1.+nature.z*nature.z),-.7,.7),side=go/(1.+.5*abs(go));
  vec2 q=vec2(x+turned*side*share,-line.x+go*mix(1.,sqrt(1.-turned*turned),share));
  float ground=bed(q),sea=surfShare(q),level=max(ground,surfLayer(q,0.).x);
  vec3 place=vec3(q.x,level,q.y);
  vec2 slope;
  if(sea<1.)place=mix(vec3(q.x,0.,q.y)+swellTrain(q,slope),place,sea);
  float y=place.y=mix(place.y,nature.y+p.y*H,share);
  place+=swellWind(q,waterShare(y-ground),.1)*(1.-.85*share);
  place.y=max(place.y,ground);
  spot=vec4(place,share);
  // Behind the crest the white water thins out into the lace of the tank.
  float back=mix(1.,.30+.70*smoothstep(.26,.47,u+.10*(lumps-.5)),smoothstep(.6,2.5,after));
  inner=vec4(own.z*back*mix(1.,.10+.90*alive+.55*alive*(1.-alive)*(2.*noise(vec2(x*1.45,nature.w*1.6+.06*after),10)-1.)*2.,late),own.w*H,line.w,arc-roll);
  wave=vec4(H,over?hang*(1.-smoothstep(0.,1.5,tau)):hang,line.z,throw_*up*H*share);
}
