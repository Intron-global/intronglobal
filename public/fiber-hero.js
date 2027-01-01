// Only the glints and the callout line are painted. Copy and controls stay in HTML.
(() => {
  const hero = document.querySelector('.hero');
  const stage = hero.querySelector('.fiber-stage');
  const photo = stage.querySelector('img');
  const canvas = stage.querySelector('canvas');
  const g = canvas.getContext('2d');
  if (!g) return;
  const notes = [...stage.querySelectorAll('.fiber-note')];
  const controls = hero.querySelector('.fiber-controls');
  const choices = [...controls.querySelectorAll('.fiber-choice')];
  const toggle = controls.querySelector('.fiber-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const seconds = 4.4;
  const clamp = x => Math.max(0, Math.min(1, x));
  const soft = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const fade = (x, a, b) => soft((x - a) / (b - a));
  let layout, active = -1, position = .85, playing = !reduced.matches;
  let visible = false, last = 0, frame = 0;

  function stroke(ctx, points, color, width) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function disk(ctx, x, y, r, fill, outline, width = 1) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = width; ctx.stroke(); }
  }
  // Project individual highlights along the perspective of the two bundles.
  // x,y near the cut face, then x,y near the far end of the same fiber.
  const edges=[
    [[918,377,1450,219],[948,380,1499,220],[1010,393,1536,229],
     [1077,421,1550,245],[1090,453,1519,257]],
    [[1107,437,1537,255],[1180,431,1605,239],[1245,441,1637,261],
     [1280,477,1571,335],[1284,565,1509,421],[1242,636,1498,498]]
  ];
  let seed=763;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const bands=edges.map((rail,id)=>Array.from({length:id?310:195},()=>{
    const u=rand()*(rail.length-1),idx=Math.floor(u),v=u-idx;
    const [x,y,ex,ey]=rail[idx].map((n,j)=>n+(rail[idx+1][j]-n)*v+(rand()-.5)*5);
    return {x,y,ex,ey,delay:rand()*.16+u*.016,span:.055+rand()*.24,
      opacity:.14+rand()*.78,bright:rand()>.78,w:.5+rand()*1.35};
  }));
  function glow(x,y,r,col,opacity){
    g.save();g.globalAlpha*=opacity;
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,col);grad.addColorStop(.34,col+'61');grad.addColorStop(1,col+'00');
    g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
  }
  function lightPass(id,t) {
    if(t<0 || t>3.68)return;
    const a=fade(t,0,.48)*(1-fade(t,2.18,3.68));
    const at=1.19-1.47*(.52*t/3+.48*soft(t/3));
    g.save();g.globalCompositeOperation='screen';g.lineCap='round';
    for(const line of bands[id]){
      const {x,y,ex,ey,delay,span,opacity,bright,w}=line;
      const mid=at+delay,from=clamp(mid-span*.64),to=clamp(mid+span*.36);
      if(to<=from)continue;
      const pos=k=>[x+(ex-x)*k,y+(ey-y)*k];
      const left=pos(from),right=pos(to);
      const k=clamp((mid-from)/(to-from));
      const color=bright?'#ffffff':id?'#a8e5fc':'#c8dfef';
      const gradient=g.createLinearGradient(...left,...right);
      gradient.addColorStop(0,color+'00');gradient.addColorStop(k,color);gradient.addColorStop(1,color+'00');
      g.globalAlpha=opacity*a*clamp((to-from)/span*1.7);
      stroke(g,[left,right],gradient,w);
      if(bright && mid<1 && mid>0)disk(g,...pos(mid),w*.85,'#f5ffff');
    }
    const p=clamp(at+.11);
    g.globalAlpha=a;
    const center=id?[1235+p*323,510-p*185]:[1035+p*448,400-p*167];
    glow(...center,id?165:138,id?'#b3eaff':'#c7eaff',.28);
    const flash=fade(t,2.1,2.74)*(1-fade(t,2.74,3.65));
    if(flash>0){
      for(let j=0;j<bands[id].length;j+=4){
        const s=bands[id][j];
        g.globalAlpha=flash*s.opacity;
        disk(g,s.x,s.y,s.w*1.65,'#defaff');
      }
      g.globalAlpha=flash;
      glow(id?1185:989,id?483:432,109,'#b8ebff',.24);
    }
    g.restore();
  }
  function leader(pts,progress){
    const n=pts.map(([x,y],i)=>i?Math.hypot(x-pts[i-1][0],y-pts[i-1][1]):0);
    let remain=n.reduce((a,b)=>a+b,0)*progress;
    const path=[pts[0]];
    for(let i=1;i<pts.length && remain>0;i++){
      path.push(pts[i-1].map((p,j)=>p+(pts[i][j]-p)*clamp(remain/n[i])));
      remain-=n[i];
    }
    stroke(g,path,'#d3f8f8',1.1/layout.scale);
  }

  // Map the original photograph's pixel coordinates through the same cover
  // crop as the image. Read the actual caption anchors once per layout.
  function measure() {
    const box = stage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const ratio = Math.min(devicePixelRatio, 2, 1900 / box.width);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    const scale = Math.max(box.width / photo.naturalWidth, box.height / photo.naturalHeight);
    const [px, py] = getComputedStyle(photo).objectPosition.split(' ').map(parseFloat);
    const x = (box.width - scale * photo.naturalWidth) * px / 100;
    const y = (box.height - scale * photo.naturalHeight) * py / 100;
    const anchors = notes.map(note => {
      const rect = note.getBoundingClientRect();
      const edge = rect.top - box.top < box.height / 2 ? rect.bottom : rect.top;
      return [(rect.left - box.left - x) / scale, (edge - box.top - y) / scale];
    });
    layout = {scale, ratio, x, y, anchors};
    render();
  }

  function render() {
    if (!layout) return;
    const id = Math.floor(position / seconds);
    const t = position - seconds * id;
    if (id !== active) {
      active = id;
      choices.forEach((choice, i) => {
        choice.setAttribute('aria-pressed', String(i === id));
        choice.style.removeProperty('--progress');
        notes[i].style.opacity = '0';
        notes[i].setAttribute('aria-hidden', String(i !== id));
      });
    }
    choices[id].style.setProperty('--progress', playing ? t / seconds : 1);
    const {x, y, ratio, scale, anchors} = layout;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.scale(ratio, ratio);
    g.translate(x, y);
    g.scale(scale, scale);
    lightPass(id, t);
    const [sx, sy] = id ? [1320, 482] : [1080, 380];
    const [ex, ey] = anchors[id];
    const open = playing ? fade(t, 0, .8) : 1;
    const close = playing ? 1 - fade(t, 3.85, seconds) : 1;
    notes[id].style.opacity = close * (playing ? fade(t, .25, .94) : 1);
    g.globalAlpha = close;
    const elbow = sx - Math.min((sx - ex) * .64, Math.abs(ey - sy) * .8);
    leader([[sx, sy], [elbow, ey], [ex, ey]], open);
    g.globalAlpha *= fade(open, 0, .24);
    const r = Math.max(13, 6 / scale);
    disk(g, sx, sy, r, '#06172285', '#e3ffff', 1.2 / scale);
    disk(g, sx, sy, r * .42, '#fff');
    if (playing) {
      const pulse = t % 1.6 / 1.6;
      g.globalAlpha *= (1 - pulse) * .7;
      disk(g, sx, sy, r * (1 + pulse * 2), null, '#bef8ff', 1 / scale);
    }
    g.restore();
  }

  function tick(now) {
    if (!last || now - last >= 1000 / 32) {
      if (last) position = (position + Math.min(100, now - last) / 1000) % (2 * seconds);
      last = now;
      render();
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    toggle.classList.toggle('paused', !playing);
    toggle.setAttribute('aria-label', playing ? toggle.dataset.pause : toggle.dataset.play);
    render();
    if (visible && playing && !document.hidden && !document.querySelector('.brand-intro')) {
      frame = requestAnimationFrame(tick);
    }
  }

  function start() {
    if (!photo.naturalWidth) return;
    hero.classList.add('has-fibers');
    controls.hidden = false;
    measure();
    const size = new ResizeObserver(measure);
    size.observe(stage);
    notes.forEach(note => size.observe(note));
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    visibility.observe(hero);
    if (document.querySelector('.brand-intro')) {
      const opening = new MutationObserver(() => {
        if (document.querySelector('.brand-intro')) return;
        opening.disconnect();
        sync();
      });
      opening.observe(document.body, {childList: true});
    }
    choices.forEach((choice, id) => choice.addEventListener('click', () => {
      position = id * seconds + 1.6;
      playing = false;
      sync();
    }));
    toggle.addEventListener('click', () => { playing = !playing; sync(); });
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', () => {
      if (reduced.matches) { playing = false; sync(); }
    });
    sync();
  }
  if (photo.complete) start();
  else photo.addEventListener('load', start, {once: true});
})();
