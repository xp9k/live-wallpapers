// A leaf on its card turns around its own stalk.
layout(location=0) in vec4 card;   // left, top, width, height in pixels of the painting
layout(location=1) in vec2 corner; // of the card in the atlas
layout(location=2) in vec2 stalk;
uniform float time,blow;
out vec2 st,at;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*card.zw,arm=card.xy+q-stalk;
  float phase=float(gl_InstanceID)*2.4;
  float nod=(.6*sin(time*1.25+phase)+.4*sin(time*2.1+phase*1.7))*.05*blow;
  // Its far side comes closer and goes away again.
  float turn=1.+(.5*sin(time*1.07+phase*1.3)+.5*sin(time*1.71+phase))*.06*blow;
  arm=mat2(cos(nod),sin(nod),-sin(nod),cos(nod))*arm*vec2(turn,1.);
  st=(card.xy+q)/vec2(3840.,2160.);
  at=(corner+q)/1024.;
  gl_Position=onScreen(stalk+arm);
}
