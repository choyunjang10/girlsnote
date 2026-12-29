/** ============================================================================
 * 1. Web Audio API 효과음 + 상황별 BGM 신디사이저
 * ============================================================================ */
class SoundEngine {
  constructor() {
    this.ctx = null; this.muted = false;
    this.bgmTimer = null; this.currentBgm = null; this.step = 0;
  }
  init() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, type, dur, vol = 0.08, delay = 0, lpFreq = 4000) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain(), filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(lpFreq, now);
    osc.type = type; osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.05);
  }
  play(type) {
    if (this.muted) return;
    this.init();
    const map = {
      hover: () => this.tone(620, 'sine', 0.045, 0.025),
      click: () => { this.tone(740, 'triangle', 0.07, 0.08); this.tone(990, 'sine', 0.06, 0.05, 0.03); },
      type: () => this.tone(310 + Math.random() * 140, 'sine', 0.025, 0.016),
      statUp: () => [523, 659, 784].forEach((f, i) => this.tone(f, 'triangle', 0.14, 0.065, i * 0.055)),
      item: () => [660, 880, 1175].forEach((f, i) => this.tone(f, 'sine', 0.16, 0.075, i * 0.05)),
      heart: () => { this.tone(523, 'sine', 0.14, 0.065); this.tone(659, 'sine', 0.24, 0.075, 0.09); },
      heartbeat: () => { this.tone(85, 'sine', 0.12, 0.14, 0, 300); this.tone(72, 'sine', 0.18, 0.11, 0.14, 250); },
      alert: () => { this.tone(196, 'sawtooth', 0.18, 0.06, 0, 1200); this.tone(155, 'sawtooth', 0.28, 0.06, 0.11, 1000); },
      branch: () => [440, 554, 659, 880].forEach((f, i) => this.tone(f, 'sine', 0.3, 0.08, i * 0.08)),
      glint: () => { this.tone(1318, 'sine', 0.12, 0.06); this.tone(1760, 'triangle', 0.18, 0.05, 0.04); }
    };
    if (map[type]) map[type]();
  }
  setBGM(mood) {
    if (this.currentBgm === mood) return;
    this.currentBgm = mood;
    if (this.bgmTimer) clearInterval(this.bgmTimer);
    if (!mood) return;
    const tracks = {
      sunset: { tempo: 480, notes: [261.6, 329.6, 392.0, 493.9, 293.7, 349.2, 440.0, 523.3] },
      day: { tempo: 430, notes: [329.6, 392.0, 493.9, 587.3, 293.7, 392.0, 440.0, 523.3] },
      rain: { tempo: 560, notes: [220.0, 261.6, 329.6, 392.0, 196.0, 246.9, 293.7, 349.2] },
      tense: { tempo: 500, notes: [196.0, 233.1, 293.7, 311.1, 174.6, 220.0, 261.6, 293.7] },
      crisis: { tempo: 240, notes: [146.8, 155.5, 146.8, 174.6, 138.6, 146.8, 196.0, 155.5] }
    };
    const track = tracks[mood] || tracks.sunset;
    this.step = 0;
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const f = track.notes[this.step % track.notes.length];
      if (mood === 'crisis') {
        this.tone(f, 'sawtooth', 0.22, 0.024, 0, 900);
        if (this.step % 2 === 0) this.tone(73.4, 'triangle', 0.25, 0.04, 0, 400);
      } else {
        this.tone(f, 'sine', 0.85, 0.022, 0, 1400);
        if (this.step % 4 === 0) this.tone(f / 2, 'triangle', 1.4, 0.016, 0, 700);
      }
      this.step++;
    }, track.tempo);
  }
}
const sfx = new SoundEngine();

/** ============================================================================
 * 2. 일러스트 정밀 좌표 기반 표정 합성 엔진 (832 x 1248 기준)
 * ============================================================================ */
const CHAR_SPEC = {
  seoyeon: {
    skin: '#F9E4D5', mouth: { x: 418, y: 336, rx: 27, ry: 13 },
    cheeks: [{ x: 355, y: 305 }, { x: 470, y: 295 }],
    eyes: [{ x: 366, y: 267 }, { x: 464, y: 257 }], forehead: { x: 415, y: 225 }, glasses: false
  },
  yuri: {
    skin: '#FAE6D7', mouth: { x: 420, y: 337, rx: 26, ry: 12 },
    cheeks: [{ x: 360, y: 312 }, { x: 475, y: 302 }],
    eyes: [{ x: 370, y: 275 }, { x: 468, y: 263 }], forehead: { x: 418, y: 225 }, glasses: true
  }
};

const exprCache = {};
function getExpressionOverlayTexture(charId, expr) {
  const key = `${charId}_${expr}`;
  if (exprCache[key]) return exprCache[key];
  const c = document.createElement('canvas'); c.width = 832; c.height = 1248;
  const ctx = c.getContext('2d'); const spec = CHAR_SPEC[charId];
  if (!spec || ['cool', 'smile', 'neutral'].includes(expr)) return (exprCache[key] = PIXI.Texture.from(c));

  const eraseMouth = () => {
    const { x, y, rx, ry } = spec.mouth;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.45, 0, 0, rx);
    g.addColorStop(0, spec.skin); g.addColorStop(0.75, spec.skin); g.addColorStop(1, 'rgba(249,228,213,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  };
  const drawBlush = (alpha = 0.55, lines = false) => {
    spec.cheeks.forEach(({ x, y }) => {
      ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 0.95);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
      g.addColorStop(0, `rgba(255, 110, 128, ${alpha})`); g.addColorStop(1, 'rgba(255, 110, 128, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      if (lines) {
        ctx.strokeStyle = 'rgba(235, 95, 115, 0.65)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        [-13, -4, 5, 14].forEach(dx => { ctx.beginPath(); ctx.moveTo(x + dx - 3, y + 5); ctx.lineTo(x + dx + 3, y - 5); ctx.stroke(); });
      }
    });
  };
  const drawDarkMood = () => {
    const { x, y } = spec.forehead;
    ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 0.95);
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 75);
    g.addColorStop(0, 'rgba(22, 16, 42, 0.56)'); g.addColorStop(1, 'rgba(22, 16, 42, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 75, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    spec.eyes.forEach(({ x: ex, y: ey }) => {
      const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 16);
      eg.addColorStop(0, 'rgba(18, 14, 34, 0.58)'); eg.addColorStop(1, 'rgba(18, 14, 34, 0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 16, 0, Math.PI * 2); ctx.fill();
    });
  };
  const drawEyeSparkle = () => {
    spec.eyes.forEach(({ x: ex, y: ey }) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath(); ctx.arc(ex - 6, ey - 5, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 6, ey + 5, 2.1, 0, Math.PI * 2); ctx.fill();
    });
  };

  const { x: mx, y: my } = spec.mouth; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (expr === 'blush') {
    drawBlush(0.64, true); eraseMouth(); ctx.strokeStyle = '#5f4456'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx - 10, my + 1); ctx.quadraticCurveTo(mx - 4, my - 3, mx, my + 1); ctx.quadraticCurveTo(mx + 4, my + 4, mx + 10, my); ctx.stroke();
  } else if (expr === 'happy') {
    drawBlush(0.4, false); drawEyeSparkle(); eraseMouth();
    ctx.fillStyle = '#d46a7e'; ctx.strokeStyle = '#563a49'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(mx - 16, my - 3); ctx.quadraticCurveTo(mx, my - 1, mx + 16, my - 5);
    ctx.quadraticCurveTo(mx + 12, my + 13, mx, my + 13); ctx.quadraticCurveTo(mx - 12, my + 13, mx - 16, my - 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(mx - 13, my - 2); ctx.quadraticCurveTo(mx, my, mx + 13, my - 4);
    ctx.lineTo(mx + 11, my + 2); ctx.quadraticCurveTo(mx, my + 3, mx - 11, my + 2); ctx.closePath(); ctx.fill();
  } else if (expr === 'smirk') {
    eraseMouth(); ctx.strokeStyle = '#553a4a'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(mx - 13, my + 2); ctx.quadraticCurveTo(mx + 3, my + 4, mx + 17, my - 5); ctx.stroke();
    if (spec.glasses) {
      spec.eyes.forEach(({ x: ex, y: ey }) => {
        ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey + 1, 33, 26, -0.08, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
        ctx.beginPath(); ctx.moveTo(ex - 25, ey + 30); ctx.lineTo(ex - 8, ey - 28); ctx.lineTo(ex + 8, ey - 28); ctx.lineTo(ex - 9, ey + 30); ctx.closePath(); ctx.fill(); ctx.restore();
      });
    } else drawEyeSparkle();
  } else if (expr === 'serious') {
    drawDarkMood(); eraseMouth(); ctx.strokeStyle = '#553c4c'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(mx - 13, my + 2); ctx.lineTo(mx + 13, my); ctx.stroke();
  } else if (expr === 'shock') {
    eraseMouth(); ctx.fillStyle = '#cf6b7e'; ctx.strokeStyle = '#563a49'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(mx, my + 2, 6.5, 8.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  return (exprCache[key] = PIXI.Texture.from(c));
}

/** ============================================================================
 * 3. 고해상도 프로시저럴 배경 & FX 텍스처
 * ============================================================================ */
const BG_TEXTURES = {};
function buildBackgroundTextures() {
  const mkBg = (fn) => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    fn(c.getContext('2d'), 1280, 720); return PIXI.Texture.from(c);
  };
  BG_TEXTURES.backyard_sunset = mkBg((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    sky.addColorStop(0, '#1e1635'); sky.addColorStop(0.45, '#7e354d'); sky.addColorStop(0.8, '#dc6d58'); sky.addColorStop(1, '#f7b277');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const sun = ctx.createRadialGradient(780, 420, 20, 780, 420, 320);
    sun.addColorStop(0, 'rgba(255, 230, 175, 0.55)'); sun.addColorStop(1, 'rgba(255, 160, 120, 0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b1626'; ctx.fillRect(0, 60, 290, h - 60);
    for (let y = 120; y < 440; y += 130) { ctx.fillStyle = 'rgba(255, 185, 130, 0.25)'; ctx.fillRect(60, y, 160, 85); }
    ctx.fillStyle = '#222030'; ctx.fillRect(985, 225, 190, 365);
    ctx.fillStyle = 'rgba(135, 235, 255, 0.5)'; ctx.fillRect(1002, 245, 156, 165);
    ctx.fillStyle = '#14111d'; ctx.fillRect(0, 585, w, 135);
  });
  BG_TEXTURES.night_alley = mkBg((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#070914'); sky.addColorStop(1, '#161b2e');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0d101c'; ctx.fillRect(0, 40, 260, h); ctx.fillRect(980, 40, 300, h);
    const lamp = ctx.createRadialGradient(640, 110, 15, 640, 360, 390);
    lamp.addColorStop(0, 'rgba(255, 210, 130, 0.55)'); lamp.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = lamp; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#090b12'; ctx.fillRect(0, 560, w, 160);
  });
  BG_TEXTURES.hallway_day = mkBg((ctx, w, h) => {
    const wall = ctx.createLinearGradient(0, 0, 0, 500);
    wall.addColorStop(0, '#cfd9df'); wall.addColorStop(1, '#e8eef2');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, 500);
    ctx.fillStyle = '#8b7b82'; ctx.fillRect(0, 500, w, 220);
    for (let i = 0; i < 4; i++) {
      const wx = 90 + i * 295; ctx.fillStyle = '#f5fbff'; ctx.fillRect(wx, 65, 200, 285);
      ctx.strokeStyle = '#9aa5b1'; ctx.lineWidth = 5; ctx.strokeRect(wx, 65, 200, 285);
      const ray = ctx.createLinearGradient(wx, 350, wx + 220, 680);
      ray.addColorStop(0, 'rgba(255, 250, 225, 0.26)'); ray.addColorStop(1, 'rgba(255, 250, 225, 0)');
      ctx.fillStyle = ray; ctx.beginPath(); ctx.moveTo(wx, 350); ctx.lineTo(wx + 200, 350); ctx.lineTo(wx + 310, 720); ctx.lineTo(wx + 90, 720); ctx.closePath(); ctx.fill();
    }
  });
  BG_TEXTURES.rooftop_rain = mkBg((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#18222d'); sky.addColorStop(0.55, '#2b3b4a'); sky.addColorStop(1, '#1e2833');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#172029'; ctx.fillRect(0, 510, w, 210);
    ctx.strokeStyle = '#111820'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 450); ctx.lineTo(w, 450);
    for (let x = 0; x < w; x += 110) { ctx.moveTo(x, 360); ctx.lineTo(x, 510); }
    ctx.stroke();
  });
  BG_TEXTURES.rooftop_evening = mkBg((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.8);
    sky.addColorStop(0, '#161224'); sky.addColorStop(0.42, '#5e3c6b'); sky.addColorStop(0.78, '#c95c73'); sky.addColorStop(1, '#f49d7a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1f1829'; ctx.fillRect(0, 515, w, 205);
    ctx.strokeStyle = '#171120'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 460); ctx.lineTo(w, 460);
    for (let x = 0; x < w; x += 110) { ctx.moveTo(x, 370); ctx.lineTo(x, 515); }
    ctx.stroke();
  });
  BG_TEXTURES.student_council = mkBg((ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#141526'); bg.addColorStop(1, '#23253d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255, 196, 120, 0.22)'; ctx.fillRect(95, 75, 480, 320);
    ctx.fillStyle = '#1a1c30';
    for (let y = 85; y < 395; y += 22) ctx.fillRect(95, y, 480, 8);
    ctx.strokeStyle = '#3a3f63'; ctx.lineWidth = 6; ctx.strokeRect(95, 75, 480, 320);
    ctx.fillStyle = '#121322'; ctx.fillRect(830, 110, 370, 490);
    ctx.fillStyle = '#232640';
    for (let y = 140; y < 560; y += 95) ctx.fillRect(850, y, 330, 12);
  });
}

