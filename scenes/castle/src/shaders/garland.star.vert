// The star on the top: the plate holds its brass and its frosted glass, here is the light in its panes.
layout(location=0) in vec4 inner;   // metres; 0 a long pane, 1 a short one, 2 the heart, 3 the shine round it
layout(location=1) in vec3 left;    // of the heart and the shine: the middle, and the ends of two radii
layout(location=2) in vec3 tip;
layout(location=3) in vec3 right;
out vec2 at;                        // points of the screen from the inner end
flat out vec4 ends[2];              // the other corners: left and tip, right and part
flat out float metre;               // points of the screen for a metre
vec3 top(vec3 p){return seen(held(-1,1.,p));}
void main(){
  vec3 a=top(inner.xyz),b=top(left),c=top(tip),d=top(right);
  metre=a.z*pixels;
  ends[0]=vec4(b.xy-a.xy,c.xy-a.xy)*pixels;
  ends[1]=vec4((d.xy-a.xy)*pixels,inner.w,0.);
  vec2 k=corner(),p;
  if(inner.w>1.5){
    vec2 e=(k*2.-1.)*1.1;
    p=a.xy+(b.xy-a.xy)*e.x+(c.xy-a.xy)*e.y;
    if(inner.w>2.5)p=a.xy+(k*2.-1.)*1.3*a.z;
  }else{
    p=k==vec2(0.)?a.xy:k==vec2(1.,0.)?b.xy:k==vec2(0.,1.)?d.xy:c.xy;
    vec2 middle=(a.xy+b.xy+c.xy+d.xy)*.25;
    p+=normalize(p-middle)*2.5/pixels;
  }
  at=(p-a.xy)*pixels;
  gl_Position=place(p);
}
