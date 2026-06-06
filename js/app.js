/**
 * Birthday Surprise — Main Application
 * Modular, single-page romantic experience
 */

let cachedMessage = { text: '', error: null, loaded: false };

/* ========== Image Loader ========== */
const ImageLoader = {
  async discover(maxProbe = 20) {
    const images = [];
    const loadOne = (index) =>
      new Promise((resolve) => {
        const img = new Image();
        const src = `images/image${index}.jpg`;
        img.onload = () => resolve({ index, src });
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const probes = await Promise.all(
      Array.from({ length: maxProbe }, (_, i) => loadOne(i + 1))
    );

    probes.forEach((result) => {
      if (result) images.push(result);
    });

    return images.sort((a, b) => a.index - b.index);
  },
};

/* ========== Audio Manager ========== */
const AudioManager = {
  birthdaySong: null,
  loveSong: null,
  fadeInterval: null,
  unlockModal: null,
  unlocked: false,
  modalVisible: false,
  unlockHandler: null,

  init() {
    this.birthdaySong = document.getElementById('birthday-song');
    this.loveSong = document.getElementById('love-song');
    this.unlockModal = document.getElementById('audio-unlock');
    this.birthdaySong.volume = 0.6;
    this.loveSong.volume = 0;
  },

  playBirthdaySync() {
    try {
      const promise = this.birthdaySong.play();
      this.unlocked = true;
      if (promise && typeof promise.catch === 'function') {
        promise.catch((err) => console.warn('Birthday song playback:', err.message));
      }
      return true;
    } catch (err) {
      console.warn('Birthday song autoplay blocked:', err.message);
      return false;
    }
  },

  async playBirthday() {
    if (!this.birthdaySong.paused) {
      this.unlocked = true;
      this.hideUnlockModal();
      return true;
    }
    const played = this.playBirthdaySync();
    if (played) this.hideUnlockModal();
    return played;
  },

  removeUnlockListeners() {
    if (!this.unlockModal || !this.unlockHandler) return;
    const opts = { capture: true };
    this.unlockModal.removeEventListener('touchend', this.unlockHandler, opts);
    this.unlockModal.removeEventListener('click', this.unlockHandler, opts);
    const btn = document.getElementById('btn-audio-start');
    if (btn) {
      btn.removeEventListener('touchend', this.unlockHandler, opts);
      btn.removeEventListener('click', this.unlockHandler, opts);
    }
    this.unlockHandler = null;
  },

  showUnlockModal() {
    if (this.unlocked || !this.unlockModal || this.modalVisible) return;
    this.modalVisible = true;
    this.unlockModal.classList.remove('hidden');

    let handled = false;
    this.unlockHandler = (event) => {
      if (handled) return;
      handled = true;

      if (event) {
        event.preventDefault();
        event.stopPropagation();
      }

      // Must call play() synchronously inside the user gesture (critical for iOS)
      this.playBirthdaySync();
      this.hideUnlockModal();
      this.removeUnlockListeners();
    };

    const opts = { capture: true, passive: false };
    this.unlockModal.addEventListener('touchend', this.unlockHandler, opts);
    this.unlockModal.addEventListener('click', this.unlockHandler, opts);

    const btn = document.getElementById('btn-audio-start');
    if (btn) {
      btn.addEventListener('touchend', this.unlockHandler, opts);
      btn.addEventListener('click', this.unlockHandler, opts);
    }
  },

  hideUnlockModal() {
    this.modalVisible = false;
    if (this.unlockModal) {
      this.unlockModal.classList.add('hidden');
    }
  },

  async startLandingAudio() {
    const played = await this.playBirthday();
    if (played) return;

    const tryShowModal = () => {
      if (this.birthdaySong.paused && !this.unlocked) {
        this.showUnlockModal();
      }
    };

    this.birthdaySong.addEventListener('canplaythrough', tryShowModal, { once: true });
    setTimeout(tryShowModal, 800);
  },

  fadeOut(song, duration = 2000) {
    return new Promise((resolve) => {
      clearInterval(this.fadeInterval);
      const steps = 40;
      const stepTime = duration / steps;
      const decrement = song.volume / steps;

      this.fadeInterval = setInterval(() => {
        song.volume = Math.max(0, song.volume - decrement);
        if (song.volume <= 0) {
          clearInterval(this.fadeInterval);
          song.pause();
          resolve();
        }
      }, stepTime);
    });
  },

  async fadeIn(song, targetVolume = 0.6, duration = 2000) {
    song.volume = 0;
    try {
      await song.play();
    } catch (err) {
      console.warn('Love song playback failed:', err.message);
      return;
    }

    return new Promise((resolve) => {
      clearInterval(this.fadeInterval);
      const steps = 40;
      const stepTime = duration / steps;
      const increment = targetVolume / steps;

      this.fadeInterval = setInterval(() => {
        song.volume = Math.min(targetVolume, song.volume + increment);
        if (song.volume >= targetVolume) {
          clearInterval(this.fadeInterval);
          resolve();
        }
      }, stepTime);
    });
  },

  async switchToLoveSong() {
    await this.fadeOut(this.birthdaySong, 2500);
    await this.fadeIn(this.loveSong, 0.55, 2500);
  },
};

/* ========== Particle System ========== */
const ParticleSystem = {
  canvas: null,
  ctx: null,
  particles: [],
  animFrame: null,
  width: 0,
  height: 0,

  init() {
    this.canvas = document.getElementById('particles');
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.createParticles(35);
    this.animate();
  },

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  },

  createParticles(count) {
    const symbols = ['♥', '♡', '✦', '❀'];
    this.particles = Array.from({ length: count }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      size: Math.random() * 14 + 6,
      speedY: Math.random() * 0.4 + 0.15,
      speedX: (Math.random() - 0.5) * 0.3,
      opacity: Math.random() * 0.35 + 0.1,
      symbol: symbols[Math.floor(Math.random() * symbols.length)],
      wobble: Math.random() * Math.PI * 2,
    }));
  },

  animate() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    this.particles.forEach((p) => {
      p.y -= p.speedY;
      p.x += p.speedX + Math.sin(p.wobble) * 0.2;
      p.wobble += 0.02;

      if (p.y < -20) {
        p.y = this.height + 20;
        p.x = Math.random() * this.width;
      }

      this.ctx.save();
      this.ctx.globalAlpha = p.opacity;
      this.ctx.font = `${p.size}px serif`;
      this.ctx.fillStyle = '#d4848a';
      this.ctx.fillText(p.symbol, p.x, p.y);
      this.ctx.restore();
    });

    this.animFrame = requestAnimationFrame(() => this.animate());
  },
};

