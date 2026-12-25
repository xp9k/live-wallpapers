// A leaflet: a long folded blade that starts across the stalk and bends to where its weight and
// the wind pull it. position.x: across, -1..1, position.y: from the stalk to the tip.
attribute vec4 leafSeat,leafHold,leafSelf;
varying vec3 palmP,palmN,palmW;
varying vec4 palmV; // across, along, tone, share of the pixels it covers
varying vec3 palmO; // open sky, clouds, chance
void main(){
  Rib rib=palmRib(leafSeat.x,leafSeat.y);
  float hand=leafSeat.z,size=leafSeat.w,chance=leafSelf.z,t=breeze.y;
  vec2 stalk=palmStalk(leafSeat.y);
  vec3 from=palmFoot+rib.at+rib.side*hand*stalk.x*.7+rib.up*stalk.y*.5;
  vec3 out_=rib.side*hand*cos(leafHold.y)+rib.up*sin(leafHold.y);
  vec3 dir=rib.along*cos(leafHold.x)+out_*sin(leafHold.x),flat_=normalize(rib.along-dir*dot(rib.along,dir));
  // Each blade answers the gust in its own time.
  vec3 air=wind(from-vec3(.42,0.,.9075)*1.5*chance);
  float speed=length(air),restless=min(1.,speed*speed/40.);
  float r1=floor(480.+500.*chance)/100.,r2=floor(250.+330.*fract(chance*7.3))/100.,turn=6.2832*fract(chance*13.7);
  air*=1.+.35*sin(t*r2+turn)*restless;
  vec3 pull=vec3(0.,-1.,0.)+air*speed*.055;
  float strength=length(pull),most=acos(clamp(dot(dir,pull/strength),-1.,1.));
  // A blade bends over its flat side, hardly over its edge.
  vec3 to=pull-dir*dot(pull,dir);
  to-=flat_*.72*dot(to,flat_);
  float across=max(1e-4,length(to));
  to/=across;
  float bend=most*(1.-exp(-leafHold.w*across/max(most,.05)))+.11*restless*sin(t*r1+turn);
  float snap=leafSelf.w<1.?.85*max(0.,most-bend):0.;
  vec3 p=from,d=dir;
  float part=1./float(PALM_PARTS),u=position.y,done=0.;
  for(int i=0;i<PALM_PARTS;i++){
    float m=(float(i)+.5)*part;
    if(m>u)break;
    float a=bend*m*(.55+.45*m)*1.15+snap*smoothstep(leafSelf.w-.06,leafSelf.w+.06,m);
    p+=size*part*(dir*cos(a)+to*sin(a));
  }
  float a=bend*u*(.55+.45*u)*1.15+snap*smoothstep(leafSelf.w-.06,leafSelf.w+.06,u);
  d=dir*cos(a)+to*sin(a);
  vec3 w=normalize(flat_-d*dot(flat_,d)),n=cross(d,w)*hand;
  float roll=.45*hand+leafSelf.y*u+restless*(.5*sin(t*r1+turn+2.2*u)+.25*sin(t*r2+3.*turn))*u;
  roll=roll*(.25+.75*u);
  vec3 w2=w*cos(roll)+n*sin(roll);
  n=n*cos(roll)-w*sin(roll);
  float wide=leafHold.z*PALM_WIDER*min(1.,.4+4.*u)*pow(max(0.,1.-u),.62);
  palmV=vec4(position.x,u,leafSelf.x,1.);
#ifdef PALM_CAST
  wide=max(wide,.004);
#else
  // Thinner than a pixel it stays a pixel wide and covers a part of it.
  vec4 c0=projectionMatrix*viewMatrix*vec4(p,1.),c1=projectionMatrix*viewMatrix*vec4(p+w2*.02,1.);
  float seen=length((c1.xy/c1.w-c0.xy/c0.w)*palmScreen)*wide/.02;
  float more=clamp(.6/max(seen,1e-3),1.,3.);
  wide*=more;
  palmV.w=1./more;
#endif
  p+=w2*position.x*wide;
  palmP=p;
  palmN=n;
  palmW=w2;
  palmO=vec3(palmGap(p-palmFoot),cloudLight(from),chance);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
