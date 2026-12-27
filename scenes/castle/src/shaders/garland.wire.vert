// Pieces of the thin green wires between the bulbs.
layout(location=0) in vec4 from;    // metres, share of the second twig
layout(location=1) in vec4 fromA;
layout(location=2) in vec4 fromB;
layout(location=3) in vec4 to;
layout(location=4) in vec4 toA;
layout(location=5) in vec4 toB;
out float across;                   // points of the screen from its middle
flat out float half_;               // half of its width in points of the screen
out vec3 here;                      // point of the picture, metres to the eye
void main(){
  vec3 p=hung(from.xyz,fromA,fromB,from.w),q=hung(to.xyz,toA,toB,to.w),a=seen(p),b=seen(q);
  vec2 d=b.xy-a.xy;d/=max(length(d),1e-4);
  half_=.0028*a.z*pixels;
  float reach=max(half_,.5)+1.;
  across=(corner().y*2.-1.)*reach;
  here=vec3(mix(a.xy,b.xy,corner().x)+vec2(-d.y,d.x)*across/pixels,-mix(p.z,q.z,corner().x));
  gl_Position=place(here.xy);
}
