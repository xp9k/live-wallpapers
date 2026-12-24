in float alpha,soft;
out vec4 colour;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  colour=vec4(.85,.85,.74,exp(-r*r*mix(3.8,2.6,soft))*(1.-smoothstep(.55,1.,r))*alpha);
}
