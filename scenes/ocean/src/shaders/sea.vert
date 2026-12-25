uniform mat4 unproject;
varying vec3 way;
void main(){vec4 p=unproject*vec4(position.xy,1.,1.);way=p.xyz/p.w-cameraPosition;gl_Position=vec4(position.xy,1.,1.);}
