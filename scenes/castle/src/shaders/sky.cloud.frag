// Pieces of broken cloud layers that were marched once as volumes, see build/sky: the sheet knows how each
// one looks in the light of a lamp from the left, the right, from behind the viewer and from behind the
// cloud, and in the light of the sky. Any lamp of the day is mixed from the four.
in vec2 at,here;
flat in vec4 cell,kind;
out vec4 colour;
uniform sampler2D lamps,water,grain;
uniform vec3 sunHigh,moonHigh,soft,sunDir,moonDir,low,rim;
uniform float ceiling;
float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 texel=1./vec2(textureSize(water,0));
  // Fine curls below the size of the drawing keep the edges alive on a large screen; they change slowly.
  vec2 p=here*cell.zw/texel;
  vec4 a=texture(grain,p*.011+vec2(kind.z,breeze.y*.0015915)),b=texture(grain,p*.043+vec2(breeze.y*.0031831,kind.z));
  vec2 uv=cell.xy+here*cell.zw+((a.rg-.5)*4.6+(b.ba-.5)*2.1)*texel;
  uv=clamp(uv,cell.xy+texel*2.,cell.xy+cell.zw-texel*2.);
  vec2 w=texture(water,uv).rg;
  if(w.r<.004)discard;
  // Fine tears where the cloud is half clear, finer than the drawing.
  float torn=clamp(w.r+(b.r-.5)*1.5*w.r*(1.-w.r),0.,1.);
  vec4 side=texture(lamps,uv);
  if(kind.w>.5)side.xy=side.yx;
  vec3 d=normalize(vec3((at.x-640.)/820.,(492.-at.y)/820.,-1.));
  // The sun: its share from each of the four sides; what is left comes from above, between them.
  float along=dot(d,sunDir),across=sunDir.x-d.x*along,x=across*across,z=along*along;
  float lit=dot(side,vec4(across<0.?x:0.,across>0.?x:0.,along<0.?z:0.,along>0.?z:0.))+max(0.,1.-x-z)*.25*dot(side,vec4(1.));
  vec3 c=soft*w.g*1.12+sunHigh*lit;
  // The moon stands behind the clouds: they are dark masses, and only around it the light comes through,
  // more where they are thin.
  float near=degrees(acos(clamp(dot(d,moonDir),-1.,1.)));
  c+=moonHigh*(w.r*(.016+.050*exp(-near/22.))+mix(side.w,w.r,.35)*(.95*exp(-near/5.5)+.16*exp(-near/14.)));
  // Clouds that come or go are eaten from their thin places on.
  float there=1.;
  if(kind.y<1.)there=smoothstep(0.,.22,w.r*(.55+.45*a.b)-(1.-kind.y)*1.04+.02);
  // Air before the far ones. It has the colour of the sky around them.
  float e=degrees(asin(d.y));
  c=mix(c,mix(rim,low,clamp(e/7.,0.,1.))*w.r,kind.x);
  // The falling snow before them, as in sky.frag.
  c=mix(c,hazeTone*w.r,(1.-exp(-storm*storm*9.))*exp(-max(e-11.,0.)/12.));
  there*=1.-ceiling*.96;
  float cover=torn*there;
  if(cover<.003)discard;
  vec3 s=toScreen(c/w.r)+(dice(gl_FragCoord.xy)-.5)/255.;
  colour=vec4(s,1.)*cover;
}
