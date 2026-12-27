// What a flake is: state from the last step, and numbers of its own that never change.
layout(location=0) in vec4 here;   // place in metres of layout.js, how much of it is left 0..1
layout(location=1) in vec4 pace;   // its speed in metres per second; 0..1, it appears
layout(location=2) in vec4 own;    // home distance, rank among its kind, two random numbers
layout(location=3) in vec4 more;   // random numbers
uniform vec4 range;                // nearest and farthest distance, mean width in metres, flakes that fall now
float wide,falls,pellet,lump,side,rate;
void nature(){
  // Widths follow an exponential spectrum, 1.5 to 24 millimetres: many small ones, few large.
  wide=.0015-log(1.-more.y*(1.-exp(-.0225/range.z)))*range.z;
  // Small ones are single crystals, large ones clumps of many. A strong wind brings pellets of rime.
  lump=smoothstep(.0032,.0052,wide);
  pellet=smoothstep(-.02,.02,.40*smoothstep(.42,1.,storm)-more.x);
  wide*=mix(1.,.6,pellet);
  falls=mix(mix(.46+.26*more.z,.70+.42*sqrt(wide/.009)+.16*more.z,lump),1.45+.55*more.z,pellet)*mix(.9,1.08,storm);
  // The lift that turns with the flake, as a share of its weight, and how fast it turns.
  side=mix(mix(.62,.34,lump),.05,pellet)*(.5+more.w);
  rate=floor(mix(mix(300.,640.,own.z),mix(130.,360.,own.z),lump))*.01;
}
