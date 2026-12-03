/**
 * Music Playlist — Circular Doubly Linked List Frontend
 * Mirrors every pointer operation and edge case in ../playlist.c
 */

class SongNode {
  constructor(id, title, artist, durationSec) {
    this.id = id;
    this.title = title;
    this.artist = artist || 'Unknown Artist';
    this.durationSec = durationSec;
    this.prev = this;
    this.next = this;
  }
}

class CircularDoublyLinkedList {
  constructor() {
    this.head = null;
    this.current = null;
    this.nextId = 1;
    this.size = 0;
    this.repeatAll = true;
  }

  makeSong(title, artist, durationSec) {
    return new SongNode(this.nextId++, title, artist, durationSec);
  }

  linkAfter(pos, node) {
    const nxt = pos.next;
    node.prev = pos;
    node.next = nxt;
    pos.next = node;
    nxt.prev = node;
  }

  insertEmpty(node) {
    node.next = node;
    node.prev = node;
    this.head = node;
    this.current = node;
    this.size = 1;
  }

  insertAtEnd(node) {
    if (!this.head) {
      this.insertEmpty(node);
      return;
    }
    this.linkAfter(this.head.prev, node);
    this.size++;
  }

  insertAtBeginning(node) {
    if (!this.head) {
      this.insertEmpty(node);
      return;
    }
    this.linkAfter(this.head.prev, node);
    this.head = node;
    this.size++;
  }

  insertAfterCurrent(node) {
    if (!this.current) {
      this.insertEmpty(node);
      return;
    }
    this.linkAfter(this.current, node);
    this.size++;
  }

  findById(id) {
    if (!this.head) return null;
    let p = this.head;
    do {
      if (p.id === id) return p;
      p = p.next;
    } while (p !== this.head);
    return null;
  }

  findByTitle(title) {
    if (!this.head) return { node: null, steps: 0 };
    let p = this.head;
    let steps = 0;
    do {
      steps++;
      if (p.title === title) return { node: p, steps };
      p = p.next;
    } while (p !== this.head);
    return { node: null, steps };
  }

  deleteSong(node) {
    if (!node || !this.head) return false;
    if (node.next === node) {
      this.head = null;
      this.current = null;
      this.size = 0;
      return true;
    }
    node.prev.next = node.next;
    node.next.prev = node.prev;
    if (this.head === node) this.head = node.next;
    if (this.current === node) this.current = node.next;
    this.size--;
    return true;
  }

  deleteById(id) {
    const node = this.findById(id);
    if (!node) return null;
    this.deleteSong(node);
    return node;
  }

  playNext() {
    if (!this.current) return { ok: false, reason: 'empty' };
    if (!this.repeatAll && this.current.next === this.head) {
      return { ok: false, reason: 'end-of-list' };
    }
    this.current = this.current.next;
    return { ok: true, node: this.current };
  }

  playPrev() {
    if (!this.current) return { ok: false, reason: 'empty' };
    if (!this.repeatAll && this.current === this.head) {
      return { ok: false, reason: 'start-of-list' };
    }
    this.current = this.current.prev;
    return { ok: true, node: this.current };
  }

  clear() {
    this.head = null;
    this.current = null;
    this.size = 0;
    this.nextId = 1;
  }

  toArray() {
    const arr = [];
    if (!this.head) return arr;
    let p = this.head;
    do {
      arr.push(p);
      p = p.next;
    } while (p !== this.head);
    return arr;
  }
}

/* ---------- App State & DOM ---------- */

const playlist = new CircularDoublyLinkedList();
let isPlaying = false;
let elapsedSec = 0;
let playTimer = null;
let highlightedId = null;

