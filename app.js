(function () {
  var dataEl = document.getElementById('store-data');
  var STORE = JSON.parse(dataEl.textContent || '{}');
  var BASE = document.body.getAttribute('data-base') || '';
  var ROUTE = document.body.getAttribute('data-route') || 'home';
  var CART_KEY = 'orar_cart_v1';
  var ORDERS_KEY = 'orar_orders_v1';
  var activeCategory = 'Tümü';
  var searchQuery = '';

  function url(path) { return !path ? (BASE || './') : (BASE + path); }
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
    t.textContent = msg; t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); }, 2700);
  }
  function hasCloudConfig() {
    return Boolean(STORE.firebaseProjectId && STORE.firestoreDatabaseId && STORE.storeOwnerUid);
  }
  function genDocId(prefix) {
    var rnd = Math.random().toString(36).slice(2, 10);
    return prefix + '_' + Date.now() + '_' + rnd;
  }
  function saveToCloud(collection, docId, fields) {
    if (!hasCloudConfig()) {
      return Promise.reject(new Error('Bulut kaydı yapılandırılmamış. Lütfen uygulamadan Yayınla tuşuna basarak siteyi güncelleyin.'));
    }
    var pid = String(STORE.firebaseProjectId).trim();
    var dbId = String(STORE.firestoreDatabaseId).trim();
    var uid = String(STORE.storeOwnerUid).trim();
    var endpoint = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(pid) +
      '/databases/' + encodeURIComponent(dbId) + '/documents:commit';
    var docName = 'projects/' + pid + '/databases/' + dbId + '/documents/users/' + uid + '/' + collection + '/' + docId;
    var body = {
      writes: [{
        update: { name: docName, fields: fields },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
        ],
        currentDocument: { exists: false }
      }]
    };
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (resp) {
      if (!resp.ok) {
        return resp.text().then(function (t) {
          throw new Error('Kayıt sunucusu yanıt vermedi (HTTP ' + resp.status + ').');
        });
      }
      return resp.json();
    });
  }
  function strField(v, maxLen) {
    return { stringValue: String(v || '').trim().slice(0, maxLen) };
  }
  function copyText(txt, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(msg); }).catch(function () { toast('Kopyalanamadı'); });
    } else {
      var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); toast(msg); } catch (e) {}
      document.body.removeChild(ta);
    }
  }
  function getCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveCart(cart) { localStorage.setItem(CART_KEY, JSON.stringify(cart)); updateCartBadge(); }
  function getOrders() {
    try { return JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveOrders(orders) { localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); }
  function cartCount() {
    return getCart().reduce(function (s, i) { return s + (Number(i.qty) || 0); }, 0);
  }
  function updateCartBadge() {
    var c = String(cartCount());
    var b1 = document.getElementById('cartBadge');
    var b2 = document.getElementById('deskCartBadge');
    if (b1) b1.textContent = c;
    if (b2) b2.textContent = c;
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
    saveCart(cart); renderMain();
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
  function makeProductCard(p) {
    var card = el('div', 'card product-card');
    var imgWrap = el('div', 'product-img-wrap');
    var img = el('img', 'product-img');
    img.src = url(p.image || STORE.banner); img.alt = p.name; img.loading = 'lazy';
    imgWrap.appendChild(img); card.appendChild(imgWrap);

    var top = el('div', 'product-top');
    top.appendChild(el('h3', '', p.name));
    if (p.category) top.appendChild(el('span', 'pill-badge', p.category));
    card.appendChild(top);
    card.appendChild(el('p', 'product-desc', p.description));

    var foot = el('div', 'product-foot');
    if (p.paymentNote) foot.appendChild(el('div', 'payment-note', p.paymentNote));
    foot.appendChild(el('div', 'price', formatTL(p.price)));
    var btn = el('button', 'btn-primary', '🛒 Sepete Ekle');
    btn.type = 'button';
    btn.onclick = function () { addToCart(p.id); };
    foot.appendChild(btn);
    card.appendChild(foot);
    return card;
  }

  function makeContactInfoCard() {
    var card = el('div', 'card');
    card.appendChild(el('span', 'pill-badge', '📍 İletişim Bilgileri'));
    var t = el('h3', '', 'Bize Doğrudan Ulaşın');
    t.style.margin = '12px 0 8px';
    card.appendChild(t);
    [
      ['📍', 'Adres', STORE.address],
      ['📞', 'Telefon', STORE.phone],
      ['✉️', 'E-posta', STORE.email],
    ].forEach(function (row) {
      if (!row[2]) return;
      var item = el('div', 'info-item');
      item.appendChild(el('div', 'info-item-ico', row[0]));
      var tx = el('div');
      tx.appendChild(el('small', '', row[1]));
      tx.appendChild(el('strong', '', row[2]));
      item.appendChild(tx);
      card.appendChild(item);
    });
    if (STORE.whatsappNumber) {
      var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent('Merhaba, ' + STORE.brandName + ' hakkında bilgi almak istiyorum.'), 'btn-wa', '💬 WhatsApp ile Hemen Yaz');
      wa.style.marginTop = '16px'; wa.target = '_blank'; wa.rel = 'noopener noreferrer';
      card.appendChild(wa);
    }
    return card;
  }

  function makeContactFormCard() {
    var card = el('div', 'card');
    var form = el('form');
    form.appendChild(el('h3', '', 'İletişim Formu'));
    var sub = el('p', '', 'Mesajınız doğrudan mağaza yönetim uygulamasına kaydedilir.');
    sub.style.color = 'var(--muted)'; sub.style.fontSize = '0.9rem'; sub.style.margin = '4px 0 16px';
    form.appendChild(sub);

    var errBox = el('div', 'info-note');
    errBox.style.display = 'none';
    errBox.style.background = 'var(--crimson-soft)';
    errBox.style.color = 'var(--crimson-dark)';
    form.appendChild(errBox);

    var g1 = el('div', 'field-grid two');
    var fName = makeField('Ad Soyad', 'text', 'name', 'Adınız soyadınız', true);
    var fEmail = makeField('E-posta', 'email', 'email', 'ornek@eposta.com', true);
    g1.appendChild(fName.wrap); g1.appendChild(fEmail.wrap);
    g1.style.marginBottom = '14px';

    var g2 = el('div', 'field-grid two');
    var fPhone = makeField('Telefon', 'tel', 'phone', '05XX XXX XX XX', false);
    var fSubj = makeField('Konu', 'text', 'subject', 'Bilgi / Teklif / Destek', false);
    g2.appendChild(fPhone.wrap); g2.appendChild(fSubj.wrap);
    g2.style.marginBottom = '14px';

    var fMsg = makeField('Mesajınız', 'textarea', 'message', 'Size nasıl yardımcı olabiliriz?', true);
    var submit = el('button', 'btn-primary', '📨 Mesajı Gönder');
    submit.type = 'submit';
    form.appendChild(g1); form.appendChild(g2); form.appendChild(fMsg.wrap); form.appendChild(submit);
    card.appendChild(form);

    form.onsubmit = function (ev) {
      ev.preventDefault();
      errBox.style.display = 'none';
      var name = fName.input.value.trim();
      var email = fEmail.input.value.trim();
      var phone = fPhone.input.value.trim();
      var subject = fSubj.input.value.trim() || 'Web İletişim Formu';
      var message = fMsg.input.value.trim();

      if (name.length < 1 || email.length < 3 || message.length < 1) {
        errBox.textContent = 'Lütfen ad soyad, geçerli bir e-posta ve mesajınızı girin.';
        errBox.style.display = 'block';
        return;
      }

      submit.disabled = true;
      submit.textContent = 'Gönderiliyor…';

      var msgText = 'Yeni İletişim Mesajı\nAd Soyad: ' + name + '\nE-posta: ' + email +
        (phone ? '\nTelefon: ' + phone : '') +
        '\nKonu: ' + subject + '\nMesaj: ' + message;

      var fields = {
        senderName: strField(name, 120),
        email: strField(email, 160),
        phone: strField(phone, 40),
        subject: strField(subject, 160),
        message: strField(message, 3000),
        read: { booleanValue: false },
        source: { stringValue: 'web' }
      };

      saveToCloud('messages', genDocId('msg'), fields).then(function () {
        clear(card);
        card.appendChild(el('span', 'status-ok', 'Mesajınız Kaydedildi'));
        var h = el('h3', '', 'Teşekkürler, ' + name + '!');
        h.style.margin = '12px 0 6px';
        card.appendChild(h);
        card.appendChild(el('p', '', 'Mesajınız doğrudan mağaza uygulamasına iletildi ve kaydedildi. En kısa sürede dönüş yapılacaktır.'));
        var btns = el('div', 'btn-stack');
        if (STORE.whatsappNumber) {
          var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(msgText), 'btn-wa', '💬 WhatsApp ile de Bildir');
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          btns.appendChild(wa);
        }
        var resetBtn = el('button', 'btn-outline', 'Yeni Mesaj Gönder');
        resetBtn.type = 'button';
        resetBtn.onclick = function () { renderMain(); };
        btns.appendChild(resetBtn);
        card.appendChild(btns);
        toast('Mesajınız doğrudan mağazaya kaydedildi!');
      }).catch(function (err) {
        submit.disabled = false;
        submit.textContent = '📨 Mesajı Gönder';
        errBox.textContent = (err && err.message ? err.message : 'Mesaj gönderilemedi.') + ' Lütfen tekrar deneyin veya WhatsApp üzerinden ulaşın.';
        errBox.style.display = 'block';
        if (STORE.whatsappNumber && !form.querySelector('.wa-fallback-btn')) {
          var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(msgText), 'btn-wa wa-fallback-btn', '💬 WhatsApp ile Gönder');
          wa.style.marginTop = '10px';
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          form.appendChild(wa);
        }
        toast('Mesaj kaydedilemedi, lütfen tekrar deneyin.');
      });
    };
    return card;
  }

  function renderHome(root) {
    var hero = el('section', 'hero');
    var hi = el('div', 'hero-inner');
    hi.appendChild(el('div', 'hero-pill', '✨ ' + STORE.brandName + ' • Resmi Online Mağaza'));
    hi.appendChild(el('h1', '', STORE.heroTitle));
    hi.appendChild(el('p', '', STORE.heroSubtitle));
    var actions = el('div', 'hero-actions');
    actions.appendChild(link(url('urunler/'), 'btn-primary', '🛒 ' + (STORE.heroButtonText || 'Ürünleri İncele')));
    actions.appendChild(link(url('iletisim/'), 'btn-ghost', '💬 İletişime Geç'));
    hi.appendChild(actions);
    var trust = el('div', 'trust-row');
    ['✓ Online Ödeme Yok • Form Siparişi', '✓ Hızlı WhatsApp Destek', '✓ %100 Mobil Uyumlu'].forEach(function (t) {
      trust.appendChild(el('span', '', t));
    });
    hi.appendChild(trust);
    hero.appendChild(hi);
    root.appendChild(hero);

    if (STORE.banner) {
      var sw = el('div', 'showcase-wrap');
      var bImg = el('img', 'showcase-img');
      bImg.src = url(STORE.banner); bImg.alt = STORE.brandName;
      sw.appendChild(bImg);
      root.appendChild(sw);
    }

    var cont = el('div', 'container stack');

    // Symmetrical 3-column Features
    var fg = el('div', 'features-grid');
    [
      ['⚡', 'Hızlı & Kolay Sipariş', 'Ürünleri sepete ekleyin, formu doldurun ve tek tıkla siparişinizi iletin.'],
      ['🛡️', 'Güvenli Şeffaf Süreç', 'Sitede kart bilgisi istenmez; ödeme ve onay süreci güvenle tamamlanır.'],
      ['💬', '7/24 WhatsApp Destek', 'Sağ alttaki sabit WhatsApp butonundan bize anında ulaşabilirsiniz.'],
    ].forEach(function (f) {
      var fc = el('div', 'card feature-card');
      fc.appendChild(el('div', 'feature-ico', f[0]));
      fc.appendChild(el('h3', '', f[1]));
      fc.appendChild(el('p', '', f[2]));
      fg.appendChild(fc);
    });
    cont.appendChild(fg);

    // Symmetrical Products Section
    var sh = el('div', 'section-head');
    sh.appendChild(el('h2', '', STORE.productsSectionTitle || 'Tüm Ürünler'));
    sh.appendChild(el('p', '', STORE.productsSectionSubtitle || ''));
    cont.appendChild(sh);

    var grid = el('div', 'products-grid');
    (STORE.products || []).forEach(function (p) { grid.appendChild(makeProductCard(p)); });
    cont.appendChild(grid);

    // About Card
    var about = el('div', 'card page-card-accent');
    about.style.marginTop = '32px';
    about.appendChild(el('span', 'pill-badge', 'ℹ️ ' + (STORE.aboutBadge || 'Hakkımızda')));
    var at = el('h2', '', STORE.aboutTitle || 'Çözüm Üretiyoruz');
    at.style.margin = '12px 0 8px';
    about.appendChild(at);
    about.appendChild(el('p', 'pre-text', STORE.aboutContent));
    cont.appendChild(about);

    // Contact Form Section on Home Page
    var cHead = el('div', 'section-head');
    cHead.appendChild(el('h2', '', 'Bize Ulaşın'));
    cHead.appendChild(el('p', '', 'Sorularınız veya özel talepleriniz için iletişim formunu doldurun.'));
    cont.appendChild(cHead);
    var cGrid = el('div', 'two-col');
    cGrid.appendChild(makeContactInfoCard());
    cGrid.appendChild(makeContactFormCard());
    cont.appendChild(cGrid);

    root.appendChild(cont);
  }

  function renderProducts(root) {
    root.appendChild(makeBanner(STORE.productsSectionTitle || 'Tüm Ürünler', STORE.productsSectionSubtitle || ''));
    var cont = el('div', 'container');
    var sw = el('div', 'field');
    var inp = el('input'); inp.type = 'search'; inp.placeholder = 'Ürün veya hizmet ara...'; inp.value = searchQuery;
    inp.oninput = function (e) { searchQuery = e.target.value; renderProductsGrid(grid); };
    sw.appendChild(inp); cont.appendChild(sw);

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
    root.appendChild(makeBanner('Sepet', 'Siparişinizi tamamlamadan önce seçtiğiniz ürünleri kontrol edin.'));
    var cont = el('div', 'container stack');
    var lines = cartLines();
    if (lines.length === 0) {
      var empty = el('div', 'card');
      empty.style.textAlign = 'center';
      empty.appendChild(el('h3', '', 'Sepetiniz şu an boş'));
      empty.appendChild(el('p', 'product-desc', 'Ürünler sayfasından paket ekleyerek sipariş oluşturabilirsiniz.'));
      var eb = link(url('urunler/'), 'btn-primary', 'Ürünleri İncele');
      eb.style.maxWidth = '280px';
      empty.appendChild(eb);
      cont.appendChild(empty); root.appendChild(cont); return;
    }

    var total = 0;
    lines.forEach(function (line) {
      total += line.subtotal;
      var card = el('div', 'card');
      var row = el('div', 'cart-row');
      var img = el('img', 'cart-thumb');
      img.src = url(line.product.image || STORE.banner); img.alt = line.product.name;
      row.appendChild(img);

      var info = el('div', 'cart-info');
      info.appendChild(el('strong', '', line.product.name));
      info.appendChild(el('div', 'product-desc', formatTL(line.product.price)));
      var qb = el('div', 'qty-box');
      var minus = el('button', 'qty-btn', '−'); minus.onclick = function () { setQty(line.product.id, line.qty - 1); };
      var plus = el('button', 'qty-btn', '+'); plus.onclick = function () { setQty(line.product.id, line.qty + 1); };
      qb.appendChild(minus); qb.appendChild(el('span', 'qty-val', line.qty)); qb.appendChild(plus);
      info.appendChild(qb); row.appendChild(info);

      var del = el('button', 'btn-danger', 'Sil');
      del.onclick = function () { setQty(line.product.id, 0); toast('Ürün sepetten çıkarıldı'); };
      row.appendChild(del); card.appendChild(row); cont.appendChild(card);
    });

    var sum = el('div', 'card');
    var sh = el('h2', '', 'Toplam: ' + formatTL(total)); sh.style.margin = '0 0 14px';
    sum.appendChild(sh);
    sum.appendChild(link(url('siparis/'), 'btn-primary', 'Sipariş Formuna Geç'));
    cont.appendChild(sum);
    root.appendChild(cont);
  }

  function renderCheckout(root) {
    root.appendChild(makeBanner('Sipariş Formu', 'Online ödeme alınmaz; siparişiniz doğrudan mağaza uygulamasına kaydedilir.'));
    var cont = el('div', 'container stack');
    var lines = cartLines();
    if (lines.length === 0) {
      var e = el('div', 'card');
      e.appendChild(el('p', '', 'Sepetiniz boş. Lütfen önce ürün ekleyin.'));
      e.appendChild(link(url('urunler/'), 'btn-primary', 'Ürünleri İncele'));
      cont.appendChild(e); root.appendChild(cont); return;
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
    var th = el('h2', '', 'Toplam: ' + formatTL(total)); th.style.margin = '12px 0 0';
    th.style.color = 'var(--blue-deep)'; sum.appendChild(th);
    cont.appendChild(sum);

    var formCard = el('form', 'card');
    formCard.appendChild(el('div', 'info-note', 'Online kart ödemesi alınmaz. Formu gönderdiğinizde siparişiniz anında ve güvenli olarak mağaza yönetim uygulamasına kaydedilir.'));

    var errBox = el('div', 'info-note');
    errBox.style.display = 'none';
    errBox.style.background = 'var(--crimson-soft)';
    errBox.style.color = 'var(--crimson-dark)';
    formCard.appendChild(errBox);

    var g1 = el('div', 'field-grid two');
    var fName = makeField('Ad Soyad', 'text', 'customerName', 'Adınız ve soyadınız', true);
    var fEmail = makeField('E-posta', 'email', 'email', 'ornek@eposta.com', true);
    g1.appendChild(fName.wrap); g1.appendChild(fEmail.wrap); g1.style.marginBottom = '14px';

    var g2 = el('div', 'field-grid two');
    var fPhone = makeField('Telefon', 'tel', 'phone', STORE.phone || '05XX XXX XX XX', true);
    var fCity = makeField('Şehir', 'text', 'city', 'Örn: Kayseri', true);
    g2.appendChild(fPhone.wrap); g2.appendChild(fCity.wrap); g2.style.marginBottom = '14px';

    var fAddr = makeField('Adres', 'textarea', 'address', 'Açık adresiniz', true);
    var g3 = el('div', 'field-grid two');
    var fInvWrap = el('div', 'field');
    fInvWrap.appendChild(el('label', '', 'Fatura Tipi'));
    var fInv = el('select');
    ['Bireysel', 'Kurumsal'].forEach(function (v) { var o = el('option', '', v); o.value = v; fInv.appendChild(o); });
    fInvWrap.appendChild(fInv);
    var fTax = makeField('Vergi / TC', 'text', 'taxOrTc', 'İsteğe bağlı', false);
    g3.appendChild(fInvWrap); g3.appendChild(fTax.wrap); g3.style.marginBottom = '14px';

    var fPayWrap = el('div', 'field');
    fPayWrap.appendChild(el('label', '', 'Ödeme Yöntemi Tercihi'));
    var fPay = el('select');
    ['Havale / EFT', 'Kapıda Ödeme', 'Teklif / Görüşme Sonrası'].forEach(function (v) {
      var o = el('option', '', v); o.value = v; fPay.appendChild(o);
    });
    fPayWrap.appendChild(fPay);
    var fNote = makeField('Sipariş Notu', 'textarea', 'note', 'Eklemek istediğiniz notlar', false);

    [g1, g2, fAddr.wrap, g3, fPayWrap, fNote.wrap].forEach(function (w) { formCard.appendChild(w); });
    if (STORE.bankInfo) formCard.appendChild(el('div', 'info-note pre-text', STORE.bankInfo));
    var submitBtn = el('button', 'btn-primary', 'Siparişi Oluştur'); submitBtn.type = 'submit';
    formCard.appendChild(submitBtn);

    formCard.onsubmit = function (ev) {
      ev.preventDefault();
      errBox.style.display = 'none';
      var customerName = fName.input.value.trim();
      var email = fEmail.input.value.trim();
      var phone = fPhone.input.value.trim();
      var city = fCity.input.value.trim();
      var address = fAddr.input.value.trim();
      var invoiceType = fInv.value === 'Kurumsal' ? 'Kurumsal' : 'Bireysel';
      var taxOrTc = fTax.input.value.trim();
      var paymentMethod = fPay.value;
      var note = fNote.input.value.trim();

      if (customerName.length < 1 || email.length < 3 || phone.length < 1) {
        errBox.textContent = 'Lütfen ad soyad, geçerli bir e-posta ve telefon bilgilerinizi girin.';
        errBox.style.display = 'block';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sipariş kaydediliyor…';

      var safeTotal = Math.max(0, Math.min(100000000, Number(total) || 0));
      var order = {
        orderNumber: genOrderNo(),
        customerName: customerName,
        email: email,
        phone: phone,
        city: city,
        address: address,
        invoiceType: invoiceType,
        taxOrTc: taxOrTc,
        paymentMethod: paymentMethod,
        note: note,
        itemsSummary: summaryLines.join('\n'),
        totalAmount: safeTotal,
        status: 'Beklemede',
        createdAt: new Date().toLocaleString('tr-TR')
      };

      var waText = 'Yeni Sipariş: ' + order.orderNumber + '\nAd Soyad: ' + order.customerName +
        '\nTelefon: ' + order.phone + '\nE-posta: ' + order.email + '\nŞehir: ' + order.city +
        '\nAdres: ' + order.address + '\nFatura: ' + order.invoiceType +
        (order.taxOrTc ? ' (' + order.taxOrTc + ')' : '') +
        '\nÖdeme: ' + order.paymentMethod +
        (order.note ? '\nNot: ' + order.note : '') +
        '\nToplam: ' + formatTL(order.totalAmount) + '\n' + order.itemsSummary;

      var fields = {
        orderNumber: strField(order.orderNumber, 48),
        customerName: strField(order.customerName, 120),
        email: strField(order.email, 160),
        phone: strField(order.phone, 40),
        city: strField(order.city, 80),
        address: strField(order.address, 500),
        invoiceType: { stringValue: invoiceType },
        taxOrTc: strField(order.taxOrTc, 40),
        paymentMethod: strField(order.paymentMethod, 60),
        note: strField(order.note, 1000),
        itemsSummary: strField(order.itemsSummary, 2000),
        totalAmount: { doubleValue: safeTotal },
        status: { stringValue: 'Beklemede' },
        source: { stringValue: 'web' }
      };

      function showDone(extraNote) {
        clear(cont);
        var done = el('div', 'card');
        done.appendChild(el('span', 'status-ok', 'Siparişiniz Uygulamaya Kaydedildi'));
        var h = el('h2', '', order.orderNumber); h.style.margin = '12px 0 6px';
        done.appendChild(h);
        done.appendChild(el('p', '', 'Siparişiniz doğrudan mağaza yönetim uygulamasına kaydedildi. Online ödeme alınmadı.'));
        if (extraNote) done.appendChild(el('div', 'info-note', extraNote));
        done.appendChild(el('div', 'pre-text', 'Müşteri: ' + order.customerName + '\nE-posta: ' + order.email + '\nTelefon: ' + order.phone + '\nToplam: ' + formatTL(order.totalAmount) + '\n\n' + order.itemsSummary));

        var btns = el('div', 'btn-stack');
        if (STORE.whatsappNumber) {
          var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(waText), 'btn-wa', '💬 WhatsApp ile de Bildir');
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          btns.appendChild(wa);
        }
        var cp = el('button', 'btn-outline', '📋 Sipariş Özetini Kopyala');
        cp.type = 'button'; cp.onclick = function () { copyText(waText, 'Sipariş özeti kopyalandı'); };
        btns.appendChild(cp);
        if (STORE.email) {
          btns.appendChild(link('mailto:' + STORE.email + '?subject=' + encodeURIComponent('Yeni Sipariş ' + order.orderNumber) + '&body=' + encodeURIComponent(waText), 'btn-outline', '✉️ E-posta ile Gönder'));
        }
        btns.appendChild(link(url('siparis-sorgula/'), 'btn-outline', '🔍 Siparişimi Sorgula'));
        done.appendChild(btns);
        cont.appendChild(done);
        toast('Siparişiniz kaydedildi: ' + order.orderNumber);
      }

      saveToCloud('orders', genDocId('ord'), fields).then(function () {
        var orders = getOrders(); orders.unshift(order); saveOrders(orders); saveCart([]);
        if (STORE.orderApiUrl && STORE.orderApiUrl.indexOf('https://') === 0) {
          fetch(STORE.orderApiUrl, {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(order)
          }).then(function (r) {
            showDone(r.ok ? 'Sipariş bilgileriniz ek API adresine de iletildi.' : '');
          }).catch(function () { showDone(''); });
        } else {
          showDone('');
        }
      }).catch(function (err) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Siparişi Oluştur';
        errBox.textContent = (err && err.message ? err.message : 'Sipariş kaydedilemedi.') + ' Sepetiniz korundu; lütfen tekrar deneyin veya WhatsApp üzerinden sipariş verin.';
        errBox.style.display = 'block';
        if (STORE.whatsappNumber && !formCard.querySelector('.wa-fallback-btn')) {
          var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(waText), 'btn-wa wa-fallback-btn', '💬 WhatsApp ile Sipariş Ver');
          wa.style.marginTop = '10px';
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          formCard.appendChild(wa);
        }
        toast('Sipariş kaydedilemedi, lütfen tekrar deneyin.');
      });
    };
    cont.appendChild(formCard);
    root.appendChild(cont);
  }

  function renderQuery(root) {
    root.appendChild(makeBanner('Sipariş Sorgula', 'Sipariş numaranız ve e-posta adresinizle durumunuzu kontrol edin.'));
    var cont = el('div', 'container stack');
    var card = el('form', 'card');
    var fNo = makeField('Sipariş No', 'text', 'orderNumber', 'ORAR-2026-1234', true);
    var fEm = makeField('E-posta', 'email', 'email', 'ornek@eposta.com', true);
    card.appendChild(fNo.wrap); card.appendChild(fEm.wrap);
    var btn = el('button', 'btn-primary', '🔍 Sorgula'); btn.type = 'submit'; card.appendChild(btn);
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
        var h = el('h3', '', found.orderNumber); h.style.margin = '10px 0'; box.appendChild(h);
        box.appendChild(el('div', 'pre-text', 'Tarih: ' + found.createdAt + '\nMüşteri: ' + found.customerName + '\nÖdeme Tercihi: ' + found.paymentMethod + '\nToplam: ' + formatTL(found.totalAmount) + '\n\n' + found.itemsSummary));
      }
      result.appendChild(box);
    };
    cont.appendChild(card); cont.appendChild(result); root.appendChild(cont);
  }

  function renderContact(root) {
    root.appendChild(makeBanner('İletişim', 'Sorularınız, teklif talepleriniz ve destek için bize hemen yazın.'));
    var cont = el('div', 'container stack');
    var two = el('div', 'two-col');
    two.appendChild(makeContactInfoCard());
    two.appendChild(makeContactFormCard());
    cont.appendChild(two);

    var legal = el('div', 'card');
    legal.appendChild(el('h3', '', 'Yasal Belgeler'));
    [
      ['KVKK Aydınlatma Metni', 'kvkk/'],
      ['Gizlilik Politikası', 'gizlilik-politikasi/'],
      ['Kullanım Şartları', 'kullanim-sartlari/'],
    ].forEach(function (pair) {
      var a = link(url(pair[1]), 'legal-row', pair[0]);
      a.appendChild(el('span', '', '→'));
      legal.appendChild(a);
    });
    cont.appendChild(legal);
    root.appendChild(cont);
  }

  function renderPage(root, title, subtitle, content) {
    root.appendChild(makeBanner(title, subtitle));
    var cont = el('div', 'container stack');
    var blocks = String(content || '').split(/\n{2,}/).map(function (b) { return b.trim(); }).filter(Boolean);
    if (blocks.length === 0) blocks = [String(content || '')];
    blocks.forEach(function (blk) {
      var card = el('div', 'card page-card-accent');
      card.appendChild(el('div', 'pre-text', blk));
      cont.appendChild(card);
    });
    var cta = el('div', 'card page-cta');
    var tx = el('div');
    tx.appendChild(el('h3', '', 'Yardıma mı ihtiyacınız var?'));
    tx.appendChild(el('p', '', 'Aklınızdaki sorular için iletişim formundan veya WhatsApp hattımızdan bize yazabilirsiniz.'));
    cta.appendChild(tx);
    cta.appendChild(link(url('iletisim/'), 'btn-primary', 'İletişime Geç'));
    cont.appendChild(cta);
    root.appendChild(cont);
  }

  function renderFooter() {
    var f = document.getElementById('footer'); clear(f);
    var grid = el('div', 'footer-grid');

    var col1 = el('div');
    col1.appendChild(el('h2', '', STORE.brandName));
    col1.appendChild(el('p', '', STORE.address));
    if (STORE.phone) col1.appendChild(el('p', '', '📞 ' + STORE.phone));
    if (STORE.email) col1.appendChild(el('p', '', '✉️ ' + STORE.email));
    grid.appendChild(col1);

    var col2 = el('div');
    col2.appendChild(el('h4', '', 'Hızlı Bağlantılar'));
    var l1 = el('div', 'footer-links');
    [['Ana Sayfa', ''], ['Ürünler', 'urunler/'], ['Sipariş Sorgula', 'siparis-sorgula/'], ['İletişim', 'iletisim/']].forEach(function (pair) {
      l1.appendChild(link(url(pair[1]), 'footer-link', pair[0]));
    });
    (STORE.pages || []).forEach(function (pg) { l1.appendChild(link(url(pg.slug + '/'), 'footer-link', pg.title)); });
    col2.appendChild(l1); grid.appendChild(col2);

    var col3 = el('div');
    col3.appendChild(el('h4', '', 'Yasal Belgeler'));
    var l2 = el('div', 'footer-links');
    [['KVKK', 'kvkk/'], ['Gizlilik Politikası', 'gizlilik-politikasi/'], ['Kullanım Şartları', 'kullanim-sartlari/']].forEach(function (pair) {
      l2.appendChild(link(url(pair[1]), 'footer-link', pair[0]));
    });
    col3.appendChild(l2); grid.appendChild(col3);

    f.appendChild(grid);

    var bot = el('div', 'footer-bottom');
    bot.appendChild(el('div', '', STORE.copyrightText || ''));
    var badge = link('https://www.orar.tr', 'orar-brand-pill');
    badge.target = '_blank'; badge.rel = 'noopener noreferrer';
    var bi = el('img', 'orar-brand-logo');
    bi.src = url(STORE.orarLogo || STORE.logo); bi.alt = 'Orar TR';
    badge.appendChild(bi);
    var bt = el('div', 'orar-brand-text');
    bt.appendChild(el('strong', '', 'Orar TR'));
    bt.appendChild(el('span', '', 'www.orar.tr'));
    badge.appendChild(bt);
    bot.appendChild(badge);
    f.appendChild(bot);
  }

  function buildDrawer() {
    var nav = document.getElementById('drawerNav'); clear(nav);
    [['Ana Sayfa', ''], ['Tüm Ürünler', 'urunler/'], ['Sepet', 'sepet/'], ['Sipariş Sorgula', 'siparis-sorgula/'], ['İletişim', 'iletisim/']].forEach(function (pair) {
      nav.appendChild(link(url(pair[1]), 'drawer-link', pair[0]));
    });
    (STORE.pages || []).forEach(function (pg) { nav.appendChild(link(url(pg.slug + '/'), 'drawer-link', pg.title)); });
    [['KVKK', 'kvkk/'], ['Gizlilik Politikası', 'gizlilik-politikasi/'], ['Kullanım Şartları', 'kullanim-sartlari/']].forEach(function (pair) {
      nav.appendChild(link(url(pair[1]), 'drawer-link', pair[0]));
    });
  }

  function renderMain() {
    var root = document.getElementById('app'); clear(root);
    document.querySelectorAll('.bottom-nav .nav-item, .desktop-nav .desk-link').forEach(function (a) {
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
