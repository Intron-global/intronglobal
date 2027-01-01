import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide,
  Mesh, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial,
  Vector2, WebGLRenderer
} from 'three';

// All passes share the same clock and perspective. The two leading lights and
// their filaments follow the same curve, including its approach from off screen.
const orbit = `
  uniform float time;
  uniform vec2 viewport;
  float phase() {
    return .19 + 5.42 * (1. - exp(-1.03*time)) + .37*time;
  }
  vec3 fibre(float lag, float side, float strand, float layer) {
    float a = phase() - lag;
    float tail = min(2.5, max(0., .55-a));
    float angle = a < .55 ? .55 - .84*(1.-exp(-tail*1.22)) : a;
    float twist = 2.65*a - 1.66*time + layer*.68;
    float fan = .035 + .965*smoothstep(0.,1.38,lag);
    layer *= smoothstep(.04,1.35,lag);
    float curl = strand*1.85 + twist;
    float width = fan*(.33 + .12*sin(1.8*a + layer));
    float r = 2.32 + 1.33*tail*tail + width*(strand*cos(twist) + .41*sin(curl))
              + .16*layer*sin(a*1.7+time) + .13*sin(a*2.+time*.62);
    float z = width*(strand*sin(twist) - .55*cos(curl)) + layer*.31;
    vec3 p = vec3(cos(angle)*r, sin(angle)*r, z);
    p *= side;
    // Inclined orbits gradually turn face-on as the lens pulls back.
    float tilt = .18 + .86*(1.-smoothstep(.14,2.22,time)) + .085*layer;
    float yaw = -.58 + .87*smoothstep(.02,3.32,time);
    p.yz = mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
    p.xz = mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz;
    return p;
  }
`;

const colours = `
  vec3 palette(float side, float s) {
    return side > 0.
      ? mix(vec3(.037,.32,.88), vec3(.28,.96,1.),s)
      : mix(vec3(.9,.33,.08), vec3(1.,.88,.57),s);
  }
`;

// A pair of triangles per segment. Project the tangent before widening it
// so each strand retains a fine specular edge at any distance or orientation.
function weave(count, segments) {
  const vertices = [], indices = [];
  for (const side of [1, -1]) {
    for (let i = 0; i < count; i++) {
      for (let j = 0; j <= segments; j++) {
        const n = vertices.length / 3;
        const u = j / segments;
        vertices.push(u, side*(i+1), -1, u, side*(i+1), 1);
        if (j < segments) indices.push(n,n+1,n+2,n+2,n+1,n+3);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3));
  geometry.setIndex(indices);
  return geometry;
}

const filamentVertex = orbit + `
  varying vec4 detail;
  varying vec3 light;
  void main(){
    float side = sign(position.y);
    float i = abs(position.y) - 1.;
    float layer = mod(i,3.)-1.;
    float seed = fract(i*.618034);
    float s = 2.*seed-1.;
    // A few wide, low-intensity strips supply the soft core of each bundle.
    float haze = 1.-step(3.,i);
    float lag = position.x*(3.93+seed*.76) + (1.-haze)*seed*.115;
    s *= 1.-haze;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(fibre(lag,side,s,layer),1.);
    vec4 q = projectionMatrix * modelViewMatrix * vec4(fibre(lag+.006,side,s,layer),1.);
    vec2 d = normalize((p.xy/p.w - q.xy/q.w)*viewport);
    float unit = min(viewport.x,viewport.y);
    float width = mix(max(.78,unit*(.00085+.0014*seed*seed)),unit*.078,haze);
    p.xy += vec2(-d.y,d.x)*position.z*width*p.w/viewport * clamp(9./p.w,.75,1.65);
    gl_Position = p;
    light = vec3(seed, side, clamp(9./p.w,.62,1.45));
    detail = vec4(position.z,position.x,lag,haze);
  }
`;

const filamentFragment = colours + `
  uniform float time;
  uniform vec2 viewport;
  varying vec4 detail;
  varying vec3 light;
  void main(){
    float x = detail.x, u = detail.y, lag = detail.z;
    float seed = light.x, side = light.y;
    float hot = exp(-lag*2.9);
    float shimmer = pow(max(0.,cos(5.*lag + time*4.2 + seed*2.8)),12.);
    float glow = mix(1.-smoothstep(.34,1.,abs(x)),exp(-5.6*x*x),detail.w);
    vec3 col = palette(side,seed);
    col = mix(col,vec3(1.,.99,.96),hot*.75 + .21*shimmer);
    float power = mix(.24+.42*seed+.38*shimmer,.12,detail.w);
    float settle = mix(1.,.22,smoothstep(2.17,3.55,time));
    float alpha = power * glow * (.68+hot) * light.z;
    alpha *= (1.-smoothstep(.36,1.,u))*smoothstep(0.,.032,lag)*settle;
    vec2 screen=(gl_FragCoord.xy-.5*viewport)/min(viewport.x,viewport.y);
    alpha *= mix(1.,smoothstep(.195,.261,length(screen)),smoothstep(.78,1.26,time));
    gl_FragColor = vec4(col,alpha);
  }
`;

// Seed attributes remain static. Individual motes drift in depth or shed
// from a strand as its moving tip rounds the logo.
function dust(count) {
  let seed = 71;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = new Float32Array(3 * count);
  for (let i = 0; i < data.length; i++) data[i] = random();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(data,3));
  return geometry;
}

