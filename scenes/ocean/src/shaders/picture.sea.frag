// The underside of the sea of surface.frag with ripples out of a texture.
uniform sampler2D ripples;
uniform vec3 cameraPosition;
uniform float t;
varying vec3 pointOnSea;
varying vec2 gradient;
void main(){
  vec3 ray=normalize(pointOnSea-cameraPosition);
  vec2 angle=pointOnSea.xy/-pointOnSea.z;
  float coverage=smoothstep(.165,.348,angle.y);
  if(coverage<.001)discard;
  vec2 p=pointOnSea.xz+vec2(.127,-.043)*t;
  p+=.042*sin(p.yx*vec2(7.5,5.7)+vec2(.84,-1.2)*t)+.16*gradient;
  vec2 fine=(texture2D(ripples,(p-vec2(.045,-.068)*t)*.15915494).rg+texture2D(ripples,(p+vec2(.05,-.006)*t)*.15915494).ba-1.)*.4;
  vec3 light=seaLight(ray,angle,gradient+fine*1.22);
  gl_FragColor=vec4(finish(mix(waterColumn(.5+angle.y),light,coverage)),1.);
}