const FX_TEXTURES = {};
function buildFXTextures() {
  const mk = (w, h, fn) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h); return PIXI.Texture.from(c);
  };
  FX_TEXTURES.heart = mk(64, 64, (ctx) => {
    ctx.fillStyle = '#ff6b98'; ctx.shadowColor = '#ff9ebb'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(32, 52); ctx.bezierCurveTo(10, 38, 8, 16, 22, 14);
    ctx.bezierCurveTo(28, 13, 32, 19, 32, 22); ctx.bezierCurveTo(32, 19, 36, 13, 42, 14);
    ctx.bezierCurveTo(56, 16, 54, 38, 32, 52); ctx.fill();
  });
  FX_TEXTURES.sparkle = mk(64, 64, (ctx) => {
    ctx.fillStyle = '#ffe57f'; ctx.shadowColor = '#fff59d'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(32, 4); ctx.quadraticCurveTo(34, 30, 60, 32);
    ctx.quadraticCurveTo(34, 34, 32, 60); ctx.quadraticCurveTo(30, 34, 4, 32);
    ctx.quadraticCurveTo(30, 30, 32, 4); ctx.fill();
  });
  FX_TEXTURES.sweat = mk(48, 64, (ctx) => {
    const g = ctx.createLinearGradient(24, 6, 24, 58); g.addColorStop(0, '#e0f7ff'); g.addColorStop(1, '#4fc3f7');
    ctx.fillStyle = g; ctx.strokeStyle = '#0288d1'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(24, 6); ctx.bezierCurveTo(40, 28, 42, 54, 24, 56);
    ctx.bezierCurveTo(6, 54, 8, 28, 24, 6); ctx.fill(); ctx.stroke();
  });
  FX_TEXTURES.note = mk(64, 64, (ctx) => {
    ctx.fillStyle = '#c792ea'; ctx.strokeStyle = '#c792ea'; ctx.shadowColor = '#e1bee7'; ctx.shadowBlur = 8; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(20, 46, 9, 7, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(44, 40, 9, 7, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(27, 44); ctx.lineTo(27, 16); ctx.lineTo(51, 10); ctx.lineTo(51, 38); ctx.stroke();
  });
  FX_TEXTURES.flare = mk(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(180,235,255,0.8)'); g.addColorStop(1, 'rgba(180,235,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(64, 4); ctx.lineTo(68, 60); ctx.lineTo(124, 64); ctx.lineTo(68, 68);
    ctx.lineTo(64, 124); ctx.lineTo(60, 68); ctx.lineTo(4, 64); ctx.lineTo(60, 60); ctx.closePath(); ctx.fill();
  });
}

/** ============================================================================
 * 4. 아이템, 엔딩 목록, 스토리 데이터 (스포일러 제거 / 대면 씬 & 개연성 보강)
 * ============================================================================ */
const ENDINGS = {
  end_seo_true: { title: '노을 아래 맞잡은 손', route: '강서연 True' },
  end_seo_partner: { title: '학생회를 뒤집은 공범자', route: '강서연 Special' },
  end_seo_normal: { title: '구관 뒤편의 비밀 친구', route: '강서연 Normal' },
  end_yuri_true: { title: '가면 아래의 공범자', route: '한유리 Hidden True' },
  end_yuri_sweet: { title: '부회장의 온전한 휴식', route: '한유리 Sweet' },
  end_yuri_bad: { title: '체스판 위의 말', route: '한유리 Bad' }
};

const ITEMS = {
  canned_coffee: {
    name: '따뜻한 캔커피',
    desc: '자판기 블랙커피. 긴박한 대치 속에서도 여유를 되찾게 해준다.',
    reactions: {
      seoyeon: { expr: 'happy', fx: 'heart', stats: { bold: 12, sincere: 8 }, text: '"어, 내 거랑 똑같은 블랙이네? 긴장해서 손 떨릴 줄 알았는데 꽤 여유롭다?" 서연이 캔을 맞부딪쳤다.' },
      yuri: { expr: 'blush', fx: 'sweat', stats: { sincere: 12, wit: 5 }, text: '"어머... 블랙커피니? 실은 밤샘 공부할 때만 마시느라 좀 쓰지만, 네가 준 거니 마셔볼게."' },
      none: { expr: null, fx: 'sparkle', stats: { bold: 8 }, text: '따뜻한 캔커피를 마시며 두근거리는 심장 박동을 가라앉혔다.' }
    }
  },
  earphone_adapter: {
    name: '듀얼 이어폰 분배기',
    desc: '유선 이어폰 두 개를 꽂을 수 있는 젠더. 음악을 공유할 수 있다.',
    reactions: {
      seoyeon: { expr: 'blush', fx: 'note', stats: { sincere: 18, bold: 10 }, text: '"잠깐, 이런 걸 왜 갖고 다니는데...? 칫, 알았으니까 이리 와. 내 플레이리스트 함부로 웃지 마라."' },
      yuri: { expr: 'shock', fx: 'sweat', stats: { wit: 12 }, text: '"듀얼 젠더...? 요즘도 이걸 쓰는 사람이 있구나. 혹시 서연이랑 같이 쓰려고 챙긴 거니?"' },
      none: { expr: null, fx: 'note', stats: { sincere: 8 }, text: '가방 속 분배기를 만지작거리며 서연이 듣던 기타 리프를 떠올렸다.' }
    }
  },
  cat_treat: {
    name: '고양이 간식 츄르',
    desc: '삼색 고양이 깜지를 위해 챙긴 간식. 서연의 경계심을 단번에 풀어준다.',
    reactions: {
      seoyeon: { expr: 'happy', fx: 'heart', stats: { sincere: 16, bold: 8 }, text: '"야, 미친! 너 센스 뭐야?! 깜지야 이리 와, 1반 녀석이 맛있는 거 사 왔대!" 서연의 눈이 반짝였다.' },
      yuri: { expr: 'smirk', fx: 'sparkle', stats: { wit: 14 }, text: '"후훗, 길고양이 간식? 강서연의 환심을 사기엔 꽤 치밀한 무기네."' },
      none: { expr: null, fx: 'sparkle', stats: { sincere: 8 }, text: '주머니 속 간식을 확인했다. 구관 뒤편 삼색이가 좋아할 것 같다.' }
    }
  },
  bandage: {
    name: '구급 반창고 세트',
    desc: '상처 난 손등을 치료할 수 있는 멸균 반창고. 진심을 전하기 좋다.',
    reactions: {
      seoyeon: { expr: 'blush', fx: 'heart', stats: { sincere: 18, bold: 8 }, text: '"...야, 이런 걸 왜 챙겨 다니냐. 별거 아니라고 했잖아. ...그래도 고맙다, 잘 붙일게."' },
      yuri: { expr: 'shock', fx: 'sweat', stats: { sincere: 15 }, text: '"손끝 종이 베인 것까지 본 거니? ...다들 나한테 기대기만 하지, 내 상처를 챙겨주는 애는 네가 처음이야."' },
      none: { expr: null, fx: 'sparkle', stats: { sincere: 8 }, text: '주머니 속 반창고를 확인했다. 언제든 꺼내 쓸 수 있다.' }
    }
  },
  student_memo: {
    name: '학생회 조작 징계안 사본',
    desc: '한유리가 서연의 사건 날짜를 임의로 수정한 결정적 내부 증거.',
    reactions: {
      seoyeon: { expr: 'serious', fx: 'sparkle', stats: { wit: 20, sincere: 10 }, text: '"...미친, 이걸 네가 어떻게 빼돌렸어?! 한유리 그 녀석, 완전 급소 잡혔네!"' },
      yuri: { expr: 'shock', fx: 'sweat', stats: { bold: 15, wit: 18 }, text: '"잠깐, 아까 떨어진 초안을 네가 주워 갔던 거야?! ...하, 역시 널 얕볼 게 아니었어."' },
      none: { expr: null, fx: 'sparkle', stats: { wit: 12 }, text: '날짜 조작의 흔적이 남은 서명란을 다시 한번 눈에 새겼다.' }
    }
  }
};

const CHARS = {
  seoyeon: { name: '강서연', title: '2학년 · 구관의 고독한 일진', color: 0xff5e7e },
  yuri: { name: '한유리', title: '2학년 · 학생회 부회장', color: 0x62d2ff },
  thug: { name: '타교 불량배', title: '서연의 과거 악연', color: 0xff9f43 },
  narrator: { name: '', title: '', color: 0xcccccc }
};

const STORY = {
  // ================= 1장: 구관 뒤편의 경고 =================
  p1: { ch: '1장 · 구관 뒤편의 경고', bg: 'backyard_sunset', mood: 'sunset', sp: 'narrator', text: '오후 4시 50분. 붉은 노을이 스며드는 구관 뒤편 자판기 앞.\n전교에서 아무도 말조차 못 거는 "강서연"이 벽에 기댄 채, 빨갛게 까진 손등을 털어내며 발치의 삼색 고양이를 달래고 있었다.', next: 'p2' },
  p2: { bg: 'backyard_sunset', sp: 'narrator', text: '그녀의 목에 걸린 이어폰에서는 시끄러운 록 기타 소리가 새어 나오고 있었다.\n그 순간, 내가 마시려던 캔커피가 바닥을 구르며 그녀의 운동화 코앞에 멈춰 섰다.', next: 'p3' },
  p3: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'seoyeon', text: '"...거기 1반 녀석. 아까부터 담벼락 뒤에서 다 보고 있었지? 눈 똑바로 뜨고 대답해. 방금 쟤네가 나한테 지껄인 거, 어디까지 들었어?"', next: 'p4' },
  p4: { bg: 'backyard_sunset', sp: 'narrator', text: '서연이 성큼 다가서며 내 바로 앞 벽을 짚었다. 숨결이 닿을 만큼 가까운 거리.\n날카로운 눈빛 뒤로, 왠지 모를 절박함과 경계심이 서려 있었다.', next: 'c1' },
  c1: {
    bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'serious', mood: 'crisis', sp: 'seoyeon',
    text: '서연의 시선이 매섭다. 10초 안에 기세에 밀리지 않고 대답해야 한다!',
    timeout: 10, onTimeout: 'c1_to',
    choices: [
      { text: '"다 들었어. 중학교 때 일로 협박당하는 중이지? 손등부터 닦아."', eff: { sincere: 15, bold: 5 }, fx: 'heart', next: 'c1_a' },
      { text: '"협박 내용보다 네 이어폰 노래가 더 시끄러워서 못 들었는데?"', eff: { bold: 15, wit: 5 }, fx: 'note', next: 'c1_b' },
      { text: '"너 때문에 떨어진 500원 줍느라 바빴어. 고양이 옆에 발 좀 치워줄래?"', eff: { wit: 15 }, fx: 'sparkle', next: 'c1_c' }
    ]
  },
  c1_a: { bg: 'backyard_sunset', mood: 'sunset', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sp: 'seoyeon', text: '"...뭐? 너 지금 내 손등 보자고 그 말을... 하, 미친 놈. 겁이 상실됐냐? ...됐고, 입 다물어 준다면 일단 넘어가 주지."', gain: 'bandage', next: 'p5' },
  c1_b: { bg: 'backyard_sunset', mood: 'sunset', ch_id: 'seoyeon', expr: 'smirk', fx: 'note', sp: 'seoyeon', text: '"푸핫... 너 간땡이가 배 밖으로 나왔구나? 보통은 이 거리면 오줌 지릴 텐데. 합격, 이 노래 제목 맞히면 살려줄게."', gain: 'earphone_adapter', next: 'p5' },
  c1_c: { bg: 'backyard_sunset', mood: 'sunset', ch_id: 'seoyeon', expr: 'happy', fx: 'sparkle', sp: 'seoyeon', text: '"...하? 이 상황에서 500원 타령이 나와? 너 진짜 맹한 건지 능구렁이인지 모르겠네. 일단 깜지 밥이나 마저 줘야겠다."', gain: 'cat_treat', next: 'p5' },
  c1_to: { bg: 'backyard_sunset', mood: 'sunset', ch_id: 'seoyeon', expr: 'serious', fx: 'sweat', sp: 'seoyeon', text: '"...뭘 그렇게 굳어서 말도 못 해? 칫, 겁먹었으면 어디 가서 떠벌리지 말고 그냥 꺼지든가."', next: 'p5' },
  p5: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'cool', sp: 'seoyeon', text: '"근데 1반, 조심해라. 오늘 밤 하굣길엔 뒷골목 쪽으로 다니지 말고. ...별 뜻은 없고, 요즘 파리들이 꼬여서 말이야.\n(💡 우측 상단 [🎒 가방]의 아이템을 캐릭터 앞에서 사용하면 호감도와 전용 반응을 얻을 수 있습니다!)"', next: 'd2_1' },

  // ================= 2장: 밤 골목길의 추격 =================
  d2_1: { ch: '2장 · 밤 골목길의 추격', bg: 'night_alley', mood: 'rain', sp: 'narrator', text: '그날 밤 9시. 야간 자율학습을 마치고 집으로 가던 어두운 뒷골목.\n가로등 불빛 아래, 낯익은 교복 재킷을 걸친 강서연이 사내 셋에게 둘러싸여 있는 것을 발견했다.', next: 'd2_2' },
  d2_2: { bg: 'night_alley', sp: 'thug', text: '"강서연, 넌 왜 착한 척 모범학교 다니면서 과거 세탁질이냐? 그때 네 친구 대신 감방 갈 뻔했던 건 잊었어? 오늘 돈 안 내놓으면 학교 정문에 다 뿌린다!"', next: 'd2_3' },
  d2_3: { bg: 'night_alley', ch_id: 'seoyeon', expr: 'serious', fx: 'sweat', sp: 'seoyeon', text: '"...입 닥쳐, 최도혁. 넌 나랑만 해결 보면 되잖아. 애들 핑계 대지 마." (서연이 주머니 속 핸드폰을 꽉 쥐고 있으나, 수적으로 완전히 불리하다!)', next: 'c2' },
  c2: {
    bg: 'night_alley', ch_id: 'seoyeon', expr: 'serious', mood: 'crisis', sp: 'narrator',
    text: '상대방 중 한 명이 쇠파이프를 들어 올리려 한다! 8초 안에 움직여야 한다!!',
    timeout: 8, onTimeout: 'c2_to',
    choices: [
      { text: '스피커폰으로 "경찰서죠? 여기 흉기 난동입니다!" 외치며 난입한다', eff: { bold: 20, wit: 5 }, fx: 'sparkle', next: 'c2_a' },
      { text: '골목 끝 철제 셔터를 발로 차 시선을 끈 뒤 서연의 손을 잡아끈다', eff: { sincere: 20, bold: 10 }, fx: 'heart', next: 'c2_b' },
      { text: '가방에서 카메라 플래시를 연속 터뜨리며 "증거 확보 완료!" 외친다', eff: { wit: 20, bold: 5 }, fx: 'flare', next: 'c2_c' }
    ]
  },
  c2_a: { bg: 'night_alley', ch_id: 'seoyeon', expr: 'shock', fx: 'sweat', sp: 'seoyeon', text: '"야, 미친 놈아!! 넌 왜 여길 끼어들어!! ...씨, 일단 뛰어!!"', next: 'd2_4' },
  c2_b: { bg: 'night_alley', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sp: 'seoyeon', text: '"어?! 잠깐, 내 손 왜 잡아...! 야, 반대쪽 길로 돌아가!!"', next: 'd2_4' },
  c2_c: { bg: 'night_alley', ch_id: 'seoyeon', expr: 'smirk', fx: 'flare', sp: 'seoyeon', text: '"하! 쟤네 표정 봤냐?! 좋아, 1반! 지금이야, 내 뒤 따라 뛰어!!"', next: 'd2_4' },
  c2_to: { bg: 'night_alley', ch_id: 'seoyeon', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'seoyeon', text: '"젠장, 누구야 거기 있는 거—! 칫, 너 때문에 들켰잖아! 얼른 도망쳐!!"', next: 'd2_4' },

  d2_4: { bg: 'night_alley', mood: 'rain', sp: 'narrator', text: '발소리가 좁은 골목을 울렸다. 우리는 공사 중인 구관 지하 계단 틈새로 간신히 몸을 숨겼다.\n철제 문 너머로 불량배들의 욕설과 발소리가 스쳐 지나간다.', next: 'd2_5' },
  d2_5: { bg: 'night_alley', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sp: 'seoyeon', text: '"...하아, 하아... 야. 너 심장 소리 여기까지 다 들리거든? 무서웠냐?"\n좁은 틈새, 내 어깨에 이마를 기댄 채 서연이 나직이 속삭였다.', next: 'd2_6' },
  d2_6: { bg: 'night_alley', ch_id: 'seoyeon', expr: 'serious', sp: 'seoyeon', text: '"...근데 바보 같네. 내가 시비 휘말릴 수도 있는데 왜 뛰어든 거야. 내일부턴 엮이지 마. ...나 때문에 너까지 다치면 내가 화나니까."', next: 'd2_7' },
  d2_7: { bg: 'night_alley', sp: 'narrator', text: '그녀의 붉은 눈동자가 어둠 속에서 유난히 선명하게 빛났다.\n하지만 그때, 골목 어귀에서 누군가의 휴대폰 셔터 소리가 아주 작게 울렸다는 걸 우리는 미처 눈치채지 못했다.', next: 'd3_1' },

  // ================= 3장: 가짜 히로인의 함정 & 분기 =================
  d3_1: { ch: '3장 · 모범생의 함정', bg: 'hallway_day', mood: 'day', sp: 'narrator', text: '다음 날 점심시간. 구관으로 향하려던 내 앞을, 학생회 부회장 한유리가 서늘한 미소를 띤 채 가로막았다.', next: 'd3_2' },
  d3_2: { bg: 'hallway_day', ch_id: 'yuri', expr: 'smile', sp: 'yuri', text: '"어머, 1반. 어젯밤 9시 반에 골목길에서 꽤 스릴 있는 데이트라도 했니? 타교 불량배들까지 동원해서 말이야."', next: 'd3_3' },
  d3_3: { bg: 'hallway_day', ch_id: 'yuri', expr: 'smirk', fx: 'flare', sfx: 'glint', sp: 'yuri', text: '유리가 내민 태블릿 화면에는 어젯밤 내가 서연의 손을 잡고 골목을 뛰는 사진이 선명히 찍혀 있었다.', next: 'd3_4' },
  d3_4: { bg: 'hallway_day', ch_id: 'yuri', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'yuri', text: '"내가 이 사진을 학폭위에 넘기면 너도 강서연 공범으로 퇴학 처분 받을 거야. ...하지만 내 제안을 받으면 없던 일로 해줄게."', next: 'd3_5' },
  d3_5: { bg: 'hallway_day', ch_id: 'yuri', expr: 'smirk', sp: 'yuri', text: '"강서연의 징계 동의서에 증인으로 서명해. 그럼 앞으로 이 학교에서 내가 널 지켜줄게."\n그녀가 서류철을 내밀던 순간, 철제 클립에 끼어 있던 메모 한 장이 실수로 내 발치에 툭 떨어졌다.', next: 'd3_6' },
  d3_6: { bg: 'hallway_day', sp: 'narrator', text: '유리가 태블릿 화면을 고쳐 잡는 찰나, 나는 그 메모를 발끝으로 슬쩍 끌어당겨 주머니 속에 챙겼다. 날짜 조작의 흔적이 적힌 내부 초안이었다.', gain: 'student_memo', next: 'c3' },
  c3: {
    bg: 'hallway_day', ch_id: 'yuri', expr: 'smirk', mood: 'tense', sp: 'yuri',
    text: '절체절명의 분기점. 유리의 협박을 뚫고 서연의 곁에 설 것인가, 아니면 유리의 판에 직접 뛰어들 것인가?',
    choices: [
      { text: '"협박 따위 안 통해. 서연이를 건드리면 네 비리부터 까발릴 줄 알아." [강서연 루트]', eff: { sincere: 15, bold: 15 }, sfx: 'click', next: 'seo_4_1' },
      { text: '"좋아, 서명할게. 대신 학생회실에서 단둘이 거래 조건부터 맞추자." [한유리 루트 전환]', eff: { wit: 15, bold: 10 }, sfx: 'branch', next: 'yuri_4_1' }
    ]
  },

  // ================= [루트 A: 강서연 루트 4~6장] =================
  seo_4_1: { ch: '4장 · 마녀사냥과 자퇴서', bg: 'hallway_day', mood: 'rain', ch_id: 'yuri', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'yuri', text: '"...후훗, 그래? 그럼 네가 얼마나 버티는지 어디 한번 구경해 볼까. 후회해도 내 손 잡을 기회는 다시 안 와."', next: 'seo_4_2' },
  seo_4_2: { bg: 'rooftop_rain', sp: 'narrator', text: '그날 오후, 학교 커뮤니티에 <강서연 밤거리 폭행 가담 & 1반 남학생 협박설>이 조작 사진과 함께 터져 나왔다.\n복도는 수군거림으로 가득 찼고, 서연은 빈 옥상으로 자취를 감췄다.', next: 'seo_4_3' },
  seo_4_3: { bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'serious', fx: 'dark', sp: 'seoyeon', text: '"...오지 말라고 했잖아. 네 얼굴까지 팔렸는데 왜 여기까지 기어 올라와. 나 자퇴서 쓰러 갈 거니까 넌 그냥 피해자라고 둘러대!"', next: 'seo_4_4' },
  seo_4_4: { bg: 'rooftop_rain', sp: 'narrator', text: '서연의 손에 구겨진 자퇴서가 들려 있다. 비를 맞아 젖은 머리카락 사이로 흔들리는 눈동자가 보였다.', next: 'c_seo4' },
  c_seo4: {
    bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'serious', sp: 'seoyeon',
    text: '스스로 학교를 떠나려 하는 서연을 지금 붙잡아야 한다!',
    choices: [
      { text: '자퇴서를 뺏어 찢어버리며 "네가 도망치면 내가 네 누명 혼자 다 뒤집어쓸 거야."', eff: { bold: 20, sincere: 10 }, fx: 'heart', next: 'seo_4_5' },
      { text: '"유리가 실수로 떨어뜨린 조작 징계 초안 내가 갖고 있어. 우리 아직 안 졌어."', eff: { wit: 20, sincere: 10 }, fx: 'sparkle', next: 'seo_4_5' },
      { text: '아무 말 없이 그녀의 차가운 손을 감싸 쥐며 "끝까지 네 편이야."', eff: { sincere: 25 }, fx: 'heart', next: 'seo_4_5' }
    ]
  },
  seo_4_5: { bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sp: 'seoyeon', text: '"...야, 너 진짜 지독한 놈이네. 그래, 어차피 망한 거 끝까지 가보자. 한유리 그 가식덩어리 코를 납작하게 눌러버리자고!"', next: 'seo_5_1' },

  seo_5_1: { ch: '5장 · 잠입과 정면 돌파', bg: 'student_council', mood: 'crisis', sp: 'narrator', text: '밤 7시, 어두운 학생회실. 유리가 커뮤니티에 올린 원본 조작 파일과 최도혁과 내통한 문자 내역을 찾기 위해 나와 서연은 몰래 잠입했다.\n그때! 복도 끝에서 당직 선생님과 한유리의 발소리가 들려온다!', next: 'seo_5_2' },
  seo_5_2: { bg: 'student_council', ch_id: 'seoyeon', expr: 'shock', fx: 'sweat', sp: 'seoyeon', text: '"큰일 났다! USB 복사 80%밖에 안 됐는데 문 손잡이가 돌아가려 해!! 어떡해?!"', next: 'c_seo5' },
  c_seo5: {
    bg: 'student_council', ch_id: 'seoyeon', expr: 'shock', mood: 'crisis', sp: 'narrator',
    text: '문 열리기까지 8초! 들키면 퇴학 확정이다!',
    timeout: 8, onTimeout: 'c_seo5_to',
    choices: [
      { text: '복사 완료 직전 USB를 뽑고 서연과 함께 거대한 커튼 뒤로 몸을 밀착해 숨는다', eff: { sincere: 15, bold: 10 }, fx: 'heart', next: 'seo_5_3' },
      { text: '창문을 살짝 열어 빗소리를 낸 뒤, 서연에게 베란다 난간 쪽으로 빠지라고 신호한다', eff: { wit: 15, bold: 10 }, fx: 'sparkle', next: 'seo_5_3' },
      { text: '복사본을 쥐고 두꺼비집 전원을 내려 암전 틈에 복도로 탈출한다', eff: { bold: 20 }, fx: 'sparkle', next: 'seo_5_3' }
    ]
  },
  c_seo5_to: { bg: 'student_council', ch_id: 'seoyeon', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'seoyeon', text: '"망설이지 마! 내 손 잡아!" 서연이 간발의 차로 USB를 뽑고 날 창가 사각지대로 끌어당겼다.', next: 'seo_5_3' },
  seo_5_3: { bg: 'hallway_day', mood: 'tense', ch_id: 'yuri', expr: 'smirk', fx: 'flare', sfx: 'glint', sp: 'yuri', text: '다음 날 아침, 교무실 앞 복도. 학생들과 교감 선생님 앞에서 유리가 완벽한 미소를 띤 채 서연을 가리켰다.\n"선생님, 강서연 학생의 폭행 정황과 증언 자료를 모두 가져왔습니다."', next: 'seo_5_4' },
  seo_5_4: { bg: 'hallway_day', sp: 'narrator', text: '나는 서연과 눈빛을 맞춘 뒤 한 걸음 앞으로 나서며 USB와 학생회 메모 사본을 교감 선생님 책상 위에 올려놓았다.\n"부회장, 어제 밤 학생회실 PC에서 지우려던 최도혁과의 통화 녹음과 날짜 조작 초안도 같이 제출할게."', next: 'seo_5_5' },
  seo_5_5: { bg: 'hallway_day', ch_id: 'yuri', expr: 'shock', fx: 'sweat', sfx: 'alert', sp: 'yuri', text: '"뭐...?! 그, 그걸 어떻게 네가...! 아, 아니에요 선생님! 저건 누군가 날조한—"', next: 'seo_5_6' },
  seo_5_6: { bg: 'hallway_day', ch_id: 'seoyeon', expr: 'smirk', fx: 'sparkle', sp: 'seoyeon', text: '"입 다물어, 부회장. IP 기록이랑 원본 파일까지 다 떴는데 무슨 수작이야?"\n교무실 안이 술렁이고 유리의 완벽한 가면이 산산조각 나는 순간, 서연이 내 어깨를 툭 치며 시원하게 웃었다.', next: 'seo_6_1' },

  seo_6_1: { ch: '6장 · 노을 아래의 고백', bg: 'rooftop_evening', mood: 'sunset', sp: 'narrator', text: '징계는 완전 백지화되었고, 유리는 부회장직에서 물러나 근신 처분을 받았다.\n모든 폭풍이 지나간 축제 전야의 옥상. 서연이 난간에 기대어 나를 기다리고 있었다.', next: 'seo_6_2' },
  seo_6_2: { bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sp: 'seoyeon', text: '"어이, 내 파트너. 이제 나한테 볼일 끝났으면 도망가도 되는데... 왜 아직 내 옆에 서 있냐?"', next: 'c_seo6' },
  c_seo6: {
    bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'blush', sp: 'seoyeon',
    text: '서연이 장난스럽게 내 넥타이를 끌어당기며 눈을 맞췄다.\n(💡 가방에 남은 아이템이 있다면 지금 사용해서 마지막 호감도를 끌어올릴 수 있습니다!)',
    choices: [
      { text: '"이제 시작인데 어딜 도망가. 네 옆자리는 평생 내 지정석이야."', eff: { bold: 15 }, fx: 'heart', next: 'seo_end_check' },
      { text: '"네가 더 이상 혼자 이어폰에 숨지 않도록, 계속 곁에 있으려고."', eff: { sincere: 15 }, fx: 'heart', next: 'seo_end_check' },
      { text: '"유리 녀석이 또 딴맘 품으면 나 없인 못 막을 걸? 공범 계약 연장하자."', eff: { wit: 15 }, fx: 'sparkle', next: 'seo_end_check' }
    ]
  },
  seo_end_check: {
    autoBranch: (s) => (s.bold >= 55 && s.sincere >= 50) ? 'end_seo_true' : (s.wit >= 42 ? 'end_seo_partner' : 'end_seo_normal')
  },
  end_seo_true: { bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sfx: 'branch', sp: 'seoyeon', text: '"...바보. 사실 골목길에서 네가 내 손 잡았을 때부터 이미 졌다니까."\n서연이 붉어진 얼굴로 내 손을 자기 주머니 속에 꽉 감싸 안았다.\n\n[TRUE ENDING: 노을 아래 맞잡은 손]', isEnding: true },
  end_seo_partner: { bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'smirk', fx: 'sparkle', sfx: 'branch', sp: 'seoyeon', text: '"좋아! 오늘부터 학교 최고의 콤비 탄생이네. 2학년 1반 녀석, 앞으로도 잘 부탁한다, 파트너?"\n유쾌하고 당당한 그녀와의 특별한 학창 시절이 활짝 열렸다.\n\n[SPECIAL ENDING: 학생회를 뒤집은 공범자]', isEnding: true },
  end_seo_normal: { bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'happy', fx: 'note', sfx: 'branch', sp: 'seoyeon', text: '"흥, 뭐야 그게. 아무튼 내일도 구관 자판기 앞에서 커피 사놓고 기다려!"\n이어폰을 한쪽씩 나눠 낀 채, 서툴지만 따뜻한 우리의 방과 후가 계속되었다.\n\n[NORMAL ENDING: 구관 뒤편의 비밀 친구]', isEnding: true },

  // ================= [루트 B: 한유리 루트 4~6장] =================
  yuri_4_1: { ch: '4장 · 이중 스파이의 위험한 동행', bg: 'student_council', mood: 'tense', ch_id: 'yuri', expr: 'smirk', fx: 'flare', sfx: 'glint', sp: 'yuri', text: '"후훗, 역시 현명한 선택이야. 학생회실 문은 잠갔어. 자, 오늘부터 넌 내 전용 직속 보좌관이야."', next: 'yuri_4_2' },
  yuri_4_2: { bg: 'hallway_day', mood: 'rain', ch_id: 'seoyeon', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'seoyeon', text: '며칠 뒤 복도. 나와 유리가 함께 있는 모습을 본 서연이 내 앞을 가로막고 멱살을 잡을 듯 날카롭게 노려봤다.\n"야, 1반... 너 설마 한유리 그 뱀 같은 년이랑 손잡았냐?!"', next: 'c_yuri4' },
  c_yuri4: {
    bg: 'hallway_day', ch_id: 'seoyeon', expr: 'serious', sp: 'seoyeon',
    text: '서연이 배신감에 가득 차 날 추궁한다. 유리가 복도 모퉁이에서 이 장면을 지켜보고 있다!',
    choices: [
      { text: '"각자 갈 길 가는 거야. 신경 끄고 조심해."', eff: { bold: 15, wit: 10 }, fx: 'sparkle', next: 'yuri_4_3' },
      { text: '"...미안하다. 하지만 이 방법밖엔 없었어."', eff: { sincere: 15 }, fx: 'sweat', next: 'yuri_4_3' },
      { text: '눈짓으로 "유리 쪽 서류를 내가 먼저 처리할 테니 기다려" 신호를 보낸다', eff: { wit: 20 }, fx: 'sparkle', next: 'yuri_4_3' }
    ]
  },
  yuri_4_3: { bg: 'student_council', mood: 'tense', ch_id: 'yuri', expr: 'smirk', sp: 'yuri', text: '"어머, 방금 강서연 내치는 거 아주 인상적이었어. 근데 있잖아... 사실 나도 이제 강서연 따위엔 관심 없어졌어."', next: 'yuri_5_1' },

  yuri_5_1: { ch: '5장 · 유리 온실의 폭주', bg: 'student_council', mood: 'crisis', sp: 'narrator', text: '그날 밤 10시, 불 꺼진 학생회실. 유리의 책상 위에는 아버지의 성적 압박 문자와 함께, 교무실 기말고사 시험지 사본이 놓여 있었다!\n완벽해야 한다는 강박에 시달린 유리가 스스로를 파멸시킬 위험한 자작극을 꾸미려 하고 있다.', next: 'yuri_5_2' },
  yuri_5_2: { bg: 'student_council', ch_id: 'yuri', expr: 'serious', fx: 'dark', sp: 'yuri', text: '"...봤구나? 전교 1등 놓치면 난 집에서 버려져. 강서연한테도 뒤집어씌우고, 안 되면 그냥 나도 다 끝내버릴 거야. 어차피 내 편은 아무도 없으니까!"', next: 'yuri_5_3' },
  yuri_5_3: { bg: 'student_council', ch_id: 'yuri', expr: 'shock', fx: 'sweat', sp: 'narrator', text: '유리가 서류와 함께 라이터를 집어 들었다! 이대로 두면 학교 전체가 뒤집히고 유리도 돌아올 수 없는 강을 건넌다!', next: 'c_yuri5' },
  c_yuri5: {
    bg: 'student_council', ch_id: 'yuri', expr: 'shock', mood: 'crisis', sp: 'narrator',
    text: '폭주 직전의 유리를 8초 안에 멈춰야 한다!!',
    timeout: 8, onTimeout: 'c_yuri5_to',
    choices: [
      { text: '손목을 낚아채 라이터를 뺏고 "내가 네 편이라고 했잖아! 정신 차려!" 외친다', eff: { bold: 20, sincere: 10 }, fx: 'heart', next: 'yuri_5_4' },
      { text: '조용히 다가가 그녀를 꼭 껴안으며 "1등 아니어도 괜찮아. 내 앞에서는 숨 좀 쉬어."', eff: { sincere: 25 }, fx: 'heart', next: 'yuri_5_4' },
      { text: '"네가 자작극 꾸미면 강서연도, 나도 널 못 구해. 나한테 맡기고 그 서류 내놔."', eff: { wit: 25 }, fx: 'sparkle', next: 'yuri_5_4' }
    ]
  },
  c_yuri5_to: { bg: 'student_council', ch_id: 'yuri', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'yuri', text: '"...늦었어. 아무도 날 못 말려." 유리가 시험지 모서리에 불을 붙이려는 순간 내가 황급히 물을 쏟아 껐다.', next: 'yuri_5_4' },
  yuri_5_4: { bg: 'student_council', mood: 'tense', ch_id: 'yuri', expr: 'blush', fx: 'sweat', sp: 'yuri', text: '"...흐윽, 바보야... 왜 이렇게까지 나를 말리는데. 난 너까지 이용하려고 했는데...!"', next: 'yuri_6_1' },

  yuri_6_1: { ch: '6장 · 안경 너머의 진심', bg: 'student_council', mood: 'sunset', sp: 'narrator', text: '우리는 몰래 시험지를 제자리에 돌려놓았고, 유리는 처음으로 아버지에게 자신의 진짜 속내를 털어놓았다.\n그리고 며칠 뒤 노을 지는 학생회실. 유리가 책상 모서리에 걸터앉아 나를 올려다봤다.', next: 'yuri_6_2' },
  yuri_6_2: { bg: 'student_council', ch_id: 'yuri', expr: 'blush', sp: 'yuri', text: '"이 안경, 사실 시력 나쁘지 않아. 완벽한 부회장 가면 쓰려고 꼈던 방패였어. ...이제 네가 직접 벗겨줄래?"', next: 'c_yuri6' },
  c_yuri6: {
    bg: 'student_council', ch_id: 'yuri', expr: 'blush', sp: 'yuri',
    text: '창밖의 황금빛 노을이 유리의 은테 안경에 어렸다. 마지막으로 어떻게 대답할까?\n(💡 가방에 남은 아이템이 있다면 지금 사용해서 마지막 마음을 전할 수 있습니다!)',
    choices: [
      { text: '안경을 조심스레 벗기며 "오늘부터 모범생 한유리는 끝이야. 내 거 해."', eff: { bold: 15, wit: 10 }, fx: 'heart', next: 'yuri_end_check' },
      { text: '안경을 벗긴 뒤 "네가 어떤 모습이든 상관없어. 그냥 내 옆에 있어."', eff: { sincere: 15 }, fx: 'heart', next: 'yuri_end_check' }
    ]
  },
  yuri_end_check: {
    autoBranch: (s) => (s.bold >= 48 && s.wit >= 45) ? 'end_yuri_true' : (s.sincere >= 40 ? 'end_yuri_sweet' : 'end_yuri_bad')
  },
  end_yuri_true: { bg: 'student_council', ch_id: 'yuri', expr: 'smirk', fx: 'heart', sfx: 'branch', sp: 'yuri', text: '안경을 벗자마자 드러난 유리의 아찔한 미소. 그녀가 내 넥타이를 끌어당겨 귓가에 속삭였다.\n"좋아. 오늘부터 내 모든 비밀과 진짜 모습은 오직 너한테만 허락할게."\n\n[HIDDEN TRUE ENDING: 가면 아래의 공범자]', isEnding: true },
  end_yuri_sweet: { bg: 'student_council', ch_id: 'yuri', expr: 'happy', fx: 'heart', sfx: 'branch', sp: 'yuri', text: '안경을 내려놓은 유리가 내 어깨에 살며시 기댔다.\n"고마워... 네 옆에서는 그냥 평범한 열여덟 살로 숨 쉴 수 있을 것 같아."\n\n[HIDDEN SWEET ENDING: 부회장의 온전한 휴식]', isEnding: true },
  end_yuri_bad: { bg: 'student_council', ch_id: 'yuri', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'yuri', text: '"미안하지만 네가 가진 카드가 부족해. 넌 그냥 내 심심풀이 체스말로 남는 게 어울리겠네."\n유리는 다시 차갑게 안경을 고쳐 쓰고 학생회실 문을 잠갔다.\n\n[BAD ENDING: 체스판 위의 말]', isEnding: true }
};

