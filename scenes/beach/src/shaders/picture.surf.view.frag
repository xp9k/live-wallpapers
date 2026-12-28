// Slopes of the shaped surface to the right and out to sea, sand in the water, height of the water a good metre farther out.
out vec4 made;
uniform sampler2D surfShape;
float level(ivec2 c){return texelFetch(surfShape,inside(c),0).x;}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy),X=ivec2(1,0),Y=ivec2(0,1);
  made=vec4((level(c+X)-level(c-X))/(2.*surfCell.x),(level(c+Y)-level(c-Y))/(2.*surfCell.y),texelFetch(surfUnder,c,0).z,level(c+int(1.1/surfCell.y+.5)*Y));
}
