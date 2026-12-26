// One leaf, blade or flower of the painting, cut out along its painted edge and moved by the wind:
// it turns around its stem, rolls and bends. A strip of five rows from the stem to the tip. Numbers that
// are the same at all corners are not "flat": some drivers then send every triangle through one more
// step, which costs a third of the time.
layout(location=0) in vec4 lie;    // stem and way to the tip, pixels of the painting
layout(location=1) in vec4 build;  // half width, freedom 0..1, kind (0 leaf, 1 blade, 2 flower), random number
layout(location=2) in vec3 own;    // its number in the map, number of its shade in the table of colours, its outline
uniform sampler2D soften,tones;
uniform float under;               // 1: the shade that shows when the leaf has moved away, 0: the leaf
uniform float near;                // 1 for the front plate
out vec2 from,inside;              // the place in the painting that is shown here, and one a little nearer to the middle
out float number,gleam;
out vec3 shade;
void main(){
  float row=float(gl_VertexID>>1)/4.,side=float(gl_VertexID&1)*2.-1.;
  vec2 stem=lie.xy,way=lie.zw;
  float reach=length(way),seed=build.w,free=build.y;
  vec2 u=way/reach,v=vec2(-u.y,u.x);
  // Outline: the share of the half width at every row in eighths, so that few pixels are tried in vain.
  float wide=build.x*float((int(own.z)>>(gl_VertexID>>1)*3&7)+1)/8.;
  float rim=.15+.5/pixels,along=mix(-rim,reach+rim,row),across=side*(wide+rim);
  from=stem+u*along+v*across;
  // The plate gives way in every place by its own measure, a leaf at rest lies where its paint has gone.
  vec3 map=textureLod(soften,from/size,0.).rgb;
  vec2 shift=sway(from,mix(map.r,map.g,near),map.b);
  // The colour of a leaf is read half a pixel further inside: at its edge it has taken in what was behind it.
  inside=from-(u*(row*2.-1.)+v*side)*.6;
  map=textureLod(soften,stem/size,0.).rgb;
  float soft=mix(map.r,map.g,near),g=gust(stem);
  number=own.x;gleam=1.;
  shade=texelFetch(tones,ivec2(int(own.y)&255,int(own.y)>>8),0).rgb;
  if(under>.5){gl_Position=place(from+shift);return;}
  bool blade=build.z>.5&&build.z<1.5,flower=build.z>1.5;
  float quick=flutter(seed),slow=sin(breeze.y*(1.3+floor(seed*5.)*.2)+seed*29.);
  // Long pieces turn less, so that a tip never travels far from where it is painted.
  float calm=breeze.x*free*(.35+.65*soft)*min(1.,(blade?26.:13.)/reach);
  float push=u.x*.25-u.y;            // which way the wind from the left turns it
  float lean=push*(g-.55);
  float turn=calm*(blade?.14*lean+.04*quick*g:flower?.24*lean+.1*slow*g:.75*lean+(.26*quick+.18*slow)*g);
  float bend=calm*(blade?.85*lean+(.13*quick+.2*slow)*g:flower?.18*lean:.22*quick*g);
  // Leaves roll on their stem, and a few turn the pale side out in a gust. All get a little lighter in it.
  float roll=blade||flower?0.:calm*g*(.75*quick+.35*slow);
  gleam=1.+min(breeze.x,1.)*(g-.65)*(blade?.13:.08)*soft;
  if(seed>.85&&!blade&&!flower)gleam*=1.+.08*smoothstep(.62,.8,roll+.35*(g-.7)*breeze.x);
  // Bent like a rod: every row is turned a little more than the one below.
  vec2 p=stem;
  float n=row*4.,a=turn+bend*row;
  for(float i=0.;i<n;i++){float b=turn+bend*(i+.5)/4.;p+=mat2(cos(b),sin(b),-sin(b),cos(b))*u*reach/4.;}
  mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
  p+=r*u*(row<=0.?-rim:row>=1.?rim:0.)+r*v*across*cos(min(abs(roll),1.));
  gl_Position=place(p+shift);
}
