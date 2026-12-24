// The lens is focused on the window: a point farther away becomes a disc. Every material
// outdoors paints itself that soft. Returns the width of the disc in metres.
const float focus=2.9,aperture=.0018;
float blur(float distant){return aperture*max(0.,distant-focus);}
