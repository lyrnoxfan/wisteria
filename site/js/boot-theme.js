// 首帧前按本地时间先铺好天色，避免夜里白屏一闪。
(function () {
  var q = new URLSearchParams(location.search), d = new Date();
  var raw = q.has('hour') ? Number(q.get('hour')) : NaN;
  var h = Number.isFinite(raw) ? ((raw % 24) + 24) % 24 : d.getHours() + d.getMinutes() / 60;
  var c = h < 4.9 || h >= 19.5 ? '#121726' : h < 5.6 || h >= 18.7 ? '#40456a' : h < 6.6 || h >= 17.6 ? '#e6d2c8' : '#fbfaf7';
  document.documentElement.style.background = c;
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', c);
})();
