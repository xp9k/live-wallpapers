varying vec3 pale,deep;
varying vec4 leaf,stem;
uniform sampler2D leaves;
void main(){
  if(leaf.w>0.){
    // The finer the picture of the leaves would be, the blurrier the lens shows it.
    vec4 t=textureLod(leaves,leaf.xy,min(leaf.z,5.));
    gl_FragColor=vec4(deep*(t.a-t.r)+pale*t.r,t.a);
  }else{
    float s=leaf.y,radius=mix(stem.x,stem.y,s),soft=leaf.z;
    float x=leaf.x-stem.z*4.*s*(1.-s);
    float cover=max(0.,min(x+soft,radius)-max(x-soft,-radius))/(2.*soft);
    cover*=min(1.,min(s,1.-s)*stem.w/soft);
    gl_FragColor=vec4(mix(deep,pale,smoothstep(-radius-soft,radius+soft,x))*cover,cover);
  }
}