/** ============================================================================
 * 5. WebGL(PixiJS) 게임 엔진 & 타임어택/연출 시스템
 * ============================================================================ */
const WIDTH = 1280, HEIGHT = 720;
const FONT_MAIN = 'GothicPOP, Pretendard, "Malgun Gothic", sans-serif';
const FONT_SERIF = '"Gowun Batang", Pretendard, serif';

let app, bgSprite, darkVignette, flashOverlay, charContainer, baseCharSprite, exprCharSprite, fallbackCharG;
let bgLayer, ambientLayer, charLayer, fxLayer, uiLayer, modalLayer;
let chapTxt, statBars = {}, bAuto, bMut, dlgTxt, nameBg, nameTxt, nextInd, choiceC, toastC, toastBg, toastTxt;
let chapterCard, chapterCardTxt, timerBarC, timerBarFill, timerTxt;

const charTextures = { seoyeon: null, yuri: null };
const ambParticles = [], activeFX = [], floatTexts = [];

let state = {
  nodeId: 'p1', stats: { bold: 10, sincere: 10, wit: 10 },
  inventory: ['canned_coffee'], history: [],
  isTyping: false, fullText: '', charIdx: 0, typeTick: 0,
  modalOpen: false, shake: 0, started: false,
  autoMode: false, autoTimer: 0,
  currentCharId: null, currentBg: '', toastTimer: 0, chapTimer: 0,
  choiceTimeoutMax: 0, choiceTimeLeft: 0, onTimeoutNode: null, hbTick: 0
};

