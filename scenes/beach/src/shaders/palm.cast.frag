// What the lamp sees: something is here, so many metres deep.
void main(){gl_FragColor=vec4(1.,gl_FragCoord.z*PALM_DEEP,0.,1.);}
