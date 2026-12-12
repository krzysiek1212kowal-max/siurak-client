// Model 3D skina na transformacjach CSS (bez zewnetrznych bibliotek).
const SkinView = (() => {
  // [x, y srodka], [szer, wys, gleb], uv warstwy bazowej, uv nakladki
  const parts = slim => {
    const a = slim ? 3 : 4;
    return [
      { id: 'head', at: [0, -12], size: [8, 8, 8], uv: [0, 0], over: [32, 0] },
      { id: 'body', at: [0, -2], size: [8, 12, 4], uv: [16, 16], over: [16, 32] },
      { id: 'rarm', at: [-4 - a / 2, -2], size: [a, 12, 4], uv: [40, 16], over: [40, 32] },
      { id: 'larm', at: [4 + a / 2, -2], size: [a, 12, 4], uv: [32, 48], over: [48, 48], old: [40, 16] },
      { id: 'rleg', at: [-2, 10], size: [4, 12, 4], uv: [0, 16], over: [0, 32] },
      { id: 'lleg', at: [2, 10], size: [4, 12, 4], uv: [16, 48], over: [0, 48], old: [0, 16] },
    ];
  };

  // Domyslna postac Siurak (wlasny, prosty projekt), gdy brak skina z konta.
  function fallback() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const box = ([u, v], [w, h, d], color) => {
      g.fillStyle = color;
      g.fillRect(u + d, v, w * 2, d);
      g.fillRect(u, v + d, 2 * (w + d), h);
    };
    for (const p of parts(false)) box(p.uv, p.size, p.id === 'head' ? '#26262c' : p.id.endsWith('leg') ? '#111114' : '#1b1b20');
    g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--red').trim() || '#e0182d';
    g.fillRect(9, 11, 2, 2); g.fillRect(13, 11, 2, 2);   // oczy
    g.fillRect(23, 20, 2, 12);                           // pas na tulowiu
    g.fillRect(44, 28, 4, 2); g.fillRect(36, 60, 4, 2);  // mankiety
    g.fillRect(8, 8, 8, 1);
    return c;
  }

  function create(stage) {
    const model = document.createElement('div');
    model.className = 'model';
    stage.append(model);
    let yaw = -28, drag = null, idle = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    stage.onpointerdown = e => { drag = { x: e.clientX, yaw }; stage.setPointerCapture(e.pointerId); };
    stage.onpointermove = e => { if (drag) yaw = drag.yaw + (e.clientX - drag.x) * 0.6; };
    stage.onpointerup = stage.onpointercancel = () => (drag = null);

    function frame(t) {
      idle = still || drag ? idle : Math.sin(t / 2200) * 14;
      model.style.transform = `rotateX(-8deg) rotateY(${yaw + idle}deg)`;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    function cube(img, uv, [w, h, d], s, grow, mirror) {
      const [u, v] = uv;
      const el = document.createElement('div');
      el.className = 'cube';
      const faces = [
        [u + d, v + d, w, h, `translateZ(${(d / 2) * s + grow}px)`],
        [u + 2 * d + w, v + d, w, h, `rotateY(180deg) translateZ(${(d / 2) * s + grow}px)`],
        [mirror ? u + d + w : u, v + d, d, h, `rotateY(-90deg) translateZ(${(w / 2) * s + grow}px)`],
        [mirror ? u : u + d + w, v + d, d, h, `rotateY(90deg) translateZ(${(w / 2) * s + grow}px)`],
        [u + d, v, w, d, `rotateX(90deg) translateZ(${(h / 2) * s + grow}px)`],
        [u + d + w, v, w, d, `rotateX(-90deg) translateZ(${(h / 2) * s + grow}px)`],
      ];
      for (const [x, y, fw, fh, transform] of faces) {
        const c = document.createElement('canvas'); c.width = fw; c.height = fh;
        const g = c.getContext('2d');
        if (mirror) { g.translate(fw, 0); g.scale(-1, 1); }
        g.drawImage(img, x, y, fw, fh, 0, 0, fw, fh);
        const cw = fw * s + grow * 2, ch = fh * s + grow * 2;
        Object.assign(c.style, { width: cw + 'px', height: ch + 'px', left: -cw / 2 + 'px', top: -ch / 2 + 'px', transform });
        el.append(c);
      }
      return el;
    }

    function show(img, slim) {
      const s = Math.max(6, Math.min(12, stage.clientHeight / 42));
      const old = img.height === 32;
      model.replaceChildren();
      for (const p of parts(slim)) {
        const group = document.createElement('div');
        group.className = 'part ' + p.id;
        group.style.transform = `translate3d(${p.at[0] * s}px, ${p.at[1] * s}px, 0)`;
        const mirrored = old && !!p.old;
        group.append(cube(img, mirrored ? p.old : p.uv, p.size, s, 0, mirrored));
        if (!old) group.append(cube(img, p.over, p.size, s, s * 0.3, false));
        model.append(group);
      }
    }

    return { show, fallback };
  }

  return { create };
})();
