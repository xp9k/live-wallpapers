uniform sampler2D lagoon,zones;
uniform float t;
varying vec3 pointOnSea;
varying vec2 gradient;

// Travelling capillary waves. Suppress wavelengths smaller than a pixel.
vec2 ripple(vec2 p, vec2 k, float speed){
  float phase=dot(k,p)+speed*t;
  return normalize(k)*cos(phase)*(1.-smoothstep(.7,3.1,fwidth(phase)));
}
void main(){
  vec3 ray=normalize(pointOnSea-cameraPosition);
  vec2 angle=pointOnSea.xy/-pointOnSea.z;
  vec2 uv=.5+angle/vec2(1.5,1.);
  float water=texture2D(zones,uv).r;
  vec3 base=texture2D(lagoon,uv).rgb;
  base=mix(base,waterColumn(uv.y),water);
  vec2 p=pointOnSea.xz+vec2(.127,-.043)*t;
  p+=.042*sin(p.yx*vec2(7.5,5.7)+vec2(.84,-1.2)*t)+.16*gradient;
  vec2 fine=.058*ripple(p,vec2(12.,-21.),-2.37)
           +.052*ripple(p,vec2(26.,13.),2.98)
           +.041*ripple(p,vec2(-7.,37.),3.46)
           +.035*ripple(p,vec2(46.,-22.),-3.89)
           +.025*ripple(p,vec2(-38.,55.),4.34)
           +.021*ripple(p,vec2(24.,82.),-4.88)
           +.019*ripple(p,vec2(98.,28.),5.61)
           +.017*ripple(p,vec2(-56.,124.),-6.12)
           +.011*ripple(p,vec2(152.,-83.),6.75);
  vec2 slope=gradient+fine*1.22;
  vec3 light=seaLight(ray,angle,slope);
  float coverage=smoothstep(.165,.348,angle.y)*smoothstep(.45,.99,water);
  if(coverage<.001) discard;
  gl_FragColor=vec4(mix(base,light,coverage),1.);
}
