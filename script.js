const title = document.getElementById('title');
const status = document.getElementById('status');
const player = document.getElementById('player');
const machine = document.getElementById('machine');
const hint = document.querySelector('.hint');
const release = document.getElementById('release');
const HINT_MESSAGES = [
  'Click anywhere to begin reception.',
  'Klicken Sie irgendwo, um den Empfang zu starten.',
  '点击任意位置开始接收。',
  'Klikk hvor som helst for å starte mottaket.',
  'Haz clic en cualquier lugar para iniciar la recepción.',
  'Cliquez n’importe où pour commencer la réception.',
  '아무 곳이나 클릭하여 수신을 시작하세요。'
];

let hintIndex = 0;

function rotateHint() {
    if (!hint) return;

    const oldText = hint.textContent;
    const newText = HINT_MESSAGES[hintIndex];

    hintIndex = (hintIndex + 1) % HINT_MESSAGES.length;

    function createLayer(text, className) {
        const layer = document.createElement('span');
        layer.className = `hint-layer ${className}`;

        [...text].forEach((character, index) => {
            const char = document.createElement('span');
            char.className = 'hint-char';
            char.textContent = character === ' ' ? '\u00a0' : character;

            const angle = (index * 137.5) * Math.PI / 180;
            const distance = 5 + (index % 4) * 4;

            char.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
            char.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
            char.style.setProperty('--rot', `${(index % 2 ? 1 : -1) * 12}deg`);
            char.style.animationDelay = `${index * 25}ms`;

            layer.appendChild(char);
        });

        return layer;
    }

    const oldLayer = createLayer(oldText, 'hint-out');
    const newLayer = createLayer(newText, 'hint-in');

    hint.replaceChildren(oldLayer, newLayer);

    setTimeout(() => {
        hint.replaceChildren(newLayer);
        newLayer.className = 'hint-layer';
    }, 2400);
}

rotateHint();
setInterval(rotateHint, 5000);

const STARTUP_DELAY = 900;
const STATUS_INTERVAL_MIN = 5500;
const STATUS_INTERVAL_VARIANCE = 2500;

const INTRO_MESSAGES = [
  'Acquiring signal...',
  '████░░░░░',
  'Receiver locked.',
  'Decrypting...',
  '██████████',
  'Transmission in progress.'
];

const TRANSMISSION_MESSAGES = [
  'Transmission in progress.', '送信中。', 'Передача продолжается.',
  'Übertragung läuft.', '传输进行中。', 'Lähetys käynnissä.',
  'Transmisión en curso.', '송신 진행 중.', 'Sending í gangi.',
  'Transmission en cours.', 'Трансляція триває.', 'Transmisjon pågår.',
  'Overdracht bezig.', 'Adás folyamatban.', 'Trasmissione in corso.',
  'Transmissão em andamento.', 'שידור מתבצע.', 'Μετάδοση σε εξέλιξη.',
  'İletim sürüyor.', 'Transmisja w toku.', 'Přenos probíhá.',
  'Prenos poteka.', 'Prijenos u tijeku.', 'ส่งสัญญาณอยู่',
  'प्रसारण जारी है।', '傳輸進行中。', 'Sändning pågår.',
  'Transmission i gang.', 'Prenos prebieha.'
];

const TRANSMISSION_TRACKS = [
  { src: 'audio/SITW_TX001.mp3', volume: 0.45 },
  { src: 'audio/SITW_TX002.mp3', volume: 0.18 },
  { src: 'audio/SITW_TX003.mp3', volume: 0.38 }
];

const AUDIO = {
  ambienceVolume: 0.35,
  ambienceFadeDuration: 18000,
  transmissionFadeInDuration: 1800,
  transmissionFadeOutDuration: 2200
};

const TRANSMISSION_PLAYBACK_RATIO = 0.5;

let lastMessageIndex = -1;
let currentTrackIndex = 0;
let fadeOutStarted = false;
let receptionStarted = false;

function wait(duration) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, duration);
  });
}

function fadeAudio(audio, targetVolume, duration) {
  const startVolume = audio.volume;
  const startTime = performance.now();

  return new Promise((resolve) => {
    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const easedProgress = progress * progress * (3 - 2 * progress);

      audio.volume = startVolume + (targetVolume - startVolume) * easedProgress;

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    }

    requestAnimationFrame(step);
  });
}

