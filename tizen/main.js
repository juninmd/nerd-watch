(function () {
  var KEY = 'server';
  var BACK = 10009;
  var CHECK_MS = 6000;
  /** Tempo para apertar OK e trocar o endereço antes de abrir. */
  var GRACE_MS = 1500;
  var MEDIA = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaRewind', 'MediaFastForward', 'MediaTrackNext', 'MediaTrackPrevious'];
  var form = document.getElementById('form');
  var input = document.getElementById('address');
  var button = form.querySelector('button');
  var status = document.getElementById('status');
  var timer = null;
  /** Cada tentativa tem um número: a resposta de uma tentativa cancelada não pode abrir nada. */
  var attempt = 0;

  if (window.tizen && tizen.tvinputdevice) {
    MEDIA.forEach(function (name) {
      try {
        tizen.tvinputdevice.registerKey(name);
      } catch (e) {
        // controle sem essa tecla
      }
    });
  }

  function ask(message) {
    attempt += 1;
    clearTimeout(timer);
    status.textContent = message;
    input.value = localStorage.getItem(KEY) || '';
    form.hidden = false;
    // Foco no botão quando já há endereço: focar o campo abriria o teclado da TV por cima do aviso.
    (input.value ? button : input).focus();
  }

  function go(origin, wait) {
    var mine = (attempt += 1);
    form.hidden = true;
    status.textContent = 'Abrindo ' + origin + '. Aperte OK para trocar o endereço.';
    timer = setTimeout(function () {
      var abort = new AbortController();
      var limit = setTimeout(function () { abort.abort(); }, CHECK_MS);
      // `no-cors`: a resposta não é legível daqui, mas chegar já prova que o servidor está de pé.
      fetch(origin + '/api/health', { mode: 'no-cors', cache: 'no-store', signal: abort.signal })
        .then(function () {
          if (mine !== attempt) return;
          localStorage.setItem(KEY, origin);
          location.href = origin + '/?tv=1';
        })
        .catch(function () {
          if (mine === attempt) ask('Não encontrei o Nerd Watch em ' + origin + '. Confira o endereço e se o servidor está ligado.');
        })
        .then(function () { clearTimeout(limit); });
    }, wait);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var origin = serverOrigin(input.value);
    if (origin) go(origin, 0);
    else ask('Endereço inválido. Exemplo: 192.168.0.10:7799');
  });

  document.addEventListener('keydown', function (e) {
    if (e.keyCode === BACK) {
      if (window.tizen) tizen.application.getCurrentApplication().exit();
      return;
    }
    if (form.hidden) {
      if (e.key === 'Enter') {
        e.preventDefault();
        ask('Digite o endereço que aparece no computador do servidor.');
      }
    } else if (e.key === 'ArrowDown') button.focus();
    else if (e.key === 'ArrowUp') input.focus();
  });

  var saved = serverOrigin(localStorage.getItem(KEY));
  var entry = performance.getEntriesByType('navigation')[0];
  // Quem voltou do app para cá quer trocar o endereço, não ser mandado de volta.
  if (saved && !(entry && entry.type === 'back_forward')) go(saved, GRACE_MS);
  else ask(saved ? '' : 'Digite o endereço do seu servidor Nerd Watch.');
})();
