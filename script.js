var schedule = JSON.parse(localStorage.getItem('my_schedule_clean') || '{}');
var defaultPrefs = { uiStyle: 'default', accentEnabled: false, color: '#2563eb', dark: false, bgType: 'default', bgVal: '', radius: 32, fontStyle: 'normal', bgTapHide: true, gravityEnabled: false };
var prefs = Object.assign({}, defaultPrefs, JSON.parse(localStorage.getItem('my_prefs_v4') || '{}'));
var selectedEditDay = 1;
var dayNames = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
var lastRenderedListHash = '';
var skyDropTimer = null;
var bgReadyTimer = null;
var currentTabIdx = 0;

function triggerSkyDrop() {
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('slide-right', 'slide-left'); });
  document.body.classList.remove('sky-drop', 'bg-ready', 'bg-dimmed');
  void document.body.offsetWidth;
  document.body.classList.add('sky-drop');
  if (skyDropTimer) clearTimeout(skyDropTimer);
  if (bgReadyTimer) clearTimeout(bgReadyTimer);
  bgReadyTimer = setTimeout(function() { document.body.classList.add('bg-ready'); }, 420);
  skyDropTimer = setTimeout(function() { document.body.classList.remove('sky-drop'); }, 900);
}

function savePrefs() {
  try { localStorage.setItem('my_prefs_v4', JSON.stringify(prefs)); }
  catch (err) { alert('Фото слишком большое для памяти, выберите другое.'); }
  applyPrefs();
}

function applyPrefs() {
  var root = document.documentElement.style;
  var isAccentOn = Boolean(prefs.accentEnabled);
  var activeColor = isAccentOn ? prefs.color : (prefs.dark ? '#f8fafc' : '#000000');
  root.setProperty('--accent', activeColor);
  root.setProperty('--radius', prefs.radius + 'px');

  if (prefs.uiStyle === 'tiktok') prefs.uiStyle = 'material';
  document.body.classList.toggle('dark', Boolean(prefs.dark));
  document.body.classList.toggle('accent-off', !isAccentOn);
  document.body.classList.remove('style-liquid', 'style-material', 'font-thin', 'font-bold');
  if (prefs.uiStyle === 'liquid') document.body.classList.add('style-liquid');
  if (prefs.uiStyle === 'material') document.body.classList.add('style-material');

  var fStyle = prefs.fontStyle || 'normal';
  if (fStyle === 'thin') document.body.classList.add('font-thin');
  if (fStyle === 'bold') document.body.classList.add('font-bold');

  document.body.style.backgroundImage = (prefs.bgType === 'image' && prefs.bgVal) ? 'url(' + prefs.bgVal + ')' : 'none';

  document.getElementById('accentToggle').checked = isAccentOn;
  document.getElementById('accentColorsRow').classList.toggle('disabled', !isAccentOn);
  document.getElementById('darkToggle').checked = Boolean(prefs.dark);
  document.getElementById('customColorInp').value = prefs.color;
  document.getElementById('radSlider').value = prefs.radius;
  document.getElementById('radVal').innerText = prefs.radius;
  var bgTapEl = document.getElementById('bgTapToggle');
  if (bgTapEl) bgTapEl.checked = Boolean(prefs.bgTapHide);
  var gravEl = document.getElementById('gravityToggle');
  if (gravEl) gravEl.checked = Boolean(prefs.gravityEnabled);
  var shakeBtn = document.getElementById('shakeTestBtn');
  if (shakeBtn) shakeBtn.style.display = prefs.gravityEnabled ? 'flex' : 'none';

  document.querySelectorAll('.theme-card').forEach(function(c) { c.classList.remove('active'); });
  var activeCard = document.getElementById('theme-' + prefs.uiStyle);
  if (activeCard) activeCard.classList.add('active');

  document.querySelectorAll('.font-btn').forEach(function(b) { b.classList.remove('active'); });
  var activeFontBtn = document.getElementById('font-' + fStyle);
  if (activeFontBtn) activeFontBtn.classList.add('active');
}

function toggleAccent() { prefs.accentEnabled = document.getElementById('accentToggle').checked; savePrefs(); }
function setUiStyle(st) { prefs.uiStyle = st; savePrefs(); triggerSkyDrop(); }
function setColor(hex) { prefs.color = hex; prefs.accentEnabled = true; savePrefs(); }
function toggleDark() { prefs.dark = document.getElementById('darkToggle').checked; savePrefs(); }
function setRadius(val) { prefs.radius = Number(val); savePrefs(); }
function setFontStyle(st) { prefs.fontStyle = st; savePrefs(); }
function toggleBgTapFeature() {
  prefs.bgTapHide = document.getElementById('bgTapToggle').checked;
  if (!prefs.bgTapHide) { document.body.classList.remove('bg-dimmed'); document.body.classList.add('bg-ready'); }
  savePrefs();
}
function toggleGravityFeature() {
  prefs.gravityEnabled = document.getElementById('gravityToggle').checked;
  if (!prefs.gravityEnabled && gravActive) restoreGravity();
  if (prefs.gravityEnabled && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
    DeviceMotionEvent.requestPermission().catch(function() {});
  }
  savePrefs();
}

