// Pogl 빌드 전용 (tool/make_pogl_build.py가 index.html 끝에 연결한다).
// 당구대 캔버스를 플레이 영역으로 등록하고, 시작 메뉴(게임 전에 골라야 하는 화면)를 알린 뒤,
// 게임에 들어가 당구대를 조작할 수 있게 되면 "플레이 가능"을 알린다.
(function () {
  function ready() {
    var perf = window.pogl && window.pogl.performance;
    if (!perf) return;
    var menu = document.getElementById('menu');
    var played = false;
    function playable() {
      if (played || !menu.hidden) return;
      played = true;
      try { perf.reportPlayable(); } catch (e) { console.warn('pogl ready 실패', e); }
    }
    try {
      perf.registerSurface(document.getElementById('table'), { kind: '2d', primary: true });
      if (!menu.hidden && perf.reportInteractive) perf.reportInteractive(menu.querySelector('.sheet'));
    } catch (e) {
      console.warn('pogl ready 실패', e);
    }
    new MutationObserver(playable).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
    playable();
  }
  // 첫 화면이 그려진 다음에
  requestAnimationFrame(function () { requestAnimationFrame(ready); });
})();
