// Til tanlash sahifasi: brauzer tili uchtadan biri bo'lsa, o'sha sahifa ochiladi.
var wanted = (navigator.languages || [navigator.language || '']).map(function (l) { return l.slice(0, 2).toLowerCase() })
var known = ['uz', 'ru', 'en']
for (var i = 0; i < wanted.length; i++) if (known.indexOf(wanted[i]) >= 0) { location.replace('/' + wanted[i] + '/' + location.hash); break }
