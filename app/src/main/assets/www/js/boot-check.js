/* Classic script on purpose: it must run where modules do not. */
(function () {
  function fail() {
    if (window.__mmReady) return;
    var el = document.getElementById('boot-fail');
    if (el) el.hidden = false;
  }
  window.addEventListener('load', function () { setTimeout(fail, 5000); });
})();
