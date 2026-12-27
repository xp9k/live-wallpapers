// Where a point of the resting fir is now, in metres: the movement that modules/fir-sim.js has worked out.
//   growth(branch,s,twig,along,p,at,turn)   at: its moved place, turn: how it is turned, a unit quaternion. A shoot goes
//                                           through this once, then every needle: at+spun(turn,own place), spun(turn,normal)
//   grown(branch,s,twig,along,p,n)          the same for one point: gives its place and turns its normal n
//   snowOn(branch)                          snow on it, 1 as in the model: a cushion is there while its hold is below
//   held(branch,s,p), swayed(branch,s,p)    a point without a twig: star, balls, wires; swayed() trembles a little
// branch -1 (or 65535) is the trunk, s the place along the branch 0..1, on the trunk height / top. twig: its number in the
// whole tree, -1 (or 65535) none; along: place on it 0..1. Every turn is rigid: nothing is sheared or made longer.
// treeState, a row for a branch: 0 way of its foot, turn about itself; 1 turn of its foot, snow; 2 bending up twice, sideways
// twice; 3 the air at it. Behind them the trunk at sixteen heights: two rows places, two rows turns; the first w: share of
// the beat. treeForm: 0 foot, length; 1 way to the tip, a random number; 2 up; 4..11 eight points of its line.
uniform highp sampler2D treeState,treeForm,twigForm,twigNow,twigBefore;
vec4 stateOf(int column,int line){return texelFetch(treeState,ivec2(column,line),0);}
vec4 formOf(int column,int line){return texelFetch(treeForm,ivec2(column,line),0);}
float snowOn(int branch){return branch<0||branch>=65535?1.:stateOf(1,branch).w;}
// A turn as a quaternion: about the vector a; first b, then a; a vector turned by it.
vec4 turnBy(vec3 a){return normalize(vec4(.5*a,1.));}
vec4 after(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
vec3 spun(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
// The two shapes of a bent branch and how steep they are, as in fir-sim.js.
vec2 bent(float s){return s*s*vec2(.4763+s*(.0939+s*(1.3506-s*.9207)),.6011+s*(-11.8525+s*(21.1102-s*8.8588)));}
vec2 steep(float s){return s*vec2(.9526+s*(.2817+s*(5.4024-s*4.6035)),1.2022+s*(-35.5575+s*(84.4408-s*44.294)));}
void growth(int branch,float s,int twig,float along,vec3 p,out vec3 at,out vec4 turn){
  s=clamp(s,0.,1.);
  if(branch<0||branch>=65535){
    int line=textureSize(treeState,0).y-4;
    vec4 foot=formOf(0,line);
    float k=s*15.;int i=min(14,int(k)),j=i+1;
    vec3 way=mix(stateOf(i&7,line+(i>>3)).xyz,stateOf(j&7,line+(j>>3)).xyz,k-float(i));
    turn=turnBy(mix(stateOf(i&7,line+2+(i>>3)).xyz,stateOf(j&7,line+2+(j>>3)).xyz,k-float(i)));
    vec3 middle=foot.xyz+vec3(0.,s*foot.w,0.);
    at=middle+way+spun(turn,p-middle);
    return;
  }
  vec4 carried=stateOf(0,branch),lean=stateOf(1,branch),bend=stateOf(2,branch),foot=formOf(0,branch);
  vec3 way=formOf(1,branch).xyz,up=formOf(2,branch).xyz,side=cross(way,up);
  float k=s*7.;int i=min(6,int(k));
  vec3 line=mix(formOf(4+i,branch).xyz,formOf(5+i,branch).xyz,k-float(i)),off=p-line;
  turn=vec4(0.,0.,0.,1.);
  if(twig>=0&&twig<65535){
    // The twig bends on its branch: a little at its foot, more to its end, and stays as long as it is.
    ivec2 t=ivec2(twig&127,twig>>7);
    vec4 spring=mix(texelFetch(twigBefore,t,0),texelFetch(twigNow,t,0),stateOf(0,textureSize(treeState,0).y-4).w);
    vec3 d=texelFetch(twigForm,ivec2(t.x*2+1,t.y),0).xyz,wide=normalize(cross(d,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),high=cross(wide,d);
    float long_=texelFetch(twigForm,ivec2(t.x*2,t.y),0).z,a=clamp(along,0.,1.),n=float(twig)*2.4+a*4.;
    vec2 e=spring.xy,shape=vec2(a*(.35+.65*a),.35+1.3*a);
    // Its last shoots shiver while it moves, and only then.
    vec2 shiver=vec2(sin(breeze.y*41.+n),sin(breeze.y*47.3+n*1.7))*min(.05,length(spring.zw)*.02)*a;
    vec2 g=e*shape.y+shiver,o=e*shape.x*long_;
    turn=turnBy(wide*g.x-high*g.y);
    vec3 root=d*(long_*a);
    off=root+high*o.x+wide*o.y-d*(.55*dot(o,o)/(long_*max(a,.1)))+spun(turn,off-root);
  }
  vec2 f=bent(s),g=steep(s)/foot.w;
  float rise=dot(bend.xy,f),far=dot(bend.zw,f);
  // A bent line reaches less far. What stands on it turns with it: about the branch, up, and sideways.
  float back=.65*(rise*rise+far*far)/(foot.w*max(s,.05));
  vec4 own=turnBy(way*(carried.w*s*(2.-s))+side*dot(bend.xy,g)-up*dot(bend.zw,g)),whole=turnBy(lean.xyz);
  at=foot.xyz+carried.xyz+spun(whole,line-foot.xyz+up*rise+side*far-way*back+spun(own,off));
  turn=after(whole,after(own,turn));
}
vec3 grown(int branch,float s,int twig,float along,vec3 p,inout vec3 n){
  vec3 at;vec4 turn;
  growth(branch,s,twig,along,p,at,turn);
  n=spun(turn,n);
  return at;
}
vec3 held(int branch,float s,vec3 p){vec3 at;vec4 turn;growth(branch,s,-1,0.,p,at,turn);return at;}
// Twigs of the flat boughs tremble in the air that passes them. Goes away together with them.
vec3 swayed(int branch,float s,vec3 p){
  vec3 now=held(branch,s,p);
  if(branch<0)return now;
  float t=breeze.y;
  vec3 q=p*vec3(3.1,2.3,3.7)+formOf(1,branch).w*6.2832;
  return now+vec3(sin(26.7*t+q.y+q.z),sin(37.3*t+q.x-q.z),sin(31.9*t+q.x+q.y))*(s*.0012*min(length(stateOf(3,branch).xyz),9.));
}
