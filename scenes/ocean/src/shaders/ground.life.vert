attribute vec4 skin,own;
varying vec3 at,facing;
varying vec4 body; // light in the crevices, what it is made of, two places on the body
varying vec3 self; // tone, seed, height above the ground
void main(){
  vec3 p=position;
  // Spines are thinner than a pixel from some way off: they keep about half of one.
  if(abs(skin.y*255.-3.)<.5)p+=normal*(1.-.6*skin.z)*max(0.,.0005*length(p-cameraPosition)-.0008);
  at=p;facing=normal;body=vec4(skin.x,skin.y*255.,skin.zw);self=own.xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
