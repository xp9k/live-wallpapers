// Joins the maps of one part of the wall: slopes, height and how much light of the room a point gets.
uniform sampler2D slopes,heights;
uniform vec4 frame;
uniform vec3 lamp;
varying vec2 st;
float height(vec2 u,float level){return textureLod(heights,u,level).r*25.5-20.;}
void main(){
  float here=height(st,0.);
  // How much of the room a hollow sees, and what stands between it and the light.
  vec3 around=vec3(height(st,2.5),height(st,4.2),height(st,6.))-here;
  float open=exp(-dot(max(around,0.),vec3(.34,.16,.05)));
  vec3 way=normalize(lamp-vec3(frame.xy+st*frame.zw,0.));
  float flat_=length(way.xy),block=-1.;
  for(float reach=1.;reach<17.;reach*=1.35)
    block=max(block,(height(st+way.xy/flat_*reach*.001/frame.zw,.5)-here)/reach-way.z/flat_);
  open*=1.-.7*smoothstep(-.12,.5,block);
  vec2 low=vec2(st.x,clamp(st.y*.5,.0004,.4996));
  gl_FragColor=vec4(texture2D(slopes,low+vec2(0.,.5)).r,texture2D(slopes,low).r,(here+20.)/25.5,open);
}
