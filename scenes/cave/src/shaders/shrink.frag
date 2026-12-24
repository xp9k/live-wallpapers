uniform sampler2D map;
uniform vec2 pixel;
uniform float first;
varying vec2 st;
vec3 at(float x,float y){vec3 c=texture2D(map,st+vec2(x,y)*pixel).rgb;return first>.5?min(c,vec3(60.)):c;}
// A bright speck must not flicker when it moves between the pixels.
vec3 calm(vec3 c){return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.25):c;}
void main(){
  vec3 inner=calm(.25*(at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.)));
  vec3 a=at(-2.,-2.),b=at(0.,-2.),c=at(2.,-2.),d=at(-2.,0.),e=at(0.,0.),f=at(2.,0.),g=at(-2.,2.),h=at(0.,2.),i=at(2.,2.);
  gl_FragColor=vec4(.5*inner+.125*(calm(.25*(a+b+d+e))+calm(.25*(b+c+e+f))+calm(.25*(d+e+g+h))+calm(.25*(e+f+h+i))),1.);
}
