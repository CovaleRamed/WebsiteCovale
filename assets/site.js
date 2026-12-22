/* =========================================================
   CovaLé : comportements communs aux 4 pages
   - Transition entre les pages (paupières courbes + flou)
   - En-tête qui se cache en descendant
   - Apparition des blocs au défilement
   Aucun cookie, aucun service externe.
   ========================================================= */
(function () {
  var html = document.documentElement;
  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Couleur de la transition selon la page de destination
  var couleurs = {
    'index.html': '#672074',          // CovaLé : violet
    'sauces.html': '#e63a37',         // Doña Vero : rouge
    'traiteur.html': '#f77b09',       // Chez Tinga : orange
    'marche-latino.html': '#672074',  // Marché latino : violet
    'confidentialite.html': '#672074'
  };
  function pageDe(url) {
    var nom = url.pathname.split('/').pop();
    return nom === '' ? 'index.html' : nom;
  }

  /* ---------- 1. Transition entre les pages ---------- */
  var calque = document.createElement('div');
  calque.className = 'transition-page';
  calque.setAttribute('aria-hidden', 'true');
  var courbeHaut = '<svg viewBox="0 0 1440 600" preserveAspectRatio="none"><path d="M0,0H1440V470C1180,590 900,600 720,600S260,590 0,470Z"/></svg>';
  var courbeBas = '<svg viewBox="0 0 1440 600" preserveAspectRatio="none"><path d="M0,600H1440V130C1180,10 900,0 720,0S260,10 0,130Z"/></svg>';
  calque.innerHTML = '<div class="voile"></div><div class="paupiere haut">' + courbeHaut + '</div><div class="paupiere bas">' + courbeBas + '</div>';
  document.body.appendChild(calque);

  // Arrivée : si on vient d'une autre page du site, on part « fermé » puis on ouvre
  var arrivee = sessionStorage.getItem('covale-transition');
  if (arrivee && !reduit) {
    calque.style.setProperty('--couleur-transition', arrivee);
    html.classList.add('en-entree');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        calque.querySelectorAll('.paupiere').forEach(function (p) { p.style.transition = ''; });
        html.classList.remove('en-entree');
      });
    });
  }
  sessionStorage.removeItem('covale-transition');

  // Départ : clic sur un lien vers une autre page du site
  document.addEventListener('click', function (e) {
    var lien = e.target.closest('a');
    if (!lien || reduit) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || lien.target === '_blank') return;
    var url = new URL(lien.href, location.href);
    var memeSite = url.origin === location.origin;
    var memePage = url.pathname === location.pathname;
    if (!memeSite || memePage || !/\.html$|\/$/.test(url.pathname)) return;
    e.preventDefault();
    var couleur = couleurs[pageDe(url)] || '#672074';
    calque.style.setProperty('--couleur-transition', couleur);
    sessionStorage.setItem('covale-transition', couleur);
    html.classList.add('en-sortie');
    setTimeout(function () { location.href = url.href; }, 600);
  });

  // Retour arrière du navigateur : on rouvre la page
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) html.classList.remove('en-sortie', 'en-entree');
  });

  /* ---------- 2. En-tête qui se cache en descendant ---------- */
  var entete = document.querySelector('header');
  var dernier = 0;
  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    if (entete) entete.classList.toggle('cache', y > dernier && y > 200);
    dernier = y;
  }, { passive: true });

  /* ---------- 3. Apparition des blocs au défilement ---------- */
  var blocs = document.querySelectorAll('.revele');
  if ('IntersectionObserver' in window && !reduit) {
    var obs = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('visible'); obs.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    blocs.forEach(function (b) { obs.observe(b); });
  } else {
    blocs.forEach(function (b) { b.classList.add('visible'); });
  }

  /* ---------- 4. Formulaires envoyés par courriel ----------
     Aucun serveur ni service externe : le formulaire ouvre l'application
     de courriel du visiteur avec un message déjà rédigé pour info@covale.ca. */
  var DESTINATAIRE = 'info@covale.ca';
  document.querySelectorAll('form[data-envoi="courriel"]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var lignes = [];
      var champs = Array.prototype.slice.call(form.elements);
      // Champs associés au formulaire ailleurs dans la page (ex. quantités de sauces)
      if (form.id) {
        champs = Array.prototype.slice.call(document.querySelectorAll('[form="' + form.id + '"]')).concat(champs);
      }
      var articles = 0;
      champs.forEach(function (c) {
        if (!c.name || c.type === 'checkbox' || c.type === 'submit') return;
        var v = (c.value || '').trim();
        if (!v) return;
        if (c.getAttribute('form')) {            // quantité d'un produit
          var n = parseInt(v, 10);
          if (n > 0) { lignes.push(n + ' x ' + c.name); articles += n; }
          return;
        }
        var etiquette = c.closest('label') ? c.closest('label').firstChild.textContent.trim() : c.name;
        lignes.push(etiquette + ' : ' + v);
      });
      if (form.id === 'commande' && articles === 0) {
        alerte(form, 'Indiquez la quantité d’au moins une sauce.');
        return;
      }
      var corps = 'Bonjour,\n\n' + lignes.join('\n') + '\n\nEnvoyé depuis le site covale.ca';
      var lien = 'mailto:' + DESTINATAIRE + '?subject=' + encodeURIComponent(form.dataset.sujet || 'Message du site') + '&body=' + encodeURIComponent(corps);
      window.location.href = lien;
      alerte(form, 'Votre application de courriel s’est ouverte avec votre message. N’oubliez pas de l’envoyer! Si rien ne s’ouvre, écrivez-nous à ' + DESTINATAIRE + ' ou appelez-nous au 514 775-4876.');
    });
  });
  function alerte(form, texte) {
    var p = form.querySelector('.message-envoi');
    if (!p) { p = document.createElement('p'); p.className = 'message-envoi'; p.setAttribute('role', 'status'); form.appendChild(p); }
    p.textContent = texte;
  }
})();
