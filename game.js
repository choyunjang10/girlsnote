/** ============================================================================
 * 1. Web Audio API 효과음 + 감성 루프 BGM 신디사이저
 * ============================================================================ */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.currentBgm = null;
    this.step = 0;
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, type, dur, vol = 0.08, delay = 0, lpFreq = 4000) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lpFreq, now);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  play(type) {
    if (this.muted) return;
    this.init();
    const map = {
      hover: () => this.tone(620, 'sine', 0.045, 0.028),
      click: () => { this.tone(740, 'triangle', 0.07, 0.09); this.tone(990, 'sine', 0.06, 0.05, 0.03); },
      type: () => this.tone(310 + Math.random() * 140, 'sine', 0.025, 0.018),
      statUp: () => [523, 659, 784].forEach((f, i) => this.tone(f, 'triangle', 0.14, 0.065, i * 0.055)),
      item: () => [660, 880, 1175].forEach((f, i) => this.tone(f, 'sine', 0.16, 0.075, i * 0.05)),
      heart: () => { this.tone(523, 'sine', 0.14, 0.065); this.tone(659, 'sine', 0.24, 0.075, 0.09); },
      alert: () => { this.tone(196, 'sawtooth', 0.18, 0.055, 0, 1200); this.tone(164, 'sawtooth', 0.26, 0.055, 0.11, 1000); },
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
      tense: { tempo: 520, notes: [196.0, 233.1, 293.7, 311.1, 174.6, 220.0, 261.6, 293.7] }
    };
    const track = tracks[mood] || tracks.sunset;
    this.step = 0;

    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const f = track.notes[this.step % track.notes.length];
      this.tone(f, 'sine', 0.85, 0.022, 0, 1400);
      if (this.step % 4 === 0) this.tone(f / 2, 'triangle', 1.4, 0.016, 0, 700);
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
    skin: '#F9E4D5',
    mouth: { x: 418, y: 336, rx: 27, ry: 13 },
    cheeks: [{ x: 355, y: 305 }, { x: 470, y: 295 }],
    eyes: [{ x: 366, y: 267 }, { x: 464, y: 257 }],
    forehead: { x: 415, y: 225 },
    glasses: false
  },
  yuri: {
    skin: '#FAE6D7',
    mouth: { x: 420, y: 337, rx: 26, ry: 12 },
    cheeks: [{ x: 360, y: 312 }, { x: 475, y: 302 }],
    eyes: [{ x: 370, y: 275 }, { x: 468, y: 263 }],
    forehead: { x: 418, y: 225 },
    glasses: true
  }
};

