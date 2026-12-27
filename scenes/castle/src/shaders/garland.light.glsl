// What one bulb of the fir gives at this moment. The same words are in garland.js, where the mean of a
// whole string is counted for the boughs, the snow and the flakes. Straight light, 1 is a warm white bulb.
uniform vec4 modes;      // shares of the four ways: calm warm white, colours, running light, finale
uniform vec4 paces;      // how far the colours, the running light and the waves of the finale have come
// Coated glass before a filament of about 2500 K: warm white, ruby, emerald, sapphire, amber. Never pure colours.
const vec3 glasses[5]=vec3[5](vec3(1.,.475,.165),vec3(.92,.115,.060),vec3(.150,.560,.200),vec3(.170,.310,.900),vec3(1.,.430,.085));
vec3 glass_(float p){
  float i=floor(p),f=smoothstep(.55,1.,p-i);
  return mix(glasses[int(mod(i,5.))],glasses[int(mod(i+1.,5.))],f);
}
// circuit 0..3, u 0 at the foot .. 1 at the top, own: a random number of the bulb.
vec3 bulb(float circuit,float u,float own){
  float t=breeze.y,turn=own*6.283;
  vec3 c=vec3(0.),white=glasses[0];
  if(modes.x>0.)c+=modes.x*white*(.93+.07*sin(t*(.5+.1*floor(own*6.))+turn)+.10*sin(t*(1.1+.2*floor(own*5.))+turn*3.));
  if(modes.y>0.)c+=modes.y*glass_(paces.x+circuit*1.25+u*.7)*(.95+.08*sin(t*(.6+.1*floor(own*5.))+turn));
  if(modes.z>0.){
    float x=paces.y-u*6.+circuit*.25+20.,f=fract(x);
    float run=exp(-f*3.6)*smoothstep(0.,.07,f);
    c+=modes.z*(white*.38+mix(white,glass_(floor(x)*2.+circuit),.97)*run*2.45);
  }
  if(modes.w>0.){
    float x=paces.z-u*.85+circuit*.04+20.,f=(fract(x)-.5)*5.5;
    float a=sin(t*(1.3+.1*floor(own*9.))+turn),b=sin(t*(2.1+.1*floor(fract(own*7.)*9.))+turn*5.);
    c+=modes.w*(white*.30+mix(white,glass_(floor(x)*2.+circuit*.5),.95)*exp(-f*f)*1.6+vec3(1.,.66,.36)*2.6*pow(max(0.,a*b),7.));
  }
  return c;
}
