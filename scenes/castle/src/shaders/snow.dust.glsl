// Snow that the wind takes up again: from the edges of roofs and walls, from the ground, and what falls from the boughs of the fir.
layout(location=0) in vec4 here;   // place, share of its life that is left, 0: it lies
layout(location=1) in vec4 pace;   // its speed; 1 for powder of the fir
layout(location=2) in vec4 own;    // where it lies, speed of the air that lifts it; below 0: powder of the fir
layout(location=3) in vec4 more;   // random numbers