const el = {
  statSize: document.getElementById('stat-size'),
  statHead: document.getElementById('stat-head'),
  statCurrent: document.getElementById('stat-current'),
  btnLoadDemo: document.getElementById('btn-load-demo'),
  btnClear: document.getElementById('btn-clear'),
  btnRepeatAll: document.getElementById('btn-repeat-all'),
  repeatAllLabel: document.getElementById('repeat-all-label'),
  playbackBadge: document.getElementById('playback-badge'),
  vinylArt: document.getElementById('vinyl-art'),
  npId: document.getElementById('np-id'),
  npTitle: document.getElementById('np-title'),
  npArtist: document.getElementById('np-artist'),
  timeElapsed: document.getElementById('time-elapsed'),
  timeTotal: document.getElementById('time-total'),
  progressSlider: document.getElementById('progress-slider'),
  btnPrev: document.getElementById('btn-prev'),
  btnPlayPause: document.getElementById('btn-play-pause'),
  iconPlay: document.getElementById('icon-play'),
  iconPause: document.getElementById('icon-pause'),
  btnNext: document.getElementById('btn-next'),
  btnRepeatCurrent: document.getElementById('btn-repeat-current'),
  inputTitle: document.getElementById('input-title'),
  inputArtist: document.getElementById('input-artist'),
  inputDuration: document.getElementById('input-duration'),
  formError: document.getElementById('form-error'),
  insertButtons: document.querySelectorAll('[data-insert]'),
  queueCount: document.getElementById('queue-count'),
  songList: document.getElementById('song-list'),
  searchInput: document.getElementById('search-input'),
  btnSearch: document.getElementById('btn-search'),
  searchStatus: document.getElementById('search-status'),
  svgEdges: document.getElementById('svg-edges'),
  svgNodes: document.getElementById('svg-nodes'),
  emptyRingOverlay: document.getElementById('empty-ring-overlay'),
  traceLog: document.getElementById('trace-log'),
  btnClearLog: document.getElementById('btn-clear-log'),
};