/* ========== Screen Manager ========== */
const ScreenManager = {
  current: 'landing',

  async transition(fromId, toId) {
    const from = document.getElementById(fromId);
    const to = document.getElementById(toId);

    from.classList.add('screen-exiting');
    from.classList.remove('screen-active');

    await delay(600);

    from.hidden = true;
    from.classList.remove('screen-exiting');

    to.hidden = false;
    to.scrollTop = 0;

    requestAnimationFrame(() => {
      to.classList.add('screen-active');
      to.scrollTo({ top: 0, behavior: 'smooth' });
    });

    this.current = to.dataset.screen;
    await delay(100);
  },

  scrollToContent(screenId, selector) {
    const screen = document.getElementById(screenId);
    const target = screen.querySelector(selector);
    if (screen && target) {
      screen.scrollTo({ top: target.offsetTop - 24, behavior: 'smooth' });
    }
  },
};

/* ========== Memory Journey ========== */
const CAPTIONS = [
  'You make every day special ❤️',
  'My favourite smile ✨',
  'The best thing that ever happened to me 💕',
  'A thousand memories, one favourite person 🌸',
  'Every moment with you is magic ✨',
  'My heart belongs to you ❤️',
  'You are my forever 💕',
  'The love of my life 🌸',
  'My greatest adventure ❤️',
];

