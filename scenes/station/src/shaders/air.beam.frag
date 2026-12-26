in vec3 at;
flat in float cover;
out vec4 colour;
uniform vec4 beam;
void main(){
  float e=.9/pixels,body=smoothstep(-e,e,at.z-abs(at.x));
  // A brighter heart in one more flat tone; both run out along the way, the heart first.
  float heart=smoothstep(-e,e,at.z*.52-abs(at.x+at.z*.16));
  float start=smoothstep(0.,.16,at.y),rest=1.-at.y;
  if(beam.w<.5){
    float a=cover*start*(body*.62+heart*.38)*smoothstep(0.,.55,rest);
    colour=vec4(toScreen((lampTone*1.12+domeTone*.25)*vec3(1.,.97,.86))*a,a*.45);
  }else{
    // Gold of the low sun, whatever stands behind it: dark leaves must not turn it green.
    float a=cover*start*(body*.6*smoothstep(0.,.85,rest)+heart*.4*smoothstep(.15,.9,rest));
    vec3 gold=lampTone/max(max(lampTone.r,lampTone.g),.001)*vec3(1.,.86,.62);
    colour=vec4(toScreen(gold*.95)*a,a*.72);
  }
}