const targetScale = 0.64;
let bounceTime = 0;

function mkBtn(w, h, label, bgCol = 0x22263a, bdCol = 0x6c759d, fs = 14, onClick) {
  const btn = new PIXI.Container(), bg = new PIXI.Graphics();
  const draw = (c, b) => { bg.clear(); bg.lineStyle(1.8, b); bg.beginFill(c, 0.92); bg.drawRoundedRect(0, 0, w, h, 10); bg.endFill(); };
  draw(bgCol, bdCol);
  const txt = new PIXI.Text(label, { fontFamily: FONT_MAIN, fontSize: fs, fill: 0xffffff, fontWeight: 'bold' });
  txt.anchor.set(0.5); txt.x = w / 2; txt.y = h / 2;
  btn.addChild(bg, txt); btn.eventMode = 'static'; btn.cursor = 'pointer';
  btn.on('pointerover', () => { sfx.play('hover'); draw(bdCol, 0xffffff); btn.scale.set(1.025); });
  btn.on('pointerout', () => { draw(bgCol, bdCol); btn.scale.set(1.0); });
  btn.on('pointerdown', (e) => { e.stopPropagation(); sfx.play('click'); onClick(); });
  return { btn, txt };
}

function updateHUD() {
  Object.keys(statBars).forEach((k) => {
    const v = Math.min(100, Math.max(0, state.stats[k]));
    const b = statBars[k]; b.vt.text = `${v}`;
    b.bf.clear(); b.bf.beginFill(b.c); b.bf.drawRoundedRect(34, b.y, 256 * (v / 100), 7, 4);
  });
}

