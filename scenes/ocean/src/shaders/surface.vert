varying vec3 pointOnSea;
varying vec2 gradient;
void main(){
  // Concentrate the tessellation near the observer.
  float depth=3.35*exp(uv.y*1.59);
  vec2 p=vec2((uv.x-.5)*1.76,-1.)*depth;
  vec3 displacement;
  sea(p,displacement,gradient);
  // Long swells break up the periodic short waves.
  swell(p,vec2(.55,-.84),.066,-.71,displacement,gradient);
  swell(p,vec2(1.34,.48),.036,-.96,displacement,gradient);
  p+=displacement.xy;
  pointOnSea=vec3(p.x,2.1+displacement.z,p.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(pointOnSea,1.);
}
