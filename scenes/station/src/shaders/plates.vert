// Pieces of a plate: left, top, width, height in pixels of the painting.
layout(location=0) in vec4 piece;
out vec2 at;
void main(){at=piece.xy+corner()*piece.zw;gl_Position=place(at);}
