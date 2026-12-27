// Shoots of the fir: every needle is a slim triangle, and gets its light at its own corners. SHADE: for the shadow map.
layout(location=0) in vec4 spot;
layout(location=1) in vec4 spin;
layout(location=2) in vec4 strings;   // light of the four circuits
layout(location=3) in vec4 more;      // roll, length, open sky, tone
layout(location=4) in float kind;
#ifdef SHADE
uniform vec4 shadeRows[3];
uniform vec4 shadeSide;               // half a point of the map in metres
#else
layout(location=6) in float powder;   // share of its upper side that is white with fine snow
layout(location=5) in vec4 reach;     // sun at the foot, at the tip, lamps: fir.lit.vert
uniform highp sampler2D firKinds;     // three points for a corner: place, tip; normal; half width
uniform vec4 pick;                    // first corner of the level, least half width in pixels
out vec3 light;
#endif
void main(){
#ifdef SHADE
  // Two crossed leaves for all the needles: the map is not finer than that.
  int k=gl_VertexID%6;
  vec2 leaf=vec2[6](vec2(0.),vec2(1.,.45),vec2(0.,1.),vec2(0.),vec2(0.,1.),vec2(-1.,.45))[k];
  leaf*=vec2(max(.0105*spot.w,shadeSide.x),.205*spot.w);
  vec4 h=vec4(spot.xyz+spun(spin,gl_VertexID<6?vec3(leaf,0.):vec3(0.,leaf.yx)),1.);
  gl_Position=vec4(dot(shadeRows[0],h),dot(shadeRows[1],h),dot(shadeRows[2],h),1.);
#else
  ivec2 at=ivec2((int(pick.x)+gl_VertexID)*3,int(kind+.5));
  vec4 body=texelFetch(firKinds,at,0);
  vec3 side=spun(spin,texelFetch(firKinds,at+ivec2(2,0),0).xyz)*spot.w,p=spot.xyz+spun(spin,body.xyz)*spot.w;
  vec3 look=normalize(vec3(0.,2.3,0.)-p),n=normalize(spun(spin,texelFetch(firKinds,at+ivec2(1,0),0).xyz));
  // Never slimmer than the grid of the screen can hold: nothing shimmers.
  float wide=length(side-look*dot(side,look))*820./-p.z*pixels;
  p+=side*max(1.,min(pick.y/max(wide,1e-3),6.));
  gl_Position=stand(p);
  float tip=body.w,open=more.z,own=fract(float(gl_InstanceID)*.618034+float(gl_VertexID/3)*.377);
  // Old needles are dark and dull, young ones at the ends lighter; deep inside they are brown.
  vec3 stuff=mix(vec3(.030,.047,.028),vec3(.075,.108,.050),clamp(more.w*1.1-.15+.25*(own-.5),0.,1.));
  stuff=mix(vec3(.052,.040,.026),stuff,smoothstep(.02,.30,open+.12*own))*mix(.55,1.12,tip);
  // Fine snow on the upper side, rime at the points, more of both in the storm.
  float white=powder*smoothstep(-.1,.7,n.y+.3*(own-.5))*.72+clamp(n.y,0.,1.)*tip*open*(.06+.5*smoothstep(.2,1.,storm));
  stuff=mix(stuff,vec3(.76,.79,.83),min(white,.9));
  float sun=mix(reach.x,reach.y,clamp(body.y*5.,0.,1.));
  float turned=dot(n,toLamp),back=max(0.,-dot(look,toLamp));
  vec3 c=stuff*around(n)*open*mix(.62,1.,tip);
  c+=stuff*lampTone*sun*(max(0.,turned*.75+.25)+vec3(.55,.75,.20)*back*back*1.4);
  // Wax: a dull shine where the light only touches the needle.
  vec3 mid=normalize(look+toLamp);
  float graze=pow(1.-abs(dot(n,look)),3.);
  c+=lampTone*sun*pow(max(0.,dot(n,mid)),18.)*.055+domeTone*open*graze*.016;
  c+=soft(stuff*(garland(strings)*1.25+lamps*reach.z*warm*(.35+.65*open)));
  light=toScreen(air(c,-p.z));
#endif
}
