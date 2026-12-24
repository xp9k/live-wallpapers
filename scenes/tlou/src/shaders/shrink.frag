// A quarter of the size: four samples between texels see all sixteen.
varying vec2 st;
uniform sampler2D frame;
uniform vec2 pixel;
void main(){
  gl_FragColor=.25*(texture2D(frame,st+pixel)+texture2D(frame,st-pixel)
    +texture2D(frame,st+vec2(pixel.x,-pixel.y))+texture2D(frame,st-vec2(pixel.x,-pixel.y)));
}
