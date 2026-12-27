// The fir over the courtyard. What the frame keeps in alpha is what shows through: see fir.js.
uniform highp sampler2D firColour;
uniform vec4 firCorner;
out vec4 colour;
void main(){
  vec4 c=texelFetch(firColour,ivec2(gl_FragCoord.xy-firCorner.xy),0);
  colour=vec4(c.rgb,1.-c.a);
}
