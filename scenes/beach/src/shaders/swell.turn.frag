// One step of the Fourier transform (Stockham) along the rows or the columns of every square.
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D one,two;
uniform int size,span,upright;
layout(location=0) out vec4 a;
layout(location=1) out vec4 b;
vec4 mul(vec4 v,vec2 w){return vec4(v.x*w.x-v.y*w.y,v.x*w.y+v.y*w.x,v.z*w.x-v.w*w.y,v.z*w.y+v.w*w.x);}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  int base=upright==1?0:at.x/size*size,i=upright==1?at.y:at.x-base;
  int k=i%span,r=i/span%RADIX,j=i/(span*RADIX)*span+k;
  a=b=vec4(0.);
  for(int q=0;q<RADIX;q++){
    int from=j+q*size/RADIX;
    ivec2 place=upright==1?ivec2(at.x,from):ivec2(base+from,at.y);
    float turn=6.28318531*(float(q*k)/float(span*RADIX)+float(q*r%RADIX)/float(RADIX));
    vec2 w=vec2(cos(turn),sin(turn));
    a+=mul(texelFetch(one,place,0),w);
    b+=mul(texelFetch(two,place,0),w);
  }
}