function showStatus(message) {
  status.classList.remove('visible');

  window.setTimeout(() => {
    status.textContent = message;

    requestAnimationFrame(() => {
      status.classList.add('visible');
    });
  }, 400);
}

function showRandomTransmissionMessage() {
  let nextIndex;

  do {
    nextIndex = Math.floor(Math.random() * TRANSMISSION_MESSAGES.length);
  } while (nextIndex === lastMessageIndex);

  lastMessageIndex = nextIndex;
  showStatus(TRANSMISSION_MESSAGES[nextIndex]);
}

function scheduleTransmissionMessages() {
  const nextDelay = STATUS_INTERVAL_MIN + Math.random() * STATUS_INTERVAL_VARIANCE;

  window.setTimeout(() => {
    showRandomTransmissionMessage();
    scheduleTransmissionMessages();
  }, nextDelay);
}

async function startAmbience() {
  machine.volume = 0;
  machine.currentTime = 0;

  try {
    await machine.play();
    await fadeAudio(machine, AUDIO.ambienceVolume, AUDIO.ambienceFadeDuration);
  } catch (error) {
    console.warn('Machine Room ambience could not start:', error);
  }
}

async function playCurrentTransmission() {
  const track = TRANSMISSION_TRACKS[currentTrackIndex];

  fadeOutStarted = false;
  player.pause();
  player.removeAttribute('src');
  player.load();
  player.src = track.src;
  player.load();
  player.currentTime = 0;
  player.volume = 0;

  try {
    await player.play();
    await fadeAudio(player, track.volume, AUDIO.transmissionFadeInDuration);
  } catch (error) {
    console.warn('Transmission could not start:', error);
  }
}

function handleTransmissionProgress() {
  if (fadeOutStarted || !Number.isFinite(player.duration) || player.duration <= 0) {
    return;
  }

  const targetEndTime = player.duration * TRANSMISSION_PLAYBACK_RATIO;
  const fadeStartTime = targetEndTime - AUDIO.transmissionFadeOutDuration / 1000;

  if (player.currentTime < fadeStartTime) {
    return;
  }

  fadeOutStarted = true;
  fadeAudio(player, 0, AUDIO.transmissionFadeOutDuration);

  window.setTimeout(() => {
    player.pause();
    handleTransmissionEnd();
  }, AUDIO.transmissionFadeOutDuration);
}

async function handleTransmissionEnd() {
  currentTrackIndex = (currentTrackIndex + 1) % TRANSMISSION_TRACKS.length;
  showRandomTransmissionMessage();
  await wait(350);
  playCurrentTransmission();
}

async function beginReception() {
  await wait(STARTUP_DELAY);

const logo = document.getElementById('sitw-logo');
if (logo) {
  logo.style.opacity = '1';
}

await wait(1000);
title.classList.add('visible');
  startAmbience();
  await wait(1800);

  for (const message of INTRO_MESSAGES) {
    showStatus(message);
    await wait(1200);
  }

  showRandomTransmissionMessage();
  scheduleTransmissionMessages();
  await wait(900);
  playCurrentTransmission();
  await wait(2500);

  if (release) {
    release.classList.add('visible');
    release.setAttribute('aria-hidden', 'false');
  }

  if (registerToggle) {
    registerToggle.classList.add('visible');
  }
}

player.addEventListener('timeupdate', handleTransmissionProgress);
player.addEventListener('ended', handleTransmissionEnd);

document.body.addEventListener('click', () => {
  if (receptionStarted) {
    return;
  }

  receptionStarted = true;

  if (hint) {
    hint.style.display = 'none';
  }

  beginReception();
}, { once: true });


// Discreet access to the internal designation register.
const registerToggle = document.getElementById('system-register-toggle');
const systemRegister = document.getElementById('system-register');

if (registerToggle && systemRegister) {
  registerToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    const isOpen = registerToggle.getAttribute('aria-expanded') === 'true';
    registerToggle.setAttribute('aria-expanded', String(!isOpen));
    registerToggle.textContent = isOpen ? '[+]' : '[−]';
    registerToggle.setAttribute(
      'aria-label',
      isOpen ? 'Open system designation register' : 'Close system designation register'
    );
    systemRegister.classList.toggle('open', !isOpen);
    systemRegister.setAttribute('aria-hidden', String(isOpen));
  });
}
