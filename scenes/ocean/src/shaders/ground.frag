varying vec3 at,facing;
varying vec2 bare;
varying vec4 kind;
uniform sampler2D rippleMap,stoneMap,grainMap;
// Two of the three sides of a cube of picture: the nearest ones by the normal. n: normal, l: level of the picture.
vec4 around(vec3 p,float l,vec3 n,out vec3 slope){
  vec3 w=abs(n);
  bool x=w.x<=w.y&&w.x<=w.z,y=!x&&w.y<=w.z;
  // The side that is left out has the smallest share.
  vec4 a=textureLod(stoneMap,y?p.zy:p.xz,l),b=textureLod(stoneMap,x||y?p.xy:p.zy,l);
  vec3 r=a.xyz-.5,q=b.xyz-.5;
  float u=y?w.x-w.y:x?w.y-w.x:w.y-w.z,v=x?w.z-w.x:y?w.z-w.y:w.x-w.z;
  u*=u*u;v*=v*v;
  float k=u/max(u+v,1e-5);
  slope=mix(x||y?vec3(q.xy,0.):vec3(0.,q.y,q.x),y?vec3(0.,r.y,r.x):vec3(r.x,0.,r.y),k);
  return mix(b,a,k);
}
void main(){
  vec3 flat_=normalize(facing),n=flat_,dx=dFdx(at),dy=dFdy(at),albedo=vec3(0.),g=vec3(0.);
  vec2 q=at.xz;
  float s=length(at-cameraPosition),shade=bare.x,hard=0.,hollow=0.;
  // Points of a picture with one repeat a metre under this pixel: between its long and its short side.
  float a=dot(dx,dx),b=dot(dy,dy),level=9.3+.5*log2(max(a,b))-.25*min(4.,log2(max(a,b)/max(min(a,b),1e-12)));
  if(bare.y>.01){
    // Old rock.
    float near=smoothstep(14.,5.,s);
    vec3 slope,fine=vec3(0.);
    vec4 skin=around(at*.667,level-.58,n,slope),pore=vec4(.5);
#ifndef EASY
    if(near>0.){pore=around(at.zxy*1.63+.37,level+.7,n.zxy,fine);fine=fine.yzx;}
#endif
    float high=skin.z+.6*near*(pore.z-.5);
    hollow=smoothstep(.6,.22,high);
    // Turf over the bare stone.
    vec3 stone=mix(vec3(.17,.155,.1),vec3(.33,.3,.235),smoothstep(.4,.75,high+.5*(kind.y-.5)));
    stone=mix(stone,vec3(.13,.14,.07),smoothstep(.5,.75,kind.z+.3*(pore.w-.5)));
    // Pink crusts of algae: more of them where there is less light.
    float crust=skin.w+1.1*(kind.x-.5)+.25*(.6-shade)-.12*n.y+.06,lobe=smoothstep(.5,.54,crust);
    vec3 pink=mix(vec3(.38,.18,.21),vec3(.28,.14,.175),smoothstep(.35,.65,kind.w));
    pink=mix(vec3(.5,.37,.36),pink,smoothstep(.5,.64,crust))*(.75+.5*high);
    stone=mix(stone,pink,lobe*.85);
    // Thin sponges and pale scars here and there.
    float sponge=smoothstep(.66,.69,kind.y+.35*(.5-skin.w)+.16*(.5-shade));
    stone=mix(stone,mix(vec3(.42,.13,.045),vec3(.4,.25,.06),step(.5,kind.w)),sponge*.8);
    stone=mix(stone,vec3(.5,.47,.4),smoothstep(.69,.73,kind.z+.3*(skin.w-.5))*.75);
    // Dust of sand on flat places.
    float dust=smoothstep(.78,.98,n.y)*smoothstep(.56,.36,high)*smoothstep(.38,.7,kind.w);
    albedo=mix(stone*(.72+.56*high)*(1.-.7*hollow),vec3(.5,.455,.37)*(.7+.6*pore.z),.6*dust);
    hard=smoothstep(.36,.5,bare.y+.55*(high-.5)*bare.y*(1.-bare.y)*4.);
    g=slope*4.2+fine*3.4*near;
  }
  if(hard<1.){
    // Coral sand with grains, bits of shell and dark mineral.
    vec4 ripple=textureGrad(rippleMap,q*vec2(.125,.09375),dx.xz*vec2(.125,.09375),dy.xz*vec2(.125,.09375)),grain=textureLod(grainMap,q,level);
#ifdef EASY
    vec4 flecks=vec4(.5);
#else
    vec4 flecks=textureLod(grainMap,q.yx*.231+.4,level-2.1);
#endif
    vec3 sand=vec3(.61,.56,.47)*(1.+.55*(grain.z-.5)+.4*(flecks.z-.5));
    float bit=grain.w*2.-1.;
    sand=mix(sand,bit>0.?vec3(.72,.68,.6):vec3(.2,.16,.12),abs(bit)*.8);
    // What is dark and light collects in the troughs.
    sand*=1.-.34*smoothstep(.52,.26,ripple.z);
    vec3 bed=vec3(ripple.x-.5,0.,ripple.y-.5)*3.4*(1.-smoothstep(.1,.5,bare.y))+vec3(grain.x-.5,0.,grain.y-.5)*1.1*smoothstep(8.,2.5,s);
    albedo=mix(sand,albedo,hard);
    g=mix(bed,g,hard);
  }
  n=normalize(n-(g-dot(g,n)*n));
  shade=mix(1.,shade,.95)*(1.-.45*hollow*hard);
  vec3 c=albedo*(lampLight(at,flat_)*max(dot(n,toLight),0.)*(.35+.65*shade)+aroundLight(at,n)*shade);
  gl_FragColor=vec4(veil(c,at),1.);
}