const MemoryJourney = {
  memoryImages: [],
  revealedCount: 0,
  initialBatch: 3,
  captionIndex: 0,

  init(memoryImages) {
    this.memoryImages = memoryImages;
    this.revealedCount = 0;
    this.captionIndex = 0;

    const collage = document.getElementById('memory-collage');
    const caption = document.getElementById('memory-caption');
    const hint = document.getElementById('memory-hint');
    const progressFill = document.getElementById('progress-fill');
    const progressLabel = document.getElementById('progress-label');
    const btnLetter = document.getElementById('btn-letter');
    const stage = document.getElementById('memory-stage');

    collage.innerHTML = '';
    caption.textContent = '';
    caption.classList.remove('show');
    hint.classList.remove('hidden');
    btnLetter.classList.add('hidden');

    if (this.memoryImages.length === 0) {
      collage.innerHTML = '<p class="memory-empty">Beautiful memories are loading... ✨</p>';
      progressLabel.textContent = '0 / 0';
      return;
    }

    const total = this.memoryImages.length;
    progressLabel.textContent = `0 / ${total}`;
    progressFill.style.width = '0%';

    this.renderInitial(collage, caption, progressFill, progressLabel);
    stage.onclick = () => this.revealNext(collage, caption, hint, progressFill, progressLabel, btnLetter);

    ScreenManager.scrollToContent('screen-memories', '.memories-header');
  },

  renderInitial(collage, caption, progressFill, progressLabel) {
    const batch = this.memoryImages.slice(0, Math.min(this.initialBatch, this.memoryImages.length));
    batch.forEach((img, i) => {
      collage.appendChild(this.createPhotoEl(img.src, i * 150));
    });
    this.revealedCount = batch.length;
    this.showCaption(caption);
    this.updateProgress(progressFill, progressLabel);
  },

  createPhotoEl(src, delay) {
    const wrap = document.createElement('div');
    wrap.className = 'memory-photo';
    wrap.style.animationDelay = `${delay}ms`;

    const img = document.createElement('img');
    img.src = src;
    img.alt = 'A beautiful memory';
    img.loading = 'eager';
    wrap.appendChild(img);

    requestAnimationFrame(() => wrap.classList.add('visible'));
    return wrap;
  },

  showCaption(captionEl) {
    captionEl.textContent = CAPTIONS[this.captionIndex % CAPTIONS.length];
    captionEl.classList.remove('show');
    requestAnimationFrame(() => captionEl.classList.add('show'));
    this.captionIndex++;
  },

  revealNext(collage, caption, hint, progressFill, progressLabel, btnLetter) {
    if (this.revealedCount >= this.memoryImages.length) return;

    const img = this.memoryImages[this.revealedCount];
    collage.appendChild(this.createPhotoEl(img.src, 0));
    this.revealedCount++;

    this.showCaption(caption);
    this.updateProgress(progressFill, progressLabel);

    if (this.revealedCount >= this.memoryImages.length) {
      hint.textContent = 'All memories revealed ✨';
      setTimeout(() => {
        hint.classList.add('hidden');
        btnLetter.classList.remove('hidden');
        btnLetter.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 800);
    }
  },

  updateProgress(fill, label) {
    const total = this.memoryImages.length;
    const pct = (this.revealedCount / total) * 100;
    fill.style.width = `${pct}%`;
    label.textContent = `${this.revealedCount} / ${total}`;
  },
};

/* ========== Typewriter ========== */
const Typewriter = {
  paused: false,
  resumeWaiters: [],
  isWriting: false,

  pause() {
    if (!this.isWriting || this.paused) return;
    this.paused = true;
    this.updatePauseButton();
  },

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.resumeWaiters.forEach((resolve) => resolve());
    this.resumeWaiters = [];
    this.updatePauseButton();
  },

  togglePause() {
    if (this.paused) this.resume();
    else this.pause();
    return this.paused;
  },

  waitIfPaused() {
    if (!this.paused) return Promise.resolve();
    return new Promise((resolve) => {
      this.resumeWaiters.push(resolve);
    });
  },

  async pacedDelay(ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await this.waitIfPaused();
      await delay(Math.min(50, end - Date.now()));
    }
  },

  updatePauseButton() {
    const btn = document.getElementById('btn-letter-pause');
    const content = document.getElementById('letter-content');
    if (!btn) return;

    btn.classList.toggle('is-paused', this.paused);
    btn.setAttribute('aria-pressed', String(this.paused));
    btn.querySelector('.btn-letter-pause-icon').textContent = this.paused ? '▶' : '⏸';
    btn.querySelector('.btn-letter-pause-label').textContent = this.paused
      ? 'Continue Reading'
      : 'Pause & Read';
    content?.classList.toggle('is-paused', this.paused);
  },

  bindPauseButton() {
    const btn = document.getElementById('btn-letter-pause');
    if (!btn || btn.dataset.bound) return;
    btn.dataset.bound = 'true';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePause();
    });
  },

  showPauseButton() {
    const btn = document.getElementById('btn-letter-pause');
    if (btn) btn.classList.remove('hidden');
    this.bindPauseButton();
    this.updatePauseButton();
  },

  hidePauseButton() {
    const btn = document.getElementById('btn-letter-pause');
    if (btn) {
      btn.classList.add('hidden');
      btn.classList.remove('is-paused');
      btn.setAttribute('aria-pressed', 'false');
    }
    document.getElementById('letter-content')?.classList.remove('is-paused');
  },

  async write(element, text, speed = 28) {
    this.paused = false;
    this.isWriting = true;
    this.resumeWaiters = [];
    this.showPauseButton();

    const cursor = document.getElementById('letter-cursor');
    element.textContent = '';
    element.appendChild(cursor);
    cursor.classList.remove('hidden');

    const screen = document.getElementById('screen-letter');
    const paragraphs = text.trim().split('\n\n');

    for (let p = 0; p < paragraphs.length; p++) {
      if (p > 0) {
        element.insertBefore(document.createElement('br'), cursor);
        element.insertBefore(document.createElement('br'), cursor);
      }

      const lines = paragraphs[p].split('\n');
      for (let l = 0; l < lines.length; l++) {
        if (l > 0) element.insertBefore(document.createElement('br'), cursor);

        for (const char of lines[l]) {
          await this.waitIfPaused();
          element.insertBefore(document.createTextNode(char), cursor);
          await this.pacedDelay(speed);

          if (screen && !this.paused) {
            screen.scrollTo({ top: screen.scrollHeight, behavior: 'smooth' });
          }
        }
      }
    }

    cursor.classList.add('hidden');
    this.isWriting = false;
    this.hidePauseButton();
  },
};

