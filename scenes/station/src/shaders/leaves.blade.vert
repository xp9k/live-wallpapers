// A blade of grass or a foxtail that grows on the painted grass: a strip of nine rows, bent like a rod.
layout(location=0) in vec4 lie;    // root, length, half width: pixels of the painting
layout(location=1) in vec4 grow;   // lean and curl at rest, kind (1 foxtail), random number
layout(location=2) in float item;  // number of its root in the table of colours, its tip is the next
uniform sampler2D soften,tones;
out vec2 along;                    // share of the length, pixels across
out vec3 paint;
out vec2 kind;                // half width, kind
vec3 told(float n){return texelFetch(tones,ivec2(int(n)&255,int(n)>>8),0).rgb;}
void main(){
  float row=float(gl_VertexID>>1)/8.,side=float(gl_VertexID&1)*2.-1.,seed=grow.w;
  vec3 map=textureLod(soften,lie.xy/size,0.).rgb;
  float g=gust(lie.xy-vec2(0.,lie.z*.5));
  // The wind lays it down, the more the stronger, and it springs back past its rest.
  float push=1.15*(1.-exp(-.95*breeze.x*max(g-.3,0.)))-.18*min(breeze.x,1.);
  push+=breeze.x*g*(.1*sin(breeze.y*(1.5+floor(seed*6.)*.2)+seed*37.)+.045*flutter(seed));
  if(grow.z>.5)push*=1.2;
  vec2 p=lie.xy+sway(lie.xy,map.g*.6,map.b);
  float a=grow.x,n=row*8.;
  for(float i=0.;i<n;i++){
    float f=(i+.5)/8.;
    a=grow.x+(grow.y*f+push*(.25+.75*f))*f;
    p+=vec2(sin(a),-cos(a))*lie.z/8.;
  }
  float wide=lie.w*(grow.z>.5?3.9:1.)+1.;
  along=vec2(row,side*wide);
  paint=mix(told(item),told(item+1.),smoothstep(0.,.75,row))*(1.+.16*breeze.x*(g-.65)*row);
  kind=vec2(lie.w,grow.z);
  gl_Position=place(p+vec2(cos(a),sin(a))*side*wide);
}
