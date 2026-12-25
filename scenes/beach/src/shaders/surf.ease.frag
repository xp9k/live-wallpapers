// One more round towards the pressure below the crests.
out vec4 push;
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 c=ivec2(gl_FragCoord.xy);
  push=texelFetch(surfPush,c,0);
  push.x=pressed(c,push);
}