/* ========== Letter Scene ========== */
const LetterScene = {
  async init(allImages, messageResult) {
    const contentEl = document.getElementById('letter-content');
    const statusEl = document.getElementById('letter-status');
    const paper = document.querySelector('.letter-paper');
    const cursor = document.getElementById('letter-cursor');

    contentEl.classList.remove('letter-error');
    contentEl.textContent = '';
    contentEl.appendChild(cursor);
    cursor.classList.add('hidden');
    Typewriter.hidePauseButton();
    statusEl.classList.remove('hidden');
    statusEl.textContent = 'Your letter is opening...';
    paper.classList.add('is-visible');

    this.setupPolaroids(allImages);

    const screen = document.getElementById('screen-letter');
    screen.scrollTo({ top: 0, behavior: 'smooth' });

    await delay(600);

    if (!messageResult.loaded || !messageResult.text.trim()) {
      const errorMsg = messageResult.error
        ? `Could not load your letter: ${messageResult.error}\n\nPlease make sure message/message.txt exists and refresh the page.`
        : 'Your letter could not be loaded. Please check that message/message.txt exists.';

      console.error('Message load failed:', messageResult.error || 'Empty message');
      contentEl.textContent = errorMsg;
      contentEl.classList.add('letter-error');
      statusEl.classList.add('hidden');
      Typewriter.hidePauseButton();
      return;
    }

    statusEl.textContent = 'Reading your letter...';
    await delay(400);
    statusEl.classList.add('hidden');

    await Typewriter.write(contentEl, messageResult.text);
    await delay(2000);
    await ScreenManager.transition('screen-letter', 'screen-finale');
    FinaleScene.init(allImages);
  },

  setupPolaroids(images) {
    const container = document.getElementById('letter-polaroids');
    container.innerHTML = '';

    const picks = images.slice(0, 4);
    picks.forEach((img, i) => {
      const polaroid = document.createElement('div');
      polaroid.className = 'polaroid';
      polaroid.style.setProperty('--delay', `${i * 0.4}s`);
      polaroid.style.setProperty('--rotation', `${(Math.random() - 0.5) * 12}deg`);

      const photo = document.createElement('img');
      photo.src = img.src;
      photo.alt = '';
      polaroid.appendChild(photo);
      container.appendChild(polaroid);

      setTimeout(() => polaroid.classList.add('visible'), 400 + i * 300);
    });
  },
};

