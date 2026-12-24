// Where a point of the cave (metres, layout.js) is seen. cut: the part of the picture on the screen.
uniform vec4 cut;
uniform sampler2D depth;      // 1.5/metres
vec2 seenAt(vec3 at){return vec2((1360.+1848.*at.x/-at.z)/2720.,(728.-1848.*(at.y-1.57)/-at.z)/1530.);}
vec4 onScreen(vec2 st){vec2 p=(st-cut.xy)/cut.zw*2.-1.;return vec4(p.x,-p.y,0.,1.);}
float metres(vec2 st){return 1.5/max(textureLod(depth,st,0.).r,.02);}
