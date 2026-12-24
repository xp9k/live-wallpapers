// Sand and rock of water.frag.
uniform sampler2D ground,groundLight,flux;
uniform vec4 cycle;
uniform vec2 sourceAngle;
uniform float direct;
uniform vec3 sunTint;
uniform vec3 shadows[2];
varying vec2 st;
varying vec3 world;
varying float lod;
void main(){
  vec4 base=texture2D(ground,vec2(st.x,1.-st.y));
  vec3 c=mix(waterColumn(st.y),base.rgb,base.a);
  if(base.a>.004){
    vec3 m=texture2D(groundLight,vec2(st.x,1.-st.y)).rgb;
    float n=m.b*2.-1.,key=direct+.18*cycle.w,far=1.62/max(.09,.51-st.y);
    vec2 floorUV=vec2((st.x-.5)*1.5*far,far);
    if(m.g>.01)for(int i=0;i<2;i++){
      vec3 fish=shadows[i];
      vec2 delta=(vec2(floorUV.x,-floorUV.y)-fish.xz-vec2(-sourceAngle.x,-.27)*(fish.y+1.62))*vec2(4.6,4.);
      c*=1.-.27*key*m.g*exp(-dot(delta,delta));
    }
    vec2 rock=(world.xz+world.y*vec2(.31,.76)+n*.06)*.25,sand=(floorUV+vec2(sourceAngle.x,0.)*1.3)*.366;
    float focus=textureLod(flux,m.g>.5?sand:rock,lod).r,power=m.r*1.5*key;
    c*=1.+key*base.a*clamp(n*(sourceAngle.x+.37)*1.45,-.57,.54);
    c*=1.+power*(focus-.19)*.66;
    c+=sunTint*vec3(1.,.94,.76)*power*smoothstep(.161,.68,focus)*(.17+.54*c.g)*.86;
  }
  gl_FragColor=vec4(finish(c),1.);
}
