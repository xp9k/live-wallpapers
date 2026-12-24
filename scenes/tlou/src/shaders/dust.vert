// A mote of dust, seen only by the light that meets it.
attribute vec4 mote;    // place in the room and radius
attribute float bright; // slow fading in and out, turning in the light
uniform highp sampler2DShadow shadowDepth;
uniform mat4 toShadow;
uniform vec3 toLamp,lampTint,airTint;
uniform vec2 screenPixel;
varying vec2 disc;
varying float edge;
varying vec3 tint;
void main(){
  vec4 seen=viewMatrix*vec4(mote.xyz,1.);
  float far=-seen.z,pixel=2.*far*screenPixel.y/projectionMatrix[1][1];
  // The lens is focused on the window: whatever floats near the camera is a wide pale disc.
  float blur=.0045*abs(1.-far/3.5);
  float radius=max(mote.w,pixel)+blur;
  float share=mote.w*mote.w/(radius*radius)*bright*smoothstep(.3,.7,far);
  vec3 at=(toShadow*vec4(mote.xyz,1.)).xyz;
  float lit=0.;
  if(share>1e-6&&all(greaterThan(at,vec3(0.)))&&all(lessThan(at,vec3(1.)))){
    // The edge of a beam is wide for a mote, so that it does not blink on its way in.
    for(int i=0;i<8;i++){
      float a=2.4*float(i),r=.0025*sqrt(float(i)+.5);
      lit+=textureGrad(shadowDepth,vec3(at.xy+vec2(cos(a),sin(a))*r,at.z),vec2(0.),vec2(0.))/8.;
    }
  }
  float c=dot(normalize(mote.xyz-cameraPosition),toLamp);
  tint=share*(lit*lampTint*.2/pow(1.36-1.2*c,1.5)+airTint);
  disc=position.xy;
  edge=pixel/radius;
  // Dark motes cost nothing.
  seen.xy+=position.xy*(dot(tint,vec3(1.))>2e-4?radius+pixel:0.);
  disc*=(radius+pixel)/radius;
  gl_Position=projectionMatrix*seen;
}