const exprCache = {};
function getExpressionOverlayTexture(charId, expr) {
  const key = `${charId}_${expr}`;
  if (exprCache[key]) return exprCache[key];

  const c = document.createElement('canvas');
  c.width = 832; c.height = 1248;
  const ctx = c.getContext('2d');
  const spec = CHAR_SPEC[charId];
  if (!spec || ['cool', 'smile', 'neutral'].includes(expr)) {
    return (exprCache[key] = PIXI.Texture.from(c));
  }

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
        [-13, -4, 5, 14].forEach(dx => {
          ctx.beginPath(); ctx.moveTo(x + dx - 3, y + 5); ctx.lineTo(x + dx + 3, y - 5); ctx.stroke();
        });
      }
    });
  };

  const drawDarkMood = () => {
    const { x, y } = spec.forehead;
    ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 0.95);
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 75);
    g.addColorStop(0, 'rgba(22, 16, 42, 0.54)'); g.addColorStop(1, 'rgba(22, 16, 42, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 75, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    spec.eyes.forEach(({ x: ex, y: ey }) => {
      const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 16);
      eg.addColorStop(0, 'rgba(18, 14, 34, 0.56)'); eg.addColorStop(1, 'rgba(18, 14, 34, 0)');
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

  const { x: mx, y: my } = spec.mouth;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  if (expr === 'blush') {
    drawBlush(0.64, true); eraseMouth();
    ctx.strokeStyle = '#5f4456'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx - 10, my + 1);
    ctx.quadraticCurveTo(mx - 4, my - 3, mx, my + 1);
    ctx.quadraticCurveTo(mx + 4, my + 4, mx + 10, my); ctx.stroke();
  } else if (expr === 'happy') {
    drawBlush(0.4, false); drawEyeSparkle(); eraseMouth();
    ctx.fillStyle = '#d46a7e'; ctx.strokeStyle = '#563a49'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(mx - 16, my - 3);
    ctx.quadraticCurveTo(mx, my - 1, mx + 16, my - 5);
    ctx.quadraticCurveTo(mx + 12, my + 13, mx, my + 13);
    ctx.quadraticCurveTo(mx - 12, my + 13, mx - 16, my - 3);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(mx - 13, my - 2);
    ctx.quadraticCurveTo(mx, my, mx + 13, my - 4);
    ctx.lineTo(mx + 11, my + 2); ctx.quadraticCurveTo(mx, my + 3, mx - 11, my + 2);
    ctx.closePath(); ctx.fill();
  } else if (expr === 'smirk') {
    eraseMouth();
    ctx.strokeStyle = '#553a4a'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(mx - 13, my + 2); ctx.quadraticCurveTo(mx + 3, my + 4, mx + 17, my - 5); ctx.stroke();
    if (spec.glasses) {
      spec.eyes.forEach(({ x: ex, y: ey }) => {
        ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey + 1, 33, 26, -0.08, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.beginPath(); ctx.moveTo(ex - 25, ey + 30); ctx.lineTo(ex - 8, ey - 28);
        ctx.lineTo(ex + 8, ey - 28); ctx.lineTo(ex - 9, ey + 30); ctx.closePath(); ctx.fill();
        ctx.restore();
      });
    } else drawEyeSparkle();
  } else if (expr === 'serious') {
    drawDarkMood(); eraseMouth();
    ctx.strokeStyle = '#553c4c'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(mx - 13, my + 2); ctx.lineTo(mx + 13, my); ctx.stroke();
  } else if (expr === 'shock') {
    eraseMouth();
    ctx.fillStyle = '#cf6b7e'; ctx.strokeStyle = '#563a49'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(mx, my + 2, 6.5, 8.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  return (exprCache[key] = PIXI.Texture.from(c));
}

/** ============================================================================
 * 3. 고해상도 프로시저럴 배경 & 이펙트 텍스처 생성
 * ============================================================================ */
const BG_TEXTURES = {};
function buildBackgroundTextures() {
  const mkBg = (fn) => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    fn(c.getContext('2d'), 1280, 720); return PIXI.Texture.from(c);
  };

  BG_TEXTURES.backyard_sunset = mkBg((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    sky.addColorStop(0, '#1e1635'); sky.addColorStop(0.45, '#7e354d');
    sky.addColorStop(0.8, '#dc6d58'); sky.addColorStop(1, '#f7b277');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    // 노을 구름 & 석양 빛망울
    const sun = ctx.createRadialGradient(780, 420, 20, 780, 420, 320);
    sun.addColorStop(0, 'rgba(255, 230, 175, 0.55)'); sun.addColorStop(1, 'rgba(255, 160, 120, 0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);

    // 구관 벽돌 건물 & 창문
    ctx.fillStyle = '#1b1626'; ctx.fillRect(0, 60, 290, h - 60);
    ctx.fillStyle = '#251e33'; ctx.fillRect(280, 80, 20, h - 80);
    for (let y = 120; y < 440; y += 130) {
      ctx.fillStyle = 'rgba(255, 185, 130, 0.25)'; ctx.fillRect(60, y, 160, 85);
    }

    // 자판기 실루엣 & 발광
    ctx.fillStyle = '#222030'; ctx.fillRect(985, 225, 190, 365);
    const glow = ctx.createLinearGradient(1000, 245, 1160, 420);
    glow.addColorStop(0, 'rgba(135, 235, 255, 0.7)'); glow.addColorStop(1, 'rgba(100, 190, 255, 0.25)');
    ctx.fillStyle = glow; ctx.fillRect(1002, 245, 156, 165);
    ctx.fillStyle = '#14111d'; ctx.fillRect(0, 585, w, 135);
  });

  BG_TEXTURES.hallway_day = mkBg((ctx, w, h) => {
    const wall = ctx.createLinearGradient(0, 0, 0, 500);
    wall.addColorStop(0, '#cfd9df'); wall.addColorStop(1, '#e8eef2');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, 500);
    ctx.fillStyle = '#8b7b82'; ctx.fillRect(0, 500, w, 220);

    // 창문 & 대각선 햇빛 줄기
    for (let i = 0; i < 4; i++) {
      const wx = 90 + i * 295;
      ctx.fillStyle = '#f5fbff'; ctx.fillRect(wx, 65, 200, 285);
      ctx.strokeStyle = '#9aa5b1'; ctx.lineWidth = 5; ctx.strokeRect(wx, 65, 200, 285);
      ctx.beginPath(); ctx.moveTo(wx + 100, 65); ctx.lineTo(wx + 100, 350); ctx.stroke();

      const ray = ctx.createLinearGradient(wx, 350, wx + 220, 680);
      ray.addColorStop(0, 'rgba(255, 250, 225, 0.26)'); ray.addColorStop(1, 'rgba(255, 250, 225, 0)');
      ctx.fillStyle = ray;
      ctx.beginPath(); ctx.moveTo(wx, 350); ctx.lineTo(wx + 200, 350);
      ctx.lineTo(wx + 310, 720); ctx.lineTo(wx + 90, 720); ctx.closePath(); ctx.fill();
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
    sky.addColorStop(0, '#161224'); sky.addColorStop(0.42, '#5e3c6b');
    sky.addColorStop(0.78, '#c95c73'); sky.addColorStop(1, '#f49d7a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1f1829'; ctx.fillRect(0, 515, w, 205);
    ctx.strokeStyle = '#171120'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 460); ctx.lineTo(w, 460);
    for (let x = 0; x < w; x += 110) { ctx.moveTo(x, 370); ctx.lineTo(x, 515); }
    ctx.stroke();
  });

  BG_TEXTURES.student_council = mkBg((ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#181a2c'); bg.addColorStop(1, '#262842');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // 블라인드 창문 & 노을빛
    ctx.fillStyle = 'rgba(255, 196, 120, 0.22)'; ctx.fillRect(95, 75, 480, 320);
    ctx.fillStyle = '#1c1e33';
    for (let y = 85; y < 395; y += 22) ctx.fillRect(95, y, 480, 8);
    ctx.strokeStyle = '#3a3f63'; ctx.lineWidth = 6; ctx.strokeRect(95, 75, 480, 320);

    // 책장 실루엣
    ctx.fillStyle = '#141526'; ctx.fillRect(830, 110, 370, 490);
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
    ctx.beginPath(); ctx.moveTo(32, 52);
    ctx.bezierCurveTo(10, 38, 8, 16, 22, 14); ctx.bezierCurveTo(28, 13, 32, 19, 32, 22);
    ctx.bezierCurveTo(32, 19, 36, 13, 42, 14); ctx.bezierCurveTo(56, 16, 54, 38, 32, 52); ctx.fill();
  });
  FX_TEXTURES.sparkle = mk(64, 64, (ctx) => {
    ctx.fillStyle = '#ffe57f'; ctx.shadowColor = '#fff59d'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(32, 4); ctx.quadraticCurveTo(34, 30, 60, 32);
    ctx.quadraticCurveTo(34, 34, 32, 60); ctx.quadraticCurveTo(30, 34, 4, 32);
    ctx.quadraticCurveTo(30, 30, 32, 4); ctx.fill();
  });
  FX_TEXTURES.sweat = mk(48, 64, (ctx) => {
    const g = ctx.createLinearGradient(24, 6, 24, 58);
    g.addColorStop(0, '#e0f7ff'); g.addColorStop(1, '#4fc3f7');
    ctx.fillStyle = g; ctx.strokeStyle = '#0288d1'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(24, 6);
    ctx.bezierCurveTo(40, 28, 42, 54, 24, 56); ctx.bezierCurveTo(6, 54, 8, 28, 24, 6);
    ctx.fill(); ctx.stroke();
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
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(64, 4); ctx.lineTo(68, 60); ctx.lineTo(124, 64);
    ctx.lineTo(68, 68); ctx.lineTo(64, 124); ctx.lineTo(60, 68); ctx.lineTo(4, 64); ctx.lineTo(60, 60); ctx.closePath(); ctx.fill();
  });
}

/** ============================================================================
 * 4. 아이템, 엔딩 목록, 멀티 루트 스토리 데이터
 * ============================================================================ */
const ENDINGS = {
  end_seo_true: { title: '노을 아래 맞잡은 손', route: '강서연 True' },
  end_seo_partner: { title: '위험하고 유쾌한 공범자', route: '강서연 Special' },
  end_seo_normal: { title: '구관 뒤편의 비밀 친구', route: '강서연 Normal' },
  end_yuri_true: { title: '가면 아래의 공범자', route: '한유리 Hidden True' },
  end_yuri_sweet: { title: '부회장의 온전한 휴식', route: '한유리 Sweet' },
  end_yuri_bad: { title: '체스판 위의 말', route: '한유리 Bad' }
};

const ITEMS = {
  canned_coffee: {
    name: '따뜻한 캔커피',
    desc: '자판기에서 뽑은 블랙커피. 긴장을 풀고 대화를 트기에 좋다.',
    reactions: {
      seoyeon: { expr: 'happy', fx: 'heart', stats: { bold: 12, sincere: 8 }, text: '"어, 내 거랑 똑같은 블랙이네? 너도 단 거 별로 안 좋아하나 보지?" 서연이 자기 캔과 내 캔을 가볍게 부딪쳤다.' },
      yuri: { expr: 'blush', fx: 'sweat', stats: { sincere: 12, wit: 5 }, text: '"어머... 블랙커피니? 실은 밤샘 공부할 때만 마시느라 좀 쓰지만, 네가 준 거니 마셔볼게."' },
      none: { expr: null, fx: 'sparkle', stats: { bold: 8 }, text: '혼자 따뜻한 캔커피를 한 모금 마시며 마음을 다잡았다.' }
    }
  },
  earphone_adapter: {
    name: '듀얼 이어폰 분배기',
    desc: '유선 이어폰 두 개를 꽂을 수 있는 젠더. 음악을 같이 들을 수 있다.',
    reactions: {
      seoyeon: { expr: 'blush', fx: 'note', stats: { sincere: 18, bold: 10 }, text: '"잠깐, 이런 걸 왜 갖고 다니는데...? 칫, 알았으니까 이리 와. 내 플레이리스트 함부로 웃지 마라."' },
      yuri: { expr: 'shock', fx: 'sweat', stats: { wit: 12 }, text: '"듀얼 젠더...? 요즘도 이걸 쓰는 사람이 있구나. 혹시 서연이랑 같이 쓰려고 챙긴 거니?"' },
      none: { expr: null, fx: 'note', stats: { sincere: 8 }, text: '가방 속 분배기를 만지작거리며 서연이 듣던 기타 리프를 떠올렸다.' }
    }
  },
  cat_treat: {
    name: '고양이 간식 츄르',
    desc: '편의점 앞에서 산 참치맛 스틱 간식. 길고양이의 마음을 단번에 얻는다.',
    reactions: {
      seoyeon: { expr: 'happy', fx: 'heart', stats: { sincere: 15, wit: 8 }, text: '"야, 미친! 너 센스 뭐야?! 깜지야 이리 와, 이 오빠가 맛있는 거 사 왔대!" 서연의 눈이 반짝였다.' },
      yuri: { expr: 'smirk', fx: 'sparkle', stats: { wit: 15 }, text: '"후훗, 길고양이 간식? 강서연을 공략할 땐 꽤 유용한 무기겠네. 치밀한 면이 있구나."' },
      none: { expr: null, fx: 'sparkle', stats: { sincere: 8 }, text: '주머니 속 간식을 확인했다. 구관 뒤편 삼색이가 좋아할 것 같다.' }
    }
  },
  student_memo: {
    name: '학생회 징계 초안 사본',
    desc: '서연이 누명을 쓰게 된 경위가 은근히 드러나 있는 내부 메모.',
    reactions: {
      seoyeon: { expr: 'serious', fx: 'sparkle', stats: { wit: 18, sincere: 10 }, text: '"...이걸 네가 어떻게 구했어? 한유리 그 녀석, 결국 이런 식으로도 수작을 부렸던 거구나."' },
      yuri: { expr: 'shock', fx: 'sweat', stats: { bold: 15, wit: 15 }, text: '"잠깐, 그 서류를 네가 어떻게...! ...하, 역시 널 얕볼 게 아니었어. 똑똑하네."' },
      none: { expr: null, fx: 'sparkle', stats: { wit: 10 }, text: '메모의 날짜와 서명란을 다시 한번 꼼꼼히 눈에 익혔다.' }
    }
  }
};

const CHARS = {
  seoyeon: { name: '강서연', title: '2학년 · 구관의 고독한 일진', color: 0xff5e7e },
  yuri: { name: '한유리', title: '2학년 · 학생회 부회장', color: 0x62d2ff },
  narrator: { name: '', title: '', color: 0xcccccc }
};

const STORY = {
  p1: { ch: '1장 · 구관 뒤편의 소음', bg: 'backyard_sunset', mood: 'sunset', sp: 'narrator', text: '오후 4시 40분. 석양이 번지는 구관 뒤편 자판기 앞.\n전교에서 가장 피해야 할 1순위라는 "강서연"이 낡은 벽에 기댄 채 한 손에 캔커피를 들고 있었다.', next: 'p2' },
  p2: { bg: 'backyard_sunset', sp: 'narrator', text: '그녀의 발치에는 작은 삼색 길고양이 한 마리가 웅크려 있었다.\n서연은 자판기에서 막 뽑은 캔을 보며 작게 혀를 찼다.', next: 'p3' },
  p3: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'cool', sp: 'seoyeon', text: '"...야, 꼬맹이. 너 우유 마시면 배탈 난다고 누가 그러던데. 아저씨가 오늘은 참치가 없네."', next: 'p4' },
  p4: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'smirk', fx: 'flare', sp: 'seoyeon', text: '"...거기 자판기 기둥 뒤에 숨은 1반 녀석. 10분째 숨소리 다 들리거든? 나한테 볼일 있어, 아니면 내가 무서워?"', next: 'c1' },
  c1: {
    bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'smirk', sp: 'seoyeon',
    text: '서연이 주머니에서 왼손을 빼지 않은 채 턱을 살짝 치켜들고 나를 내려다봤다.',
    choices: [
      { text: '"목에 건 이어폰, 그거 90년대 인디밴드 곡 흘러나오는 거 맞지?" (대담함 +15)', eff: { bold: 15, wit: 5 }, fx: 'note', next: 'c1_a' },
      { text: '"고양이한테 우유 안 주는 거 보고 생각보다 다정해서 멈칫했어." (진심 +15)', eff: { sincere: 15 }, fx: 'heart', next: 'c1_b' },
      { text: '"자판기 밑에 500원 굴러간 거 주울 타이밍 재고 있었는데." (눈치 +15)', eff: { wit: 15, bold: 5 }, fx: 'sparkle', next: 'c1_c' }
    ]
  },
  c1_a: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'happy', fx: 'note', sp: 'seoyeon', text: '"하? 너 귀가 밝은 거냐, 취향이 특이한 거냐? 보통 이 학교 애들은 제목도 모를 텐데. 합격, 이리 와 봐."', gain: 'earphone_adapter', next: 'p5' },
  c1_b: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sp: 'seoyeon', text: '"...뭐래. 그런 말 아무렇지 않게 툭 던지지 마. 기분 이상하게 간지럽잖아. 젠장, 내일 참치캔이나 사 와야지."', gain: 'cat_treat', next: 'p5' },
  c1_c: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'happy', fx: 'sparkle', sp: 'seoyeon', text: '"푸핫! 너 나 안 무섭냐? 좋아, 어차피 내 발 밑에 있으니까 주워서 가위바위보 이긴 놈이 커피 사 먹자."', gain: 'cat_treat', next: 'p5' },
  p5: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'cool', sp: 'seoyeon', text: '"근데 너, 생각보다 맷집이 좋네. 내일 점심시간에도 여기로 와. 깜지 밥 주는 거 좀 도와주든가."', next: 'p6' },
  p6: { bg: 'backyard_sunset', ch_id: 'seoyeon', expr: 'smirk', sp: 'seoyeon', text: '"도망치면 교실까지 찾아가서 이어폰으로 귓구멍 막아버릴 줄 알아. 간다."', next: 'd2_1' },

  d2_1: { ch: '2장 · 모범생의 그림자', bg: 'hallway_day', mood: 'day', sp: 'narrator', text: '다음 날 점심시간. 창밖으로 가느다란 빗줄기가 내리기 시작했다.\n구관으로 넘어가려는 복도 끝에서, 학생회 서류를 안고 있던 한유리가 내 앞을 조용히 가로막았다.', next: 'd2_2' },
  d2_2: { bg: 'hallway_day', ch_id: 'yuri', expr: 'smile', sp: 'yuri', text: '"잠깐 시간 괜찮니? 1반 맞지? 어제 방과 후 구관 뒤에서 강서연이랑 있는 걸 우연히 봤어."', next: 'd2_3' },
  d2_3: { bg: 'hallway_day', ch_id: 'yuri', expr: 'serious', fx: 'sweat', sp: 'yuri', text: '"혹시 협박이라도 당하고 있는 거라면 솔직히 말해도 돼. 강서연은 지난달 폭력 사건 때문에 이번 학생회 징계 1순위거든."', next: 'd2_4' },
  d2_4: { bg: 'hallway_day', ch_id: 'yuri', expr: 'smirk', fx: 'flare', sfx: 'glint', sp: 'yuri', text: '"네가 그 애가 교칙 어기는 증거만 조금 적어주면... 수행평가 가산점도 챙겨주고, 무엇보다 내가 직접 널 보호해 줄게."', gain: 'student_memo', next: 'c2' },
  c2: {
    bg: 'hallway_day', ch_id: 'yuri', expr: 'smirk', sp: 'yuri',
    text: '유리가 안경 너머로 나를 빤히 응시하며 서류를 내밀었다.\n가식적인 미소 뒤로 묘한 집착과 계산이 어른거린다. 어떻게 대답할까?',
    choices: [
      { text: '"미안한데, 서연이는 네가 아는 그런 불량학생이 아니야." (강서연 루트 확정)', eff: { sincere: 15, bold: 15 }, sfx: 'click', next: 'seo_3_1' },
      { text: '"조건이 꽤 달콤하네. 학생회실에서 자세히 얘기해 볼까?" (가짜 히로인 루트 전환!)', eff: { wit: 15, bold: 10 }, sfx: 'branch', next: 'yuri_3_1' }
    ]
  },

  seo_3_1: { ch: '3장 · 비 오는 구관과 누명', bg: 'hallway_day', mood: 'rain', ch_id: 'yuri', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'yuri', text: '"...흐응? 의외로 고집이 세네. 좋아, 강서연과 같이 늪에 빠지고 싶다면 말리지 않겠어. 후회해도 난 몰라."', next: 'seo_3_2' },
  seo_3_2: { bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'cool', sp: 'seoyeon', text: '"야, 비 맞고 왜 여기까지 뛰어왔어? 아까 복도에서 한유리랑 얘기하는 거 2층 창문에서 다 봤는데."', next: 'seo_3_3' },
  seo_3_3: { bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'serious', sp: 'seoyeon', text: '"너 미쳤냐? 걘 학생회 권력 다 쥐고 있는 애야. 내 편 들다가 너까지 생기부 망가지면 어쩌려고."', next: 'c_seo3' },
  c_seo3: {
    bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'serious', sp: 'seoyeon',
    text: '서연이 평소와 달리 날카롭게 날 밀어내려 한다. 하지만 주먹 쥔 손이 미세하게 떨리고 있다.',
    choices: [
      { text: '"지난달 사건, 네가 후배 감싸다가 뒤집어쓴 거잖아. 나도 알아." (눈치 +20)', eff: { wit: 20, sincere: 10 }, fx: 'sparkle', next: 'seo_3_4a' },
      { text: '"생기부보다 네가 혼자 오해받는 게 더 싫어서 왔어." (진심 +20)', eff: { sincere: 20, bold: 5 }, fx: 'heart', next: 'seo_3_4b' },
      { text: '"어차피 나도 착한 모범생 체질 아냐. 같이 사고 치면 재밌겠네." (대담함 +20)', eff: { bold: 20, wit: 5 }, fx: 'sparkle', next: 'seo_3_4c' }
    ]
  },
  seo_3_4a: { bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'shock', fx: 'sweat', sp: 'seoyeon', text: '"...너 그걸 어떻게 알았어? 아무한테도 말 안 했는데. ...하, 진짜 너 정체가 뭐냐. 무섭게 왜 이렇게 눈치가 빨라."', next: 'seo_4_1' },
  seo_3_4b: { bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sp: 'seoyeon', text: '"...바보냐. 그런 직구 날리면 내가 뭐라고 받아쳐야 돼. ...고맙다, 진짜로."', next: 'seo_4_1' },
  seo_3_4c: { bg: 'rooftop_rain', ch_id: 'seoyeon', expr: 'happy', fx: 'sparkle', sp: 'seoyeon', text: '"미친 놈... 일진보다 네가 더 독하네. 좋아, 그럼 내 공범 해라. 배신하면 죽는다."', next: 'seo_4_1' },

  seo_4_1: { ch: '4장 · 노을 아래의 결판', bg: 'rooftop_evening', mood: 'sunset', sp: 'narrator', text: '며칠 뒤 방과 후. 유리의 징계 안건이 올라간 교무실 앞에서, 우리가 모아온 목격자 진술과 메모가 상황을 완전히 뒤집었다.\n징계는 철회되었고, 비가 갠 옥상 위엔 눈부신 노을이 쏟아지고 있었다.', next: 'seo_4_2' },
  seo_4_2: { bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sp: 'seoyeon', text: '"어이. 아까 교감 쌤 앞에서 한유리 표정 봤어? 속이 다 시원하네. 근데 넌 이제 나한테서 못 도망간다?"', next: 'c_seo4' },
  c_seo4: {
    bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'blush', sp: 'seoyeon',
    text: '서연이 내 앞으로 한 발짝 바짝 다가와 넥타이를 살짝 잡아당겼다. 붉은 노을빛이 그녀의 얼굴을 물들인다.\n(※ 팁: 최종 선택 전 가방의 남은 아이템을 사용할 수 있습니다!)',
    choices: [
      { text: '"도망갈 생각 없어. 이제부터 네 옆자리는 내 지정석이야." (대담함 +20)', eff: { bold: 20 }, fx: 'heart', next: 'seo_end_check' },
      { text: '"네가 다시 혼자 이어폰만 끼고 있지 않게, 계속 말 걸어줄게." (진심 +20)', eff: { sincere: 20 }, fx: 'heart', next: 'seo_end_check' },
      { text: '"한유리가 또 딴맘 품지 않게 우리가 계속 감시해야지." (눈치 +20)', eff: { wit: 20 }, fx: 'sparkle', next: 'seo_end_check' }
    ]
  },
  seo_end_check: {
    autoBranch: (s) => (s.bold >= 50 && s.sincere >= 45) ? 'end_seo_true' : (s.wit >= 55 ? 'end_seo_partner' : 'end_seo_normal')
  },
  end_seo_true: { bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'blush', fx: 'heart', sfx: 'branch', sp: 'seoyeon', text: '"...야, 내가 먼저 좋아한다고 말하려고 타이밍 재고 있었는데 선수 뺏겼잖아."\n서연이 깍지 낀 내 손을 주머니 속으로 끌어당겼다.\n\n[TRUE ENDING: 노을 아래 맞잡은 손]', isEnding: true },
  end_seo_partner: { bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'smirk', fx: 'sparkle', sfx: 'branch', sp: 'seoyeon', text: '"좋아, 오늘부터 학생회 견제 작전 시작이다. 우리 꽤 죽이 잘 맞지 않냐, 파트너?"\n서연의 장난기 어린 미소와 함께, 학교를 뒤흔드는 두 공범자의 날들이 시작되었다.\n\n[SPECIAL ENDING: 위험하고 유쾌한 공범자]', isEnding: true },
  end_seo_normal: { bg: 'rooftop_evening', ch_id: 'seoyeon', expr: 'happy', fx: 'note', sfx: 'branch', sp: 'seoyeon', text: '"흥, 뭐야 그게. 아무튼 내일도 구관 자판기 앞에서 기다려. 깜지 간식 잊지 말고!"\n이어폰 한쪽씩을 나눠 낀 채, 조금 서툴지만 따뜻한 우리의 방과 후가 이어졌다.\n\n[NORMAL ENDING: 구관 뒤편의 비밀 친구]', isEnding: true },

  yuri_3_1: { ch: '3장 · 학생회실의 가면', bg: 'student_council', mood: 'tense', ch_id: 'yuri', expr: 'smirk', fx: 'flare', sfx: 'glint', sp: 'yuri', text: '"후훗, 역시 말귀가 빠르구나. 학생회실 문은 잠갔어. 자, 이제 내가 왜 강서연을 치워버리려는지 진짜 이유를 알려줄게."', next: 'yuri_3_2' },
  yuri_3_2: { bg: 'student_council', ch_id: 'yuri', expr: 'serious', fx: 'dark', sp: 'yuri', text: '"강서연 그 애... 남 눈치 안 보고 자기 하고 싶은 대로 살잖아. 난 평생 전교 1등, 완벽한 딸 가면 아래서 숨도 못 쉬고 사는데."', next: 'yuri_3_3' },
  yuri_3_3: { bg: 'student_council', ch_id: 'yuri', expr: 'blush', fx: 'sweat', sp: 'yuri', text: '"...근데 강서연 앞에서도 기죽지 않던 네가, 내 거래에 선뜻 응해줬을 때 알았어. 넌 내 이 비틀린 본성도 감당할 수 있을 거라고."', next: 'c_yuri3' },
  c_yuri3: {
    bg: 'student_council', ch_id: 'yuri', expr: 'serious', sp: 'yuri',
    text: '완벽한 모범생의 목소리가 미세하게 갈라졌다. 지금 유리는 단순한 협상가가 아니라 구원을 바라는 공범을 찾고 있다.',
    choices: [
      { text: '"징계 서류 찢어버려. 대신 네 가면을 벗을 수 있는 곳엔 내가 있어 줄게." (진심 +25)', eff: { sincere: 25, bold: 10 }, fx: 'heart', next: 'yuri_3_4a' },
      { text: '"서연이를 질투할 필요 없어. 넌 지금도 충분히 매력적인데, 내가 증명해 줄까?" (대담함 +25)', eff: { bold: 25, wit: 10 }, fx: 'heart', next: 'yuri_3_4b' },
      { text: '"날 시험해보려는 거 다 알아. 어디까지 맞춰주면 네가 솔직해질까?" (눈치 +25)', eff: { wit: 25 }, fx: 'sparkle', next: 'yuri_3_4c' }
    ]
  },
  yuri_3_4a: { bg: 'student_council', ch_id: 'yuri', expr: 'shock', fx: 'heart', sp: 'yuri', text: '"...어? 나한테 이런 말을 해준 건 네가 처음이야. 바보 같지만... 정말 마음이 놓이네."', next: 'yuri_4_1' },
  yuri_3_4b: { bg: 'student_council', ch_id: 'yuri', expr: 'blush', fx: 'heart', sp: 'yuri', text: '"자, 잠깐... 갑자기 그렇게 치고 들어오면 반칙이지! 내가 널 유혹하려던 건데 왜 내가 얼굴이 붉어지냐고...!"', next: 'yuri_4_1' },
  yuri_3_4c: { bg: 'student_council', ch_id: 'yuri', expr: 'smirk', fx: 'flare', sp: 'yuri', text: '"역시 똑똑하구나. 좋아, 내 속내까지 간파한 대가로 오늘부터 내 비밀은 전부 네 거야."', next: 'yuri_4_1' },

  yuri_4_1: { ch: '4장 · 유리 온실의 균열', bg: 'student_council', mood: 'sunset', sp: 'narrator', text: '유리는 결국 강서연의 징계안을 스스로 백지화했다.\n노을이 길게 스며드는 빈 학생회실. 유리가 천천히 내 앞으로 다가와 책상 모서리에 걸터앉았다.', next: 'yuri_4_2' },
  yuri_4_2: { bg: 'student_council', ch_id: 'yuri', expr: 'blush', sp: 'yuri', text: '"이 안경, 사실 시력 나쁘지 않아. 그냥 사람들 시선 가리는 방패였을 뿐이야. ...이제 네가 벗겨줄래?"', next: 'yuri_end_check' },
  yuri_end_check: {
    autoBranch: (s) => (s.bold >= 45 && s.wit >= 40) ? 'end_yuri_true' : (s.sincere >= 40 ? 'end_yuri_sweet' : 'end_yuri_bad')
  },
  end_yuri_true: { bg: 'student_council', ch_id: 'yuri', expr: 'smirk', fx: 'heart', sfx: 'branch', sp: 'yuri', text: '내가 조심스레 유리의 안경을 벗기자, 그녀가 내 넥타이를 끌어당겨 속삭였다.\n"오늘부터 모범생 한유리는 끝이야. 오직 너한테만 보여주는 나로 살래."\n\n[HIDDEN TRUE ENDING: 가면 아래의 공범자]', isEnding: true },
  end_yuri_sweet: { bg: 'student_council', ch_id: 'yuri', expr: 'happy', fx: 'heart', sfx: 'branch', sp: 'yuri', text: '안경을 내려놓은 유리가 내 어깨에 살며시 기댔다.\n"고마워... 네 옆에서는 그냥 평범한 열여덟 살로 숨 쉴 수 있을 것 같아."\n\n[HIDDEN SWEET ENDING: 부회장의 온전한 휴식]', isEnding: true },
  end_yuri_bad: { bg: 'student_council', ch_id: 'yuri', expr: 'serious', fx: 'dark', sfx: 'alert', sp: 'yuri', text: '"미안하지만 네가 가진 카드가 부족해. 넌 그냥 내 심심풀이 체스말로 남는 게 어울리겠네."\n유리는 다시 차갑게 안경을 고쳐 쓰고 학생회실을 잠갔다.\n\n[BAD ENDING: 체스판 위의 말]', isEnding: true }
};