function uploadBgImage(inp) {
  if (!inp.files || !inp.files.length) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    var img = new Image();
    img.onload = function() {
      var cvs = document.createElement('canvas');
      var maxW = 900, scale = Math.min(1, maxW / img.width);
      cvs.width = img.width * scale; cvs.height = img.height * scale;
      cvs.getContext('2d').drawImage(img, 0, 0, cvs.width, cvs.height);
      prefs.bgType = 'image'; prefs.bgVal = cvs.toDataURL('image/jpeg', 0.72);
      savePrefs();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(inp.files.item(0));
}

function resetCustomization() {
  prefs = Object.assign({}, defaultPrefs);
  localStorage.removeItem('home_cards_pos_v1');
  document.querySelectorAll('.home-card-draggable').forEach(function(el) { el.style.left = '0px'; el.style.top = '0px'; });
  savePrefs();
  triggerSkyDrop();
}

var homeWidgets = JSON.parse(localStorage.getItem('home_widgets_v1') || '[]');
var draftWidget = { img: '', shape: 'square', size: 145 };
var shapeLabels = { square: 'Квадрат', circle: 'Круг', heart: 'Сердце', star: 'Звезда', wide: 'Широкий' };

function updateWidgetPreview() {
  var wrap = document.getElementById('widgetPreviewWrap'), box = document.getElementById('widgetPreviewBox'), imgEl = document.getElementById('widgetPreviewImg');
  if (!wrap || !box || !imgEl) return;
  if (!draftWidget.img) { wrap.style.display = 'none'; return; }
  wrap.style.display = 'flex'; imgEl.src = draftWidget.img;
  box.className = 'home-photo-widget shape-' + draftWidget.shape;
  box.style.width = (draftWidget.shape === 'wide' ? Math.round(draftWidget.size * 1.45) : draftWidget.size) + 'px';
  box.style.height = draftWidget.size + 'px';
}

function selectWidgetPhoto(inp) {
  if (!inp.files || !inp.files.length) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    var img = new Image();
    img.onload = function() {
      var cvs = document.createElement('canvas');
      var maxSide = 420, scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      cvs.width = img.width * scale; cvs.height = img.height * scale;
      cvs.getContext('2d').drawImage(img, 0, 0, cvs.width, cvs.height);
      draftWidget.img = cvs.toDataURL('image/jpeg', 0.8);
      updateWidgetPreview();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(inp.files.item(0));
}

function selectWidgetShape(shape, btn) {
  draftWidget.shape = shape;
  document.querySelectorAll('#widgetShapeGrid .shape-card').forEach(function(c) { c.classList.remove('active'); });
  btn.classList.add('active'); updateWidgetPreview();
}

function selectWidgetSize(sz, btn) {
  draftWidget.size = Number(sz);
  document.querySelectorAll('#widgetSizeGrid .font-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active'); updateWidgetPreview();
}

function addHomeWidget() {
  if (!draftWidget.img) return alert('Сначала выберите фото для виджета!');
  var id = 'w_' + Date.now();
  homeWidgets.push({ id: id, img: draftWidget.img, shape: draftWidget.shape, size: draftWidget.size });
  try { localStorage.setItem('home_widgets_v1', JSON.stringify(homeWidgets)); }
  catch (err) { homeWidgets.pop(); return alert('Память заполнена, удалите старый виджет.'); }
  draftWidget.img = ''; document.getElementById('widgetFileInp').value = '';
  updateWidgetPreview(); renderHomeWidgets(); renderWidgetsManager();
  alert('Виджет добавлен на Главный экран!');
}

function deleteHomeWidget(id) {
  homeWidgets = homeWidgets.filter(function(w) { return w.id !== id; });
  localStorage.setItem('home_widgets_v1', JSON.stringify(homeWidgets));
  var savedPos = JSON.parse(localStorage.getItem('home_cards_pos_v1') || '{}');
  delete savedPos[id];
  localStorage.setItem('home_cards_pos_v1', JSON.stringify(savedPos));
  renderHomeWidgets(); renderWidgetsManager();
}

function renderWidgetsManager() {
  var listBox = document.getElementById('activeWidgetsList');
  if (!listBox) return;
  listBox.innerHTML = homeWidgets.length ? '' : '<div style="color:var(--subtext);font-size:13px;padding-left:6px;">Пока нет добавленных виджетов</div>';
  homeWidgets.forEach(function(w, idx) {
    var row = document.createElement('div'); row.className = 'lesson-item';
    row.innerHTML = '<div style="display:flex;align-items:center;gap:12px;"><img src="' + w.img + '" style="width:44px;height:44px;border-radius:12px;object-fit:cover;"><div><div class="l-subj">Виджет #' + (idx + 1) + '</div><div class="l-meta">Форма: ' + (shapeLabels[w.shape] || w.shape) + ' · ' + w.size + 'px</div></div></div>';
    var delBtn = document.createElement('button'); delBtn.className = 'btn-del'; delBtn.innerText = 'Удалить';
    delBtn.onclick = function() { deleteHomeWidget(w.id); };
    row.appendChild(delBtn); listBox.appendChild(row);
  });
}

function renderHomeWidgets() {
  var page = document.getElementById('pageHome');
  page.querySelectorAll('.home-photo-widget').forEach(function(el) { el.remove(); });
  homeWidgets.forEach(function(w) {
    var el = document.createElement('div');
el.className = 'home-photo-widget shape-' + w.shape;
el.setAttribute('data-drag-key', w.id);
el.style.width = (w.shape === 'wide' ? Math.round(w.size * 1.45) : w.size) + 'px';
el.style.height = w.size + 'px';
var img = document.createElement('img'); img.src = w.img;
el.appendChild(img); page.appendChild(el);
});
initHomeCardDrag();
}
function initHomeCardDrag() {
var savedPos = JSON.parse(localStorage.getItem('home_cards_pos_v1') || '{}');
var page = document.getElementById('pageHome');
var cards = Array.from(document.querySelectorAll('#pageHome .status-card, #pageHome .mid-summary, #pageHome .home-photo-widget'));
function clampCardPosition(card, idx, nextX, nextY) {
var pageRect = page.getBoundingClientRect();
var nav = document.querySelector('.bottom-nav');
var navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight - 96;
var curX = parseFloat(card.style.left) || 0, curY = parseFloat(card.style.top) || 0;
var rect = card.getBoundingClientRect();
var baseLeft = rect.left - curX, baseTop = rect.top - curY;
var minX = (pageRect.left + 14) - baseLeft, maxX = (pageRect.right - 14 - rect.width) - baseLeft;
var minY = 14 - baseTop, maxY = (navTop - 14 - rect.height) - baseTop;
nextX = Math.max(minX, Math.min(maxX, nextX));
nextY = Math.max(minY, Math.min(maxY, nextY));
var gap = 12;
cards.forEach(function(other, oIdx) {
if (oIdx === idx) return;
var oRect = other.getBoundingClientRect();
var myL = baseLeft + nextX, myR = myL + rect.width, myT = baseTop + nextY, myB = myT + rect.height;
if (myR + gap > oRect.left && myL - gap < oRect.right && myB + gap > oRect.top && myT - gap < oRect.bottom) {
var curL = baseLeft + curX, curR = curL + rect.width, curT = baseTop + curY, curB = curT + rect.height;
if (curB + gap <= oRect.top) nextY = (oRect.top - gap - rect.height) - baseTop;
else if (curT - gap >= oRect.bottom) nextY = (oRect.bottom + gap) - baseTop;
else if (curR + gap <= oRect.left) nextX = (oRect.left - gap - rect.width) - baseLeft;
else if (curL - gap >= oRect.right) nextX = (oRect.right + gap) - baseLeft;
}
});
return { x: Math.max(minX, Math.min(maxX, nextX)), y: Math.max(minY, Math.min(maxY, nextY)) };
}
cards.forEach(function(card, idx) {
var key = card.getAttribute('data-drag-key') || ('card_' + idx);
card.classList.add('home-card-draggable');
if (savedPos[key]) { card.style.left = savedPos[key].x + 'px'; card.style.top = savedPos[key].y + 'px'; }
if (card.getAttribute('data-drag-bound')) return;
card.setAttribute('data-drag-bound', '1');
var holdTimer = null, isDragging = false, startX = 0, startY = 0, origX = 0, origY = 0;
card.addEventListener('pointerdown', function(e) {
if ((e.button && e.button !== 0) || gravActive) return;
e.stopPropagation();
startX = e.clientX; startY = e.clientY;
origX = parseFloat(card.style.left) || 0; origY = parseFloat(card.style.top) || 0;
holdTimer = setTimeout(function() {
isDragging = true; card.classList.add('is-dragging'); card.style.transform = 'scale(1.03)';
if (navigator.vibrate) navigator.vibrate(25);
try { card.setPointerCapture(e.pointerId); } catch (err) {}
}, 240);
});
card.addEventListener('pointermove', function(e) {
var dx = e.clientX - startX, dy = e.clientY - startY;
if (!isDragging) { if (Math.hypot(dx, dy) > 10 && holdTimer) { clearTimeout(holdTimer); holdTimer = null; } return; }
e.preventDefault();
var pos = clampCardPosition(card, idx, origX + dx, origY + dy);
card.style.left = pos.x + 'px'; card.style.top = pos.y + 'px';
});
function finishDrag(e) {
if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
if (!isDragging) return;
isDragging = false; card.classList.remove('is-dragging'); card.style.transform = '';
try { card.releasePointerCapture(e.pointerId); } catch (err) {}
var curPos = JSON.parse(localStorage.getItem('home_cards_pos_v1') || '{}');
curPos[key] = { x: parseFloat(card.style.left) || 0, y: parseFloat(card.style.top) || 0 };
localStorage.setItem('home_cards_pos_v1', JSON.stringify(curPos));
}
card.addEventListener('pointerup', finishDrag);
card.addEventListener('pointercancel', finishDrag);
});
}
function drawSecretGooseSticker() {
var cvs = document.getElementById('secretGooseCanvas');
if (!cvs || cvs.getAttribute('data-drawn')) return;
cvs.setAttribute('data-drawn', '1');
var ctx = cvs.getContext('2d');
ctx.clearRect(0, 0, 260, 260);
ctx.fillStyle = '#ffffff';
ctx.beginPath(); ctx.ellipse(115, 152, 62, 34, -0.08, 0, Math.PI * 2); ctx.fill();
ctx.beginPath(); ctx.moveTo(58, 146); ctx.lineTo(26, 114); ctx.lineTo(44, 156); ctx.closePath(); ctx.fill();
ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.strokeStyle = '#ffffff';
ctx.beginPath(); ctx.moveTo(164, 148); ctx.quadraticCurveTo(188, 134, 212, 138); ctx.stroke();
ctx.beginPath(); ctx.arc(214, 138, 15, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(216, 133, 2.8, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(226, 134); ctx.lineTo(250, 140); ctx.lineTo(226, 147); ctx.closePath(); ctx.fill();
ctx.fillStyle = '#c2410c'; ctx.beginPath(); ctx.moveTo(226, 143); ctx.lineTo(245, 148); ctx.lineTo(226, 151); ctx.closePath(); ctx.fill();
ctx.strokeStyle = '#f97316'; ctx.lineWidth = 7;
ctx.beginPath(); ctx.moveTo(78, 178); ctx.lineTo(56, 206); ctx.lineTo(74, 214); ctx.stroke();
ctx.beginPath(); ctx.moveTo(152, 176); ctx.lineTo(176, 196); ctx.lineTo(194, 192); ctx.stroke();
ctx.fillStyle = '#4d7c0f'; ctx.fillRect(92, 116, 10, 16); ctx.fillRect(122, 116, 10, 16);
ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.roundRect(74, 68, 78, 52, 14); ctx.fill();
ctx.fillStyle = '#65a30d'; ctx.beginPath(); ctx.arc(92, 92, 8, 0, Math.PI * 2); ctx.arc(146, 98, 8, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#4d7c0f'; ctx.beginPath(); ctx.ellipse(122, 54, 42, 28, 0.08, 0, Math.PI * 2); ctx.fill();
ctx.beginPath(); ctx.arc(118, 34, 15, 0, Math.PI * 2); ctx.arc(148, 38, 14, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(120, 36, 9, 0, Math.PI * 2); ctx.arc(148, 40, 8.5, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(122, 36, 4.8, 0, Math.PI * 2); ctx.arc(150, 40, 4.5, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(134, 54, 24, 0.15, Math.PI - 0.25); ctx.stroke();
ctx.fillStyle = '#fca5a5'; ctx.beginPath(); ctx.ellipse(135, 66, 14, 6, 0.1, 0, Math.PI); ctx.fill();
}
function hideSecretGoose() {
var ov = document.getElementById('secretGooseOverlay');
if (ov) ov.classList.remove('show');
}
function initEmptySpaceBgToggle() {
drawSecretGooseSticker();
var ov = document.getElementById('secretGooseOverlay');
if (ov) ov.addEventListener('click', hideSecretGoose);
var tapStartX = 0, tapStartY = 0, holdTimer = null, holdTriggered = false;
document.addEventListener('pointerdown', function(e) {
if (!prefs.bgTapHide || gravActive) return;
if (!document.getElementById('pageHome').classList.contains('active')) return;
if (e.target.closest('.home-card-draggable, .bottom-nav, button, input, label, a, #secretGooseOverlay, #shakeTestBtn')) return;
tapStartX = e.clientX; tapStartY = e.clientY; holdTriggered = false;
if (holdTimer) clearTimeout(holdTimer);
holdTimer = setTimeout(function() {
holdTriggered = true;
if (navigator.vibrate) navigator.vibrate(30);
var overlay = document.getElementById('secretGooseOverlay');
if (overlay) overlay.classList.toggle('show');
}, 450);
});
document.addEventListener('pointermove', function(e) {
if (holdTimer && Math.hypot(e.clientX - tapStartX, e.clientY - tapStartY) > 10) { clearTimeout(holdTimer); holdTimer = null; }
});
document.addEventListener('pointerup', function(e) {
if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
if (holdTriggered || !prefs.bgTapHide || gravActive) return;
if (!document.getElementById('pageHome').classList.contains('active')) return;
if (Math.hypot(e.clientX - tapStartX, e.clientY - tapStartY) > 10) return;
if (e.target.closest('.home-card-draggable, .bottom-nav, button, input, label, a, #shakeTestBtn')) return;
var overlay = document.getElementById('secretGooseOverlay');
if (overlay && overlay.classList.contains('show')) { overlay.classList.remove('show'); return; }
var isHidden = document.body.classList.contains('bg-dimmed');
document.body.classList.toggle('bg-dimmed', !isHidden);
document.body.classList.toggle('bg-ready', isHidden);
});
}
var gravActive = false, gravRestoring = false, gravItems = new Array(), gravRaf = null, lastShakeTime = 0;
function collectGravityTargets() {
  var activePage = document.querySelector('.page.active');
  if (!activePage) return new Array();
  var list = Array.from(activePage.querySelectorAll('.status-card, .mid-summary, .home-photo-widget, .game-card, .box, .lesson-item, .section-title'));

  var bgSelector = prefs.uiStyle === 'liquid' ? '.gb-wrap' : (prefs.uiStyle === 'material' ? '.m3-bg-gear' : '.def-part');
  Array.from(document.querySelectorAll(bgSelector)).forEach(function(bgEl) {
    bgEl.dataset.isBgShape = '1';
    list.push(bgEl);
  });

  return list.filter(function(el) {
    var r = el.getBoundingClientRect();
    return r.width > 10 && r.height > 10;
  });
}
function triggerGravityShake() {
if (!prefs.gravityEnabled) return;
if (gravActive || gravRestoring) { if (!gravRestoring) restoreGravity(); return; }
var targets = collectGravityTargets();
if (!targets.length) return;
document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('slide-right', 'slide-left'); });
document.body.classList.remove('sky-drop');
gravActive = true; gravRestoring = false;
var fab = document.getElementById('shakeTestBtn');
if (fab) fab.classList.add('active-grav');
if (navigator.vibrate) navigator.vibrate([25, 35, 25]);
  gravItems = targets.map(function(el) {
    var isBg = el.dataset.isBgShape === '1';
    var rect = el.getBoundingClientRect();
    el.classList.remove('grav-restoring');
    if (el.classList.contains('bottom-nav')) {
      el.style.left = rect.left + 'px';
      el.style.top = rect.top + 'px';
      el.style.bottom = 'auto';
      el.style.width = rect.width + 'px';
    }
    el.classList.add(isBg ? 'grav-bg-falling' : 'grav-falling');
    var item = {
      el: el,
      isBg: isBg,
      baseL: rect.left, baseT: rect.top,
      w: rect.width, h: rect.height,
      x: 0, y: 0,
      vx: (Math.random() - 0.5) * (isBg ? 1.4 : 1.8),
      vy: -0.2 - Math.random() * 0.5,
      ang: 0,
      vang: (Math.random() - 0.5) * (isBg ? 0.6 : 0.8),
      grabbed: false, gx: 0, gy: 0
    };
    if (!isBg && !el.getAttribute('data-grav-touch')) {
      el.setAttribute('data-grav-touch', '1');
      el.addEventListener('pointerdown', function(e) {
        if (!gravActive || gravRestoring) return;
        e.stopPropagation();
        item.grabbed = true;
        item.gx = e.clientX - item.x;
        item.gy = e.clientY - item.y;
        item.vx = 0; item.vy = 0;
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      });
      el.addEventListener('pointermove', function(e) {
        if (!item.grabbed) return;
        e.preventDefault();
        var pad = 10;
        var W = document.documentElement.clientWidth || window.innerWidth;
        var H = document.documentElement.clientHeight || window.innerHeight;
        var nx = Math.max(pad - item.baseL, Math.min(W - pad - item.w - item.baseL, e.clientX - item.gx));
        var ny = Math.max(pad - item.baseT, Math.min(H - pad - item.h - item.baseT, e.clientY - item.gy));
        item.vx = Math.max(-7, Math.min(7, (nx - item.x) * 0.25));
        item.vy = Math.max(-7, Math.min(7, (ny - item.y) * 0.25));
        item.x = nx;
        item.y = ny;
      });
      el.addEventListener('pointerup', function(e) {
        if (!item.grabbed) return;
        item.grabbed = false;
        try { el.releasePointerCapture(e.pointerId); } catch (err) {}
      });
    }
    return item;
  });

if (gravRaf) cancelAnimationFrame(gravRaf);
gravRaf = requestAnimationFrame(stepGravityPhysics);
}
function stepGravityPhysics() {
if (!gravActive) return;
var pad = 10, W = document.documentElement.clientWidth || window.innerWidth, H = document.documentElement.clientHeight || window.innerHeight;
if (gravRestoring) {
var allSettled = true;
gravItems.forEach(function(it) {
it.vx = (it.vx + (0 - it.x) * 0.045) * 0.84;
it.vy = (it.vy + (0 - it.y) * 0.045) * 0.84;
it.vang = (it.vang + (0 - it.ang) * 0.05) * 0.82;
it.x += it.vx; it.y += it.vy; it.ang += it.vang;
if (Math.abs(it.x) > 0.3 || Math.abs(it.y) > 0.3 || Math.abs(it.vx) > 0.15 || Math.abs(it.vy) > 0.15 || Math.abs(it.ang) > 0.2) allSettled = false;
it.el.style.transform = 'translate3d(' + it.x.toFixed(1) + 'px,' + it.y.toFixed(1) + 'px,0) rotate(' + it.ang.toFixed(1) + 'deg)';
});
    if (allSettled) {
      document.querySelectorAll('.page').forEach(function(p) {
        p.classList.remove('slide-right', 'slide-left');
      });
      document.body.classList.remove('sky-drop');
      gravActive = false;
      gravRestoring = false;
      gravRaf = null;
      gravItems.forEach(function(it) {
        it.el.classList.remove('grav-falling', 'grav-bg-falling', 'grav-restoring');
        delete it.el.dataset.isBgShape;
        it.el.style.transform = '';
        if (it.el.classList.contains('bottom-nav')) {
          it.el.style.left = '';
          it.el.style.top = '';
          it.el.style.bottom = '';
          it.el.style.width = '';
        }
      });
      gravItems = new Array();
      return;
    }
gravRaf = requestAnimationFrame(stepGravityPhysics);
return;
}
for (var i = 0; i < gravItems.length; i++) {
var a = gravItems.at(i);
if (a.grabbed) continue;
a.vy += a.isBg ? 0.11 : 0.16; a.vx *= 0.99; a.vy *= 0.992;
a.x += a.vx; a.y += a.vy; a.ang += a.vang; a.vang *= 0.96;
var curL = a.baseL + a.x, curT = a.baseT + a.y, sidePad = a.isBg ? -20 : pad;
if (curT + a.h > H - pad) {
a.y = (H - pad - a.h) - a.baseT;
if (Math.abs(a.vy) > 1.1) { a.vy = -a.vy * 0.32; a.vang = a.vx * 0.15; }
else { a.vy = 0; a.vx *= 0.88; a.vang *= 0.82; }
}
if (curT < pad) { a.y = pad - a.baseT; a.vy = Math.abs(a.vy) * 0.25; }
if (curL < sidePad) { a.x = sidePad - a.baseL; a.vx = Math.abs(a.vx) * 0.35; }
if (curL + a.w > W - sidePad) { a.x = (W - sidePad - a.w) - a.baseL; a.vx = -Math.abs(a.vx) * 0.35; }
}
for (var i2 = 0; i2 < gravItems.length; i2++) {
for (var j = i2 + 1; j < gravItems.length; j++) {
var b1 = gravItems.at(i2), b2 = gravItems.at(j);
if (b1.isBg !== b2.isBg) continue;
var l1 = b1.baseL + b1.x, t1 = b1.baseT + b1.y, l2 = b2.baseL + b2.x, t2 = b2.baseT + b2.y;
var ox = Math.min(l1 + b1.w, l2 + b2.w) - Math.max(l1, l2);
var oy = Math.min(t1 + b1.h, t2 + b2.h) - Math.max(t1, t2);
if (ox > 0 && oy > 0) {
if (ox < oy) {
var dirX = (l1 + b1.w * 0.5) < (l2 + b2.w * 0.5) ? -1 : 1;
if (!b1.grabbed) { b1.x += dirX * ox * 0.5; b1.vx = dirX * Math.max(0.7, Math.abs(b1.vx) * 0.4); }
if (!b2.grabbed) { b2.x -= dirX * ox * 0.5; b2.vx = -dirX * Math.max(0.7, Math.abs(b2.vx) * 0.4); }
} else {
var dirY = (t1 + b1.h * 0.5) < (t2 + b2.h * 0.5) ? -1 : 1;
if (!b1.grabbed) { b1.y += dirY * oy * 0.5; b1.vy = dirY * Math.abs(b1.vy) * 0.3; b1.vang += (Math.random() - 0.5) * 0.5; }
if (!b2.grabbed) { b2.y -= dirY * oy * 0.5; b2.vy = -dirY * Math.abs(b2.vy) * 0.3; }
}
}
}
}
gravItems.forEach(function(it) {
var clampedAng = Math.max(-20, Math.min(20, it.ang));
it.el.style.transform = 'translate3d(' + it.x.toFixed(1) + 'px,' + it.y.toFixed(1) + 'px,0) rotate(' + clampedAng.toFixed(1) + 'deg)';
});
gravRaf = requestAnimationFrame(stepGravityPhysics);
}
function restoreGravity() {
if (!gravActive) return;
gravRestoring = true;
var fab = document.getElementById('shakeTestBtn');
if (fab) fab.classList.remove('active-grav');
if (navigator.vibrate) navigator.vibrate(25);
gravItems.forEach(function(it) {
it.grabbed = false; it.el.classList.add('grav-restoring');
it.vx = (Math.random() - 0.5) * 1.2; it.vy = -2.2 - Math.random() * 1.4;
});
if (!gravRaf) gravRaf = requestAnimationFrame(stepGravityPhysics);
}
function initDeviceShakeListener() {
window.addEventListener('devicemotion', function(e) {
if (!prefs.gravityEnabled) return;
var acc = e.accelerationIncludingGravity || e.acceleration;
if (!acc) return;
var force = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
if (force > 33) {
var now = Date.now();
if (now - lastShakeTime > 1100) { lastShakeTime = now; triggerGravityShake(); }
}
});
}
function moveNavIndicator(tabIndex) {
  var nav = document.querySelector('.bottom-nav');
  if (!nav) return;
  var ind = nav.querySelector('.nav-indicator');
  if (!ind) { ind = document.createElement('div'); ind.className = 'nav-indicator'; nav.insertBefore(ind, nav.firstChild); }
  ind.style.transform = 'translateX(' + (tabIndex * 100) + '%)';
}

function switchTab(tab, btn) {
  if (gravActive) restoreGravity();
  hideSecretGoose();
  fbActive = false;
  if (snTimer) { clearInterval(snTimer); snTimer = null; }
  document.body.classList.remove('in-game');
  lastRenderedListHash = '';
  var nextIdx = tab === 'home' ? 0 : (tab === 'games' ? 1 : (tab === 'features' ? 2 : 3));
  var slideClass = nextIdx >= currentTabIdx ? 'slide-right' : 'slide-left';
  currentTabIdx = nextIdx;

  document.querySelectorAll('.page').forEach(function(p) {
    p.classList.remove('active', 'slide-right', 'slide-left');
  });
  document.querySelectorAll('.nav-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  moveNavIndicator(nextIdx);

  var targetId = tab === 'home' ? 'pageHome' : (tab === 'games' ? 'pageGames' : (tab === 'features' ? 'pageFeatures' : 'pageSettings'));
  var targetPage = document.getElementById(targetId);
  targetPage.classList.add('active');
  requestAnimationFrame(function() {
    targetPage.classList.add(slideClass);
  });

  if (tab === 'home') updateLiveStatus();
  else if (tab === 'games') closeGames();
  else if (tab === 'features') renderWidgetsManager();
  else renderEditList();
}

function selectEditDay(dayNum, btn) {
  selectedEditDay = dayNum;
  document.querySelectorAll('#editDaysRow .day-tab').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  renderEditList();
}

function addLesson() {
  var start = document.getElementById('inpStart').value, end = document.getElementById('inpEnd').value;
  var subj = document.getElementById('inpSubj').value.trim(), room = document.getElementById('inpRoom').value.trim(), teacher = document.getElementById('inpTeacher').value.trim();
  if (!start || !end || !subj) return alert('Заполните время и предмет!');
  if (start >= end) return alert('Время конца должно быть позже начала!');
  var key = String(selectedEditDay);
  if (!schedule[key]) schedule[key] = new Array();
  schedule[key].push({ start: start, end: end, subj: subj, room: room, teacher: teacher });
  schedule[key].sort(function(a, b) { return a.start.localeCompare(b.start); });
  localStorage.setItem('my_schedule_clean', JSON.stringify(schedule));
  document.getElementById('inpSubj').value = ''; document.getElementById('inpRoom').value = ''; document.getElementById('inpTeacher').value = '';
  lastRenderedListHash = ''; renderEditList();
}

function deleteLesson(idx) {
  schedule[String(selectedEditDay)].splice(idx, 1);
  localStorage.setItem('my_schedule_clean', JSON.stringify(schedule));
  lastRenderedListHash = ''; renderEditList();
}

function openAiScheduleModal() {
  var box = document.getElementById('aiScheduleBox'), s1 = document.getElementById('aiStep1'), s2 = document.getElementById('aiStep2');
  if (!box) return;
  box.style.display = box.style.display === 'none' ? 'block' : 'none';
  if (s1) s1.style.display = 'block';
  if (s2) s2.style.display = 'none';
}

function closeAiScheduleModal() { var box = document.getElementById('aiScheduleBox'); if (box) box.style.display = 'none'; }

function copyAiPrompt() {
  var ta = document.getElementById('aiPromptText');
  if (!ta) return;
  ta.select(); ta.setSelectionRange(0, 99999);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value);
  else document.execCommand('copy');
  alert('Промпт скопирован!');
}

function showAiStep2() {
  document.getElementById('aiStep1').style.display = 'none';
  document.getElementById('aiStep2').style.display = 'block';
}

function importScheduleFromAi() {
  var raw = document.getElementById('aiResultInput').value.trim();
  if (!raw) return alert('Вставьте текст от нейросети!');
  var lines = raw.split(/\r?\n/), added = 0;
  lines.forEach(function(line) {
    var clean = line.replace(/^[-*•\d.)\s]+(?=[1-6]\|)/, '').trim();
    var parts = clean.split('|');
    if (parts.length < 4) return;
    var dayNum = Number(parts.at(0).trim()), start = parts.at(1).trim(), end = parts.at(2).trim(), subj = parts.at(3).trim();
    var room = parts.at(4) ? parts.at(4).trim() : '', teacher = parts.at(5) ? parts.at(5).trim() : '';
    if (room === '-') room = ''; if (teacher === '-') teacher = '';
    if (dayNum >= 1 && dayNum <= 6 && /^\d{1,2}:\d{2}$/.test(start) && /^\d{1,2}:\d{2}$/.test(end) && subj) {
      if (start.length === 4) start = '0' + start;
      if (end.length === 4) end = '0' + end;
      var k = String(dayNum);
      if (!schedule[k]) schedule[k] = new Array();
      schedule[k].push({ start: start, end: end, subj: subj, room: room, teacher: teacher });
      schedule[k].sort(function(a, b) { return a.start.localeCompare(b.start); });
      added++;
    }
  });
  if (added === 0) return alert('Не удалось распознать строки. Формат: 1|08:30|09:15|Предмет|Каб|Учитель');
  localStorage.setItem('my_schedule_clean', JSON.stringify(schedule));
  document.getElementById('aiResultInput').value = '';
  closeAiScheduleModal(); lastRenderedListHash = ''; renderEditList(); updateLiveStatus();
  alert('Успешно добавлено уроков: ' + added);
}

function createLessonCard(l, isCurrent) {
  var item = document.createElement('div');
  item.className = 'lesson-item' + (isCurrent ? ' current' : '');
  var info = document.createElement('div');
  info.innerHTML = '<div class="l-time">' + l.start + ' – ' + l.end + '</div><div class="l-subj">' + l.subj + '</div><div class="l-meta">Каб: ' + (l.room || '—') + ' | Учитель: ' + (l.teacher || '—') + '</div>';
  item.appendChild(info); return item;
}

function renderEditList() {
  var box = document.getElementById('editLessonList');
  var list = schedule[String(selectedEditDay)] || new Array();
  box.innerHTML = list.length ? '' : 'На этот день уроков нет';
  list.forEach(function(l, idx) {
    var card = createLessonCard(l, false);
    var delBtn = document.createElement('button'); delBtn.className = 'btn-del'; delBtn.innerText = 'Удалить';
    delBtn.onclick = function() { deleteLesson(idx); };
    card.appendChild(delBtn); box.appendChild(card);
  });
}

function toSec(t) { var p = t.split(':'); return Number(p.at(0)) * 3600 + Number(p.at(1)) * 60; }
function pad(n) { return n < 10 ? '0' + n : String(n); }
function formatDiff(sec) {
  if (sec < 0) sec = 0;
  var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
}

function updateLiveStatus() {
  var now = new Date(), day = now.getDay(), nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  var badge = document.getElementById('statusBadge'), title = document.getElementById('statusTitle'), timer = document.getElementById('statusTimer'), details = document.getElementById('statusDetails');
  var lessons = schedule[String(day)] || new Array();

  document.getElementById('midDate').innerText = dayNames.at(day) + ', ' + pad(now.getDate()) + '.' + pad(now.getMonth() + 1);
  document.getElementById('midCount').innerText = lessons.length > 0 ? String(lessons.length) : 'Выходной';
  document.getElementById('midEndTime').innerText = lessons.length > 0 ? lessons.at(lessons.length - 1).end : '—';

  if (day === 0 || lessons.length === 0) {
    badge.innerText = 'Выходной / Нет уроков'; title.innerText = 'Сегодня занятий нет';
    timer.innerText = '— : —'; details.innerText = 'Заполните расписание во вкладке «Настройки»';
    return;
  }

  var state = 'after', activeIdx = -1, targetSec = 0;
  for (var i = 0; i < lessons.length; i++) {
    var st = toSec(lessons.at(i).start), en = toSec(lessons.at(i).end);
    if (nowSec < st) { state = (i === 0) ? 'before' : 'break'; activeIdx = i; targetSec = st; break; }
    if (nowSec >= st && nowSec < en) { state = 'lesson'; activeIdx = i; targetSec = en; break; }
  }

  if (state === 'lesson') {
    var c = lessons.at(activeIdx);
    badge.innerText = 'ИДЕТ УРОК'; title.innerText = c.subj; timer.innerText = formatDiff(targetSec - nowSec);
    details.innerText = 'Кабинет: ' + (c.room || '—') + ' | Учитель: ' + (c.teacher || '—');
  } else if (state === 'break') {
    var n = lessons.at(activeIdx);
    badge.innerText = 'ПЕРЕМЕНА'; title.innerText = 'Далее: ' + n.subj; timer.innerText = formatDiff(targetSec - nowSec);
    details.innerText = 'Следующий кабинет: ' + (n.room || '—') + ' | Учитель: ' + (n.teacher || '—');
  } else if (state === 'before') {
    var f = lessons.at(0);
    badge.innerText = 'ДО НАЧАЛА УРОКОВ'; title.innerText = 'Первый урок: ' + f.subj; timer.innerText = formatDiff(targetSec - nowSec);
    details.innerText = 'Начало в ' + f.start + ' | Каб: ' + (f.room || '—') + ' | ' + (f.teacher || '—');
  } else {
    badge.innerText = 'УРОКИ ЗАКОНЧИЛИСЬ'; title.innerText = 'На сегодня всё!'; timer.innerText = '00:00';
    details.innerText = 'Все уроки завершены';
  }
}

function mkMat(str) { return str.split('/').map(function(row) { return row.split('').map(Number); }); }

var bbGrid = new Array(), bbScore = 0, bbBest = Number(localStorage.getItem('bb_best_v1') || 0);
var bbTrayPieces = new Array(), bbDragging = null, bbPreviewCells = new Array();
var bbShapes = [
  { c: 'linear-gradient(135deg, #ff6b6b, #dc2626)', m: mkMat('1') },
  { c: 'linear-gradient(135deg, #ffa94d, #ea580c)', m: mkMat('11') },
  { c: 'linear-gradient(135deg, #ffa94d, #ea580c)', m: mkMat('1/1') },
  { c: 'linear-gradient(135deg, #ffe066, #eab308)', m: mkMat('111') },
  { c: 'linear-gradient(135deg, #ffe066, #eab308)', m: mkMat('1/1/1') },
  { c: 'linear-gradient(135deg, #69db7c, #16a34a)', m: mkMat('1111') },
{ c: 'linear-gradient(135deg, #69db7c, #16a34a)', m: mkMat('1/1/1/1') },
{ c: 'linear-gradient(135deg, #4dabf7, #2563eb)', m: mkMat('11/11') },
{ c: 'linear-gradient(135deg, #da77f2, #9333ea)', m: mkMat('111/111/111') },
{ c: 'linear-gradient(135deg, #f783ac, #db2777)', m: mkMat('10/10/11') },
{ c: 'linear-gradient(135deg, #f783ac, #db2777)', m: mkMat('01/01/11') },
{ c: 'linear-gradient(135deg, #38d9a9, #0d9488)', m: mkMat('111/010') },
{ c: 'linear-gradient(135deg, #748ffc, #4f46e5)', m: mkMat('110/011') }
];
function closeGames() {
fbActive = false;
if (snTimer) { clearInterval(snTimer); snTimer = null; }
document.body.classList.remove('in-game');
document.getElementById('blockGameView').style.display = 'none';
document.getElementById('flappyGameView').style.display = 'none';
document.getElementById('tttGameView').style.display = 'none';
document.getElementById('snakeGameView').style.display = 'none';
document.getElementById('gamesCatalog').style.display = 'grid';
document.getElementById('menuBestScore').innerText = bbBest;
document.getElementById('menuFlappyBest').innerText = fbBest;
document.getElementById('menuSnakeBest').innerText = snBest;
}
function openBlockGame() {
document.body.classList.add('in-game');
document.getElementById('gamesCatalog').style.display = 'none';
document.getElementById('blockGameView').style.display = 'flex';
if (bbGrid.length === 0) resetBlockGame(); else renderBlockGame();
}
function resetBlockGame() {
bbGrid = new Array();
for (var r = 0; r < 8; r++) { var row = new Array(); for (var c = 0; c < 8; c++) row.push(null); bbGrid.push(row); }
bbScore = 0; document.getElementById('bbStatus').innerText = 'Перетащите фигуру на поле';
spawnTrayPieces(); renderBlockGame();
}
function spawnTrayPieces() {
bbTrayPieces = new Array();
for (var i = 0; i < 3; i++) { var s = bbShapes.at(Math.floor(Math.random() * bbShapes.length)); bbTrayPieces.push({ color: s.c, matrix: s.m, used: false }); }
}
function renderBlockGame() {
document.getElementById('bbScore').innerText = bbScore; document.getElementById('bbBest').innerText = bbBest;
var board = document.getElementById('bbBoard'); board.innerHTML = '';
for (var r = 0; r < 8; r++) {
for (var c = 0; c < 8; c++) {
var cell = document.createElement('div'), val = bbGrid.at(r).at(c);
cell.className = 'bb-cell' + (val ? ' filled' : ''); cell.dataset.r = r; cell.dataset.c = c;
if (val) cell.style.background = val;
board.appendChild(cell);
}
}
var tray = document.getElementById('bbTray'); tray.innerHTML = '';
bbTrayPieces.forEach(function(p, idx) {
var el = document.createElement('div');
el.className = 'bb-piece' + (p.used ? ' used' : '');
el.style.gridTemplateColumns = 'repeat(' + p.matrix.at(0).length + ', 18px)';
p.matrix.forEach(function(row) {
row.forEach(function(val) {
var box = document.createElement('div'); box.className = 'bb-pcell' + (val ? ' filled' : '');
box.style.background = val ? p.color : 'transparent'; el.appendChild(box);
});
});
if (!p.used) el.onpointerdown = function(e) { startDragPiece(e, idx); };
tray.appendChild(el);
});
}
function startDragPiece(e, idx) {
e.preventDefault();
var p = bbTrayPieces.at(idx); bbDragging = { idx: idx, piece: p };
var ghost = document.getElementById('dragGhost'); ghost.innerHTML = ''; ghost.style.display = 'grid';
ghost.style.gridTemplateColumns = 'repeat(' + p.matrix.at(0).length + ', 34px)';
p.matrix.forEach(function(row) {
row.forEach(function(val) {
var gc = document.createElement('div'); gc.className = 'g-cell' + (val ? ' filled' : '');
gc.style.background = val ? p.color : 'transparent'; ghost.appendChild(gc);
});
});
moveDragPiece(e);
}
function moveDragPiece(e) {
  if (!bbDragging) return;
  var ghost = document.getElementById('dragGhost');
  ghost.style.transform = 'translate(-50%, -75%)';
  ghost.style.left = e.clientX + 'px';
  ghost.style.top = e.clientY + 'px';
  clearPreview();
  var rect = ghost.getBoundingClientRect();
  var cellW = document.getElementById('bbBoard').offsetWidth / 8;
  var targetEl = document.elementFromPoint(rect.left + cellW * 0.5, rect.top + cellW * 0.5);
  if (targetEl && targetEl.classList.contains('bb-cell')) {
    var r0 = Number(targetEl.dataset.r), c0 = Number(targetEl.dataset.c);
    if (canPlace(bbDragging.piece.matrix, r0, c0)) {
      showPreview(bbDragging.piece, r0, c0);
      bbDragging.targetR = r0;
      bbDragging.targetC = c0;
      return;
    }
  }
  bbDragging.targetR = -1;
}
function endDragPiece() {
if (!bbDragging) return;
document.getElementById('dragGhost').style.display = 'none'; clearPreview();
if (bbDragging.targetR >= 0) {
placePiece(bbDragging.piece, bbDragging.targetR, bbDragging.targetC);
bbTrayPieces.at(bbDragging.idx).used = true;
if (bbTrayPieces.every(function(p) { return p.used; })) spawnTrayPieces();
renderBlockGame(); clearFullLinesAnimated();
}
bbDragging = null;
}
function canPlace(mat, r0, c0) {
for (var r = 0; r < mat.length; r++) {
for (var c = 0; c < mat.at(r).length; c++) {
if (mat.at(r).at(c)) {
var nr = r0 + r, nc = c0 + c;
if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8 || bbGrid.at(nr).at(nc)) return false;
}
}
}
return true;
}
function showPreview(piece, r0, c0) {
var cells = document.querySelectorAll('.bb-cell');
for (var r = 0; r < piece.matrix.length; r++) {
for (var c = 0; c < piece.matrix.at(r).length; c++) {
if (piece.matrix.at(r).at(c)) {
var el = cells.item((r0 + r) * 8 + (c0 + c));
el.style.background = piece.color; el.classList.add('preview', 'filled'); bbPreviewCells.push(el);
}
}
}
}
function clearPreview() {
bbPreviewCells.forEach(function(el) {
var r = Number(el.dataset.r), c = Number(el.dataset.c), saved = bbGrid.at(r).at(c);
el.style.background = saved || ''; el.classList.remove('preview'); if (!saved) el.classList.remove('filled');
});
bbPreviewCells = new Array();
}
function placePiece(piece, r0, c0) {
var blocks = 0;
for (var r = 0; r < piece.matrix.length; r++) {
for (var c = 0; c < piece.matrix.at(r).length; c++) {
if (piece.matrix.at(r).at(c)) { bbGrid.at(r0 + r).splice(c0 + c, 1, piece.color); blocks++; }
}
}
bbScore += blocks * 10;
if (bbScore > bbBest) { bbBest = bbScore; localStorage.setItem('bb_best_v1', String(bbBest)); }
}
function clearFullLinesAnimated() {
var fullRows = new Array(), fullCols = new Array();
for (var r = 0; r < 8; r++) { if (bbGrid.at(r).every(function(val) { return val !== null; })) fullRows.push(r); }
for (var c = 0; c < 8; c++) { var colOk = true; for (var r2 = 0; r2 < 8; r2++) { if (!bbGrid.at(r2).at(c)) colOk = false; } if (colOk) fullCols.push(c); }
var totalLines = fullRows.length + fullCols.length;
if (totalLines === 0) { if (!hasAnyMove()) document.getElementById('bbStatus').innerText = 'Ходов нет! Игра окончена'; return; }
var cells = document.querySelectorAll('.bb-cell');
fullRows.forEach(function(r) { for (var c = 0; c < 8; c++) cells.item(r * 8 + c).classList.add('clearing'); });
fullCols.forEach(function(c) { for (var r = 0; r < 8; r++) cells.item(r * 8 + c).classList.add('clearing'); });
bbScore += totalLines * 100 * totalLines;
if (bbScore > bbBest) { bbBest = bbScore; localStorage.setItem('bb_best_v1', String(bbBest)); }
setTimeout(function() {
fullRows.forEach(function(r) { for (var c = 0; c < 8; c++) bbGrid.at(r).splice(c, 1, null); });
fullCols.forEach(function(c) { for (var r = 0; r < 8; r++) bbGrid.at(r).splice(c, 1, null); });
renderBlockGame();
if (!hasAnyMove()) document.getElementById('bbStatus').innerText = 'Ходов нет! Игра окончена';
}, 360);
}
function hasAnyMove() {
for (var i = 0; i < bbTrayPieces.length; i++) {
var p = bbTrayPieces.at(i); if (p.used) continue;
for (var r = 0; r < 8; r++) { for (var c = 0; c < 8; c++) { if (canPlace(p.matrix, r, c)) return true; } }
}
return false;
}
window.addEventListener('pointermove', moveDragPiece);
window.
addEventListener('pointerup', endDragPiece);
var fbBest = Number(localStorage.getItem('fb_best_v1') || 0);
var fbScore = 0, fbState = 'wait', fbActive = false, fbLastTime = 0;
var fbBird = { x: 85, y: 260, vy: 0, r: 15, wing: 0 };
var fbPipes = new Array(), fbFrame = 0, fbGroundX = 0, fbParticles = new Array();
function openFlappyGame() {
document.body.classList.add('in-game');
document.getElementById('gamesCatalog').style.display = 'none';
document.getElementById('flappyGameView').style.display = 'flex';
resetFlappyGame();
if (!fbActive) { fbActive = true; fbLastTime = 0; requestAnimationFrame(loopFlappy); }
}
function resetFlappyGame() {
fbBird = { x: 85, y: 260, vy: 0, r: 15, wing: 0 }; fbPipes = new Array(); fbParticles = new Array();
fbScore = 0; fbFrame = 0; fbState = 'wait'; fbLastTime = 0;
document.getElementById('fbScore').innerText = '0'; document.getElementById('fbBest').innerText = fbBest;
}
function spawnBirdDeathFx(x, y) {
fbParticles = new Array();
var colors = ['#facc15', '#fef08a', '#f97316', '#ffffff', '#e2e8f0'];
for (var i = 0; i < 28; i++) {
var ang = Math.random() * Math.PI * 2, spd = 1.5 + Math.random() * 5.2;
fbParticles.push({ x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 2, r: 3 + Math.random() * 5, col: colors.at(i % colors.length), alpha: 1, isDust: i % 3 === 0 });
}
}
function flapBird() {
if (!fbActive) return;
if (fbState === 'wait') { fbState = 'play'; fbBird.vy = -5.4; fbBird.wing = 1; }
else if (fbState === 'play') { fbBird.vy = -5.4; fbBird.wing = 1; }
else if (fbState === 'over') { resetFlappyGame(); fbState = 'play'; fbBird.vy = -5.4; }
}
document.getElementById('fbCanvas').addEventListener('pointerdown', function(e) { e.preventDefault(); flapBird(); });
window.addEventListener('keydown', function(e) { if (e.code === 'Space' && fbActive) { e.preventDefault(); flapBird(); } });
function drawFlappyPipe(ctx, x, y, w, h, isTop) {
if (h <= 0) return;
var grad = ctx.createLinearGradient(x, 0, x + w, 0);
grad.addColorStop(0, '#558b2f'); grad.addColorStop(0.28, '#9ccc65'); grad.addColorStop(0.65, '#7cb342'); grad.addColorStop(1, '#33691e');
ctx.fillStyle = grad; ctx.fillRect(x + 3, y, w - 6, h);
ctx.strokeStyle = '#1b3a0e'; ctx.lineWidth = 2.5; ctx.strokeRect(x + 3, y, w - 6, h);
var capH = Math.min(24, h), capY = isTop ? (y + h - capH) : y;
ctx.fillStyle = grad; ctx.fillRect(x, capY, w, capH); ctx.strokeRect(x, capY, w, capH);
}
function drawFlappyBirdSprite(ctx, b) {
ctx.save(); ctx.translate(b.x, b.y);
ctx.rotate(Math.max(-0.45, Math.min(1.1, b.vy * 0.11)));
ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2); ctx.fill();
ctx.lineWidth = 2; ctx.strokeStyle = '#422006'; ctx.stroke();
ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.ellipse(-2, 5, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(7, -4, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(9, -4, 2.3, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(14, 2, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(20, 2); ctx.stroke();
var wingY = Math.sin(b.wing * 0.35) * 4;
ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(-5, 1 + wingY, 8, 5, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
ctx.restore();
}
function loopFlappy(nowTime) {
if (!fbActive) return;
if (!fbLastTime) fbLastTime = nowTime;
var dt = Math.min((nowTime - fbLastTime) / 16.67, 2); fbLastTime = nowTime;
var cvs = document.getElementById('fbCanvas'), ctx = cvs.getContext('2d'), W = cvs.width, H = cvs.height, gap = 148, groundH = 54;
if (fbState === 'play') {
fbBird.vy += 0.22 * dt; if (fbBird.vy > 6.8) fbBird.vy = 6.8;
fbBird.y += fbBird.vy * dt; fbBird.wing += dt; fbGroundX = (fbGroundX - 2.2 * dt) % 24; fbFrame += dt;
if (fbFrame >= 105) { fbFrame = 0; fbPipes.push({ x: W, top: 60 + Math.floor(Math.random() * (H - gap - groundH - 110)), passed: false }); }
var died = false;
for (var i = fbPipes.length - 1; i >= 0; i--) {
var p = fbPipes.at(i); p.x -= 2.2 * dt;
if (!p.passed && p.x + 54 < fbBird.x) {
p.passed = true; fbScore++; document.getElementById('fbScore').innerText = fbScore;
if (fbScore > fbBest) { fbBest = fbScore; localStorage.setItem('fb_best_v1', String(fbBest)); document.getElementById('fbBest').innerText = fbBest; }
}
if (fbBird.x + 13 > p.x && fbBird.x - 13 < p.x + 54 && (fbBird.y - 11 < p.top || fbBird.y + 11 > p.top + gap)) died = true;
if (p.x < -60) fbPipes.splice(i, 1);
}
if (fbBird.y + 12 > H - groundH || fbBird.y - 12 < 0) died = true;
if (died) { fbState = 'over'; spawnBirdDeathFx(fbBird.x, fbBird.y); }
} else if (fbState === 'wait') { fbBird.wing += dt; fbGroundX = (fbGroundX - 1.5 * dt) % 24; }
ctx.fillStyle = '#70c5ce'; ctx.fillRect(0, 0, W, H);
ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
ctx.beginPath(); ctx.arc(65, 110, 26, 0, Math.PI * 2); ctx.arc(92, 105, 32, 0, Math.PI * 2); ctx.arc(122, 112, 24, 0, Math.PI * 2); ctx.fill();
ctx.beginPath(); ctx.arc(245, 165, 22, 0, Math.PI * 2); ctx.arc(270, 160, 28, 0, Math.PI * 2); ctx.arc(296, 167, 20, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#a3e635';
for (var bx = 0; bx < W + 40; bx += 42) { ctx.beginPath(); ctx.arc(bx, H - groundH, 26, Math.PI, 0); ctx.fill(); }
fbPipes.forEach(function(p) { drawFlappyPipe(ctx, p.x, -4, 54, p.top + 4, true); drawFlappyPipe(ctx, p.x, p.top + gap, 54, H - p.top - gap - groundH + 4, false); });
ctx.fillStyle = '#ded895'; ctx.fillRect(0, H - groundH, W, groundH);
ctx.fillStyle = '#73bf2e'; ctx.fillRect(0, H - groundH, W, 14);
ctx.fillStyle = '#9ce659';
for (var gx = fbGroundX; gx < W + 24; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, H - groundH); ctx.lineTo(gx + 12, H - groundH); ctx.lineTo(gx + 6, H - groundH + 14); ctx.lineTo(gx - 6, H - groundH + 14); ctx.fill(); }
ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, H - groundH); ctx.lineTo(W, H - groundH); ctx.stroke();
if (fbState !== 'over') { drawFlappyBirdSprite(ctx, fbBird); }
else {
fbParticles.forEach(function(pt) {
pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += (pt.isDust ? 0.04 : 0.18) * dt; pt.alpha = Math.max(0, pt.alpha - 0.02 * dt);
if (pt.alpha > 0) { ctx.save(); ctx.globalAlpha = pt.alpha; ctx.fillStyle = pt.col; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
});
}
if (fbState === 'wait' || fbState === 'over') {
ctx.fillStyle = 'rgba(0,0,0,0.52)'; ctx.fillRect(30, 225, W - 60, 76);
ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
ctx.fillText(fbState === 'wait' ? 'Нажмите, чтобы лететь' : 'Игра окончена! Счет: ' + fbScore, W / 2, 258);
ctx.font = '13px sans-serif';
ctx.fillText(fbState === 'wait' ? 'Тап по экрану или Пробел' : 'Нажмите, чтобы сыграть еще', W / 2, 282);
}
requestAnimationFrame(loopFlappy);
}
var tttCells = new Array(), tttTurn = 'X', tttOver = false;
var tttWins = ['012', '345', '678', '036', '147', '258', '048', '246'];
function openTttGame() {
document.body.classList.add('in-game');
document.getElementById('gamesCatalog').style.display = 'none';
document.getElementById('tttGameView').style.display = 'flex';
resetTttGame();
}
function resetTttGame() {
tttCells = ['', '', '', '', '', '', '', '', '']; tttTurn = 'X'; tttOver = false;
document.getElementById('tttStatus').innerText = 'Ход: X';
var oldStrike = document.querySelector('.ttt-strike'); if (oldStrike) oldStrike.remove();
var oldCvs = document.getElementById('tttFxCanvas'); if (oldCvs) oldCvs.remove();
renderTttBoard(new Array(), -1);
}
function renderTttBoard(winLine, popIdx) {
var board = document.getElementById('tttBoard'); board.innerHTML = '';
for (var i = 0; i < 9; i++) {
var cell = document.createElement('div'), val = tttCells.at(i);
cell.className = 'ttt-cell' + (val === 'X' ? ' x' : (val === 'O' ? ' o' : '')) + (winLine.indexOf(i) >= 0 ? ' win' : '');
if (val) { var sp = document.createElement('span'); if (i === popIdx) sp.className = 'ttt-sym'; sp.innerText = val; cell.appendChild(sp); }
(function(idx) { cell.onclick = function() { playTttMove(idx); }; })(i);
board.appendChild(cell);
}
}
function drawTttWinStrikeAndFireworks(line) {
var board = document.getElementById('tttBoard'), cells = board.querySelectorAll('.ttt-cell');
var first = cells.item(line.at(0)), last = cells.item(line.at(2));
var x1 = first.offsetLeft + first.offsetWidth / 2, y1 = first.offsetTop + first.offsetHeight / 2;
var x2 = last.offsetLeft + last.offsetWidth / 2, y2 = last.offsetTop + last.offsetHeight / 2;
var dist = Math.hypot(x2 - x1, y2 - y1) || 1, len = dist + 28;
var ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
var strike = document.createElement('div'); strike.className = 'ttt-strike';
strike.style.left = (x1 - ((x2 - x1) / dist) * 14) + 'px'; strike.style.top = (y1 - ((y2 - y1) / dist) * 14 - 4) + 'px';
strike.style.width = len + 'px'; strike.style.transform = 'rotate(' + ang + 'deg)';
board.appendChild(strike);
var wrap = document.querySelector('.ttt-wrap'), cvs = document.createElement('canvas');
cvs.id = 'tttFxCanvas'; cvs.width = wrap.offsetWidth; cvs.height = wrap.offsetHeight; wrap.appendChild(cvs);
var ctx = cvs.getContext('2d'), sparks = new Array(), cols = ['#facc15', '#3b82f6', '#ef4444', '#22c55e', '#a855f7', '#ec4899'];
for (var b = 0; b < 3; b++) {
var bx = cvs.width * (0.25 + b * 0.25), by = cvs.height * (0.3 + (b % 2) * 0.25);
for (var s = 0; s < 22; s++) { var a = (Math.PI * 2 * s) / 22, sp = 2 + Math.random() * 4.5; sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: cols.at(s % cols.length), life: 1 }); }
}
function animFw() {
if (!document.getElementById('tttFxCanvas')) return;
ctx.clearRect(0, 0, cvs.width, cvs.height); var alive = false;
sparks.forEach(function(p) {
p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.022;
if (p.life > 0) { alive = true; ctx.globalAlpha = p.life; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill(); }
});
if (alive) requestAnimationFrame(animFw);
}
requestAnimationFrame(animFw);
}
function playTttMove(idx) {
if (tttOver || tttCells.at(idx)) return;
tttCells.splice(idx, 1, tttTurn);
for (var i = 0; i < tttWins.length; i++) {
var line = tttWins.at(i).split('').map(Number), a = line.at(0), b = line.at(1), c = line.at(2);
if (tttCells.at(a) && tttCells.at(a) === tttCells.at(b) && tttCells.at(a) === tttCells.at(c)) {
tttOver = true; document.getElementById('tttStatus').innerText = 'Победил: ' + tttTurn + '!';
renderTttBoard(line, idx); drawTttWinStrikeAndFireworks(line); return;
}
}
if (tttCells.every(function(v) { return v !== ''; })) { tttOver = true; document.getElementById('tttStatus').innerText = 'Ничья!'; renderTttBoard(new Array(), idx); return; }
tttTurn = tttTurn === 'X' ? 'O' : 'X'; document.getElementById('tttStatus').innerText = 'Ход: ' + tttTurn; renderTttBoard(new Array(), idx);
}
var snBest = Number(localStorage.getItem('sn_best_v1') || 0);
var snBody = new Array(), snPrevBody = new Array(), snDir = { x: 1, y: 0 }, snNextDir = { x: 1, y: 0 };
var snApple = { x: 10, y: 10 }, snScore = 0, snTimer = null, snOver = false, snStepTime = 0;
var snTouchX = 0, snTouchY = 0, snEatFx = new Array();
function openSnakeGame() {
document.body.classList.add('in-game');
document.getElementById('gamesCatalog').style.display = 'none';
document.getElementById('snakeGameView').style.display = 'flex';
resetSnakeGame();
}
function resetSnakeGame() {
if (snTimer) clearInterval(snTimer);
snBody = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
snPrevBody = JSON.parse(JSON.stringify(snBody));
snDir = { x: 1, y: 0 }; snNextDir = { x: 1, y: 0 }; snScore = 0; snOver = false; snEatFx = new Array(); snStepTime = performance.now();
document.getElementById('snScore').innerText = '0'; document.getElementById('snBest').innerText = snBest;
placeSnakeApple(); snTimer = setInterval(stepSnakeGame, 145); requestAnimationFrame(loopSnakeRender);
}
function placeSnakeApple() {
while (true) {
var ax = Math.floor(Math.random() * 18), ay = Math.floor(Math.random() * 18);
if (!snBody.some(function(s) { return s.x === ax && s.y === ay; })) { snApple = { x: ax, y: ay }; break; }
}
}
function setSnakeDir(dx, dy) {
if (snOver || (dx !== 0 && snDir.x === -dx) || (dy !== 0 && snDir.y === -dy)) return;
snNextDir = { x: dx, y: dy };
}
var snCvsEl = document.getElementById('snCanvas');
snCvsEl.addEventListener('pointerdown', function(e) { snTouchX = e.clientX; snTouchY = e.clientY; });
snCvsEl.addEventListener('pointerup', function(e) {
var dx = e.clientX - snTouchX, dy = e.clientY - snTouchY;
if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
if (Math.abs(dx) > Math.abs(dy)) setSnakeDir(dx > 0 ? 1 : -1, 0); else setSnakeDir(0, dy > 0 ? 1 : -1);
});
window.addEventListener('keydown', function(e) {
if (!snTimer) return;
if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); setSnakeDir(0, -1); }
if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); setSnakeDir(0, 1); }
if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); setSnakeDir(-1, 0); }
if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); setSnakeDir(1, 0); }
});
function stepSnakeGame() {
if (snOver) return;
snPrevBody = JSON.parse(JSON.stringify(snBody)); snStepTime = performance.now(); snDir = snNextDir;
var head = { x: snBody.at(0).x + snDir.x, y: snBody.at(0).y + snDir.y };
if (head.x < 0 || head.x >= 18 || head.y < 0 || head.y >= 18 || snBody.some(function(s) { return s.x === head.x && s.y === head.y; })) {
snOver = true; clearInterval(snTimer); snTimer = null; return;
}
snBody.unshift(head);
if (head.x === snApple.x && head.y === snApple.y) {
snScore++; document.getElementById('snScore').innerText = snScore;
if (snScore > snBest) { snBest = snScore; localStorage.setItem('sn_best_v1', String(snBest)); document.getElementById('snBest').innerText = snBest; }
for (var i = 0; i < 14; i++) { var a = (Math.PI * 2 * i) / 14; snEatFx.push({ x: snApple.x, y: snApple.y, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, life: 1, col: i % 2 === 0 ? '#ef4444' : '#facc15' }); }
snPrevBody.push(snPrevBody.at(snPrevBody.length - 1)); placeSnakeApple();
} else { snBody.pop(); }
}
function loopSnakeRender(nowTime) {
if (document.getElementById('snakeGameView').style.display === 'none') return;
var cvs = document.getElementById('snCanvas'), ctx = cvs.getContext('2d'), W = cvs.width, cell = W / 18;
var t = snOver ? 1 : Math.min(1, (nowTime - snStepTime) / 145);
for (var r = 0; r < 18; r++) {
for (var c = 0; c < 18; c++) { ctx.fillStyle = (r + c) % 2 === 0 ? '#aad751' : '#a2d149'; ctx.fillRect(c * cell, r * cell, cell, cell); }
}
var wobbleScale = 1 + Math.sin(nowTime * 0.008) * 0.09, wobbleRot = Math.sin(nowTime * 0.006) * 0.14;
ctx.save(); ctx.translate(snApple.x * cell + cell / 2, snApple.y * cell + cell / 2); ctx.rotate(wobbleRot); ctx.scale(wobbleScale, wobbleScale);
ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(0, 1, cell * 0.38, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(-cell * 0.12, -cell * 0.12, cell * 0.1, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#43a047'; ctx.beginPath(); ctx.ellipse(3, -cell * 0.36, 4.5, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
ctx.restore();
snEatFx.forEach(function(p) {
p.life -= 0.045;
if (p.life > 0) {
ctx.save(); ctx.globalAlpha = p.life; ctx.fillStyle = p.col;
ctx.beginPath(); ctx.arc(p.x * cell + cell / 2 + p.vx * (1 - p.life) * 14, p.y * cell + cell / 2 + p.vy * (1 - p.life) * 14, 3.5 * p.life, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
});
snBody.forEach(function(seg, idx) {
var prev = snPrevBody.at(idx) || seg;
var sx = (prev.x + (seg.x - prev.x) * t) * cell, sy = (prev.y + (seg.y - prev.y) * t) * cell;
ctx.fillStyle = idx === 0 ? '#2563eb' : (idx % 2 === 0 ? '#3b82f6' : '#60a5fa');
ctx.beginPath(); ctx.roundRect(sx + 1, sy + 1, cell - 2, cell - 2, idx === 0 ? 8 : 6); ctx.fill();
if (idx === 0) {
ctx.fillStyle = '#fff';
var ex1 = sx + cell * 0.3, ey1 = sy + cell * 0.32, ex2 = sx + cell * 0.7, ey2 = sy + cell * 0.32;
if (snDir.x === 1) { ex1 = sx + cell * 0.68; ey1 = sy + cell * 0.28; ex2 = sx + cell * 0.68; ey2 = sy + cell * 0.72; }
else if (snDir.x === -1) { ex1 = sx + cell * 0.32; ey1 = sy + cell * 0.28; ex2 = sx + cell * 0.32; ey2 = sy + cell * 0.72; }
else if (snDir.y === 1) { ey1 = sy + cell * 0.68; ey2 = sy + cell * 0.68; }
ctx.beginPath(); ctx.arc(ex1, ey1, 3.2, 0, Math.PI * 2); ctx.arc(ex2, ey2, 3.2, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#0f172a';
ctx.beginPath(); ctx.arc(ex1 + snDir.x, ey1 + snDir.y, 1.6, 0, Math.PI * 2); ctx.arc(ex2 + snDir.x, ey2 + snDir.y, 1.6, 0, Math.PI * 2); ctx.fill();
}
});
if (snOver) {
ctx.fillStyle = 'rgba(0,0,0,0.58)'; ctx.fillRect(24, W / 2 - 36, W - 48, 72);
ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
ctx.fillText('Игра окончена! Яблок: ' + snScore, W / 2, W / 2 - 4);
ctx.font = '13px sans-serif';
ctx.fillText('Нажмите «Заново» сверху', W / 2, W / 2 + 20);
}
requestAnimationFrame(loopSnakeRender);
}
function openResetConfirm() {
  var m = document.getElementById('resetConfirmModal');
  if (m) m.style.display = 'flex';
}

function closeResetConfirm() {
  var m = document.getElementById('resetConfirmModal');
  if (m) m.style.display = 'none';
}

function confirmFullReset() {
  localStorage.removeItem('my_schedule_clean');
  localStorage.removeItem('my_prefs_v4');
  localStorage.removeItem('home_widgets_v1');
  localStorage.removeItem('home_cards_pos_v1');
  localStorage.removeItem('bb_best_v1');
  localStorage.removeItem('fb_best_v1');
  localStorage.removeItem('sn_best_v1');

  schedule = {};
  prefs = Object.assign({}, defaultPrefs);
  homeWidgets = new Array();
  bbBest = 0; fbBest = 0; snBest = 0;

  document.querySelectorAll('.home-card-draggable').forEach(function(el) {
    el.style.left = '0px';
    el.style.top = '0px';
  });

  closeResetConfirm();
  applyPrefs();
  renderHomeWidgets();
  renderWidgetsManager();
  renderEditList();
  updateLiveStatus();
  triggerSkyDrop();
}

moveNavIndicator(0);
applyPrefs();
renderHomeWidgets();
initEmptySpaceBgToggle();
initDeviceShakeListener();
updateLiveStatus();
triggerSkyDrop();
setInterval(updateLiveStatus, 1000);