/* ========== Finale Scene ========== */
const FinaleScene = {
  init(allImages) {
    const intro = document.querySelector('.finale-intro');
    const title = document.querySelector('.finale-title');
    const collage = document.getElementById('finale-collage');
    const closing = document.querySelector('.finale-closing');

    [intro, title, collage, closing].forEach((el, i) => {
      setTimeout(() => el.classList.add('show'), i * 600);
    });

    collage.innerHTML = '';
    allImages.forEach((img, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'finale-photo';
      wrap.style.animationDelay = `${i * 80}ms`;

      const photo = document.createElement('img');
      photo.src = img.src;
      photo.alt = 'Our memory';
      wrap.appendChild(photo);
      collage.appendChild(wrap);
    });

    this.startFallingHearts();
  },

  startFallingHearts() {
    const container = document.getElementById('falling-hearts');
    const hearts = ['❤', '♥', '💕', '♡'];

    const spawn = () => {
      const heart = document.createElement('span');
      heart.className = 'falling-heart';
      heart.textContent = hearts[Math.floor(Math.random() * hearts.length)];
      heart.style.left = `${Math.random() * 100}%`;
      heart.style.setProperty('--size', `${Math.random() * 1.2 + 0.8}rem`);
      heart.style.setProperty('--opacity', `${Math.random() * 0.5 + 0.3}`);
      heart.style.animationDuration = `${Math.random() * 4 + 4}s`;
      container.appendChild(heart);

      setTimeout(() => heart.remove(), 9000);
    };

    for (let i = 0; i < 20; i++) setTimeout(spawn, i * 200);
    setInterval(spawn, 600);
  },
};

/* ========== Hero Rotator ========== */
const HeroRotator = {
  interval: null,
  images: [],
  index: 0,

  init(allImages) {
    this.stop();
    this.images = allImages.slice(0, 3);
    if (this.images.length === 0) return;

    const hero = document.getElementById('hero-image');
    hero.src = this.images[0].src;

    this.images.slice(1).forEach((img) => {
      const preload = new Image();
      preload.src = img.src;
    });

    if (this.images.length === 1) return;

    this.interval = setInterval(() => this.next(), 5000);
  },

  next() {
    const hero = document.getElementById('hero-image');
    if (!hero || this.images.length <= 1) return;

    hero.classList.add('is-fading');

    setTimeout(() => {
      this.index = (this.index + 1) % this.images.length;
      hero.src = this.images[this.index].src;
      hero.classList.remove('is-fading');
    }, 700);
  },

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  },
};

/* ========== Message Loader ========== */
async function loadMessage() {
  try {
    const response = await fetch('message/message.txt');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} — ${response.statusText}`);
    }
    const text = await response.text();
    if (!text.trim()) {
      throw new Error('Message file is empty');
    }
    console.log('Message loaded successfully from message/message.txt');
    return { text, error: null, loaded: true };
  } catch (err) {
    console.error('Failed to load message/message.txt:', err);
    return { text: '', error: err.message, loaded: false };
  }
}

/* ========== Helpers ========== */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hidePreloader() {
  const preloader = document.getElementById('preloader');
  preloader.classList.add('hidden');
  setTimeout(() => preloader.remove(), 900);
}

/* ========== App Bootstrap ========== */
async function initApp() {
  AudioManager.init();
  AudioManager.startLandingAudio();
  ParticleSystem.init();

  const [allImages, messageResult] = await Promise.all([
    ImageLoader.discover(),
    loadMessage(),
  ]);

  cachedMessage = messageResult;

  if (allImages.length === 0) {
    document.getElementById('hero-image').src = 'images/image1.jpg';
  } else {
    HeroRotator.init(allImages);
  }

  const memoryImages = allImages.length > 1 ? allImages.slice(1) : allImages;

  hidePreloader();

  document.getElementById('btn-surprise').addEventListener('click', async () => {
    HeroRotator.stop();
    await AudioManager.playBirthday();
    await ScreenManager.transition('screen-landing', 'screen-memories');
    MemoryJourney.init(memoryImages);
  });

  document.getElementById('btn-letter').addEventListener('click', async () => {
    await ScreenManager.transition('screen-memories', 'screen-letter');
    AudioManager.switchToLoveSong();
    LetterScene.init(allImages, cachedMessage);
  });
}

document.addEventListener('DOMContentLoaded', initApp);
