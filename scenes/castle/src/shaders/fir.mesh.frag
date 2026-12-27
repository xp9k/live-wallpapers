// SNOW: cushions on the twigs, STAR: brass and frosted glass on the top, otherwise wood.
in vec3 at,stay,normal;
in vec4 glow;
in vec2 own;
flat in float load;
out vec4 colour;
// Noise in space: its slope and its height, 0..1.
vec4 relief(vec3 p){
  vec3 i=floor(p),f=p-i,u=f*f*(3.-2.*f),d=6.*f*(1.-f);
  uvec3 q=uvec3(ivec3(i)+8192);
  #define at_(i_,j_,k_) (float(((q.x+i_)*1597334677u^(q.y+j_)*3812015801u^(q.z+k_)*2798796415u)*2246822519u>>8)/16777215.)
  vec4 a=vec4(at_(0u,0u,0u),at_(0u,1u,0u),at_(0u,0u,1u),at_(0u,1u,1u)),b=vec4(at_(1u,0u,0u),at_(1u,1u,0u),at_(1u,0u,1u),at_(1u,1u,1u));
  vec4 x=mix(a,b,u.x);vec2 y=mix(x.xz,x.yw,u.y);vec4 e=b-a;
  return vec4(mix(mix(e.x,e.y,u.y),mix(e.z,e.w,u.y),u.z)*d.x,mix(x.y-x.x,x.w-x.z,u.z)*d.y,(y.y-y.x)*d.z,mix(y.x,y.y,u.z));
}
float grain(vec3 p){return relief(p).w;}
void main(){
  vec3 n=normalize(normal),look=normalize(vec3(0.,2.3,0.)-at);
  if(dot(n,look)<-.35)n=-n;
  float open=own.x;
  vec2 here=room(at);
  float sun=here.x>.004&&lampTone.g>.002?here.x*sunlit(at+n*.03,.3,8):0.;
#ifdef SNOW
  // Lumps, crumbs. The load of the branch falls below its hold: the cushion goes from its rim inwards.
  vec4 lumps=relief(stay*19.),crumbs=relief(stay*71.);
  float left=load+.12*(lumps.w-.5)+.16*(crumbs.w-.5)-own.y,facing=dot(n,look);
  // Its rim is loose: some grains of it cover the needles, some do not (alpha to coverage).
  float cover=min(smoothstep(-.03,.10,left),smoothstep(-.22,.08,facing+.4*(crumbs.w-.5)));
  // The heap round the trunk lies on the ground, as dim as the courtyard under the boughs.
  float heap=smoothstep(.36,.22,stay.y);
  cover=max(cover,heap);
  if(cover<.06)discard;
  float thin=max(smoothstep(.22,0.,left),.7*smoothstep(.45,.05,facing));
  n=normalize(n-(lumps.xyz*.30+crumbs.xyz*.20)*.75);
  vec3 stuff=vec3(.82,.845,.88)*(1.-.12*thin*(1.-crumbs.w));
  float turned=dot(n,toLamp),back=max(0.,-dot(look,toLamp));
  // The hollows see less of the sky; what comes through a thin rim is the light from behind it.
  vec3 c=stuff*vec3(.94,.98,1.05)*mix(around(n),around(-n),.28*thin)*mix(.30,1.,open)*(.80+.40*lumps.w);
  c+=stuff*lampTone*sun*(max(0.,(turned+.22)/1.22)+vec3(.42,.40,.36)*back*thin);
  c+=soft(stuff*(garland(glow)*max(.35,.5+.5*n.y)+lamps*here.y*warm*(.35+.65*open)));
  c*=1.-.24*heap;
#else
  float bark=grain(stay*vec3(60.,16.,60.)),dust=smoothstep(.45,.9,n.y+.4*(grain(stay*18.)-.5));
  vec3 stuff=mix(vec3(.046,.034,.025),vec3(.120,.090,.066),bark*bark);
  stuff=mix(stuff,vec3(.78,.80,.83),dust*.75*smoothstep(.15,.5,open));
  vec3 c=stuff*around(n)*max(open,.06)+stuff*lampTone*sun*max(0.,dot(n,toLamp)*.85+.15)+soft(stuff*(garland(glow)+lamps*here.y*warm*(.35+.65*open)));
#endif
#ifdef STAR
  // The light in its panes comes from garland.js.
  vec3 r=reflect(-look,n),shine=around(r)*mix(.55,1.,open)+lampTone*sun*pow(max(0.,dot(r,toLamp)),24.)*3.+soft(garland(glow)+lamps*here.y*warm);
  if(own.y<.002)c=vec3(.56,.39,.17)*shine*(.75+.3*grain(stay*40.));
  else{vec3 frost=mix(vec3(.36,.41,.45),vec3(.68,.72,.74),grain(stay*26.));c=frost*(around(n)*open+lampTone*sun*max(0.,dot(n,toLamp)*.7+.3)+soft(garland(glow)))+shine*.04;}
#endif
#ifdef SNOW
  colour=vec4(toScreen(air(c,-at.z)),cover);
#else
  colour=vec4(toScreen(air(c,-at.z)),0.);
#endif
}
