import { ChristmasAuroraScene } from './scene.js';
import { WinterAudioEngine } from './audio.js';

const stageEl = document.getElementById('stage');
const gateEl = document.getElementById('nameGate');
const gateForm = document.getElementById('gateForm');
const nameInput = document.getElementById('visitorName');
const gateError = document.getElementById('gateError');
const hudTop = document.getElementById('hudTop');
const hudBottom = document.getElementById('hudBottom');
const hudNameValue = document.getElementById('hudNameValue');
const changeNameBtn = document.getElementById('changeNameBtn');
const snowBtn = document.getElementById('snowBtn');
const audioBtn = document.getElementById('audioBtn');
const replayBtn = document.getElementById('replayBtn');
const pauseBtn = document.getElementById('pauseBtn');
const stageCaption = document.getElementById('stageCaption');
const captionTree = document.getElementById('captionTree');
const captionTreeName = document.getElementById('captionTreeName');
const captionHeart = document.getElementById('captionHeart');
const captionHeartName = document.getElementById('captionHeartName');
const giftHint = document.getElementById('giftHint');
const chapterButtons = Array.from(document.querySelectorAll('.chapter-btn[data-act]'));

let currentName = '';
const audio = new WinterAudioEngine();

const scene = new ChristmasAuroraScene(stageEl, {
  onCue(kind) {
    audio.playSparkleCue(kind);
  },
  onActChange(act, captionState) {
    // Highlight matching chapter pill
    const activeKey = act === 'burst' ? 'gift' : act === 'morph-heart' ? 'heart' : act;
    for (const btn of chapterButtons) {
      btn.classList.toggle('is-active', btn.dataset.act === activeKey);
    }

    // Show interactive gift hint only during Act 1 Gift Box
    giftHint.classList.toggle('is-hidden', act !== 'gift');

    // Toggle cinematic Video-1 captions
    captionTree.classList.toggle('is-visible', captionState === 'tree');
    captionHeart.classList.toggle('is-visible', captionState === 'heart');
  },
});

function setVisitorName(rawName) {
  currentName = rawName.trim();
  hudNameValue.textContent = currentName;
  captionTreeName.textContent = `FOR ${currentName}`;
  captionHeartName.textContent = `致 · ${currentName}`;
  document.title = `Merry Christmas · ${currentName}`;
}

function showInputError(msg) {
  gateError.textContent = msg;
  nameInput.classList.remove('is-error');
  // Force reflow so shake animation replays reliably
  void nameInput.offsetWidth;
  nameInput.classList.add('is-error');
  nameInput.focus();
}

function clearInputError() {
  if (gateError.textContent) gateError.textContent = '';
  nameInput.classList.remove('is-error');
}

function unlockWebsite(name) {
  setVisitorName(name);
  gateEl.classList.add('is-unlocked');
  hudTop.classList.remove('is-hidden');
  hudBottom.classList.remove('is-hidden');
  stageCaption.classList.remove('is-hidden');
  giftHint.classList.remove('is-hidden');

  pauseBtn.textContent = '暂停';
  audio.start();
  scene.unlock();
}

function returnToGate() {
  scene.lock();
  hudTop.classList.add('is-hidden');
  hudBottom.classList.add('is-hidden');
  stageCaption.classList.add('is-hidden');
  giftHint.classList.add('is-hidden');
  captionTree.classList.remove('is-visible');
  captionHeart.classList.remove('is-visible');
  gateEl.classList.remove('is-unlocked');
  nameInput.value = '';
  clearInputError();
  window.setTimeout(() => nameInput.focus(), 180);
}

nameInput.addEventListener('input', clearInputError);

gateForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = nameInput.value.trim();
  if (!val) {
    showInputError('请先输入你的名字，才能拆开专属星光礼盒');
    return;
  }
  clearInputError();
  unlockWebsite(val);
});

changeNameBtn.addEventListener('click', () => {
  returnToGate();
});

snowBtn.addEventListener('click', () => {
  const level = scene.cycleSnow();
  if (level === 2) {
    snowBtn.textContent = '雪花：繁盛';
    snowBtn.setAttribute('aria-pressed', 'true');
  } else if (level === 1) {
    snowBtn.textContent = '雪花：轻雪';
    snowBtn.setAttribute('aria-pressed', 'true');
  } else {
    snowBtn.textContent = '雪花：关';
    snowBtn.setAttribute('aria-pressed', 'false');
  }
});

audioBtn.addEventListener('click', () => {
  const muted = audio.toggleMute();
  audioBtn.textContent = muted ? '音乐：关' : '音乐：开';
  audioBtn.setAttribute('aria-pressed', String(!muted));
});

replayBtn.addEventListener('click', () => {
  pauseBtn.textContent = '暂停';
  scene.replay();
});

pauseBtn.addEventListener('click', () => {
  const isPaused = scene.togglePause();
  pauseBtn.textContent = isPaused ? '继续' : '暂停';
});

for (const btn of chapterButtons) {
  btn.addEventListener('click', () => {
    pauseBtn.textContent = '暂停';
    scene.jumpToAct(btn.dataset.act);
  });
}

// Focus input on initial load so visitors can immediately type their name
window.setTimeout(() => {
  if (!gateEl.classList.contains('is-unlocked')) {
    nameInput.focus();
  }
}, 240);

// Expose minimal debug hook on window for automated visual inspection if needed
window.__auroraScene = scene;
