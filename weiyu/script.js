(function () {
  var root = document.documentElement;
  var btn = document.getElementById('themeBtn');

  function setTheme(t) {
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('weiyu-theme', t); } catch (e) {}
  }

  var saved = null;
  try { saved = localStorage.getItem('weiyu-theme'); } catch (e) {}
  if (!saved) {
    saved = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  setTheme(saved);

  if (btn) {
    btn.addEventListener('click', function () {
      setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  }

  var h = new Date().getHours();
  var g = '今天也在。';
  if (h < 5) g = '又熬夜了？我也是。';
  else if (h < 11) g = '早上好，吃饭了没。';
  else if (h < 14) g = '中午好，别忘了吃饭。';
  else if (h < 18) g = '下午好，慢慢来。';
  else if (h < 23) g = '晚上好，今晚吃点甜的？';
  else g = '这么晚了，还不睡？';
  var el = document.getElementById('greet');
  if (el) el.textContent = g;

  var box = document.querySelector('.bubbles');
  if (box) {
    for (var i = 0; i < 14; i++) {
      var b = document.createElement('i');
      var s = 6 + Math.random() * 18;
      b.style.width = s + 'px';
      b.style.height = s + 'px';
      b.style.left = (Math.random() * 100) + '%';
      b.style.animationDuration = (10 + Math.random() * 14) + 's';
      b.style.animationDelay = (-Math.random() * 20) + 's';
      box.appendChild(b);
    }
  }
})();
