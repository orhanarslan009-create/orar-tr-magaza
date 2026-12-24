(function () {
  var dataEl = document.getElementById('store-data');
  var STORE = JSON.parse(dataEl.textContent || '{}');
  var BASE = document.body.getAttribute('data-base') || '';
  var ROUTE = document.body.getAttribute('data-route') || 'home';
  var CART_KEY = 'orar_cart_v1';
  var ORDERS_KEY = 'orar_orders_v1';
  var activeCategory = 'Tümü';
  var searchQuery = '';

  function url(path) {
    if (!path) return BASE || './';
    return BASE + path;
  }
  function formatTL(val) {
    var num = Number(val) || 0;
    return num.toLocaleString('tr-TR', { maximumFractionDigits: num % 1 === 0 ? 0 : 2 }) + ' TL';
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }
  function link(href, cls, text) {
    var a = document.createElement('a');
    a.href = href;
    if (cls) a.className = cls;
    if (text !== undefined && text !== null) a.textContent = String(text);
    return a;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function getCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadge();
  }
  function getOrders() {
    try { return JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveOrders(orders) { localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); }
  function cartCount() {
    return getCart().reduce(function (s, i) { return s + (Number(i.qty) || 0); }, 0);
  }
  function updateCartBadge() {
    var badge = document.getElementById('cartBadge');
    if (badge) badge.textContent = String(cartCount());
  }
  function addToCart(productId) {
    var cart = getCart();
    var found = cart.find(function (i) { return String(i.id) === String(productId); });
    if (found) found.qty += 1; else cart.push({ id: productId, qty: 1 });
    saveCart(cart);
    var p = (STORE.products || []).find(function (x) { return String(x.id) === String(productId); });
    toast((p ? p.name : 'Ürün') + ' sepete eklendi');
  }
  function setQty(productId, qty) {
    var cart = getCart();
    if (qty <= 0) cart = cart.filter(function (i) { return String(i.id) !== String(productId); });
    else cart.forEach(function (i) { if (String(i.id) === String(productId)) i.qty = qty; });
    saveCart(cart);
    renderMain();
  }
  function cartLines() {
    return getCart().map(function (item) {
      var p = (STORE.products || []).find(function (x) { return String(x.id) === String(item.id); });
      return p ? { product: p, qty: item.qty, subtotal: p.price * item.qty } : null;
    }).filter(Boolean);
  }
  function genOrderNo() {
    return 'ORAR-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
  }
  function makeBanner(title, subtitle) {
    var b = el('section', 'banner-head');
    var inner = el('div', 'banner-head-inner');
    inner.appendChild(el('h1', '', title));
    if (subtitle) inner.appendChild(el('p', '', subtitle));
    b.appendChild(inner);
    return b;
  }
  function makeProductCard(p) {
    var card = el('div', 'card product-card');
    var img = el('img', 'product-img');
    img.src = url(p.image || STORE.banner);
    img.alt = p.name;
    card.appendChild(img);

    var top = el('div', 'product-top');
    top.appendChild(el('h3', '', p.name));
    if (p.category) top.appendChild(el('span', 'pill-badge', p.category));
    card.appendChild(top);

    card.appendChild(el('p', 'product-desc', p.description));
    if (p.paymentNote) card.appendChild(el('div', 'payment-note', p.paymentNote));
    card.appendChild(el('div', 'price', formatTL(p.price)));

    var btn = el('button', 'btn-primary', 'Sepete Ekle');
    btn.type = 'button';
    btn.onclick = function () { addToCart(p.id); };
    card.appendChild(btn);
    return card;
  }

  function renderHome(root) {
    var hero = el('section', 'hero');
    var hi = el('div', 'hero-inner');
    hi.appendChild(el('h1', '', STORE.heroTitle));
    hi.appendChild(el('p', '', STORE.heroSubtitle));
    var cta = link(url('urunler/'), 'btn-primary', '🛒 ' + (STORE.heroButtonText || 'Ürünleri İncele'));
    cta.style.maxWidth = '340px';
    hi.appendChild(cta);
    hero.appendChild(hi);
    root.appendChild(hero);

    var cont = el('div', 'container');
    if (STORE.banner) {
      var imgWrap = el('div');
      imgWrap.style.marginBottom = '18px';
      var bImg = el('img', 'showcase-img');
      bImg.src = url(STORE.banner);
      bImg.alt = STORE.brandName;
      imgWrap.appendChild(bImg);
      cont.appendChild(imgWrap);
    }

    var about = el('div', 'card');
    about.appendChild(el('span', 'pill-badge', 'ℹ️ ' + (STORE.aboutBadge || 'Hakkımızda')));
    var at = el('h2', '', STORE.aboutTitle || 'Çözüm Üretiyoruz');
    at.style.margin = '12px 0 8px';
    about.appendChild(at);
    about.appendChild(el('p', 'pre-text', STORE.aboutContent));
    cont.appendChild(about);

    var sh = el('div', 'section-head');
    sh.appendChild(el('h2', '', STORE.productsSectionTitle || 'Tüm Ürünler'));
    sh.appendChild(el('p', '', STORE.productsSectionSubtitle || ''));
    cont.appendChild(sh);

    var grid = el('div', 'products-grid');
    (STORE.products || []).forEach(function (p) { grid.appendChild(makeProductCard(p)); });
    cont.appendChild(grid);
    root.appendChild(cont);
  }

  function renderProducts(root) {
    root.appendChild(makeBanner(STORE.productsSectionTitle || 'Tüm Ürünler', STORE.productsSectionSubtitle || ''));
    var cont = el('div', 'container');
    var searchWrap = el('div', 'field');
    var input = el('input');
    input.type = 'search';
    input.placeholder = 'Ürün veya hizmet ara...';
    input.value = searchQuery;
    input.oninput = function (e) { searchQuery = e.target.value; renderProductsGrid(grid); };
    searchWrap.appendChild(input);
    cont.appendChild(searchWrap);

    var cats = ['Tümü'];
    (STORE.products || []).forEach(function (p) {
      if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category);
    });
    if (cats.length > 2) {
      var chipRow = el('div', 'chips');
      cats.forEach(function (cat) {
        var c = el('button', 'chip' + (activeCategory === cat ? ' active' : ''), cat);
        c.type = 'button';
        c.onclick = function () { activeCategory = cat; renderMain(); };
        chipRow.appendChild(c);
      });
      cont.appendChild(chipRow);
    }

    var grid = el('div', 'products-grid');
    renderProductsGrid(grid);
    cont.appendChild(grid);
    root.appendChild(cont);
  }

  function renderProductsGrid(grid) {
    clear(grid);
    var q = searchQuery.trim().toLowerCase();
    var list = (STORE.products || []).filter(function (p) {
      var catOk = activeCategory === 'Tümü' || p.category === activeCategory;
      var qOk = !q || p.name.toLowerCase().indexOf(q) !== -1 || p.description.toLowerCase().indexOf(q) !== -1;
      return catOk && qOk;
    });
    if (list.length === 0) {
      grid.appendChild(el('div', 'card', 'Aramanızla eşleşen ürün bulunamadı.'));
      return;
    }
    list.forEach(function (p) { grid.appendChild(makeProductCard(p)); });
  }

  function renderCart(root) {
    root.appendChild(makeBanner('Sepet', ''));
    var cont = el('div', 'container');
    var lines = cartLines();
    if (lines.length === 0) {
      var empty = el('div', 'card');
      empty.style.textAlign = 'center';
      empty.appendChild(el('h3', '', 'Sepetiniz şu an boş'));
      empty.appendChild(el('p', 'product-desc', 'Ürünler sayfasından paket ekleyerek sipariş oluşturabilirsiniz.'));
      empty.appendChild(link(url('urunler/'), 'btn-primary', 'Ürünleri İncele'));
      cont.appendChild(empty);
      root.appendChild(cont);
      return;
    }

    var total = 0;
    lines.forEach(function (line) {
      total += line.subtotal;
      var card = el('div', 'card');
      var row = el('div', 'cart-row');
      var img = el('img', 'cart-thumb');
      img.src = url(line.product.image || STORE.banner);
      img.alt = line.product.name;
      row.appendChild(img);

      var info = el('div', 'cart-info');
      info.appendChild(el('strong', '', line.product.name));
      info.appendChild(el('div', 'product-desc', formatTL(line.product.price)));
      var qb = el('div', 'qty-box');
      var minus = el('button', 'qty-btn', '−');
      minus.onclick = function () { setQty(line.product.id, line.qty - 1); };
      var plus = el('button', 'qty-btn', '+');
      plus.onclick = function () { setQty(line.product.id, line.qty + 1); };
      qb.appendChild(minus); qb.appendChild(el('span', 'qty-val', line.qty)); qb.appendChild(plus);
      info.appendChild(qb);
      row.appendChild(info);

      var del = el('button', 'btn-danger', 'Sil');
      del.onclick = function () { setQty(line.product.id, 0); toast('Ürün sepetten çıkarıldı'); };
      row.appendChild(del);
      card.appendChild(row);
      cont.appendChild(card);
    });

    var sum = el('div', 'card');
    sum.appendChild(el('h2', '', 'Toplam: ' + formatTL(total)));
    sum.appendChild(link(url('siparis/'), 'btn-primary', 'Sipariş Formuna Geç'));
    cont.appendChild(sum);
    root.appendChild(cont);
  }

  function makeField(labelText, type, name, placeholder, required) {
    var f = el('div', 'field');
    f.appendChild(el('label', '', labelText + (required ? ' *' : '')));
    var inp = type === 'textarea' ? el('textarea') : el('input');
    if (type !== 'textarea') inp.type = type; else inp.rows = 3;
    inp.name = name; inp.placeholder = placeholder || '';
    if (required) inp.required = true;
    f.appendChild(inp);
    return { wrap: f, input: inp };
  }

  function renderCheckout(root) {
    root.appendChild(makeBanner('Sipariş Formu', 'Bu adımda online ödeme alınmaz; siparişiniz form üzerinden kaydedilir.'));
    var cont = el('div', 'container');
    var lines = cartLines();
    if (lines.length === 0) {
      var e = el('div', 'card');
      e.appendChild(el('p', '', 'Sepetiniz boş. Lütfen önce ürün ekleyin.'));
      e.appendChild(link(url('urunler/'), 'btn-primary', 'Ürünleri İncele'));
      cont.appendChild(e);
      root.appendChild(cont);
      return;
    }

    var total = lines.reduce(function (s, l) { return s + l.subtotal; }, 0);
    var sum = el('div', 'card');
    sum.appendChild(el('h3', '', 'Sipariş Özeti'));
    var summaryLines = [];
    lines.forEach(function (l) {
      var txt = l.product.name + ' - ' + l.qty + ' adet - ' + formatTL(l.subtotal);
      summaryLines.push(txt);
      sum.appendChild(el('div', '', txt));
    });
    var th = el('h2', '', 'Toplam: ' + formatTL(total));
    th.style.margin = '12px 0 0';
    sum.appendChild(th);
    cont.appendChild(sum);

    var formCard = el('form', 'card');
    formCard.appendChild(el('div', 'info-note', 'Online ödeme alınmaz. Sipariş formunu tamamladığınızda sipariş numaranız oluşturulur ve tercih ettiğiniz yöntemle size dönüş yapılır.'));
    var fName = makeField('Ad Soyad', 'text', 'customerName', 'Adınız ve soyadınız', true);
    var fEmail = makeField('E-posta', 'email', 'email', 'ornek@eposta.com', true);
    var fPhone = makeField('Telefon', 'tel', 'phone', STORE.phone || '05XX XXX XX XX', true);
    var fCity = makeField('Şehir', 'text', 'city', 'Örn: Kayseri', true);
    var fAddr = makeField('Adres', 'textarea', 'address', 'Açık adresiniz', true);

    var fInvWrap = el('div', 'field');
    fInvWrap.appendChild(el('label', '', 'Fatura Tipi'));
    var fInv = el('select');
    ['Bireysel', 'Kurumsal'].forEach(function (v) { var o = el('option', '', v); o.value = v; fInv.appendChild(o); });
    fInvWrap.appendChild(fInv);

    var fTax = makeField('Vergi / TC', 'text', 'taxOrTc', 'İsteğe bağlı', false);

    var fPayWrap = el('div', 'field');
    fPayWrap.appendChild(el('label', '', 'Ödeme Yöntemi Tercihi (Online çekim yapılmaz)'));
    var fPay = el('select');
    ['Havale / EFT', 'Kapıda Ödeme', 'Teklif / Görüşme Sonrası'].forEach(function (v) {
      var o = el('option', '', v); o.value = v; fPay.appendChild(o);
    });
    fPayWrap.appendChild(fPay);

    var fNote = makeField('Sipariş Notu', 'textarea', 'note', 'Eklemek istediğiniz notlar', false);
    [fName.wrap, fEmail.wrap, fPhone.wrap, fCity.wrap, fAddr.wrap, fInvWrap, fTax.wrap, fPayWrap, fNote.wrap].forEach(function (w) {
      formCard.appendChild(w);
    });
    if (STORE.bankInfo) formCard.appendChild(el('div', 'info-note pre-text', STORE.bankInfo));

    var submitBtn = el('button', 'btn-primary', 'Siparişi Oluştur');
    submitBtn.type = 'submit';
    formCard.appendChild(submitBtn);

    formCard.onsubmit = function (ev) {
      ev.preventDefault();
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sipariş kaydediliyor...';
      var order = {
        orderNumber: genOrderNo(),
        customerName: fName.input.value.trim(),
        email: fEmail.input.value.trim(),
        phone: fPhone.input.value.trim(),
        city: fCity.input.value.trim(),
        address: fAddr.input.value.trim(),
        invoiceType: fInv.value,
        taxOrTc: fTax.input.value.trim(),
        paymentMethod: fPay.value,
        note: fNote.input.value.trim(),
        itemsSummary: summaryLines.join('\n'),
        totalAmount: total,
        status: 'Beklemede',
        createdAt: new Date().toLocaleString('tr-TR')
      };
      var orders = getOrders(); orders.unshift(order); saveOrders(orders); saveCart([]);

      function showDone(apiNote) {
        clear(cont);
        var done = el('div', 'card');
        done.appendChild(el('span', 'status-ok', 'Sipariş Oluşturuldu'));
        var h = el('h2', '', order.orderNumber); h.style.margin = '12px 0 6px';
        done.appendChild(h);
        done.appendChild(el('p', '', 'Siparişiniz başarıyla kaydedildi. Online ödeme alınmadı.'));
        if (apiNote) done.appendChild(el('div', 'info-note', apiNote));
        done.appendChild(el('div', 'pre-text', 'Müşteri: ' + order.customerName + '\nE-posta: ' + order.email + '\nTelefon: ' + order.phone + '\nToplam: ' + formatTL(order.totalAmount) + '\n\n' + order.itemsSummary));
        if (STORE.whatsappNumber) {
          var waText = 'Yeni Sipariş: ' + order.orderNumber + '\nAd Soyad: ' + order.customerName + '\nTelefon: ' + order.phone + '\nToplam: ' + formatTL(order.totalAmount) + '\n' + order.itemsSummary;
          var waLink = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(waText), 'btn-primary', 'WhatsApp ile Siparişi Gönder');
          waLink.style.marginTop = '14px'; waLink.target = '_blank'; waLink.rel = 'noopener noreferrer';
          done.appendChild(waLink);
        }
        var qBtn = link(url('siparis-sorgula/'), 'btn-outline', 'Siparişimi Sorgula');
        qBtn.style.marginTop = '10px';
        done.appendChild(qBtn);
        cont.appendChild(done);
        toast('Siparişiniz alındı: ' + order.orderNumber);
      }

      if (STORE.orderApiUrl && STORE.orderApiUrl.indexOf('https://') === 0) {
        fetch(STORE.orderApiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(order)
        }).then(function (r) {
          showDone(r.ok ? 'Sipariş bilgileriniz bağlı API adresine de iletildi.' : 'Siparişiniz kaydedildi (API yanıt kodu: ' + r.status + ').');
        }).catch(function () {
          showDone('Siparişiniz yerel olarak kaydedildi. Sipariş numaranızı saklayın.');
        });
      } else {
        showDone('');
      }
    };
    cont.appendChild(formCard);
    root.appendChild(cont);
  }

  function renderQuery(root) {
    root.appendChild(makeBanner('Sipariş Sorgula', ''));
    var cont = el('div', 'container');
    var card = el('form', 'card');
    var fNo = makeField('Sipariş No', 'text', 'orderNumber', 'ORAR-2026-1234', true);
    var fEm = makeField('E-posta', 'email', 'email', 'ornek@eposta.com', true);
    card.appendChild(fNo.wrap); card.appendChild(fEm.wrap);
    var btn = el('button', 'btn-primary', 'Sorgula'); btn.type = 'submit';
    card.appendChild(btn);

    var result = el('div');
    card.onsubmit = function (ev) {
      ev.preventDefault(); clear(result);
      var no = fNo.input.value.trim().toUpperCase();
      var em = fEm.input.value.trim().toLowerCase();
      var found = getOrders().find(function (o) {
        return o.orderNumber.toUpperCase() === no && o.email.toLowerCase() === em;
      });
      var box = el('div', 'card');
      if (!found) box.textContent = 'Bu cihazda eşleşen sipariş bulunamadı.';
      else {
        box.appendChild(el('span', 'status-ok', found.status));
        var h = el('h3', '', found.orderNumber); h.style.margin = '10px 0';
        box.appendChild(h);
        box.appendChild(el('div', 'pre-text', 'Tarih: ' + found.createdAt + '\nMüşteri: ' + found.customerName + '\nÖdeme Tercihi: ' + found.paymentMethod + '\nToplam: ' + formatTL(found.totalAmount) + '\n\n' + found.itemsSummary));
      }
      result.appendChild(box);
    };
    cont.appendChild(card); cont.appendChild(result);
    root.appendChild(cont);
  }

  function renderContact(root) {
    root.appendChild(makeBanner('İletişim', ''));
    var cont = el('div', 'container');
    var card = el('div', 'card');
    card.appendChild(el('div', 'pre-text', 'Adres: ' + STORE.address + '\nTelefon: ' + STORE.phone + '\nE-posta: ' + STORE.email));
    if (STORE.whatsappNumber) {
      var wa = link('https://wa.me/' + STORE.whatsappNumber, 'btn-primary', 'WhatsApp ile Yaz');
      wa.style.marginTop = '16px'; wa.target = '_blank'; wa.rel = 'noopener noreferrer';
      card.appendChild(wa);
    }
    cont.appendChild(card);
    root.appendChild(cont);
  }

  function renderPage(root, title, subtitle, content) {
    root.appendChild(makeBanner(title, subtitle));
    var cont = el('div', 'container');
    var card = el('div', 'card');
    card.appendChild(el('div', 'pre-text', content));
    cont.appendChild(card);
    root.appendChild(cont);
  }

  function renderFooter() {
    var f = document.getElementById('footer'); clear(f);
    var inner = el('div', 'footer-inner');
    inner.appendChild(el('h2', '', STORE.brandName));
    inner.appendChild(el('p', '', STORE.address));

    var links = el('div', 'footer-links');
    [
      ['Ana Sayfa', ''],
      ['Ürünler', 'urunler/'],
      ['Sipariş Sorgula', 'siparis-sorgula/'],
      ['İletişim', 'iletisim/'],
    ].forEach(function (pair) { links.appendChild(link(url(pair[1]), 'footer-link', pair[0])); });
    (STORE.pages || []).forEach(function (pg) {
      links.appendChild(link(url(pg.slug + '/'), 'footer-link', pg.title));
    });
    [
      ['KVKK', 'kvkk/'],
      ['Gizlilik Politikası', 'gizlilik-politikasi/'],
      ['Kullanım Şartları', 'kullanim-sartlari/'],
    ].forEach(function (pair) { links.appendChild(link(url(pair[1]), 'footer-link', pair[0])); });
    inner.appendChild(links);
    inner.appendChild(el('div', '', STORE.copyrightText || ''));

    // Orar TR logo & www.orar.tr footer branding
    var badge = link('https://www.orar.tr', 'orar-brand-pill');
    badge.target = '_blank'; badge.rel = 'noopener noreferrer';
    var bi = el('img', 'orar-brand-logo');
    bi.src = url(STORE.orarLogo || STORE.logo);
    bi.alt = 'Orar TR';
    badge.appendChild(bi);
    var bt = el('div', 'orar-brand-text');
    bt.appendChild(el('strong', '', 'Orar TR'));
    bt.appendChild(el('span', '', 'www.orar.tr'));
    badge.appendChild(bt);
    inner.appendChild(badge);
    f.appendChild(inner);
  }

  function buildDrawer() {
    var nav = document.getElementById('drawerNav'); clear(nav);
    [
      ['Ana Sayfa', ''],
      ['Tüm Ürünler', 'urunler/'],
      ['Sepet', 'sepet/'],
      ['Sipariş Sorgula', 'siparis-sorgula/'],
      ['İletişim', 'iletisim/'],
    ].forEach(function (pair) { nav.appendChild(link(url(pair[1]), 'drawer-link', pair[0])); });
    (STORE.pages || []).forEach(function (pg) {
      nav.appendChild(link(url(pg.slug + '/'), 'drawer-link', pg.title));
    });
    [
      ['KVKK', 'kvkk/'],
      ['Gizlilik Politikası', 'gizlilik-politikasi/'],
      ['Kullanım Şartları', 'kullanim-sartlari/'],
    ].forEach(function (pair) { nav.appendChild(link(url(pair[1]), 'drawer-link', pair[0])); });
  }

  function renderMain() {
    var root = document.getElementById('app'); clear(root);
    document.querySelectorAll('.bottom-nav .nav-item').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === ROUTE);
    });
    if (ROUTE === 'home') renderHome(root);
    else if (ROUTE === 'products') renderProducts(root);
    else if (ROUTE === 'cart') renderCart(root);
    else if (ROUTE === 'checkout') renderCheckout(root);
    else if (ROUTE === 'query') renderQuery(root);
    else if (ROUTE === 'contact') renderContact(root);
    else if (ROUTE === 'legal:kvkk') renderPage(root, 'KVKK Aydınlatma Metni', STORE.brandName, STORE.legal.kvkk);
    else if (ROUTE === 'legal:privacy') renderPage(root, 'Gizlilik Politikası', STORE.brandName, STORE.legal.privacy);
    else if (ROUTE === 'legal:terms') renderPage(root, 'Kullanım Şartları', STORE.brandName, STORE.legal.terms);
    else if (ROUTE.indexOf('page:') === 0) {
      var slug = ROUTE.slice(5);
      var pg = (STORE.pages || []).find(function (x) { return x.slug === slug; });
      renderPage(root, pg ? pg.title : 'Sayfa', pg ? pg.subtitle : '', pg ? pg.content : 'Sayfa bulunamadı.');
    } else if (ROUTE === 'notfound') {
      renderPage(root, 'Sayfa Bulunamadı', STORE.brandName, 'Aradığınız sayfa taşınmış veya kaldırılmış olabilir.');
    } else renderHome(root);
  }

  document.getElementById('menuBtn').onclick = function () {
    document.getElementById('drawer').classList.add('open');
    document.getElementById('drawerBackdrop').classList.add('open');
  };
  function closeDrawer() {
    document.getElementById('drawer').classList.remove('open');
    document.getElementById('drawerBackdrop').classList.remove('open');
  }
  document.getElementById('drawerClose').onclick = closeDrawer;
  document.getElementById('drawerBackdrop').onclick = closeDrawer;

  updateCartBadge();
  buildDrawer();
  renderFooter();
  renderMain();
})();
