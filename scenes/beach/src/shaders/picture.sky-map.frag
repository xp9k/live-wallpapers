// One view in linear light for sky, water and wet sand. Celestial discs are drawn
// separately so a mip level cannot spread their light into a second reflection.
void main(){
  float pixel=domePlace.w;
  vec3 d=normalize(vec3(gl_FragCoord.xy*pixel+vec2(domePlace.x,0.),-1.));
  vec4 grey=weather.x>0.?deck(d,deckLight,pixel,gl_FragCoord.xy):vec4(0.,0.,0.,1.);
  if(grey.a<=0.){colour=grey;return;}
  vec3 air=airAt(d),c=air;
  float open=1.;
  if(cloudCover.y>0.){
    float thin=cirrus(d);
    open=exp(-.65*thin);
    c=mix(lampAloft*(.30+1.1*haze(dot(d,toLamp)))+sky*.9,c,open);
    vec4 heaps=clouds(d,air,pixel);
    c=c*heaps.a+heaps.rgb;
    open*=heaps.a;
  }
  colour=vec4(c*grey.a+grey.rgb,open*grey.a);
}
