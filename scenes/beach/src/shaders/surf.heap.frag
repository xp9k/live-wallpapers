// Where a front tumbles: the water is squeezed together in a breaking wave, or in shallow water.
out vec4 heap;
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec4 o=cell(c),l=cell(c-ivec2(1,0)),d=cell(c-ivec2(0,1));
  float jump=(l.y-o.y+d.z-o.z)*2.5,breaks=textureLod(surfPush,gl_FragCoord.xy/vec2(last+1),0.).w;
  heap=vec4(smoothstep(.22,.85,jump)*smoothstep(.02,.09,o.x)*max(smoothstep(.15,.6,breaks),1.-smoothstep(.12,.3,o.x)),.5*(o.y+l.y),.5*(o.z+d.z),1.);
}
