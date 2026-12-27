// A six-sided lantern of black iron with three panes to be seen, a little roof with snow on it.
in vec2 own;
flat in vec4 about;
out vec4 colour;
float fill(float d){return clamp(.5-d*about.x,0.,1.);}
float slab(vec2 p,vec2 mid,vec2 half_){vec2 d=abs(p-mid)-half_;return max(d.x,d.y);}
// A body that is a wide at the height p and b wide at q.
float taper(vec2 v,float p,float q,float a,float b){float t=clamp((v.y-p)/(q-p),0.,1.);return max(abs(v.x)-mix(a,b,t),max(p-v.y,v.y-q));}
void main(){
  vec2 v=own;
  float x=abs(v.x);
  float ring=abs(length(v-vec2(0.,.045))-.034)-.007,neck=slab(v,vec2(0.,.115),vec2(.012,.04));
  float roof=taper(v,.145,.245,.030,.165),brim=slab(v,vec2(0.,.252),vec2(.172,.010));
  float glass=taper(v,.255,.50,.130,.100),base=taper(v,.495,.535,.122,.105),knob=length((v-vec2(0.,.552))*vec2(1.,.8))-.022;
  float wide=mix(.130,.100,clamp((v.y-.255)/.245,0.,1.));
  float bars=min(abs(x-wide+.009)-.009,min(abs(x-wide*.40)-.007,slab(v,vec2(0.,.300),vec2(.2,.006))));
  float iron=min(min(ring,neck),min(min(roof,brim),min(base,knob)));
  iron=min(iron,max(glass,bars));
  float drift=.012*sin(v.x*37.+about.z*40.)+.006*sin(v.x*83.+about.z*11.);
  float snow=max(taper(v,.112,.243,.020,.170),v.y-(.212+drift+.10*x));
  // The three faces look to the left, to us and to the right.
  float side=clamp(v.x/wide,-1.,1.);
  vec3 n=normalize(vec3(side*.9,.15,.9));
  vec3 black=lit(vec3(.020,.020,.022)+.012*smoothstep(.2,-.6,side),n,.8,.8,vec3(.030,.016,.006)*fill(roof-.02));
  // Panes: a candle behind old glass, brightest round the flame.
  vec2 f=(v-vec2(0.,.405))/vec2(.050,.080);
  float flame=exp(-dot(f,f)*.9),low=smoothstep(.27,.46,v.y);
  vec3 shine=mix(vec3(1.,.50,.16),vec3(1.,.74,.40),flame)*(.42+.35*low+1.5*flame)*(1.-.28*step(wide*.4,x));
  vec3 pane=lit(vec3(.16,.155,.145),n,.7,.7,shine);
  vec3 white=lit(vec3(.83,.84,.86),normalize(vec3(side*.5,.8,.4)),1.,.9,vec3(0.));
  float solid=max(max(fill(iron),fill(glass)),fill(snow));
  vec3 c=mix(pane,black,fill(iron));
  c=mix(c,white,fill(snow));
  c=toScreen(air(c,about.y))*solid;
  // The little shine in the air round it.
  vec2 r=(v-vec2(0.,.39))/.17;
  vec2 e=vec2(v.x,v.y-.34)/1.2;
  float rim=max(1.-dot(e,e),0.),near=dot(r,r);
  c+=toScreen(vec3(1.,.56,.22)*(.12*exp(-near*.55)+(.022+.045*storm)*rim*rim/(1.+near*.35))*warm*clear(about.y))*(1.-solid);
  colour=vec4(c,solid);
}
