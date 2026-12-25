// A fish swims: a wave runs along its body to the tail, it bends into its turns, the breast fins row.
// Its own axes: x to the head, y up, z to the right. The body is one metre long before its size.
attribute vec3 fin;   // part of the body, along and across the fin
attribute vec4 place; // position, length in metres
attribute vec4 turn;  // yaw, pitch, roll, bend of the body
attribute vec4 swim;  // phase and strength of the tail, opening and phase of the breast fins
attribute vec4 look;  // tint, brightness, stroke of the breast fins, how far the fins are folded
uniform vec4 frame;   // lowest corner and size of the side view
uniform vec4 arm;     // root of the breast fin, number of the skin
uniform vec4 gait;    // waves along the body, sway of head, middle and tail
uniform float solid;  // only what throws a shadow
varying vec3 at,facing,ahead,upward;
varying vec2 skinAt,tone;
varying float part;
void main(){
  float kind=floor(fin.x*7.+.5),side=position.z<0.?-1.:1.;
  vec3 p=position,n=normal;
  vec2 st;
  if(kind<2.5){
    st=vec2((p.x-frame.x)/frame.z,(104.+408.*(p.y-frame.y)/frame.w)/512.);
    // Fast fish lay their fins down.
    p.xy+=fin.y*look.w*vec2(-.06,kind<1.5?-.07*sign(p.y):-.25*p.y);
  }else if(kind<3.5)st=vec2(108.+344.*fin.y,2.+96.*fin.z)/vec2(1024.,512.);
  else if(kind<4.5)st=vec2(468.+244.*fin.y,2.+96.*fin.z)/vec2(1024.,512.);
  else st=vec2(2.+96.*fin.y,2.+96.*fin.z)/vec2(1024.,512.);
  skinAt=vec2(st.x,1.-st.y);
  float s=.5-p.x;
  if(kind>2.5&&kind<3.5){
    // Out from the side, then up and down; the rim follows later.
    vec3 q=p-vec3(arm.xy,arm.z*side);
    q.z*=side;
    float a=swim.z,b=look.z*sin(swim.w-1.1*fin.y)+.12*a,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
    q=vec3(q.x*ca+q.z*sa,q.y,q.z*ca-q.x*sa);
    q=vec3(q.x,q.y*cb+q.z*sb,q.z*cb-q.y*sb);
    n=vec3(sa,-sb*ca,cb*ca);
    q.z*=side;n.z*=side;
    p=vec3(arm.xy,arm.z*side)+q;
    s=.5-arm.x;
  }
  float w=6.2832*gait.x,phase=w*s-swim.x,sway=swim.y*(gait.y+s*(gait.z+s*gait.w));
  float shift=sway*sin(phase)-turn.w*(s-.38)*(s-.38);
  float slope=swim.y*(gait.z+2.*s*gait.w)*sin(phase)+sway*w*cos(phase)-2.*turn.w*(s-.38);
  vec3 forth=normalize(vec3(1.,0.,-slope)),right=vec3(-forth.z,0.,forth.x);
  // The eyes, the skin and the fins turn with the piece of the spine they sit on.
  p=vec3(p.x,p.y,shift)+right*p.z;
  n=forth*n.x+vec3(0.,n.y,0.)+right*n.z;
  float cy=cos(turn.x),sy=sin(turn.x),cp=cos(turn.y),sp=sin(turn.y),cr=cos(turn.z),sr=sin(turn.z);
  vec3 fore=vec3(cy*cp,sp,-sy*cp),beam=vec3(sy,0.,cy),top=cross(beam,fore);
  mat3 m=mat3(fore,top*cr-beam*sr,beam*cr+top*sr);
  at=place.xyz+place.w*(m*p);
  facing=m*n;ahead=m*forth;upward=m[1];
  part=kind;
  tone=look.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  if(solid>.5&&kind>2.5)gl_Position=vec4(2.,2.,2.,1.);
}
