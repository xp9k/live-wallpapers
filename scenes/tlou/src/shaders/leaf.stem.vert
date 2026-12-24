// Stems, petioles and twigs: a stalk along the curve a, b, c, d.
attribute vec4 a;  // start, radius there
attribute vec4 b;  // first handle, 0 green .. 1 dry wood
attribute vec4 c;  // second handle, seed
attribute vec4 d;  // end, radius there
uniform vec2 screenPixel;
varying vec4 bark;   // along, around, dryness, radius in pixels
varying float aside; // pixels from the middle line of the stalk
vec3 center(float s){
  float r=1.-s;
  return r*r*r*a.xyz+3.*r*r*s*b.xyz+3.*r*s*s*c.xyz+s*s*s*d.xyz;
}
vec3 ahead(float s){
  float r=1.-s;
  return normalize(r*r*(b.xyz-a.xyz)+2.*r*s*(c.xyz-b.xyz)+s*s*(d.xyz-c.xyz)+1e-6);
}
vec3 around(float s,float angle){
  vec3 t=ahead(s),n=normalize(cross(t,vec3(.23,.31,.92)));
  return n*cos(angle)+cross(t,n)*sin(angle);
}
// How large a pixel of the picture is there.
float grain(vec3 p){
  return 2.*screenPixel.y*(projectionMatrix*modelViewMatrix*vec4(p,1.)).w/projectionMatrix[1][1];
}
// Pixels cannot show the lit and the dark side of a thin stalk: it gets one tone.
vec3 facing(float s,float angle){
  vec3 p=center(s);
  return normalize(mix(normalize(cameraPosition-p),around(s,angle),smoothstep(1.2,4.,mix(a.w,d.w,s)/grain(p))));
}
