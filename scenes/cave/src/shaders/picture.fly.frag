in vec2 vPlace,vAt;
in vec4 vGlow;
in float vPixel,vSize;
out vec4 colour;
float blot(vec2 p,vec2 size){p/=size;return exp(-dot(p,p));}
vec2 turned(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c+p.y*s,p.y*c-p.x*s);}
// The lantern of firefly.frag.
void main(){
  float d=length(vPlace),lantern=.0068*vSize,r=max(lantern,vPixel*.75);
  float core=1.75*exp(-pow(d/r,2.))*pow(lantern/r,.7);
  float halo=.055*vSize/(1.+pow(d/(.0095*vSize),2.1))*smoothstep(.085,.02,d);
  vec3 light=vec3(.62,1.,.06)*halo*4.+mix(vec3(.55,.95,.04),vec3(1.,1.,.30),smoothstep(.15,.9,core))*core*11.;
  float near=smoothstep(.0050,.0026,vPixel);
  vec2 q=turned(vPlace-vec2(0.,.0045),(vGlow.y-.5)*1.4);
  float body=blot(q,vec2(.0022,.0055)),open=.6+.5*fract(vGlow.y*7.3);
  float wings=vGlow.z*(blot(turned(q-vec2(.0085,.005),open),vec2(.0085,.0013))+blot(turned(q-vec2(-.0085,.005),-open),vec2(.0085,.0013)));
  float cover=near*clamp(body*.7,0.,1.)*vGlow.w*(1.-smoothstep(.1,.6,core));
  light=(light+near*wings*vec3(.55,.8,.12)*.55)*vGlow.x*.6;
  if(cover+light.g<.0008)discard;
  colour=vec4(film(light),max(cover,dot(film(light),vec3(.33))));
}
