varying vec3 way;
void main(){
  way=position;
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=vec4(clip.xy,clip.w*.9999999,clip.w);
}
