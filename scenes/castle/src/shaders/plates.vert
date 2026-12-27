// Pieces of a plate: left, top, width, height in points of the picture.
layout(location=0) in vec4 piece;
out vec2 at;
void main(){at=piece.xy+corner()*piece.zw;gl_Position=place(at);}