const dustVertex = orbit + colours + `
  varying vec4 tint;
  void main(){
    vec3 seed = position;
    float side = seed.x>.5 ? 1. : -1.;
    float u = fract(seed.x*2.);
    float sparkle = pow(.5+.5*sin(seed.z*99.+time*(2.4+u*4.)),4.);
    float dust = step(.54,seed.z);
    float lag = u*4.65;
    vec3 p = fibre(lag,side,seed.y*2.-1.,sin(seed.z*175.));
    p += (fract(seed.yzx*61.2)-.5)*(.17+lag*.58);
    p.xy *= 1.+.16*lag;
    float energy = (1.-smoothstep(.0,4.4,lag)) * (1.-smoothstep(2.15,3.65,time));
    if(dust>.5){
      p = vec3((seed.xy-.5)*vec2(18.,11.),(seed.z-.8)*23.);
      p.xy += vec2(.09,.18)*time*side;
      energy = .37*smoothstep(1.4,3.3,length(p.xy));
    }
    vec4 mv = modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float bokeh = smoothstep(2.,6.2,abs(p.z));
    float r = min(viewport.x,viewport.y)/800.;
    gl_PointSize = (2.4 + 5.*sparkle + bokeh*14.)*r*clamp(9./-mv.z,.65,2.);
    tint = vec4(palette(side,seed.y),energy*(.31+sparkle)*mix(1.,.21,bokeh));
  }
`;

const dustFragment = `
  varying vec4 tint;
  void main(){
    vec2 d = gl_PointCoord-.5;
    float a = exp(-29.*dot(d,d)) + .14*exp(-12.*dot(d,d));
    gl_FragColor = vec4(tint.rgb,a*tint.a);
  }
`;

const skyVertex = orbit + `
  varying vec2 screenPos;
  varying vec4 sparks;
  void main(){
    vec4 a = projectionMatrix*modelViewMatrix*vec4(fibre(0.,1.,0.,0.),1.);
    vec4 b = projectionMatrix*modelViewMatrix*vec4(fibre(0.,-1.,0.,0.),1.);
    sparks=vec4(a.xy/a.w,b.xy/b.w);
    screenPos=position.xy;
    gl_Position=vec4(position.xy,.999,1.);
  }
`;