function spawnStatPopup(eff) {
  if (!eff) return;
  const labels = { bold: '대담함', sincere: '진심', wit: '눈치' };
  const colors = { bold: 0xff5e7e, sincere: 0x62d2ff, wit: 0xffcf56 };
  Object.entries(eff).forEach(([k, v], i) => {
    const t = new PIXI.Text(`${labels[k]} +${v} ▲`, {
      fontFamily: FONT_MAIN, fontSize: 18, fill: colors[k], fontWeight: 'bold', stroke: 0x090a12, strokeThickness: 4
    });
    t.x = 325; t.y = 65 + i * 28; fxLayer.addChild(t);
    floatTexts.push({ t, life: 0, max: 65 });
  });
}

function spawnFX(type) {
  if (!type) return;
  if (type === 'dark') { state.shake = 15; flashOverlay.alpha = 0.45; sfx.play('alert'); return; }
  if (type === 'glint' || type === 'flare') {
    const sp = new PIXI.Sprite(FX_TEXTURES.flare); sp.anchor.set(0.5);
    sp.x = WIDTH / 2 - 48 * targetScale; sp.y = charContainer.y - (1248 - 270) * targetScale;
    sp.scale.set(0.1); fxLayer.addChild(sp); activeFX.push({ sp, type: 'flare', life: 0, max: 28 }); return;
  }
  const count = (type === 'sweat') ? 1 : 4;
  for (let i = 0; i < count; i++) {
    const sp = new PIXI.Sprite(FX_TEXTURES[type] || FX_TEXTURES.sparkle); sp.anchor.set(0.5);
    if (type === 'sweat') {
      sp.x = WIDTH / 2 + 85; sp.y = charContainer.y - (1248 - 245) * targetScale; sp.scale.set(0.75);
      activeFX.push({ sp, type, life: 0, max: 45, vx: 0.2, vy: 1.4 });
    } else {
      sp.x = WIDTH / 2 + (Math.random() - 0.5) * 260;
      sp.y = charContainer.y - (1248 - 290) * targetScale + (Math.random() - 0.5) * 80;
      sp.scale.set(0.45 + Math.random() * 0.35);
      activeFX.push({ sp, type, life: -i * 5, max: 55, vx: (Math.random() - 0.5) * 1.2, vy: -1.4 - Math.random() });
    }
    fxLayer.addChild(sp);
  }
}

