/** WebGL aurora for /design. No dependencies; returns nothing without WebGL. */

const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

// The colours are the site's own tones: lime, teal, blue, violet and pink.
const FRAGMENT = `
precision highp float;
uniform vec2 uSize;     // CSS pixels
uniform float uScale;   // buffer pixels per CSS pixel
uniform float uTime;
uniform vec2 uPointer;  // CSS pixels from the bottom left
uniform float uNear;    // 0..1, pointer present
uniform float uRush;    // 0..1, pointer speed
uniform vec3 uRipple;   // x, y, age in seconds
uniform float uDark;
uniform vec2 uCopy;     // middle of the headline from the top, and its reach

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
// One curtain: a crisp lower hem with light fading upward in rays. It returns
// brightness and how far up the curtain this pixel sits.
vec2 curtain(vec2 p,vec2 m,float n,float base){
  float t=uTime*(.06+.014*n);
  float hem=base+.09*sin(p.x*(1.9+.3*n)+t*2.4+n*2.1)+.34*(noise(vec2(p.x*1.4+n*7.3,t*1.6))-.5);
  float pull=exp(-pow((p.x-m.x)*2.3,2.))*uNear;
  hem+=(m.y-.1-hem)*pull*(.55-.08*n);
  float d=p.y-hem;
  float lean=p.x+d*.12*sin(n+t);
  float rays=.25+.95*pow(noise(vec2(lean*9.+n*13.,t*3.)),1.4);
  rays*=.6+.7*noise(vec2(lean*34.+n*5.,t*5.));
  // Each curtain is a broken band, so dark sky shows between them.
  float band=smoothstep(.22,.68,noise(vec2(p.x*1.25-t*1.2+n*19.,t*.8+n*3.)));
  float body=smoothstep(-.022,.03,d)*exp(-max(d,0.)*(4.2-.5*n));
  float edge=exp(-pow((d-.02)*26.,2.))*.5;
  band=mix(band,1.,pull*.8);
  return vec2((body+edge)*rays*band*(1.+pull*(.5+.8*uRush)),clamp(d*2.6,0.,1.));
}
void main(){
  vec2 px=gl_FragCoord.xy/uScale;
  vec2 p=px/uSize.y,m=uPointer/uSize.y;
  vec3 lime=vec3(.74,1.,.3),teal=vec3(.05,.86,.62),blue=vec3(.24,.36,1.),violet=vec3(.58,.32,1.),pink=vec3(1.,.3,.62);
  vec2 a=curtain(p,m,0.,.4),b=curtain(p,m,1.,.5),c=curtain(p,m,2.,.6),d=curtain(p,m,3.,.7);
  vec3 glow=mix(lime,teal,a.y)*a.x+mix(teal,blue,b.y)*b.x+mix(blue,violet,c.y)*c.x+mix(violet,pink,d.y)*d.x;
  float sum=a.x+b.x+c.x+d.x+.0001;
  vec3 tint=glow/sum;
  float light=1.-exp(-sum*mix(1.7,1.9,uDark));

  // Dimmer behind the headline, so the text keeps its contrast.
  vec2 copy=vec2((px.x-uSize.x*.5)/560.,(uSize.y-px.y-uCopy.x)/uCopy.y);
  float calm=1.-mix(.3,.78,uDark)*exp(-pow(dot(copy,copy),2.)*.6);
  light*=calm;

  // A lattice of dots wakes up around the pointer and along click ripples.
  vec2 cell=(floor(px/22.)+.5)*22.;
  float reach=length(cell-uPointer);
  float wake=exp(-reach*reach/30000.)*uNear;
  float ring=length(cell-uRipple.xy)-uRipple.z*620.;
  wake+=exp(-ring*ring/2600.)*exp(-uRipple.z*1.9)*step(.0001,uRipple.z);
  wake=min(wake,1.);
  float dot_=1.-smoothstep(-.7,.7,length(px-cell)-(.7+2.1*wake));
  float dots=dot_*(.05+.75*wake);

  float fade=smoothstep(0.,.3,p.y);
  float alpha=light*mix(.66,.82,uDark)*fade;
  vec3 ink=mix(tint*.62,mix(tint,vec3(1.),.45),uDark);
  dots*=smoothstep(.0,.2,p.y)*calm;
  vec3 color=mix(tint,ink,dots);
  alpha=alpha+(1.-alpha)*dots*.7;
  alpha+=(hash(gl_FragCoord.xy)-.5)/200.;
  alpha=clamp(alpha,0.,1.);
  gl_FragColor=vec4(color*alpha,alpha);
}`;

export type AuroraFrame = {
  time: number;
  x: number;
  y: number;
  near: number;
  rush: number;
  ripple: [number, number, number];
  dark: boolean;
  copy: [number, number];
};

export function createAurora(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const size = at("uSize");
  const scaleAt = at("uScale");
  const time = at("uTime");
  const pointer = at("uPointer");
  const near = at("uNear");
  const rush = at("uRush");
  const ripple = at("uRipple");
  const dark = at("uDark");
  const copy = at("uCopy");

  return (frame: AuroraFrame, quality = 1) => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    // Soft light needs no retina buffer; this keeps the GPU cost low.
    const scale = Math.min(1, 1600 / w) * quality;
    const width = Math.round(w * scale);
    const height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.uniform2f(size, w, h);
    gl.uniform1f(scaleAt, scale);
    gl.uniform1f(time, frame.time);
    gl.uniform2f(pointer, frame.x, h - frame.y);
    gl.uniform1f(near, frame.near);
    gl.uniform1f(rush, frame.rush);
    gl.uniform3f(ripple, frame.ripple[0], h - frame.ripple[1], frame.ripple[2]);
    gl.uniform1f(dark, frame.dark ? 1 : 0);
    gl.uniform2f(copy, frame.copy[0], frame.copy[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
