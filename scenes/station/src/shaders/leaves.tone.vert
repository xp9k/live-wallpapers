// The light of the hour on single places of a plate: one pixel of the table "tones" for each.
layout(location=0) in vec3 item;   // place in the painting, its number in the table
uniform vec2 table;
out vec2 spot;
void main(){
  spot=item.xy;
  gl_PointSize=1.;
  gl_Position=vec4((vec2(mod(item.z,table.x),floor(item.z/table.x))+.5)/table*2.-1.,0.,1.);
}
