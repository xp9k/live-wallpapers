// A picture and its cover become one texture.
uniform sampler2D colour,cover;
varying vec2 st;
void main(){gl_FragColor=vec4(texture2D(colour,st).rgb,texture2D(cover,st).r);}
