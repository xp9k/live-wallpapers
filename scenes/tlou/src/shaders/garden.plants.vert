// One quad is either a bunch of leaves that faces the lens or a stem between two points.
attribute vec4 spot;   // place in the room, size of the bunch or radius of the stem
attribute vec4 form;   // tile (-1: stem), turn or upper radius, bend, number of the plant
attribute vec4 crown;  // place within the crown (-1..1) or way to the tip; share of the height
attribute vec4 lump;   // place within its own bough; share of the height of the tip
attribute vec3 tint;
uniform vec2 sway[PLANTS];
uniform vec4 phase;
varying vec3 pale,deep;
varying vec4 leaf;     // tile corner, blur; stem: place across, along, half blur
varying vec4 stem;     // radii, bend, length; 0 for leaves
// Light that reaches a point inside a round crown.
float reach(vec3 q,vec3 way,float dense){
  float s=dot(q,way);
  return exp(-dense*(sqrt(max(0.,s*s+1.-dot(q,q)))-s));
}
vec3 lean(vec3 p,vec2 push,float share){
  float k=share*share;
  return p+vec3(push.x*k,-.4*dot(push,push)*k,push.y*k);
}
void main(){
  vec4 air;
  vec2 push=sway[int(form.w+.5)];
  // The moon shows hardly any colour.
  vec3 hue=mix(tint,vec3(dot(tint,vec3(.3,.6,.1))),.6*phase.w);
  vec3 sun=lampLight/3.1416,p=lean(spot.xyz,push,crown.w);
  float side=position.x,up=position.y;
  if(form.x<0.){
    vec3 tip=lean(spot.xyz+crown.xyz,push,lump.w),axis=tip-p,way=p-cameraPosition;
    float distant=length(way),soft=.5*blur(distant)+distant*PIXEL;
    vec3 across=normalize(cross(way,axis));
    float wide=max(spot.w,form.y)+abs(form.z)+soft;
    leaf=vec4(side*2.*wide,up+.5,soft,-1.);
    stem=vec4(spot.w,form.y,form.z,length(axis));
    float round_=.5+.5*dot(across,toLamp);
    pale=hue*(sun*lump.x*(.25+.75*round_)+dome*lump.y);
    deep=hue*(sun*lump.x*(1.-round_)*.6+dome*lump.y*.8);
    air=haze(way);
    p+=axis*(up+.5)+across*side*2.*wide;
  }else{
    vec3 breath=wind(p)*spot.w;
    p+=breath*.035*crown.w;
    vec3 way=p-cameraPosition;
    float distant=length(way),turn=form.y+breath.x*.03;
    vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),top=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    vec2 corner=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*vec2(side,up*form.z)*spot.w;
    if(form.x>2.5){top=vec3(0.,1.,0.);corner=vec2(side+(up+.5)*(up+.5)*form.y,(up+.5)*form.z)*spot.w;}
    leaf=vec4((vec2(mod(form.x,3.),floor(form.x/3.))+vec2(.5+side,.5-up))/vec2(3.,2.),log2(max(1.,(blur(distant)*.75+distant*PIXEL)*256./spot.w)),1.);
    stem=vec4(0.);
    vec3 q=crown.xyz,n=normalize(q+.8*lump.xyz+vec3(0.,.15,0.));
    float through=reach(q,toLamp,1.1)*reach(lump.xyz,toLamp,1.5);
    float open=(.22+.78*dot(q,q))*(.55+.45*n.y)*(.45+.55*dot(lump.xyz,lump.xyz));
    float facing=max(0.,dot(n,toLamp)),behind=max(0.,dot(way,toLamp)/distant);
    pale=hue*(sun*through*(.3+.7*facing)+dome*open)+hue*vec3(1.5,1.35,.5)*sun*through*(.25+1.3*behind*behind);
    deep=hue*(sun*through*(.1+.2*facing)+dome*open*.5);
    air=haze(way);
    p+=right*corner.x+top*corner.y;
  }
  pale=mix(pale,air.rgb,air.a);
  deep=mix(deep,air.rgb,air.a);
  gl_Position=remote(projectionMatrix*viewMatrix*vec4(p,1.),projectionMatrix);
}
