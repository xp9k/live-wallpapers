attribute vec3 place;         // on the view a metre away, distance
attribute vec2 uv;            // on the sheet
attribute vec4 push;          // how far the current bends this point, number of the coral, highlights
attribute vec2 within;        // height and side on the coral
uniform float t,flowing;       // strength of the current
varying vec2 tile;
varying vec3 site;
varying float shine;
void main(){
  tile=uv;shine=push.w;
  site=vec3(place.xy,-1.)*place.z;
  if(push.x>0.){
    // The bend of colony.vert.
    float current=flow(vec3(within.yx*3.+1.5,.35*t+push.z));
    site.xy+=flowing*push.xy*vec2(sin(t*.72+push.z+within.x*1.8)+current,current);
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
  grade();
}
