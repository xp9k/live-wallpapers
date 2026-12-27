// Radiance of the sky as rough water mirrors it: the clear air or the deck of bad weather.
vec3 dome(vec3 d){return weather.x>0.?deckMirror(d,deckLight,weather.x<1.?airAt(d):vec3(0.)):airAt(d);}
