(() => {
  const STORAGE_POS = 'gita-position';
  const STORAGE_LANG = 'gita-lang';

  const el = {
    chapterName: document.getElementById('chapterName'),
    verseLoc: document.getElementById('verseLoc'),
    sanskrit: document.getElementById('sanskritText'),
    transliteration: document.getElementById('transliterationText'),
    translation: document.getElementById('translationText'),
    verseCard: document.getElementById('verseCard'),
    wordMeaningsSection: document.getElementById('wordMeaningsSection'),
    wordMeaningsToggle: document.getElementById('wordMeaningsToggle'),
    wordMeaningsList: document.getElementById('wordMeaningsList'),
    commentarySection: document.getElementById('commentarySection'),
    commentaryToggle: document.getElementById('commentaryToggle'),
    commentaryText: document.getElementById('commentaryText'),
    audioPlayer: document.getElementById('audioPlayer'),
    audioPlayBtn: document.getElementById('audioPlayBtn'),
    audioIconPlay: document.querySelector('#audioPlayBtn .icon-play'),
    audioIconPause: document.querySelector('#audioPlayBtn .icon-pause'),
    audioScrub: document.getElementById('audioScrub'),
    audioScrubFill: document.getElementById('audioScrubFill'),
    audioTime: document.getElementById('audioTime'),
    audioEl: document.getElementById('audioEl'),
    prevBtn: document.getElementById('prevBtn'),
    nextBtn: document.getElementById('nextBtn'),
    progress: document.getElementById('progress'),
    menuBtn: document.getElementById('menuBtn'),
    langBtn: document.getElementById('langBtn'),
    pickerOverlay: document.getElementById('pickerOverlay'),
    pickerBody: document.getElementById('pickerBody'),
    closePickerBtn: document.getElementById('closePickerBtn'),
  };

  const state = {
    chapter: 1,
    verse: 1,
    lang: localStorage.getItem(STORAGE_LANG) || 'english',
    chapters: null,       // index: [{chapter_number, name, verse_count}]
    chapterCache: {},     // chapter_number -> full chapter data
  };

  function savePosition() {
    localStorage.setItem(STORAGE_POS, JSON.stringify({ chapter: state.chapter, verse: state.verse }));
  }

  function loadPosition() {
    try {
      const raw = localStorage.getItem(STORAGE_POS);
      if (!raw) return;
      const pos = JSON.parse(raw);
      if (pos.chapter >= 1 && pos.chapter <= 18 && pos.verse >= 1) {
        state.chapter = pos.chapter;
        state.verse = pos.verse;
      }
    } catch (e) { /* ignore corrupt storage */ }
  }

  async function fetchJSON(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Failed to load ${path}`);
    return res.json();
  }

  async function ensureChaptersIndex() {
    if (!state.chapters) {
      state.chapters = await fetchJSON('data/chapters.json');
    }
    return state.chapters;
  }

  async function ensureChapter(n) {
    if (!state.chapterCache[n]) {
      state.chapterCache[n] = await fetchJSON(`data/chapter-${n}.json`);
    }
    return state.chapterCache[n];
  }

  function currentTranslation(verseObj) {
    return state.lang === 'hindi' ? verseObj.hindi : verseObj.english;
  }

  function collapseExtra(section, body) {
    section.querySelector('.extra-toggle').setAttribute('aria-expanded', 'false');
    body.hidden = true;
  }

  function renderExtras(verseObj) {
    const wm = verseObj.word_meanings || [];
    if (wm.length) {
      el.wordMeaningsList.innerHTML = wm.map(({ word, meaning }) =>
        `<dt>${escapeHTML(word)}</dt><dd>${escapeHTML(meaning)}</dd>`
      ).join('');
      el.wordMeaningsSection.hidden = false;
    } else {
      el.wordMeaningsSection.hidden = true;
    }
    collapseExtra(el.wordMeaningsSection, el.wordMeaningsList);

    const commentary = verseObj.commentary || '';
    if (commentary) {
      el.commentaryText.textContent = commentary;
      el.commentarySection.hidden = false;
    } else {
      el.commentarySection.hidden = true;
    }
    collapseExtra(el.commentarySection, el.commentaryText);
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function toggleExtra(section, body) {
    const btn = section.querySelector('.extra-toggle');
    const isOpen = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!isOpen));
    body.hidden = isOpen;
  }

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function setPlayIcon(isPlaying) {
    // SVG elements don't reliably reflect the .hidden IDL property to the
    // content attribute in all engines, so toggle the attribute directly.
    el.audioIconPlay.toggleAttribute('hidden', isPlaying);
    el.audioIconPause.toggleAttribute('hidden', !isPlaying);
  }

  function loadAudio(chapter, verse) {
    el.audioEl.pause();
    el.audioEl.src = `data/audio/${chapter}/${verse}.mp3`;
    el.audioEl.currentTime = 0;
    setPlayIcon(false);
    el.audioScrubFill.style.width = '0%';
    el.audioTime.textContent = '0:00';
    el.audioPlayer.hidden = false;
  }

  function toggleAudioPlay() {
    if (el.audioEl.paused) {
      el.audioEl.play().catch(() => {});
    } else {
      el.audioEl.pause();
    }
  }

  el.audioEl.addEventListener('play', () => setPlayIcon(true));
  el.audioEl.addEventListener('pause', () => setPlayIcon(false));
  el.audioEl.addEventListener('ended', () => setPlayIcon(false));
  el.audioEl.addEventListener('timeupdate', () => {
    const { currentTime, duration } = el.audioEl;
    if (duration) {
      el.audioScrubFill.style.width = `${(currentTime / duration) * 100}%`;
      el.audioTime.textContent = `${formatTime(currentTime)} / ${formatTime(duration)}`;
    } else {
      el.audioTime.textContent = formatTime(currentTime);
    }
  });

  el.audioScrub.addEventListener('click', e => {
    const duration = el.audioEl.duration;
    if (!duration) return;
    const rect = el.audioScrub.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    el.audioEl.currentTime = ratio * duration;
  });

  async function render() {
    await ensureChaptersIndex();
    const chapterData = await ensureChapter(state.chapter);
    const verseObj = chapterData.verses.find(v => v.verse_number === state.verse);
    if (!verseObj) {
      state.verse = 1;
      return render();
    }

    el.verseCard.classList.add('fade');
    requestAnimationFrame(() => {
      el.chapterName.textContent = `${state.chapter}. ${chapterData.name}`;
      el.verseLoc.textContent = `Verse ${state.verse} of ${chapterData.verse_count}`;
      el.sanskrit.textContent = verseObj.sanskrit;
      el.transliteration.textContent = verseObj.transliteration;
      el.translation.textContent = currentTranslation(verseObj);
      el.langBtn.textContent = state.lang === 'hindi' ? 'हिं' : 'EN';
      renderExtras(verseObj);
      loadAudio(state.chapter, state.verse);

      const totalVerses = state.chapters.reduce((sum, c) => sum + c.verse_count, 0);
      const versesBefore = state.chapters
        .filter(c => c.chapter_number < state.chapter)
        .reduce((sum, c) => sum + c.verse_count, 0);
      const pct = ((versesBefore + state.verse) / totalVerses) * 100;
      el.progress.style.setProperty('--pct', pct + '%');

      el.prevBtn.disabled = state.chapter === 1 && state.verse === 1;
      const lastChapter = state.chapters[state.chapters.length - 1];
      el.nextBtn.disabled = state.chapter === lastChapter.chapter_number && state.verse === chapterData.verse_count;

      el.verseArea.scrollTop = 0;
      el.verseCard.classList.remove('fade');
      savePosition();
    });
  }
  el.verseArea = document.getElementById('verseArea');

  async function goNext() {
    const chapterData = await ensureChapter(state.chapter);
    if (state.verse < chapterData.verse_count) {
      state.verse += 1;
    } else {
      const idx = state.chapters.findIndex(c => c.chapter_number === state.chapter);
      if (idx < state.chapters.length - 1) {
        state.chapter = state.chapters[idx + 1].chapter_number;
        state.verse = 1;
      } else {
        return;
      }
    }
    render();
  }

  async function goPrev() {
    if (state.verse > 1) {
      state.verse -= 1;
    } else {
      const idx = state.chapters.findIndex(c => c.chapter_number === state.chapter);
      if (idx > 0) {
        state.chapter = state.chapters[idx - 1].chapter_number;
        const prevChapterData = await ensureChapter(state.chapter);
        state.verse = prevChapterData.verse_count;
      } else {
        return;
      }
    }
    render();
  }

  function jumpTo(chapterNum, verseNum) {
    state.chapter = chapterNum;
    state.verse = verseNum;
    closePicker();
    render();
  }

  async function buildPicker() {
    await ensureChaptersIndex();
    el.pickerBody.innerHTML = '';
    state.chapters.forEach(c => {
      const row = document.createElement('button');
      row.className = 'chapter-row';
      row.innerHTML = `
        <span class="num">${c.chapter_number}</span>
        <span class="info">
          <div class="cname">${c.name}</div>
          <div class="ccount">${c.verse_count} verses</div>
        </span>
      `;
      const grid = document.createElement('div');
      grid.className = 'verse-grid';
      grid.style.display = 'none';

      row.addEventListener('click', () => {
        const isOpen = grid.style.display !== 'none';
        el.pickerBody.querySelectorAll('.verse-grid').forEach(g => g.style.display = 'none');
        if (!isOpen) {
          if (!grid.dataset.built) {
            for (let v = 1; v <= c.verse_count; v++) {
              const vb = document.createElement('button');
              vb.textContent = v;
              if (c.chapter_number === state.chapter && v === state.verse) vb.classList.add('active');
              vb.addEventListener('click', () => jumpTo(c.chapter_number, v));
              grid.appendChild(vb);
            }
            grid.dataset.built = '1';
          }
          grid.style.display = 'grid';
          row.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });

      el.pickerBody.appendChild(row);
      el.pickerBody.appendChild(grid);
    });
  }

  function openPicker() {
    buildPicker();
    el.pickerOverlay.classList.add('open');
  }

  function closePicker() {
    el.pickerOverlay.classList.remove('open');
  }

  function toggleLang() {
    state.lang = state.lang === 'hindi' ? 'english' : 'hindi';
    localStorage.setItem(STORAGE_LANG, state.lang);
    render();
  }

  // --- swipe gestures ---
  let touchStartX = 0, touchStartY = 0;
  el.verseCard.addEventListener('touchstart', e => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  el.verseCard.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) goNext(); else goPrev();
    }
  }, { passive: true });

  // --- wiring ---
  el.prevBtn.addEventListener('click', goPrev);
  el.nextBtn.addEventListener('click', goNext);
  el.menuBtn.addEventListener('click', openPicker);
  el.closePickerBtn.addEventListener('click', closePicker);
  el.pickerOverlay.addEventListener('click', e => {
    if (e.target === el.pickerOverlay) closePicker();
  });
  el.langBtn.addEventListener('click', toggleLang);
  el.wordMeaningsToggle.addEventListener('click', () => toggleExtra(el.wordMeaningsSection, el.wordMeaningsList));
  el.commentaryToggle.addEventListener('click', () => toggleExtra(el.commentarySection, el.commentaryText));
  el.audioPlayBtn.addEventListener('click', toggleAudioPlay);

  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') goNext();
    if (e.key === 'ArrowLeft') goPrev();
    if (e.key === 'Escape') closePicker();
  });

  // --- init ---
  loadPosition();
  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js').catch(() => {});
    });
  }
})();
