// 地表の雪煙。細長い面が視線と重なると白線に見えるため、斜めから見た
// 薄い面と目の前では弱め、吹き上がる部分の輪郭を一つずつずらす。
export const powderVertex = `
  varying vec2 vPowder;
  varying vec2 vHaze;
  void main(){
    vec4 eye = modelViewMatrix*vec4(position,1.);
    vPowder = uv;
    vHaze = vec2(floor(float(gl_VertexID)*.25)*2.39996,-eye.z);
    gl_Position = projectionMatrix*eye;
  }
`;
export const powderFragment = `
  varying vec2 vPowder;
  varying vec2 vHaze;
  uniform vec4 skyLayer;
  uniform float power;
  void main(){
    float x = vPowder.x, y = vPowder.y;
    float tilt = 1.-smoothstep(.046,.235,fwidth(y)+.35*fwidth(x));
    float range = smoothstep(1.35,4.45,vHaze.y)*(1.-smoothstep(11.,16.,vHaze.y));
    float wave = sin(11.*x-1.69*skyLayer.x+vHaze.x);
    float gust = sin(17.*x-2.18*skyLayer.x-4.*y-vHaze.x);
    float mid = .41+.080*wave+.052*gust;
    float width = .30+.075*wave-.043*gust;
    float skirt = smoothstep(.0,.27,y)*(1.-smoothstep(.70,.98,y));
    float plume = 1.-smoothstep(0.,width,abs(y-mid));
    float edge = smoothstep(.015,.32,x)*(1.-smoothstep(.53,.98,x));
    float wisps = .32 + .48*smoothstep(-.64,.91,wave+.55*gust);
    float haze = skirt*plume*edge*wisps*tilt*range;
    gl_FragColor=vec4(mix(vec3(.90,.94,1.),vec3(.38,.45,.59),skyLayer.w),haze*power);
    #include <colorspace_fragment>
  }
`;
