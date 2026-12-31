// Bosh sahifa: mashinalar sahifalagichi va tepadagi bo'lim belgisi. Bularsiz ham hammasi ishlaydi (qator qo'lda suriladi).
(function () {
  var reel = document.querySelector('.reel'), pager = document.querySelector('.pager')
  if (reel && pager) {
    var buttons = pager.querySelectorAll('button'), now = pager.querySelector('b'), count = reel.children.length
    var step = function () { return reel.children[1].offsetLeft - reel.children[0].offsetLeft }
    var at = function () { return Math.max(0, Math.min(count - 1, Math.round(reel.scrollLeft / step()))) }
    var paint = function () { var i = at(); now.textContent = ('0' + (i + 1)).slice(-2); buttons[0].disabled = i === 0; buttons[1].disabled = i === count - 1 }
    var go = function (d) { return function () { reel.scrollTo({ left: (at() + d) * step(), behavior: 'smooth' }) } }
    buttons[0].addEventListener('click', go(-1))
    buttons[1].addEventListener('click', go(1))
    reel.addEventListener('scroll', paint, { passive: true })
    window.addEventListener('resize', paint)
    pager.hidden = false
    reel.classList.add('on')
    paint()
  }
  var parts = document.querySelectorAll('[data-nav]')
  if (parts.length && window.IntersectionObserver) {
    var links = document.querySelectorAll('.bar .wide nav a'), seen = new Set()
    var watch = new IntersectionObserver(function (list) {
      list.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target) })
      var on = seen.size ? Array.from(seen).pop().dataset.nav : ''
      links.forEach(function (a) { a.classList.toggle('now', !!on && a.getAttribute('href').endsWith('/' + on + '/')) })
    }, { rootMargin: '-45% 0px -50% 0px' })
    parts.forEach(function (p) { watch.observe(p) })
  }
  // Til ro'yxati tashqariga bosilganda yopiladi.
  document.addEventListener('click', function (e) { document.querySelectorAll('.bar details[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false }) })
})()
