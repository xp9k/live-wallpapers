// A drop as a camera sees it: a faint streak as long as its way while the shutter is open. Wind drives it to
// the viewer, so that the streaks run apart from one point like the real ones.
in vec3 position; // across -1..1, along 0..1
in vec4 drop;     // place in its box, size
in float shell;   // number of the box
uniform vec3 rainWay[SHELLS],rainSpeed[SHELLS];
uniform vec2 rainScreen,rainGust; // half the size of the picture in pixels, way of the gusts
uniform sampler2D cloudMap;
out vec2 at;
out float seen;
void main(){
  int k=int(shell+.5);
  vec3 size=rainSize[k],kind=rainKind[k],p=rainAt[k]+(fract(drop.xyz+rainWay[k])-.5)*size;
  // Few drops are large. No two fall quite the same way.
  float wide=mix(kind.x,kind.y,drop.w*drop.w);
  vec3 way=(rainSpeed[k]+vec3(sin(drop.w*40.),0.,cos(drop.w*57.))*.5)*(1./45.);
  vec4 a=projectionMatrix*viewMatrix*vec4(p-.5*way,1.),b=projectionMatrix*viewMatrix*vec4(p+.5*way,1.);
  float far=cameraPosition.z-p.z;
  at=position.xy;
  // Nothing falls below the sand or into the eye.
  if(min(a.w,b.w)<.5||p.y<.05){gl_Position=vec4(2.,2.,2.,1.);seen=0.;return;}
  vec2 u=a.xy/a.w*rainScreen,v=b.xy/b.w*rainScreen,along=v-u;
  float long_=max(length(along),1e-3),true_=wide*projectionMatrix[1][1]*rainScreen.y/far;
  // The lens looks out to sea: close drops are out of focus, wide and pale. Thinner than a pixel a drop
  // stays a pixel wide and covers a part of it.
  float blur=rainScreen.y/540.*5.*max(0.,1./far-1./11.),drawn=max(sqrt(true_*true_+blur*blur),.6);
  along/=long_;
  vec2 at_=mix(u,v,position.y)+vec2(-along.y,along.x)*position.x*(drawn+.5)+along*(position.y-.5)*(1.+blur);
  float edge=(p.z-rainAt[k].z)/size.z+.5;
  // Rain comes in gusts that cross the beach with the wind.
  float thick=smoothstep(.34,.62,textureLod(cloudMap,(p.xz-rainGust)/70.+.3,3.).b);
  seen=kind.z*(.5+fract(drop.w*7.31))*pow(true_/drawn,.8)*(.30+1.05*thick)*smoothstep(.6,1.6,far)*smoothstep(0.,.15,edge)*smoothstep(0.,.15,1.-edge);
  gl_Position=vec4(at_/rainScreen,mix(a.z/a.w,b.z/b.w,position.y),1.);
}
