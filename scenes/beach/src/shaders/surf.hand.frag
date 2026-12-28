// Hands the waves of a coarser or finer tank over, column by column.
layout(location=0) out vec4 one;
layout(location=1) out vec4 two;
layout(location=2) out vec4 three;
layout(location=3) out vec4 four;
uniform sampler2D crestLook;
uniform ivec2 surfSize; // of the picture that is filled
void main(){
  ivec2 at=ivec2(int(gl_FragCoord.x*float(textureSize(crestPlace,0).x)/float(surfSize.x)),int(gl_FragCoord.y));
  one=texelFetch(crestPlace,at,0);two=texelFetch(crestClock,at,0);three=texelFetch(crestForm,at,0);four=texelFetch(crestLook,at,0);
}
