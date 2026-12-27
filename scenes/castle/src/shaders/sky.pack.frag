// Copies a grey picture into one channel of the sheet of clouds.
in vec2 at;
out vec4 colour;
uniform sampler2D plane;
void main(){colour=texture(plane,at/size).rrrr;}