/** ============================================================================
 * 5. WebGL(PixiJS) 게임 엔진 초기화 및 UI/연출 시스템
 * ============================================================================ */
const WIDTH = 1280, HEIGHT = 720;
const FONT_MAIN = 'Pretendard, "Malgun Gothic", sans-serif';
const FONT_SERIF = '"Gowun Batang", Pretendard, serif';

let app, bgSprite, darkVignette, charContainer, baseCharSprite, exprCharSprite, fallbackCharG;
let bgLayer, ambientLayer, charLayer, fxLayer, uiLayer, modalLayer;
let chapTxt, statBars = {}, bAuto, bMut, dlgTxt, nameBg, nameTxt, nextInd, choiceC, toastC, toastBg, toastTxt;
let chapterCard, chapterCardTxt;

const charTextures = { seoyeon: null, yuri: null };
const ambParticles = [];
const activeFX = [];
const floatTexts = [];

let state = {
  nodeId: 'p1', stats: { bold: 10, sincere: 10, wit: 10 },
  inventory: ['canned_coffee'], history: [],
  isTyping: false, fullText: '', charIdx: 0, typeTick: 0,
  modalOpen: false, shake: 0, started: false,
  autoMode: false, autoTimer: 0, skipMode: false,
  currentCharId: null, currentBg: '', toastTimer: 0, chapTimer: 0
};

