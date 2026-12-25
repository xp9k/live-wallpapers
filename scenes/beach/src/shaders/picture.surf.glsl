precision highp float;
precision highp sampler2D;
// A small tank of shallow water over the ground of layout.js. Columns run to the right, rows out
// to sea; the cells are wider than long, because the waves come head on.
uniform sampler2D surfWater,surfGround,surfFoam,surfFlow; // depth and flow, ground, foam, drift of the pattern
uniform vec4 surfPlace; // left and near edge, width and length, metres
uniform vec2 surfCell;
uniform vec2 surfTime;  // now, length of a step
uniform vec2 surfAnew;  // 0 where a pattern of the foam is laid down anew
const float G=9.81;
ivec2 inside(ivec2 c){return clamp(c,ivec2(0),textureSize(surfGround,0)-1);}
vec4 waterAt(ivec2 c){return texelFetch(surfWater,inside(c),0);}
float groundAt(ivec2 c){return texelFetch(surfGround,inside(c),0).r;}
vec2 speedOf(vec3 u){return u.x>.0015?u.yz/u.x:vec2(0.);}