const skyFragment = colours + `
  uniform vec2 viewport;
  uniform float time;
  varying vec2 screenPos;
  varying vec4 sparks;
  vec3 flare(vec2 p,float side) {
    float r=length(p);
    float line=exp(-abs(p.x)*5.-abs(p.y)*190.);
    vec3 tint=palette(side,.52);
    return tint*(.38*exp(-r*7.) + 1.1*exp(-r*32.)+.41*line)
          + vec3(1.,.99,.94)*1.7*exp(-r*104.);
  }
  void main(){
    vec2 aspect = viewport/min(viewport.x,viewport.y);
    vec2 p=screenPos*aspect;
    float r=length(p);
    float flash=exp(-pow(abs(time-1.28)*5.1,2.));
    float hold=smoothstep(.8,1.9,time);
    vec3 color = vec3(.009,.026,.056) + vec3(.013,.08,.145)*exp(-r*r*1.75);
    color += vec3(.016,.107,.16)*exp(-4.*abs(r-.64))*hold;
    vec3 rim = mix(vec3(.86,.38,.13),vec3(.045,.49,.87),smoothstep(-.58,.58,p.x-p.y));
    color += rim*exp(-7.*abs(r-.65))*.115*smoothstep(1.8,3.25,time);
    color += vec3(.16,.33,.41)*flash*(exp(-5.*r)+exp(-abs(p.y)*104.-abs(p.x)*2.8));
    float peak = 1.-smoothstep(2.15,3.39,time);
    color += peak * (flare(p-sparks.xy*aspect,1.)+flare(p-sparks.zw*aspect,-1.));
    float noise = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    gl_FragColor=vec4(color+(noise-.5)*.012,1.);
  }
`;

function wordmark(image) {
  const card = document.createElement('canvas');
  card.width = card.height = 1024;
  const ink = card.getContext('2d');
  ink.drawImage(image,32,-24,960,960);
  ink.fillStyle = '#fff';
  ink.textAlign = 'center';
  ink.font = '600 68px Arial, sans-serif';
  [...'GLOBAL'].forEach((letter,i)=>ink.fillText(letter,512+(i-2.5)*100,940));
  return new CanvasTexture(card);
}

const logoVertex = `
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const logoFragment = `
  uniform sampler2D mark;
  uniform float time;
  varying vec2 coord;
  void main(){
    float ink=texture2D(mark,coord).a;
    float globalText=1.-step(.18,coord.y);
    float shine=coord.x+.2*coord.y-(time-1.56)*1.04;
    float reveal=smoothstep(.83,1.49,time+.16*coord.y-.23*globalText);
    vec3 silver=mix(vec3(.61,.86,.95),vec3(.99,1.,1.),coord.y+.28);
    silver+=vec3(.34,.21,.12)*exp(-shine*shine*44.);
    gl_FragColor=vec4(silver,ink*reveal);
  }
`;

export function createScene(canvas, image) {
  const w=canvas.clientWidth, h=canvas.clientHeight;
  const ratio=Math.min(window.devicePixelRatio || 1, 2, 1920/Math.max(w,h));
  const renderer=new WebGLRenderer({canvas,alpha:false,antialias:true});
  renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
  const scene=new Scene();
  const camera=new PerspectiveCamera(42,w/h,.1,60);
  const uniforms={
    time:{value:0}, viewport:{value:new Vector2(canvas.width,canvas.height)},
    mark:{value:wordmark(image)}
  };
  function layer(geometry,vertexShader,fragmentShader,additive=false,points=false) {
    const material=new ShaderMaterial({
      uniforms,vertexShader,fragmentShader,transparent:true,depthTest:false,depthWrite:false,
      ...(additive ? {blending:AdditiveBlending} : {}),
      side:DoubleSide,forceSinglePass:true
    });
    const mesh=points ? new Points(geometry,material) : new Mesh(geometry,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=scene.children.length;
    scene.add(mesh);
    return mesh;
  }
  layer(new PlaneGeometry(2,2),skyVertex,skyFragment);
  layer(weave(w<600?45:69,168),filamentVertex,filamentFragment,true);
  layer(dust(w<600?1050:2150),dustVertex,dustFragment,true,true);
  const logo=layer(new PlaneGeometry(2.94,2.94),logoVertex,logoFragment);
  logo.position.y=.052;
  return {
    draw(t) {
      uniforms.time.value=t;
      camera.position.z=(9.48-2.26*Math.exp(-t*1.35)) / Math.min(1,w/h);
      const turn=Math.max(0,1-(t-.77)/1.18);
      logo.rotation.y=-.67*turn*turn;
      logo.position.z=-2.15*turn*turn+.09*Math.sin(t*.97);
      renderer.render(scene,camera);
    },
    dispose() {
      scene.children.forEach(object=>{
        object.geometry.dispose();
        object.material.dispose();
      });
      uniforms.mark.value.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