const targetScale = 0.64;
let bounceTime = 0;

function mkBtn(w, h, label, bgCol = 0x22263a, bdCol = 0x6c759d, fs = 14, onClick) {
  const btn = new PIXI.Container();
  const bg = new PIXI.Graphics();
  const draw = (c, b) => {
    bg.clear(); bg.lineStyle(1.8, b); bg.beginFill(c, 0.92);
    bg.drawRoundedRect(0, 0, w, h, 10); bg.endFill();
  };
  draw(bgCol, bdCol);
  const txt = new PIXI.Text(label, { fontFamily: FONT_MAIN, fontSize: fs, fill: 0xffffff, fontWeight: 'bold' });
  txt.anchor.set(0.5); txt.x = w / 2; txt.y = h / 2;
  btn.addChild(bg, txt);
  btn.eventMode = 'static'; btn.cursor = 'pointer';
  btn.on('pointerover', () => { sfx.play('hover'); draw(bdCol, 0xffffff); btn.scale.set(1.03); });
  btn.on('pointerout', () => { draw(bgCol, bdCol); btn.scale.set(1.0); });
  btn.on('pointerdown', (e) => { e.stopPropagation(); sfx.play('click'); onClick(); });
  return { btn, txt };
}

function updateHUD() {
  Object.keys(statBars).forEach((k) => {
    const v = Math.min(100, Math.max(0, state.stats[k]));
    const b = statBars[k];
    b.vt.text = `${v}`;
    b.bf.clear(); b.bf.beginFill(b.c); b.bf.drawRoundedRect(34, b.y, 256 * (v / 100), 7, 4);
  });
}

