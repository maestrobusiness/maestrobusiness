// Comportamentos do portal: menu, newsletter, eventos de conversão, sumário, cópia de link e busca.
(function () {
  window.dataLayer = window.dataLayer || [];
  const push = (event, data) => window.dataLayer.push(Object.assign({ event }, data));

  // menu mobile
  const btn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  if (btn && nav) btn.addEventListener('click', () => { const o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });

  // eventos de CTA (cta_click com artigo, editoria e posição)
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-ev="cta_click"]');
    if (a) push('cta_click', { cta: a.dataset.cta, posicao: a.dataset.pos, artigo: a.dataset.art || document.querySelector('.art')?.dataset.art || '', editoria: a.dataset.cat || document.querySelector('.art')?.dataset.cat || '', destino: a.href });
    const c = e.target.closest('[data-copy]');
    if (c) { navigator.clipboard?.writeText(c.dataset.copy).then(() => { c.textContent = 'Link copiado'; }); }
  });

  // newsletter: POST para o endpoint configurado; sem endpoint, abre o WhatsApp com o pedido.
  document.querySelectorAll('form.nl').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const email = f.email.value.trim(), ok = f.querySelector('.nl-ok');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { ok.hidden = false; ok.textContent = 'Confira o e-mail digitado.'; return; }
    const art = document.querySelector('.art')?.dataset.art || '';
    push('newsletter_submit', { posicao: f.dataset.pos, artigo: art });
    if (f.dataset.endpoint) {
      try {
        const body = new URLSearchParams(); body.append('tipo', 'newsletter'); body.append('site', f.site?.value || ''); body.append('email', email); body.append('origem', f.dataset.pos); body.append('artigo', art); body.append('pagina', location.pathname);
        const r = await fetch(f.dataset.endpoint, { method: 'POST', body });
        if (!r.ok || !(await r.json()).ok) throw 0;
        ok.textContent = 'Inscrição recebida. Obrigado!';
      } catch { ok.textContent = 'Não foi possível concluir agora. Tente novamente em instantes.'; }
    } else {
      window.open(f.dataset.wa + encodeURIComponent(email), '_blank', 'noopener');
      ok.textContent = 'Abrimos o WhatsApp para concluir sua inscrição.';
    }
    ok.hidden = false;
  }));

  // popup de saída: uma vez por sessão, quando o mouse sai pelo topo (desktop)
  const pop = document.getElementById('pop');
  if (pop) {
    let seen = false; try { seen = sessionStorage.getItem('mbPop'); } catch {}
    const close = () => { pop.hidden = true; };
    pop.querySelector('.pop-x').addEventListener('click', close);
    pop.addEventListener('click', e => { if (e.target === pop) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    document.addEventListener('mouseout', e => {
      if (seen || e.relatedTarget || e.clientY > 4) return;
      seen = true; try { sessionStorage.setItem('mbPop', 1); } catch {}
      pop.hidden = false; push('popup_view', { posicao: 'popup-saida' });
    });
  }

  // carrossel do topo: passa sozinho a cada 7 s e para de vez quando a pessoa interage
  const car = document.querySelector('.car'), carN = car?.querySelector('.car-n');
  if (carN) {
    const t = car.querySelector('.car-t'), dots = [...carN.querySelectorAll('.dot')], pb = carN.querySelector('.car-p');
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let parado = calmo, sobre = false;
    const atual = () => Math.round(t.scrollLeft / t.clientWidth);
    const ir = i => t.scrollTo({ left: ((i + dots.length) % dots.length) * t.clientWidth, behavior: calmo ? 'auto' : 'smooth' });
    const marcar = () => dots.forEach((d, i) => d.setAttribute('aria-current', i === atual()));
    const parar = v => { parado = v; pb.textContent = v ? '▶' : '❚❚'; pb.setAttribute('aria-label', v ? 'Retomar a passagem automática' : 'Pausar a passagem automática'); };
    carN.hidden = false; parar(parado); marcar();
    t.addEventListener('scroll', marcar, { passive: true });
    carN.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b === pb) return parar(!parado);
      parar(true); ir(b.dataset.i ? Number(b.dataset.i) : atual() + Number(b.dataset.c));
    });
    ['pointerdown', 'wheel', 'keydown'].forEach(ev => t.addEventListener(ev, e => { if (ev !== 'wheel' || Math.abs(e.deltaX) > Math.abs(e.deltaY)) parar(true); }, { passive: true }));
    car.addEventListener('mouseenter', () => { sobre = true; }); car.addEventListener('mouseleave', () => { sobre = false; });
    setInterval(() => { if (!parado && !sobre && !document.hidden && !car.contains(document.activeElement)) ir(atual() + 1); }, 7000);
  }

  // sumário: destaca a seção visível
  const links = [...document.querySelectorAll('.toc a')];
  if (links.length && 'IntersectionObserver' in window) {
    const map = new Map(links.map(l => [l.getAttribute('href').slice(1), l.parentElement]));
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { map.forEach(li => li.classList.remove('on')); map.get(en.target.id)?.classList.add('on'); } }), { rootMargin: '-120px 0px -70% 0px' });
    map.forEach((_, id) => { const h = document.getElementById(id); if (h) io.observe(h); });
  }

  // busca
  const res = document.getElementById('results');
  if (res) {
    const q = new URLSearchParams(location.search).get('q') || '';
    document.getElementById('q').value = q;
    if (q) fetch('/busca.json').then(r => r.json()).then(items => {
      const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      const terms = norm(q).split(/\s+/).filter(Boolean);
      const hits = items.filter(i => { const t = norm(i.t + ' ' + i.s + ' ' + i.c + ' ' + i.g); return terms.every(w => t.includes(w)); });
      const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      res.innerHTML = `<p class="meta">${hits.length} resultado(s) para “${esc(q)}”</p>` + hits.map(i => `<article class="row"><div class="kicker">${esc(i.f)} · ${esc(i.c)}</div><h3><a href="${i.u}">${esc(i.t)}</a></h3><p class="dek">${esc(i.s)}</p><div class="meta">${esc(i.d)}</div></article>`).join('');
      push('search', { termo: q, resultados: hits.length });
    });
  }
})();
