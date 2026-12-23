// Runs before everything else and in every browser: if the app cannot start, say why instead of staying blank.
window.addEventListener('load', function () {
  setTimeout(function () {
    if (document.body.getAttribute('data-ready')) return;
    var box = document.createElement('div');
    box.className = 'too-old';
    box.innerHTML = '<p>\ud83d\udc24</p><p>Bu cihaz\u0131n brauzeri k\u00f6hn\u0259dir. Chrome v\u0259 Android System WebView proqramlar\u0131n\u0131 yenil\u0259, sonra yenid\u0259n a\u00e7.</p><p>This browser is too old. Please update Chrome and Android System WebView, then try again.</p>';
    document.body.appendChild(box);
  }, 4000);
});