function spawnStatPopup(eff) {
  if (!eff) return;
  const labels = { bold: '대담함', sincere: '진심', wit: '눈치' };
  const colors = { bold: 0xff5e7e, sincere: 0x62d2ff, wit: 0xffcf56 };
  Object.entries(eff).forEach(([k, v], i) => {
    const t = new PIXI.Text(`${labels[k]} +${v} ▲`, {
      fontFamily: FONT_MAIN, fontSize: 18, fill: colors[k], fontWeight: 'bold',
      stroke: 0x090a12, strokeThickness: 4
    });
    t.x = 325; t.y = 65 + i * 28;
    fxLayer.addChild(t);
    floatTexts.push({ t, life: 0, max: 65 });
  });
}

function spawnFX(type) {
  if (!type) return;
  if (type === 'dark') { state.shake = 14; sfx.play('alert'); return; }
  if (type === 'glint' || type === 'flare') {
    const sp = new PIXI.Sprite(FX_TEXTURES.flare);
    sp.anchor.set(0.5);
    sp.x = WIDTH / 2 - 48 * targetScale;
    sp.y = charContainer.y - (1248 - 270) * targetScale;
    sp.scale.set(0.1); fxLayer.addChild(sp);
    activeFX.push({ sp, type: 'flare', life: 0, max: 28 });
    return;
  }
  const count = (type === 'sweat') ? 1 : 4;
  for (let i = 0; i < count; i++) {
    const sp = new PIXI.Sprite(FX_TEXTURES[type] || FX_TEXTURES.sparkle);
    sp.anchor.set(0.5);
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
  chapTxt.text = title;
  chapterCardTxt.text = title;
  chapterCard.alpha = 1;
  state.chapTimer = 95;
}

function renderCharacter(charId, expr = 'neutral') {
  const isNewChar = state.currentCharId !== charId;
  state.currentCharId = charId;
  if (!charId) { charContainer.visible = false; darkVignette.alpha = 0; return; }
  charContainer.visible = true;
  const tex = charTextures[charId];
  if (tex) {
    fallbackCharG.clear();
    baseCharSprite.visible = exprCharSprite.visible = true;
    baseCharSprite.texture = tex;
    exprCharSprite.texture = getExpressionOverlayTexture(charId, expr);
  } else {
    baseCharSprite.visible = exprCharSprite.visible = false;
    fallbackCharG.clear();
    fallbackCharG.beginFill(charId === 'seoyeon' ? 0x2b1d2e : 0x1c3144);
    fallbackCharG.drawRoundedRect(-120, -680, 240, 680, 50);
  }
  if (isNewChar) charContainer.alpha = 0;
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
      spawnFX(react.fx); state.shake = 10;
      toast(`${item.name} 사용!`);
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
    const card = new PIXI.Graphics();
    card.lineStyle(1.5, isOk ? 0xffcf56 : 0x3b4163);
    card.beginFill(isOk ? 0x222640 : 0x181b2c);
    card.drawRoundedRect(x, y, 370, 96, 12);
    const r = new PIXI.Text(info.route, { fontFamily: FONT_MAIN, fontSize: 13, fill: isOk ? 0xff5e7e : 0x677096, fontWeight: 'bold' });
    r.x = x + 20; r.y = y + 18;
    const t = new PIXI.Text(isOk ? info.title : '??? (아직 미달성)', { fontFamily: FONT_SERIF, fontSize: 18, fill: isOk ? 0xffffff : 0x555d80, fontWeight: 'bold' });
    t.x = x + 20; t.y = y + 48;
    modalLayer.addChild(card, r, t);
  });
}