/* ---------- Helpers ---------- */

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function logTrace(op, msg, level = 'info') {
  const now = new Date().toLocaleTimeString([], { hour12: false });
  const row = document.createElement('div');
  row.className = `trace-entry ${level}`;
  row.innerHTML = `<span class="trace-time">[${now}]</span><span class="trace-op">${escapeHtml(op)}</span><span class="trace-msg">${escapeHtml(msg)}</span>`;
  el.traceLog.prepend(row);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function stopTimer() {
  if (playTimer) {
    clearInterval(playTimer);
    playTimer = null;
  }
}

function setPlaying(playing) {
  if (playing && !playlist.current) return;
  isPlaying = playing;
  stopTimer();
  if (isPlaying) {
    playTimer = setInterval(() => {
      if (!playlist.current) {
        setPlaying(false);
        return;
      }
      elapsedSec++;
      if (elapsedSec >= playlist.current.durationSec) {
        const res = playlist.playNext();
        if (res.ok) {
          elapsedSec = 0;
          logTrace('auto_next() O(1)', `current = current->next -> [${res.node.id}] "${res.node.title}"`);
          renderAll();
        } else {
          elapsedSec = playlist.current.durationSec;
          setPlaying(false);
          logTrace('play_next() O(1)', 'End of playlist (Repeat All is OFF). Stopped.', 'warn');
          renderNowPlaying();
        }
      } else {
        renderProgress();
      }
    }, 1000);
  }
  renderNowPlaying();
}

/* ---------- Renderers ---------- */

function renderHeaderStats() {
  el.statSize.textContent = String(playlist.size);
  el.statHead.textContent = playlist.head ? `[${playlist.head.id}]` : 'NULL';
  el.statCurrent.textContent = playlist.current ? `[${playlist.current.id}]` : 'NULL';
}

function renderProgress() {
  const curr = playlist.current;
  if (!curr) {
    el.timeElapsed.textContent = '0:00';
    el.timeTotal.textContent = '0:00';
    el.progressSlider.max = 100;
    el.progressSlider.value = 0;
    el.progressSlider.disabled = true;
    return;
  }
  el.progressSlider.disabled = false;
  el.progressSlider.max = curr.durationSec;
  el.progressSlider.value = Math.min(elapsedSec, curr.durationSec);
  el.timeElapsed.textContent = formatTime(elapsedSec);
  el.timeTotal.textContent = formatTime(curr.durationSec);
}

function renderNowPlaying() {
  const curr = playlist.current;
  el.btnRepeatAll.classList.toggle('off', !playlist.repeatAll);
  el.btnRepeatAll.setAttribute('aria-pressed', String(playlist.repeatAll));
  el.repeatAllLabel.textContent = playlist.repeatAll ? 'ON' : 'OFF';

  el.playbackBadge.textContent = isPlaying ? 'PLAYING' : 'PAUSED';
  el.playbackBadge.classList.toggle('playing', isPlaying);
  el.vinylArt.classList.toggle('spinning', isPlaying && !!curr);
  el.iconPlay.classList.toggle('hidden', isPlaying);
  el.iconPause.classList.toggle('hidden', !isPlaying);

  if (!curr) {
    el.npId.textContent = '[--]';
    el.npTitle.textContent = 'Nothing is playing';
    el.npArtist.textContent = 'Playlist empty — load demo or add a song';
  } else {
    el.npId.textContent = `[${curr.id}] · prev:[${curr.prev.id}] next:[${curr.next.id}]`;
    el.npTitle.textContent = curr.title;
    el.npArtist.textContent = `${curr.artist} (${curr.durationSec} sec)`;
  }
  renderProgress();
}

function renderQueue() {
  const songs = playlist.toArray();
  el.queueCount.textContent = `(${songs.length})`;
  el.songList.innerHTML = '';

  if (songs.length === 0) {
    const li = document.createElement('li');
    li.className = 'muted small-text';
    li.style.padding = '10px 4px';
    li.textContent = 'Playlist is empty.';
    el.songList.appendChild(li);
    return;
  }

  for (const song of songs) {
    const isCurrent = song === playlist.current;
    const isHighlighted = song.id === highlightedId;
    const li = document.createElement('li');
    li.className = `song-item${isCurrent ? ' is-current' : ''}${isHighlighted ? ' is-highlighted' : ''}`;

    const left = document.createElement('div');
    left.className = 'song-item-left';
    left.innerHTML = `
      <span class="song-marker mono">${isCurrent ? '>' : ' '}</span>
      <div class="song-info">
        <div class="song-name">[${song.id}] ${escapeHtml(song.title)}</div>
        <div class="song-sub">${escapeHtml(song.artist)} · ${song.durationSec}s</div>
      </div>
    `;

    const actions = document.createElement('div');
    actions.className = 'song-actions';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'mini-btn';
    playBtn.textContent = isCurrent ? 'Playing' : 'Play';
    playBtn.addEventListener('click', () => {
      playlist.current = song;
      elapsedSec = 0;
      highlightedId = null;
      logTrace('select()', `current = node[${song.id}] "${song.title}"`);
      setPlaying(true);
      renderAll();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'mini-btn del';
    delBtn.textContent = 'Del';
    delBtn.title = `Delete song [${song.id}]`;
    delBtn.addEventListener('click', () => handleDeleteById(song.id));

    actions.append(playBtn, delBtn);
    li.append(left, actions);
    el.songList.appendChild(li);
  }
}

/* ---------- SVG Ring Visualizer ---------- */

function createSvgEl(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function renderVisualizer() {
  el.svgEdges.innerHTML = '';
  el.svgNodes.innerHTML = '';

  const songs = playlist.toArray();
  const n = songs.length;
  el.emptyRingOverlay.classList.toggle('hidden', n > 0);
  if (n === 0) return;

  const cx = 340;
  const cy = 230;
  const radius = n === 1 ? 0 : n === 2 ? 135 : Math.min(165, 115 + n * 7);
  const nodeW = 128;
  const nodeH = 60;

  const positions = songs.map((_, i) => {
    if (n === 1) return { x: cx, y: cy };
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    };
  });

  // Draw edges first
  if (n === 1) {
    // Self-loop for next (top) and prev (bottom)
    el.svgEdges.appendChild(
      createSvgEl('path', {
        d: `M ${cx - 28} ${cy - nodeH / 2} C ${cx - 55} ${cy - 105}, ${cx + 55} ${cy - 105}, ${cx + 28} ${cy - nodeH / 2 - 2}`,
        fill: 'none',
        stroke: '#22d3ee',
        'stroke-width': 2.2,
        'marker-end': 'url(#arrow-next)',
      })
    );
    el.svgEdges.appendChild(
      createSvgEl('path', {
        d: `M ${cx + 28} ${cy + nodeH / 2} C ${cx + 55} ${cy + 105}, ${cx - 55} ${cy + 105}, ${cx - 28} ${cy + nodeH / 2 + 2}`,
        fill: 'none',
        stroke: '#f59e0b',
        'stroke-width': 2,
        'stroke-dasharray': '5 3',
        'marker-end': 'url(#arrow-prev)',
      })
    );
  } else {
    for (let i = 0; i < n; i++) {
      const a = positions[i];
      const b = positions[(i + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      const nx = -uy;
      const ny = ux;

      // Trim endpoints so arrows touch outside the node box
      const pad = 48;
      const sxNext = a.x + ux * pad + nx * 8;
      const syNext = a.y + uy * pad + ny * 8;
      const exNext = b.x - ux * pad + nx * 8;
      const eyNext = b.y - uy * pad + ny * 8;
      const mxNext = (sxNext + exNext) / 2 + nx * 24;
      const myNext = (syNext + eyNext) / 2 + ny * 24;

      el.svgEdges.appendChild(
        createSvgEl('path', {
          d: `M ${sxNext.toFixed(1)} ${syNext.toFixed(1)} Q ${mxNext.toFixed(1)} ${myNext.toFixed(1)} ${exNext.toFixed(1)} ${eyNext.toFixed(1)}`,
          fill: 'none',
          stroke: '#22d3ee',
          'stroke-width': 2.2,
          'marker-end': 'url(#arrow-next)',
        })
      );

      // Prev edge (reverse direction, offset to the other side)
      const sxPrev = b.x - ux * pad - nx * 8;
      const syPrev = b.y - uy * pad - ny * 8;
      const exPrev = a.x + ux * pad - nx * 8;
      const eyPrev = a.y + uy * pad - ny * 8;
      const mxPrev = (sxPrev + exPrev) / 2 - nx * 24;
      const myPrev = (syPrev + eyPrev) / 2 - ny * 24;

      el.svgEdges.appendChild(
        createSvgEl('path', {
          d: `M ${sxPrev.toFixed(1)} ${syPrev.toFixed(1)} Q ${mxPrev.toFixed(1)} ${myPrev.toFixed(1)} ${exPrev.toFixed(1)} ${eyPrev.toFixed(1)}`,
          fill: 'none',
          stroke: '#f59e0b',
          'stroke-width': 1.8,
          'stroke-dasharray': '5 3',
          'marker-end': 'url(#arrow-prev)',
        })
      );
    }
  }

  // Draw nodes
  songs.forEach((song, i) => {
    const pos = positions[i];
    const isHead = song === playlist.head;
    const isCurr = song === playlist.current;
    const isHit = song.id === highlightedId;

    const g = createSvgEl('g', {
      transform: `translate(${pos.x - nodeW / 2}, ${pos.y - nodeH / 2})`,
      style: 'cursor: pointer',
    });

    g.addEventListener('click', () => {
      playlist.current = song;
      elapsedSec = 0;
      highlightedId = null;
      logTrace('jump()', `current = node[${song.id}] "${song.title}"`);
      renderAll();
    });

    const strokeColor = isHit ? '#10b981' : isCurr ? '#22d3ee' : isHead ? '#a78bfa' : 'rgba(148,163,184,0.35)';
    const fillColor = isCurr ? '#132a3a' : '#182133';

    g.appendChild(
      createSvgEl('rect', {
        width: nodeW,
        height: nodeH,
        rx: 10,
        fill: fillColor,
        stroke: strokeColor,
        'stroke-width': isCurr || isHit ? 2.5 : 1.5,
      })
    );

    const shortTitle = song.title.length > 14 ? `${song.title.slice(0, 13)}…` : song.title;
    const titleText = createSvgEl('text', {
      x: nodeW / 2,
      y: 23,
      'text-anchor': 'middle',
      fill: '#f1f5f9',
      'font-size': 12,
      'font-weight': 600,
    });
    titleText.textContent = `[${song.id}] ${shortTitle}`;
    g.appendChild(titleText);

    const ptrText = createSvgEl('text', {
      x: nodeW / 2,
      y: 43,
      'text-anchor': 'middle',
      fill: '#94a3b8',
      'font-size': 10,
      'font-family': 'JetBrains Mono, monospace',
    });
    ptrText.textContent = `p:${song.prev.id} | n:${song.next.id}`;
    g.appendChild(ptrText);

    // Badges above node
    if (isHead) {
      const b = createSvgEl('rect', { x: 4, y: -12, width: 42, height: 16, rx: 4, fill: '#a78bfa' });
      const bt = createSvgEl('text', { x: 25, y: -1, 'text-anchor': 'middle', fill: '#0b0f17', 'font-size': 9, 'font-weight': 700 });
      bt.textContent = 'HEAD';
      g.append(b, bt);
    }
    if (isCurr) {
      const xOff = isHead ? 50 : 4;
      const b = createSvgEl('rect', { x: xOff, y: -12, width: 58, height: 16, rx: 4, fill: '#10b981' });
      const bt = createSvgEl('text', { x: xOff + 29, y: -1, 'text-anchor': 'middle', fill: '#06131c', 'font-size': 9, 'font-weight': 700 });
      bt.textContent = 'CURRENT';
      g.append(b, bt);
    }

    el.svgNodes.appendChild(g);
  });
}

function renderAll() {
  renderHeaderStats();
  renderNowPlaying();
  renderQueue();
  renderVisualizer();
}

/* ---------- Action Handlers ---------- */

function handleInsert(mode) {
  const title = el.inputTitle.value.trim();
  const artist = el.inputArtist.value.trim();
  const dur = Number.parseInt(el.inputDuration.value, 10);

  if (!title) {
    el.formError.textContent = 'Invalid input: title cannot be empty.';
    el.formError.classList.remove('hidden');
    return;
  }
  if (!Number.isInteger(dur) || dur <= 0) {
    el.formError.textContent = 'Invalid input: duration must be a positive integer.';
    el.formError.classList.remove('hidden');
    return;
  }
  el.formError.classList.add('hidden');

  const node = playlist.makeSong(title, artist, dur);
  const wasEmpty = !playlist.head;

  if (mode === 'end') {
    playlist.insertAtEnd(node);
    logTrace('insert_at_end() O(1)', wasEmpty ? `insert_empty([${node.id}])` : `link_after(head->prev, [${node.id}]); size=${playlist.size}`);
  } else if (mode === 'beginning') {
    playlist.insertAtBeginning(node);
    logTrace('insert_at_beginning() O(1)', wasEmpty ? `insert_empty([${node.id}])` : `link_after(head->prev, [${node.id}]); head=[${node.id}]; size=${playlist.size}`);
  } else {
    playlist.insertAfterCurrent(node);
    logTrace('insert_after_current() O(1)', wasEmpty ? `insert_empty([${node.id}])` : `link_after(current, [${node.id}]); size=${playlist.size}`);
  }

  el.inputTitle.value = '';
  el.inputArtist.value = '';
  el.inputDuration.value = '';
  highlightedId = node.id;
  renderAll();
}

function handleDeleteById(id) {
  const wasHead = playlist.head && playlist.head.id === id;
  const wasCurr = playlist.current && playlist.current.id === id;
  const removed = playlist.deleteById(id);
  if (!removed) return;

  if (wasCurr) elapsedSec = 0;
  if (!playlist.current) setPlaying(false);
  if (highlightedId === id) highlightedId = null;

  const note = [
    `unlinked [${id}] "${removed.title}"`,
    wasHead ? `head->${playlist.head ? `[${playlist.head.id}]` : 'NULL'}` : null,
    wasCurr ? `current->${playlist.current ? `[${playlist.current.id}]` : 'NULL'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  logTrace('delete_by_id() O(n)+O(1)', note);
  renderAll();
}

function handleSearch() {
  const query = el.searchInput.value.trim();
  el.searchStatus.classList.remove('hidden', 'found', 'missing');

  if (!playlist.head) {
    el.searchStatus.textContent = 'Playlist is empty.';
    el.searchStatus.classList.add('missing');
    return;
  }
  if (!query) {
    el.searchStatus.textContent = 'Invalid input: empty title.';
    el.searchStatus.classList.add('missing');
    return;
  }

  const { node, steps } = playlist.findByTitle(query);
  if (node) {
    highlightedId = node.id;
    el.searchStatus.textContent = `Found [${node.id}] "${node.title}" — ${node.artist} (${node.durationSec}s) in ${steps} step(s).`;
    el.searchStatus.classList.add('found');
    logTrace('find_by_title() O(n)', `Found [${node.id}] "${node.title}" after ${steps} traversal step(s).`);
  } else {
    highlightedId = null;
    el.searchStatus.textContent = `Not found: "${query}" (checked ${steps} node(s)).`;
    el.searchStatus.classList.add('missing');
    logTrace('find_by_title() O(n)', `Not found: "${query}" after ${steps} step(s).`, 'warn');
  }
  renderQueue();
  renderVisualizer();
}

function loadDemo() {
  setPlaying(false);
  elapsedSec = 0;
  highlightedId = null;
  playlist.clear();
  playlist.repeatAll = true;
  playlist.insertAtEnd(playlist.makeSong('Blinding Lights', 'The Weeknd', 200));
  playlist.insertAtEnd(playlist.makeSong('Levitating', 'Dua Lipa', 203));
  playlist.insertAtEnd(playlist.makeSong('Peaches', 'Justin Bieber', 198));
  playlist.insertAtEnd(playlist.makeSong('Heat Waves', 'Glass Animals', 238));
  playlist.current = playlist.head;
  el.searchStatus.classList.add('hidden');
  logTrace('load_demo()', 'Loaded 4 demo songs. head=[1], current=[1], Repeat All=ON.');
  renderAll();
}

/* ---------- Event Listeners ---------- */

el.btnLoadDemo.addEventListener('click', loadDemo);

el.btnClear.addEventListener('click', () => {
  setPlaying(false);
  elapsedSec = 0;
  highlightedId = null;
  playlist.clear();
  el.searchStatus.classList.add('hidden');
  logTrace('clear_playlist() O(n)', 'Freed all nodes. head=NULL, current=NULL, size=0.', 'warn');
  renderAll();
});

el.btnRepeatAll.addEventListener('click', () => {
  playlist.repeatAll = !playlist.repeatAll;
  logTrace('toggle_repeat_all() O(1)', `Repeat All is now ${playlist.repeatAll ? 'ON' : 'OFF'}.`);
  renderNowPlaying();
});

el.btnPlayPause.addEventListener('click', () => {
  if (!playlist.current) {
    logTrace('play()', 'Playlist is empty.', 'warn');
    return;
  }
  setPlaying(!isPlaying);
});

el.btnNext.addEventListener('click', () => {
  const res = playlist.playNext();
  if (!res.ok) {
    const msg = res.reason === 'empty' ? 'Playlist is empty.' : 'End of playlist (Repeat All is OFF). Staying on last song.';
    logTrace('play_next() O(1)', msg, 'warn');
    return;
  }
  elapsedSec = 0;
  logTrace('play_next() O(1)', `current = current->next -> [${res.node.id}] "${res.node.title}"`);
  renderAll();
});

el.btnPrev.addEventListener('click', () => {
  const res = playlist.playPrev();
  if (!res.ok) {
    const msg = res.reason === 'empty' ? 'Playlist is empty.' : 'Start of playlist (Repeat All is OFF). Staying on first song.';
    logTrace('play_prev() O(1)', msg, 'warn');
    return;
  }
  elapsedSec = 0;
  logTrace('play_prev() O(1)', `current = current->prev -> [${res.node.id}] "${res.node.title}"`);
  renderAll();
});

el.btnRepeatCurrent.addEventListener('click', () => {
  if (!playlist.current) {
    logTrace('repeat_current() O(1)', 'Playlist is empty.', 'warn');
    return;
  }
  elapsedSec = 0;
  logTrace('repeat_current() O(1)', `Repeating [${playlist.current.id}] "${playlist.current.title}"`);
  renderProgress();
});

el.progressSlider.addEventListener('input', (e) => {
  elapsedSec = Number(e.target.value);
  renderProgress();
});

el.insertButtons.forEach((btn) => {
  btn.addEventListener('click', () => handleInsert(btn.dataset.insert));
});

el.btnSearch.addEventListener('click', handleSearch);
el.searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    handleSearch();
  }
});

el.btnClearLog.addEventListener('click', () => {
  el.traceLog.innerHTML = '';
});

/* ---------- Boot ---------- */
loadDemo();