function toast(msg) {
  toastTxt.text = msg;
  const w = Math.max(260, toastTxt.width + 56);
  toastBg.clear(); toastBg.lineStyle(2, 0xffcf56); toastBg.beginFill(0x16192c, 0.96);
  toastBg.drawRoundedRect(-w / 2, -20, w, 40, 20);
  toastC.alpha = 1; state.toastTimer = 135;
}

function showChapterBanner(title) {
  chapTxt.text = title; chapterCardTxt.text = title;
  chapterCard.alpha = 1; state.chapTimer = 95;
}

function renderCharacter(charId, expr = 'neutral') {
  const isNew = state.currentCharId !== charId;
  state.currentCharId = charId;
  if (!charId) { charContainer.visible = false; darkVignette.alpha = 0; return; }
  charContainer.visible = true;
  const tex = charTextures[charId];
  if (tex) {
    fallbackCharG.clear(); baseCharSprite.visible = exprCharSprite.visible = true;
    baseCharSprite.texture = tex; exprCharSprite.texture = getExpressionOverlayTexture(charId, expr);
  } else {
    baseCharSprite.visible = exprCharSprite.visible = false;
    fallbackCharG.clear(); fallbackCharG.beginFill(charId === 'seoyeon' ? 0x2b1d2e : 0x1c3144);
    fallbackCharG.drawRoundedRect(-120, -680, 240, 680, 50);
  }
  if (isNew) charContainer.alpha = 0;
  charContainer.scale.set(targetScale * 0.965);
  darkVignette.alpha = (expr === 'serious') ? 0.52 : 0;
}

function closeModal() { modalLayer.removeChildren(); state.modalOpen = false; }
function mkModal(title) {
  closeModal(); state.modalOpen = true;
  const ov = new PIXI.Graphics(); ov.beginFill(0x000000, 0.74); ov.drawRect(0, 0, WIDTH, HEIGHT);
  ov.eventMode = 'static'; ov.on('pointerdown', e => e.stopPropagation());
  const pn = new PIXI.Graphics(); pn.lineStyle(2, 0x7b88c9); pn.beginFill(0x141728, 0.97);
  pn.drawRoundedRect(220, 90, 840, 530, 16);
  const tt = new PIXI.Text(title, { fontFamily: FONT_MAIN, fontSize: 21, fill: 0xffcf56, fontWeight: 'bold' });
  tt.x = 255; tt.y = 118;
  const cl = mkBtn(80, 36, '닫기 ✕', 0x3b2434, 0xff5e7e, 14, closeModal); cl.btn.x = 945; cl.btn.y = 115;
  modalLayer.addChild(ov, pn, tt, cl.btn);
}

function openInvModal() {
  mkModal('🎒 소지품 (현재 대화 중인 캐릭터에 따라 반응이 달라집니다)');
  if (!state.inventory.length) {
    const t = new PIXI.Text('가방이 비어 있습니다.', { fontFamily: FONT_MAIN, fontSize: 17, fill: 0x8892b0 });
    t.x = 260; t.y = 195; modalLayer.addChild(t); return;
  }
  state.inventory.forEach((id, idx) => {
    const item = ITEMS[id]; const y = 178 + idx * 96;
    const card = new PIXI.Graphics(); card.lineStyle(1, 0x454d73); card.beginFill(0x1e2238);
    card.drawRoundedRect(255, y, 770, 82, 10); modalLayer.addChild(card);
    const n = new PIXI.Text(item.name, { fontFamily: FONT_MAIN, fontSize: 17, fill: 0xffffff, fontWeight: 'bold' }); n.x = 275; n.y = y + 14;
    const d = new PIXI.Text(item.desc, { fontFamily: FONT_MAIN, fontSize: 14, fill: 0xb0b8d9 }); d.x = 275; d.y = y + 46;
    const u = mkBtn(110, 42, '사용하기', 0x264653, 0x2a9d8f, 14, () => {
      const react = item.reactions[state.currentCharId || 'none'] || item.reactions.none;
      Object.entries(react.stats).forEach(([k, v]) => state.stats[k] += v);
      state.inventory.splice(idx, 1);
      sfx.play('item'); updateHUD(); spawnStatPopup(react.stats); closeModal();
      if (react.expr && state.currentCharId) renderCharacter(state.currentCharId, react.expr);
      spawnFX(react.fx); state.shake = 10; toast(`${item.name} 사용!`);
      state.history.push(`[아이템: ${item.name}] ${react.text}`);
      startTyping(react.text);
    });
    u.btn.x = 895; u.btn.y = y + 20;
    modalLayer.addChild(n, d, u.btn);
  });
}

function openLogModal() {
  mkModal('📜 지난 대화 기록 (최근 9개)');
  state.history.slice(-9).forEach((line, idx) => {
    const t = new PIXI.Text(line, { fontFamily: FONT_MAIN, fontSize: 14, fill: 0xdbe2ff, wordWrap: true, wordWrapWidth: 760, breakWords: true });
    t.x = 255; t.y = 175 + idx * 46; modalLayer.addChild(t);
  });
}

function openEndingsModal() {
  const unlocked = JSON.parse(localStorage.getItem('webgl_vn_endings') || '[]');
  mkModal(`🏆 엔딩 도감 (${unlocked.length} / ${Object.keys(ENDINGS).length})`);
  Object.entries(ENDINGS).forEach(([id, info], idx) => {
    const isOk = unlocked.includes(id);
    const col = idx % 2, row = Math.floor(idx / 2);
    const x = 255 + col * 390, y = 185 + row * 115;
    const card = new PIXI.Graphics(); card.lineStyle(1.5, isOk ? 0xffcf56 : 0x3b4163);
    card.beginFill(isOk ? 0x222640 : 0x181b2c); card.drawRoundedRect(x, y, 370, 96, 12);
    const r = new PIXI.Text(info.route, { fontFamily: FONT_MAIN, fontSize: 13, fill: isOk ? 0xff5e7e : 0x677096, fontWeight: 'bold' });
    r.x = x + 20; r.y = y + 18;
    const t = new PIXI.Text(isOk ? info.title : '??? (아직 미달성)', { fontFamily: FONT_SERIF, fontSize: 18, fill: isOk ? 0xffffff : 0x555d80, fontWeight: 'bold' });
    t.x = x + 20; t.y = y + 48;
    modalLayer.addChild(card, r, t);
  });
}

function clearChoiceTimer() {
  state.choiceTimeoutMax = 0; state.choiceTimeLeft = 0; state.onTimeoutNode = null;
  timerBarC.visible = false;
}

function startTyping(txt) {
  state.fullText = txt; state.charIdx = 0; state.isTyping = true; state.autoTimer = 0;
  dlgTxt.text = ''; nextInd.visible = false;
}

