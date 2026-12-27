// The hands of the tower clock lie on its dial, which looks a little to the side.
uniform vec3 middle;
uniform vec3 right;      // from the middle to the rim
uniform float radius;
out vec2 own;            // -1..1 over the dial, y up
void main(){
  own=corner()*2.-1.;
  vec3 p=middle+right*own.x+vec3(0.,radius*own.y,0.);
  gl_Position=place(vec2(640.-820.*p.x/p.z,492.+820.*(p.y-2.3)/p.z));
}
