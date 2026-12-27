// A lantern that hangs on a string and swings.
layout(location=0) in vec4 hook;   // point of the picture where it hangs, points for a metre, metres to the eye
layout(location=1) in vec2 way;    // angle, a number of its own
out vec2 own;                      // metres from the hook, y down, in the frame of the lantern
flat out vec4 about;               // points of the screen for a metre, metres to the eye, number, angle
void main(){
  own=vec2(corner().x*2.4-1.2,corner().y*2.4-.86);
  float c=cos(way.x),s=sin(way.x);
  about=vec4(hook.z*pixels,hook.w,way.y,way.x);
  gl_Position=place(hook.xy+vec2(own.x*c+own.y*s,own.y*c-own.x*s)*hook.z);
}