function renderNode(id) {
  const n = STORY[id]; state.nodeId = id;
  choiceC.removeChildren(); clearChoiceTimer();
  if (n.autoBranch) return renderNode(n.autoBranch(state.stats));
  if (n.ch) showChapterBanner(n.ch);
  if (n.mood) {
    document.body.dataset.mood = (n.mood === 'crisis') ? 'tense' : n.mood;
    sfx.setBGM(n.mood);
  }
  if (n.bg && state.currentBg !== n.bg) { state.currentBg = n.bg; bgSprite.texture = BG_TEXTURES[n.bg]; }
  if (n.gain && !state.inventory.includes(n.gain)) {
    state.inventory.push(n.gain); sfx.play('item'); toast(`아이템 획득: ${ITEMS[n.gain].name} (🎒 가방에서 사용!)`);
  }

  renderCharacter(n.ch_id || null, n.expr || 'neutral');
  if (n.fx) spawnFX(n.fx);
  if (n.sfx) sfx.play(n.sfx);

  nameBg.clear();
  if (n.sp && n.sp !== 'narrator') {
    const ci = CHARS[n.sp];
    nameTxt.text = ci.title ? `${ci.name} · ${ci.title}` : ci.name;
    nameBg.lineStyle(2, ci.color); nameBg.beginFill(0x16192d, 0.96);
    nameBg.drawRoundedRect(80, -4, nameTxt.width + 44, 36, 10);
    nameTxt.visible = true;
  } else nameTxt.visible = false;

  const entry = n.sp && n.sp !== 'narrator' ? `${CHARS[n.sp].name}: ${n.text}` : n.text;
  state.history.push(entry.replace(/\n/g, ' '));
  startTyping(n.text);

  if (n.isEnding) {
    state.autoMode = false; bAuto.txt.text = '▶ AUTO';
    const unlocked = JSON.parse(localStorage.getItem('webgl_vn_endings') || '[]');
    if (!unlocked.includes(id)) {
      unlocked.push(id); localStorage.setItem('webgl_vn_endings', JSON.stringify(unlocked));
      toast(`🏆 새 엔딩 도감 등록! (${unlocked.length}/6)`);
    }
    const r = mkBtn(240, 48, '🔄 처음부터 다시하기', 0x3b2434, 0xff5e7e, 16, () => {
      state.stats = { bold: 10, sincere: 10, wit: 10 };
      state.inventory = ['canned_coffee']; state.history = [];
      updateHUD(); renderNode('p1');
    });
    r.btn.x = WIDTH / 2 - 120; r.btn.y = 430; choiceC.addChild(r.btn);
  }
}

function showChoices(node) {
  state.autoMode = false; bAuto.txt.text = '▶ AUTO';
  choiceC.removeChildren();
  node.choices.forEach((c, idx) => {
    const b = mkBtn(780, 50, c.text, node.timeout ? 0x2b1622 : 0x181c32, node.timeout ? 0xff5e7e : 0x7b88c9, 15, () => {
      clearChoiceTimer();
      if (c.eff) {
        Object.entries(c.eff).forEach(([k, v]) => state.stats[k] += v);
        updateHUD(); spawnStatPopup(c.eff); sfx.play(c.sfx || 'statUp'); state.shake = 7;
      }
      if (c.fx) spawnFX(c.fx);
      renderNode(c.next);
    });
    b.btn.x = WIDTH / 2 - 390; b.btn.y = 215 + idx * 64;
    choiceC.addChild(b.btn);
  });

  if (node.timeout) {
    state.choiceTimeoutMax = node.timeout * 60;
    state.choiceTimeLeft = state.choiceTimeoutMax;
    state.onTimeoutNode = node.onTimeout;
    state.hbTick = 0;
    timerBarC.visible = true;
    sfx.play('heartbeat');
  }
}

function advanceDialog() {
  if (!state.started || state.modalOpen) return;
  const n = STORY[state.nodeId];
  if (state.isTyping) {
    state.isTyping = false; dlgTxt.text = state.fullText;
    if (n.choices) showChoices(n); else if (!n.isEnding) nextInd.visible = true;
    return;
  }
  if (n.choices || n.isEnding) return;
  if (n.next) { sfx.play('click'); renderNode(n.next); }
}

function tryLoadImage(paths) {
  return new Promise((resolve) => {
    let idx = 0;
    const next = () => {
      if (idx >= paths.length) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(PIXI.Texture.from(img));
      img.onerror = () => { idx++; next(); };
      img.src = paths[idx];
    };
    next();
  });
}