function startTyping(txt) {
  state.fullText = txt; state.charIdx = 0; state.isTyping = true; state.autoTimer = 0;
  dlgTxt.text = ''; nextInd.visible = false;
}

function renderNode(id) {
  const n = STORY[id]; state.nodeId = id; choiceC.removeChildren();
  if (n.autoBranch) return renderNode(n.autoBranch(state.stats));
  if (n.ch) showChapterBanner(n.ch);
  if (n.mood) { document.body.dataset.mood = n.mood; sfx.setBGM(n.mood); }
  if (n.bg && state.currentBg !== n.bg) { state.currentBg = n.bg; bgSprite.texture = BG_TEXTURES[n.bg]; }
  if (n.gain && !state.inventory.includes(n.gain)) {
    state.inventory.push(n.gain); sfx.play('item'); toast(`아이템 획득: ${ITEMS[n.gain].name}`);
  }

  renderCharacter(n.ch_id || null, n.expr || 'neutral');
  if (n.fx) spawnFX(n.fx);
  if (n.sfx) sfx.play(n.sfx);

  nameBg.clear();
  if (n.sp && n.sp !== 'narrator') {
    const ci = CHARS[n.sp];
    nameTxt.text = `${ci.name} · ${ci.title}`;
    nameBg.lineStyle(2, ci.color); nameBg.beginFill(0x16192d, 0.96);
    nameBg.drawRoundedRect(80, -4, nameTxt.width + 44, 36, 10);
    nameTxt.visible = true;
  } else nameTxt.visible = false;

  const entry = n.sp && n.sp !== 'narrator' ? `${CHARS[n.sp].name}: ${n.text}` : n.text;
  state.history.push(entry.replace(/\n/g, ' '));
  startTyping(n.text);

  if (n.isEnding) {
    state.autoMode = false; state.skipMode = false; bAuto.txt.text = '▶ AUTO';
    const unlocked = JSON.parse(localStorage.getItem('webgl_vn_endings') || '[]');
    if (!unlocked.includes(id)) {
      unlocked.push(id);
      localStorage.setItem('webgl_vn_endings', JSON.stringify(unlocked));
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

function showChoices(list) {
  state.autoMode = false; state.skipMode = false; bAuto.txt.text = '▶ AUTO';
  choiceC.removeChildren();
  list.forEach((c, idx) => {
    const b = mkBtn(760, 52, c.text, 0x181c32, 0x7b88c9, 15, () => {
      if (c.eff) {
        Object.entries(c.eff).forEach(([k, v]) => state.stats[k] += v);
        updateHUD(); spawnStatPopup(c.eff); sfx.play(c.sfx || 'statUp'); state.shake = 7;
      }
      if (c.fx) spawnFX(c.fx);
      renderNode(c.next);
    });
    b.btn.x = WIDTH / 2 - 380; b.btn.y = 210 + idx * 66;
    choiceC.addChild(b.btn);
  });
}

function advanceDialog() {
  if (!state.started || state.modalOpen) return;
  const n = STORY[state.nodeId];
  if (state.isTyping) {
    state.isTyping = false; dlgTxt.text = state.fullText;
    if (n.choices) showChoices(n.choices); else if (!n.isEnding) nextInd.visible = true;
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
  fxLayer.addChild(darkVignette);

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

  // 좌측 상단 스탯 HUD
  const hudBox = new PIXI.Graphics();
  hudBox.beginFill(0x10121d, 0.86); hudBox.lineStyle(1.8, 0x4b527e);
  hudBox.drawRoundedRect(20, 20, 290, 146, 12); uiLayer.addChild(hudBox);
  chapTxt = new PIXI.Text('1장 · 구관 뒤편의 소음', { fontFamily: FONT_MAIN, fontSize: 12, fill: 0x9aa5ce, fontWeight: 'bold' });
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
    state.autoMode = !state.autoMode;
    bAuto.txt.text = state.autoMode ? '⏸ AUTO' : '▶ AUTO';
    toast(state.autoMode ? '자동 진행 켜짐' : '자동 진행 꺼짐');
  }); bAuto.btn.x = 110;
  const bLog = mkBtn(80, 38, '📜 기록', 0x22263a, 0x6c759d, 14, openLogModal); bLog.btn.x = 210;
  const bSav = mkBtn(80, 38, '💾 저장', 0x22263a, 0x6c759d, 14, () => {
    localStorage.setItem('webgl_vn_v3', JSON.stringify({ nodeId: state.nodeId, stats: state.stats, inventory: state.inventory, history: state.history }));
    toast('현재 진행이 저장되었습니다.');
  }); bSav.btn.x = 300;
  const bLod = mkBtn(80, 38, '📂 로드', 0x22263a, 0x6c759d, 14, () => {
    const raw = localStorage.getItem('webgl_vn_v3');
    if (!raw) return toast('저장된 데이터가 없습니다.');
    const s = JSON.parse(raw);
    state.nodeId = s.nodeId; state.stats = s.stats; state.inventory = s.inventory; state.history = s.history || [];
    updateHUD(); renderNode(state.nodeId); toast('세이브 데이터를 불러왔습니다.');
  }); bLod.btn.x = 390;
  bMut = mkBtn(85, 38, '🔊 BGM', 0x22263a, 0x6c759d, 13, () => {
    sfx.muted = !sfx.muted; bMut.txt.text = sfx.muted ? '🔇 OFF' : '🔊 BGM';
  }); bMut.btn.x = 480;
  sysC.addChild(bInv.btn, bAuto.btn, bLog.btn, bSav.btn, bLod.btn, bMut.btn);

  // 하단 대화창
  const dlgC = new PIXI.Container(); dlgC.y = HEIGHT - 205; uiLayer.addChild(dlgC);
  const dlgBox = new PIXI.Graphics();
  dlgBox.lineStyle(2, 0x7b88c9, 0.9); dlgBox.beginFill(0x0f1221, 0.9);
  dlgBox.drawRoundedRect(60, 20, WIDTH - 120, 165, 16); dlgC.addChild(dlgBox);
  nameBg = new PIXI.Graphics(); dlgC.addChild(nameBg);
  nameTxt = new PIXI.Text('', { fontFamily: FONT_MAIN, fontSize: 19, fill: 0xffffff, fontWeight: 'bold' });
  nameTxt.x = 100; nameTxt.y = 4; dlgC.addChild(nameTxt);
  dlgTxt = new PIXI.Text('', {
    fontFamily: FONT_MAIN, fontSize: 21, fill: 0xf2f5ff, lineHeight: 33,
    wordWrap: true, wordWrapWidth: WIDTH - 200, breakWords: true
  });
  dlgTxt.x = 100; dlgTxt.y = 50; dlgC.addChild(dlgTxt);
  nextInd = new PIXI.Text('▼ 클릭하여 계속', { fontFamily: FONT_MAIN, fontSize: 13, fill: 0x9aa5ce });
  nextInd.x = WIDTH - 205; nextInd.y = 155; dlgC.addChild(nextInd);

  choiceC = new PIXI.Container(); uiLayer.addChild(choiceC);

  // 토스트 & 챕터 컷인 카드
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
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advanceDialog(); }
  });
  document.getElementById('fullscreen-btn').addEventListener('click', () => {
    const el = document.getElementById('game-wrapper');
    if (!document.fullscreenElement) el.requestFullscreen?.(); else document.exitFullscreen?.();
  });

  // 타이틀 화면
  const titleOverlay = new PIXI.Container();
  const ovBg = new PIXI.Graphics(); ovBg.beginFill(0x080912, 0.82); ovBg.drawRect(0, 0, WIDTH, HEIGHT);
  const t1 = new PIXI.Text('방과 후 구관 뒤편에서', { fontFamily: FONT_SERIF, fontSize: 50, fill: 0xffffff, fontWeight: 'bold' });
  t1.anchor.set(0.5); t1.x = WIDTH / 2; t1.y = 215;
  const t2 = new PIXI.Text('WebGL Multi-Route Romance Simulator', { fontFamily: FONT_MAIN, fontSize: 17, fill: 0xff5e7e, fontWeight: 'bold' });
  t2.anchor.set(0.5); t2.x = WIDTH / 2; t2.y = 278;
  const stTxt = new PIXI.Text('스프라이트 불러오는 중...', { fontFamily: FONT_MAIN, fontSize: 15, fill: 0x9aa5ce });
  stTxt.anchor.set(0.5); stTxt.x = WIDTH / 2; stTxt.y = 338;
  titleOverlay.addChild(ovBg, t1, t2, stTxt); modalLayer.addChild(titleOverlay);

  charTextures.seoyeon = await tryLoadImage(['sprites/seoyeon.png', 'seoyeon.png', 'input_file_0.png']);
  charTextures.yuri = await tryLoadImage(['sprites/yuri.png', 'yuri.png', 'input_file_1.png']);
  stTxt.text = (charTextures.seoyeon && charTextures.yuri)
    ? '준비 완료 · 사운드를 켜고 플레이하시면 더욱 몰입됩니다'
    : '⚠ sprites/seoyeon.png, yuri.png 경로를 확인해 주세요';

  const startBtn = mkBtn(260, 54, '▶ 게임 시작하기', 0x3b2434, 0xff5e7e, 18, () => {
    sfx.init(); sfx.play('branch'); modalLayer.removeChildren();
    state.started = true; updateHUD(); renderNode('p1');
  });
  startBtn.btn.x = WIDTH / 2 - 275; startBtn.btn.y = 405;

  const endBtn = mkBtn(260, 54, '🏆 엔딩 도감 보기', 0x1e2238, 0xffcf56, 17, openEndingsModal);
  endBtn.btn.x = WIDTH / 2 + 15; endBtn.btn.y = 405;
  titleOverlay.addChild(startBtn.btn, endBtn.btn);

  // 60fps 메인 루프
  app.ticker.add((delta) => {
    const isRain = state.currentBg === 'rooftop_rain';
    ambParticles.forEach((p) => {
      p.x += (isRain ? -2.6 : p.vx) * delta;
      p.y += (isRain ? 10 : p.vy) * delta;
      if (p.y > HEIGHT) { p.y = -10; p.x = Math.random() * WIDTH; }
      if (p.x < 0) p.x = WIDTH;
    });

    if (!state.started) return;

    if (state.isTyping) {
      state.typeTick += delta;
      if (state.typeTick >= 1.55) {
        state.typeTick = 0; state.charIdx++;
        dlgTxt.text = state.fullText.slice(0, state.charIdx);
        if (state.charIdx % 3 === 0) sfx.play('type');
        if (state.charIdx >= state.fullText.length) {
          state.isTyping = false;
          const n = STORY[state.nodeId];
          if (n.choices) showChoices(n.choices); else if (!n.isEnding) nextInd.visible = true;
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
        f.sp.rotation += 0.06 * delta;
        f.sp.scale.set(Math.sin(p * Math.PI) * 1.1); f.sp.alpha = Math.sin(p * Math.PI);
      } else {
        f.sp.x += f.vx * delta; f.sp.y += f.vy * delta;
        f.sp.alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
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
