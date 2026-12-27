// Lightning is made of short straight pieces. Kind: strength at both ends, 0 for the channel, 1 for its arms,
// 2 for the light that the rain around it scatters.
in vec3 position; // across -1..1, along 0..1
in vec4 ends;     // both ends, metres
in vec3 kind;
uniform vec2 rainScreen;
uniform vec4 boltPower; // of the channel, its arms, the glow. Distance in metres
out vec4 at; // across, strength, height, kind
void main(){
  float strength=mix(kind.x,kind.y,position.y)*(kind.z>1.5?boltPower.z:kind.z>.5?boltPower.y:boltPower.x);
  vec3 p=vec3(mix(ends.xy,ends.zw,position.y),-boltPower.w);
  at=vec4(position.x,strength,p.y,kind.z);
  if(strength<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(kind.z>1.5){
    p.x+=position.x*boltPower.w*.20;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    return;
  }
  vec4 a=projectionMatrix*viewMatrix*vec4(ends.xy,p.z,1.),b=projectionMatrix*viewMatrix*vec4(ends.zw,p.z,1.);
  vec2 u=a.xy/a.w*rainScreen,v=b.xy/b.w*rainScreen,along=v-u;
  along/=max(length(along),1e-3);
  // Bright light spreads on the film: the stronger, the wider. Near ones are thicker.
  float half_=rainScreen.y/540.*(.42+1.5*strength)*sqrt(3200./boltPower.w);
  vec2 at_=mix(u,v,position.y)+vec2(-along.y,along.x)*position.x*(half_+.4)+along*(position.y-.5)*.8;
  gl_Position=vec4(at_/rainScreen,mix(a.z/a.w,b.z/b.w,position.y),1.);
}
