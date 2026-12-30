// Footer email signup. Posts the address to the Kit form and answers on the page, so the
// visitor never leaves. No Kit script, popup or slide-in is loaded. Without JavaScript the
// form posts to Kit directly, which shows its own confirmation page.
(function () {
  var forms = document.querySelectorAll('form.kit-signup');
  Array.prototype.forEach.call(forms, function (form) {
    var status = form.querySelector('.signup-status');
    var button = form.querySelector('button[type="submit"]');
    var input = form.querySelector('input[name="email_address"]');
    function say(text, isError) {
      status.textContent = text;
      status.classList.toggle('is-error', !!isError);
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!input.value.trim()) return;
      var body = new URLSearchParams({ email_address: input.value.trim() });
      var opts = { method: 'POST', body: body, headers: { Accept: 'application/json' } };
      button.disabled = true;
      say('Sending…');
      function done() {
        form.classList.add('is-done');
        input.value = '';
        say('Thanks. Confirm from the email we just sent (check your junk folder), and your 15% off code comes in your welcome email.');
        if (typeof window.gtag === 'function') window.gtag('event', 'sign_up', { method: 'Footer email' });
      }
      fetch(form.action, opts)
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (res.ok && data.status !== 'failed') return done();
            say('That address didn’t go through. Please check it and try again.', true);
          });
        }, function () {
          // The answer couldn't be read (a browser rule or a blocker). Send it the plain way, which
          // still reaches Kit; a repeat of the same address is harmless there.
          return fetch(form.action, { method: 'POST', body: body, mode: 'no-cors' }).then(done, function () {
            say('That didn’t go through. Please try again.', true);
          });
        })
        .finally(function () { button.disabled = false; });
    });
  });
})();