async function boot() {
  await document.fonts.ready;
  buildBackgroundTextures();
  buildFXTextures();

  app = new PIXI.Application({
    width: WIDTH, height: HEIGHT, backgroundColor: 0x0b0c14,
    antialias: true, resolution: window.devicePixelRatio || 1, autoDensity: true, forceCanvas: false
  });
  document.getElementById('canvas-host').appendChild(app.view);

  const resize = () => {
    const s = Math.min((window.innerWidth - 20) / WIDTH, (window.innerHeight - 54) / HEIGHT);
    app.view.style.width = `${WIDTH * s}px`; app.view.style.height = `${HEIGHT * s}px`;
  };
  window.addEventListener('resize', resize); resize();

  bgLayer = new PIXI.Container(); ambientLayer = new PIXI.Container();
  charLayer = new PIXI.Container(); fxLayer = new PIXI.Container();
  uiLayer = new PIXI.Container(); modalLayer = new PIXI.Container();
  app.stage.addChild(bgLayer, ambientLayer, charLayer, fxLayer, uiLayer, modalLayer);

  bgSprite = new PIXI.Sprite(BG_TEXTURES.backyard_sunset);
  bgLayer.addChild(bgSprite);

  darkVignette = new PIXI.Graphics();
  darkVignette.beginFill(0x050510, 0.45); darkVignette.drawRect(0, 0, WIDTH, HEIGHT); darkVignette.alpha = 0;
  flashOverlay = new PIXI.Graphics();
  flashOverlay.beginFill(0xff2e55, 0.6); flashOverlay.drawRect(0, 0, WIDTH, HEIGHT); flashOverlay.alpha = 0;
  fxLayer.addChild(darkVignette, flashOverlay);

  for (let i = 0; i < 36; i++) {
    const g = new PIXI.Graphics(); g.beginFill(0xffffff, 0.35); g.drawCircle(0, 0, 2.3);
    g.x = Math.random() * WIDTH; g.y = Math.random() * HEIGHT;
    g.vx = -0.3 + Math.random() * 0.6; g.vy = 0.4 + Math.random() * 0.8;
    ambientLayer.addChild(g); ambParticles.push(g);
  }

  charContainer = new PIXI.Container();
  charContainer.x = WIDTH / 2; charContainer.y = HEIGHT + 145;
  charLayer.addChild(charContainer);
  baseCharSprite = new PIXI.Sprite(); baseCharSprite.anchor.set(0.5, 1);
  exprCharSprite = new PIXI.Sprite(); exprCharSprite.anchor.set(0.5, 1);
  fallbackCharG = new PIXI.Graphics();
  charContainer.addChild(fallbackCharG, baseCharSprite, exprCharSprite);

  // 좌측 상단 HUD
  const hudBox = new PIXI.Graphics();
  hudBox.beginFill(0x10121d, 0.86); hudBox.lineStyle(1.8, 0x4b527e);
  hudBox.drawRoundedRect(20, 20, 290, 146, 12); uiLayer.addChild(hudBox);
  chapTxt = new PIXI.Text('1장 · 구관 뒤편의 경고', { fontFamily: FONT_MAIN, fontSize: 12, fill: 0x9aa5ce, fontWeight: 'bold' });
  chapTxt.x = 34; chapTxt.y = 28; uiLayer.addChild(chapTxt);

  [
    { k: 'bold', l: '대담함 (다가감)', c: 0xff5e7e, y: 50 },
    { k: 'sincere', l: '진심 (신뢰)', c: 0x62d2ff, y: 86 },
    { k: 'wit', l: '눈치 (긴장감)', c: 0xffcf56, y: 122 }
  ].forEach((m) => {
    const lt = new PIXI.Text(m.l, { fontFamily: FONT_MAIN, fontSize: 13, fill: 0xe6ebff, fontWeight: 'bold' });
    lt.x = 34; lt.y = m.y;
    const vt = new PIXI.Text('10', { fontFamily: FONT_MAIN, fontSize: 13, fill: m.c, fontWeight: 'bold' });
    vt.x = 274; vt.y = m.y;
    const bb = new PIXI.Graphics(); bb.beginFill(0x272c44); bb.drawRoundedRect(34, m.y + 18, 256, 7, 4);
    const bf = new PIXI.Graphics();
    uiLayer.addChild(lt, vt, bb, bf);
    statBars[m.k] = { vt, bf, c: m.c, y: m.y + 18 };
  });

  // 우측 상단 컨트롤 바
  const sysC = new PIXI.Container(); sysC.x = WIDTH - 595; sysC.y = 20; uiLayer.addChild(sysC);
  const bInv = mkBtn(100, 38, '🎒 가방', 0x2a2d43, 0xffcf56, 14, openInvModal);
  bAuto = mkBtn(90, 38, '▶ AUTO', 0x22263a, 0x6c759d, 13, () => {
    state.autoMode = !state.autoMode; bAuto.txt.text = state.autoMode ? '⏸ AUTO' : '▶ AUTO';
    toast(state.autoMode ? '자동 진행 켜짐' : '자동 진행 꺼짐');
  }); bAuto.btn.x = 110;
  const bLog = mkBtn(80, 38, '📜 기록', 0x22263a, 0x6c759d, 14, openLogModal); bLog.btn.x = 210;
  const bSav = mkBtn(80, 38, '💾 저장', 0x22263a, 0x6c759d, 14, () => {
    localStorage.setItem('webgl_vn_v5', JSON.stringify({ nodeId: state.nodeId, stats: state.stats, inventory: state.inventory, history: state.history }));
    toast('현재 진행이 저장되었습니다.');
  }); bSav.btn.x = 300;
  const bLod = mkBtn(80, 38, '📂 로드', 0x22263a, 0x6c759d, 14, () => {
    const raw = localStorage.getItem('webgl_vn_v5');
    if (!raw) return toast('저장된 데이터가 없습니다.');
    const s = JSON.parse(raw); state.nodeId = s.nodeId; state.stats = s.stats; state.inventory = s.inventory; state.history = s.history || [];
    updateHUD(); renderNode(state.nodeId); toast('세이브 데이터를 불러왔습니다.');
  }); bLod.btn.x = 390;
  bMut = mkBtn(85, 38, '🔊 BGM', 0x22263a, 0x6c759d, 13, () => {
    sfx.muted = !sfx.muted; bMut.txt.text = sfx.muted ? '🔇 OFF' : '🔊 BGM';
  }); bMut.btn.x = 480;
  sysC.addChild(bInv.btn, bAuto.btn, bLog.btn, bSav.btn, bLod.btn, bMut.btn);

  // 제한시간 게이지 바
  timerBarC = new PIXI.Container(); timerBarC.x = WIDTH / 2 - 390; timerBarC.y = 172; timerBarC.visible = false;
  const tbBg = new PIXI.Graphics(); tbBg.beginFill(0x1a0d14, 0.9); tbBg.lineStyle(1.5, 0xff4757); tbBg.drawRoundedRect(0, 0, 780, 26, 13);
  timerBarFill = new PIXI.Graphics();
  timerTxt = new PIXI.Text('⏱️ 빠른 판단 필요!', { fontFamily: FONT_MAIN, fontSize: 13, fill: 0xffffff, fontWeight: 'bold' });
  timerTxt.anchor.set(0.5); timerTxt.x = 390; timerTxt.y = 13;
  timerBarC.addChild(tbBg, timerBarFill, timerTxt);
  uiLayer.addChild(timerBarC);

  // 대화창
  const dlgC = new PIXI.Container(); dlgC.y = HEIGHT - 205; uiLayer.addChild(dlgC);
  const dlgBox = new PIXI.Graphics();
  dlgBox.lineStyle(2, 0x7b88c9, 0.9); dlgBox.beginFill(0x0f1221, 0.92);
  dlgBox.drawRoundedRect(60, 20, WIDTH - 120, 165, 16); dlgC.addChild(dlgBox);
  nameBg = new PIXI.Graphics(); dlgC.addChild(nameBg);
  nameTxt = new PIXI.Text('', { fontFamily: FONT_MAIN, fontSize: 19, fill: 0xffffff, fontWeight: 'bold' });
  nameTxt.x = 100; nameTxt.y = 4; dlgC.addChild(nameTxt);
  dlgTxt = new PIXI.Text('', { fontFamily: FONT_MAIN, fontSize: 21, fill: 0xf2f5ff, lineHeight: 33, wordWrap: true, wordWrapWidth: WIDTH - 200, breakWords: true });
  dlgTxt.x = 100; dlgTxt.y = 50; dlgC.addChild(dlgTxt);
  nextInd = new PIXI.Text('▼ 클릭하여 계속', { fontFamily: FONT_MAIN, fontSize: 13, fill: 0x9aa5ce });
  nextInd.x = WIDTH - 205; nextInd.y = 155; dlgC.addChild(nextInd);

  choiceC = new PIXI.Container(); uiLayer.addChild(choiceC);

  // 토스트 & 챕터 컷인
  toastC = new PIXI.Container(); toastC.x = WIDTH / 2; toastC.y = 88; toastC.alpha = 0; fxLayer.addChild(toastC);
  toastBg = new PIXI.Graphics();
  toastTxt = new PIXI.Text('', { fontFamily: FONT_MAIN, fontSize: 15, fill: 0xffffff, fontWeight: 'bold' });
  toastTxt.anchor.set(0.5); toastC.addChild(toastBg, toastTxt);

  chapterCard = new PIXI.Container(); chapterCard.alpha = 0; fxLayer.addChild(chapterCard);
  const ccBg = new PIXI.Graphics(); ccBg.beginFill(0x080912, 0.85); ccBg.drawRect(0, HEIGHT / 2 - 55, WIDTH, 110);
  chapterCardTxt = new PIXI.Text('', { fontFamily: FONT_SERIF, fontSize: 32, fill: 0xffcf56, fontWeight: 'bold' });
  chapterCardTxt.anchor.set(0.5); chapterCardTxt.x = WIDTH / 2; chapterCardTxt.y = HEIGHT / 2;
  chapterCard.addChild(ccBg, chapterCardTxt);

  app.stage.eventMode = 'static'; app.stage.hitArea = new PIXI.Rectangle(0, 0, WIDTH, HEIGHT);
  app.stage.on('pointerdown', advanceDialog);
  window.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advanceDialog(); } });
  document.getElementById('fullscreen-btn').addEventListener('click', () => {
    const el = document.getElementById('game-wrapper');
    if (!document.fullscreenElement) el.requestFullscreen?.(); else document.exitFullscreen?.();
  });

  // 타이틀 화면 (uiLayer에 배치하여 엔딩 도감 모달과 충돌 방지)
  const titleOverlay = new PIXI.Container();
  const ovBg = new PIXI.Graphics(); ovBg.beginFill(0x080912, 0.84); ovBg.drawRect(0, 0, WIDTH, HEIGHT);
  ovBg.eventMode = 'static';
  const t1 = new PIXI.Text('방과 후 구관 뒤편에서', { fontFamily: FONT_SERIF, fontSize: 50, fill: 0xffffff, fontWeight: 'bold' });
  t1.anchor.set(0.5); t1.x = WIDTH / 2; t1.y = 215;
  const t2 = new PIXI.Text('WebGL Suspense & Romance Simulator', { fontFamily: FONT_MAIN, fontSize: 17, fill: 0xff5e7e, fontWeight: 'bold' });
  t2.anchor.set(0.5); t2.x = WIDTH / 2; t2.y = 278;
  const stTxt = new PIXI.Text('스프라이트 불러오는 중...', { fontFamily: FONT_MAIN, fontSize: 15, fill: 0x9aa5ce });
  stTxt.anchor.set(0.5); stTxt.x = WIDTH / 2; stTxt.y = 338;
  titleOverlay.addChild(ovBg, t1, t2, stTxt);
  uiLayer.addChild(titleOverlay);

  charTextures.seoyeon = await tryLoadImage(['sprites/seoyeon.png', 'seoyeon.png', 'input_file_0.png']);
  charTextures.yuri = await tryLoadImage(['sprites/yuri.png', 'yuri.png', 'input_file_1.png']);
  stTxt.text = (charTextures.seoyeon && charTextures.yuri)
    ? '준비 완료 · 제한시간 선택지와 숨겨진 진실이 기다립니다'
    : '⚠ sprites/seoyeon.png, yuri.png 경로를 확인해 주세요';

  const startBtn = mkBtn(260, 54, '▶ 게임 시작하기', 0x3b2434, 0xff5e7e, 18, () => {
    sfx.init(); sfx.play('branch');
    uiLayer.removeChild(titleOverlay);
    state.started = true; updateHUD(); renderNode('p1');
  });
  startBtn.btn.x = WIDTH / 2 - 275; startBtn.btn.y = 405;
  const endBtn = mkBtn(260, 54, '🏆 엔딩 도감 보기', 0x1e2238, 0xffcf56, 17, openEndingsModal);
  endBtn.btn.x = WIDTH / 2 + 15; endBtn.btn.y = 405;
  titleOverlay.addChild(startBtn.btn, endBtn.btn);

  app.ticker.add((delta) => {
    const isRain = state.currentBg === 'rooftop_rain' || state.currentBg === 'night_alley';
    ambParticles.forEach((p) => {
      p.x += (isRain ? -2.4 : p.vx) * delta; p.y += (isRain ? 9.5 : p.vy) * delta;
      if (p.y > HEIGHT) { p.y = -10; p.x = Math.random() * WIDTH; }
      if (p.x < 0) p.x = WIDTH;
    });
    if (flashOverlay.alpha > 0) flashOverlay.alpha = Math.max(0, flashOverlay.alpha - 0.03 * delta);
    if (!state.started) return;

    if (state.choiceTimeoutMax > 0 && !state.modalOpen) {
      state.choiceTimeLeft -= delta;
      state.hbTick += delta;
      if (state.hbTick > 42) { state.hbTick = 0; sfx.play('heartbeat'); }
      const ratio = Math.max(0, state.choiceTimeLeft / state.choiceTimeoutMax);
      timerBarFill.clear(); timerBarFill.beginFill(0xff385c); timerBarFill.drawRoundedRect(2, 2, 776 * ratio, 22, 11);
      timerTxt.text = `⏱️ 남은 시간: ${(state.choiceTimeLeft / 60).toFixed(1)}초`;
      if (state.choiceTimeLeft <= 0) {
        const toNode = state.onTimeoutNode;
        clearChoiceTimer();
        sfx.play('alert'); state.shake = 14;
        renderNode(toNode);
        return;
      }
    }

    if (state.isTyping) {
      state.typeTick += delta;
      if (state.typeTick >= 1.55) {
        state.typeTick = 0; state.charIdx++;
        dlgTxt.text = state.fullText.slice(0, state.charIdx);
        if (state.charIdx % 3 === 0) sfx.play('type');
        if (state.charIdx >= state.fullText.length) {
          state.isTyping = false;
          const n = STORY[state.nodeId];
          if (n.choices) showChoices(n); else if (!n.isEnding) nextInd.visible = true;
        }
      }
    } else if (state.autoMode && !state.modalOpen) {
      const n = STORY[state.nodeId];
      if (!n.choices && !n.isEnding && n.next) {
        state.autoTimer += delta;
        if (state.autoTimer > 95) { state.autoTimer = 0; renderNode(n.next); }
      }
    }

    bounceTime += delta * 0.048;
    charContainer.y = (HEIGHT + 145) + Math.sin(bounceTime) * 3.8;
    charContainer.rotation = Math.sin(bounceTime * 0.5) * 0.007;
    if (charContainer.alpha < 1) charContainer.alpha = Math.min(1, charContainer.alpha + 0.08 * delta);
    if (charContainer.scale.x < targetScale) charContainer.scale.set(Math.min(targetScale, charContainer.scale.x + 0.007 * delta));
    nextInd.y = 155 + Math.sin(bounceTime * 2) * 3;

    for (let i = activeFX.length - 1; i >= 0; i--) {
      const f = activeFX[i]; f.life += delta;
      if (f.life < 0) { f.sp.visible = false; continue; }
      f.sp.visible = true; const p = f.life / f.max;
      if (f.type === 'flare') {
        f.sp.rotation += 0.06 * delta; f.sp.scale.set(Math.sin(p * Math.PI) * 1.1); f.sp.alpha = Math.sin(p * Math.PI);
      } else {
        f.sp.x += f.vx * delta; f.sp.y += f.vy * delta; f.sp.alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
      }
      if (f.life >= f.max) { fxLayer.removeChild(f.sp); activeFX.splice(i, 1); }
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i]; ft.life += delta; ft.t.y -= 0.7 * delta;
      ft.t.alpha = ft.life < 35 ? 1 : 1 - (ft.life - 35) / 30;
      if (ft.life >= ft.max) { fxLayer.removeChild(ft.t); floatTexts.splice(i, 1); }
    }

    if (state.toastTimer > 0) { state.toastTimer -= delta; if (state.toastTimer < 30) toastC.alpha = state.toastTimer / 30; }
    if (state.chapTimer > 0) { state.chapTimer -= delta; if (state.chapTimer < 25) chapterCard.alpha = state.chapTimer / 25; }
    if (state.shake > 0) {
      state.shake -= delta; app.stage.x = (Math.random() - 0.5) * 9; app.stage.y = (Math.random() - 0.5) * 9;
    } else { app.stage.x = 0; app.stage.y = 0; }
  });
}

boot();
