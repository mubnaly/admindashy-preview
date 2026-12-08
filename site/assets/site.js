(function () {
  'use strict';
  var D = window.__SITE_DATA__ || {};
  var P = D.pricing || null;
  var I = D.integrations || {};
  var BRAND = D.brand || {};

  function fmt(n) {
    var v = Number(n);
    if (!isFinite(v)) return '0';
    return v.toLocaleString('en-US');
  }

  function versionByKey(key) {
    if (!P || !P.versions || !P.versions.length) return null;
    for (var i = 0; i < P.versions.length; i++) {
      if (P.versions[i].key === key) return P.versions[i];
    }
    return P.versions[0];
  }

  function rentFor(v, n) {
    if (!v) return 0;
    var prev = 0;
    for (var i = 0; i < v.tiers.length; i++) {
      var t = v.tiers[i];
      if (t.upTo === 0 || n <= t.upTo) {
        return Math.max(t.base + (n - prev) * t.perStudent, v.min);
      }
      prev = t.upTo;
    }
    return v.min;
  }

  function redactedName(head, tail) {
    var wrap = document.createElement('span');
    wrap.className = 'cname-b';
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', 'اسم المنافس محجوب');
    var headNode = document.createElement('span');
    headNode.setAttribute('aria-hidden', 'true');
    headNode.textContent = head || '';
    var bar = document.createElement('span');
    bar.className = 'redact';
    bar.setAttribute('aria-hidden', 'true');
    wrap.appendChild(headNode);
    wrap.appendChild(bar);
    if (tail) {
      var tailNode = document.createElement('span');
      tailNode.setAttribute('aria-hidden', 'true');
      tailNode.textContent = tail;
      wrap.appendChild(tailNode);
    }
    return wrap;
  }

  function competitorPrice(c, n) {
    for (var i = 0; i < c.tiers.length; i++) {
      var t = c.tiers[i];
      if (t.upTo === 0 || n <= t.upTo) return t.price;
    }
    return null;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /* ---------------- calculator ---------------- */
  var calcRoot = document.querySelector('[data-calc]');
  var state = { version: P && P.versions && P.versions.length ? P.versions[0].key : '', students: P ? P.studentsDefault : 100, buy: '' };
  /** Paints the two plan cards and the line under them; replaced inside the calculator block. */
  var paintPlans = function () {};

  function currentVersion() {
    return versionByKey(state.version);
  }

  function currentBuy() {
    var v = currentVersion();
    if (!v || !v.buy || !v.buy.length) return null;
    for (var i = 0; i < v.buy.length; i++) {
      if (v.buy[i].key === state.buy) return v.buy[i];
    }
    return v.buy[0];
  }

  function renderBuy() {
    var host = calcRoot.querySelector('[data-buy]');
    var v = currentVersion();
    if (!host || !v) return;
    host.innerHTML = '';
    if (!state.buy && v.buy.length) state.buy = v.buy[0].key;
    for (var i = 0; i < v.buy.length; i++) {
      (function (option) {
        var card = el('button', 'buy');
        card.type = 'button';
        card.setAttribute('aria-pressed', option.key === state.buy ? 'true' : 'false');
        card.appendChild(el('div', 'name', option.name));
        card.appendChild(el('div', 'price', fmt(option.price) + ' ' + (P.currency || '')));
        if (option.old) card.appendChild(el('div', 'old', fmt(option.old)));
        if (v.renewal)
          card.appendChild(
            el('div', 'renew', '+ تجديد ' + fmt(v.renewal.perYear) + ' ' + (P.currency || '') + ' كل سنة'),
          );
        if (option.note) card.appendChild(el('div', 'note', option.note));
        card.addEventListener('click', function () {
          state.buy = option.key;
          renderBuy();
          syncHidden();
        });
        host.appendChild(card);
      })(v.buy[i]);
    }
  }

  function renderCompare() {
    var host = document.querySelector('[data-compare]');
    if (!host || !P) return;
    host.innerHTML = '';
    var n = state.students;
    var v = currentVersion();
    var ours = rentFor(v, n);
    var rows = [];
    for (var i = 0; i < P.competitors.length; i++) {
      var c = P.competitors[i];
      var price = competitorPrice(c, n);
      if (price !== null)
        rows.push({
          head: c.head || '',
          tail: c.tail || '',
          price: price,
          currency: c.currency || P.currency || '',
          note: c.note || '',
          sameCurrency: (c.currency || P.currency || '') === (P.currency || ''),
        });
    }
    for (var j = 0; j < rows.length; j++) {
      var row = el('div', 'compare-row');
      var cname = el('div', 'cname');
      var namenode = document.createElement('b');
      namenode.appendChild(redactedName(rows[j].head, rows[j].tail));
      cname.appendChild(namenode);
      if (rows[j].note) cname.appendChild(el('small', 'compare-note', rows[j].note));
      row.appendChild(cname);
      row.appendChild(el('span', '', fmt(rows[j].price) + ' ' + rows[j].currency + ' / شهر' + (rows[j].sameCurrency ? '' : ' (مش بالجنيه)')));
      host.appendChild(row);
    }
    var mine = el('div', 'compare-row ours');
    mine.appendChild(el('b', '', BRAND.name ? BRAND.name + ' (' + v.name + ')' : v.name));
    mine.appendChild(el('span', '', fmt(ours) + ' ' + (P.currency || '') + ' / شهر'));
    host.appendChild(mine);

  }

  function renderFeatures() {
    var host = calcRoot.querySelector('[data-features]');
    var v = currentVersion();
    if (!host || !v) return;
    host.innerHTML = '';
    for (var i = 0; i < v.features.length; i++) {
      var box = el('div', 'feat');
      box.appendChild(el('b', '', v.features[i].title));
      box.appendChild(el('span', '', v.features[i].body));
      host.appendChild(box);
    }
  }

  function syncHidden() {
    var v = currentVersion();
    var buy = currentBuy();
    var form = document.querySelector('[data-lead]');
    if (!form) return;
    var set = function (name, value) {
      var input = form.querySelector('[name="' + name + '"]');
      if (input) input.value = value === undefined || value === null ? '' : String(value);
    };
    set('students', state.students);
    set('version', v ? v.name : '');
    set('versionKey', state.version);
    set('monthlyRent', rentFor(v, state.students));
    set('buy', buy ? buy.name : '');
    set('buyKey', buy ? buy.key : '');
    set('buyPrice', buy ? buy.price : '');
  }

  /** A ticked need quotes the plan that covers it; clearing the ticks goes back to الأساسي. */
  var autoForced = false;
  function syncVersionToNeeds() {
    var ticked = document.querySelector('[data-rec-need]:checked');
    var basic = versionByKey('basic');
    var pro = versionByKey('pro');
    if (ticked && pro) {
      if (state.version !== pro.key) {
        state.version = pro.key;
        state.buy = '';
      }
      autoForced = true;
    } else if (autoForced && basic) {
      autoForced = false;
      state.version = basic.key;
      state.buy = '';
    }
  }

  function update() {
    syncVersionToNeeds();
    var v = currentVersion();
    var rent = rentFor(v, state.students);
    var rentOut = calcRoot.querySelector('[data-rent]');
    if (rentOut) rentOut.textContent = fmt(rent);
    var countOut = calcRoot.querySelector('[data-students-out]');
    if (countOut) countOut.textContent = fmt(state.students);
    var range = calcRoot.querySelector('[data-students]');
    if (range && Number(range.value) !== state.students) range.value = String(state.students);
    var num = calcRoot.querySelector('[data-students-num]');
    if (num && Number(num.value) !== state.students) num.value = String(state.students);
    var segs = calcRoot.querySelectorAll('[data-version]');
    for (var i = 0; i < segs.length; i++) {
      segs[i].setAttribute('aria-pressed', segs[i].getAttribute('data-version') === state.version ? 'true' : 'false');
    }
    renderBuy();
    renderCompare();
    renderFeatures();
    paintPlans();
    syncHidden();
  }

  if (calcRoot && P) {
    // The framed card is the cheapest plan that covers what he ticked in the
    // needs block: nothing ticked keeps الأساسي framed, any ticked need moves
    // the frame to برو. Count never moves the frame.
    paintPlans = function () {
      var cards = calcRoot.querySelectorAll('[data-version]');
      var ticked = document.querySelector('[data-rec-need]:checked');
      var basic = versionByKey('basic');
      var pro = versionByKey('pro');
      var framedKey = ticked && pro ? pro.key : basic ? basic.key : state.version;
      var n = state.students;
      for (var i = 0; i < cards.length; i++) {
        var key = cards[i].getAttribute('data-version');
        var v = versionByKey(key);
        var priceNode = cards[i].querySelector('[data-plan-price]');
        if (priceNode && v) priceNode.textContent = fmt(rentFor(v, n));
        var badge = cards[i].querySelector('[data-plan-badge]');
        var on = key === framedKey;
        cards[i].className = on ? 'plan-card is-framed' : 'plan-card';
        if (badge) badge.hidden = !on;
      }
      var line = calcRoot.querySelector('[data-plan-line]');
      if (line && basic && pro) {
        var gap = rentFor(pro, n) - rentFor(basic, n);
        var cur = ' ' + (P.currency || '') + ' ';
        if (framedKey === pro.key) {
          var needTitle = ticked ? ticked.getAttribute('data-need-title') || '' : '';
          line.textContent = needTitle
            ? 'اللي اخترته (' + needTitle + ') في برو بس، والأساسي مش بيعمله. برو أغلى بـ ' + fmt(gap) + cur + 'في الشهر.'
            : 'برو هو اللي بيغطي اللي اخترته، والأساسي مش بيعمله. برو أغلى بـ ' + fmt(gap) + cur + 'في الشهر.';
        } else {
          line.textContent =
            'الأساسي كفاية لعددك. برو بيضيف الذكاء الاصطناعي والغرف الصوتية والبطاقات التعليمية بـ ' +
            fmt(gap) + cur + 'زيادة في الشهر.';
        }
      }
    };
    var segs = calcRoot.querySelectorAll('[data-version]');
    for (var s = 0; s < segs.length; s++) {
      (function (button) {
        button.addEventListener('click', function () {
          state.version = button.getAttribute('data-version');
          state.buy = '';
          update();
        });
      })(segs[s]);
    }
    var range = calcRoot.querySelector('[data-students]');
    if (range) {
      range.addEventListener('input', function () {
        state.students = Math.max(1, Math.min(Number(range.value) || 1, P.studentsMax || 5000));
        update();
      });
    }
    var num = calcRoot.querySelector('[data-students-num]');
    if (num) {
      num.addEventListener('input', function () {
        var n = Number(num.value);
        if (!isFinite(n) || n < 1) n = 1;
        state.students = Math.min(n, P.studentsMax || 5000);
        update();
      });
    }
    update();
  }

  /* ---------------- lead form ---------------- */
  var form = document.querySelector('[data-lead]');
  if (form) {
    var status = form.querySelector('[data-lead-status]');
    var submit = form.querySelector('button[type="submit"]');

    var showStatus = function (kind, html) {
      if (!status) return;
      status.className = 'lead-status ' + kind;
      status.innerHTML = html;
    };

    var whatsappUrl = function (payload) {
      var raw = String(I.whatsappNumber || '').trim();
      if (!raw) return '';
      var base;
      if (/^https?:\/\//i.test(raw)) base = raw;
      else {
        var digits = raw.replace(/[^0-9]/g, '');
        base = 'https://wa.me/' + (digits.length >= 8 ? digits : raw.replace(/^@/, ''));
      }
      var text = 'طلب عرض سعر — ' + (BRAND.name || 'العلّامة') + '\n' +
        'الاسم: ' + payload.name + '\n' +
        'الموبايل: ' + payload.phone + '\n' +
        'عدد الطلبة: ' + payload.students + '\n' +
        'النسخة: ' + payload.versionName + '\n' +
        'الإيجار الشهري: ' + payload.monthlyRent + ' ' + (payload.currency || '') + '\n' +
        (payload.buyName ? 'الشراء: ' + payload.buyName + ' (' + payload.buyPrice + ')' : '');
      return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'text=' + encodeURIComponent(text);
    };

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var get = function (name) {
        var input = form.querySelector('[name="' + name + '"]');
        return input ? String(input.value || '').trim() : '';
      };
      var name = get('name');
      var phone = get('phone');
      var email = get('email');
      var note = get('note');
      if (name.length < 3) {
        showStatus('err', 'اكتب اسمك بالكامل.');
        return;
      }
      var digits = phone.replace(/[^0-9]/g, '');
      if (!(digits.length === 11 && digits.indexOf('01') === 0) && !(digits.length === 12 && digits.indexOf('201') === 0)) {
        showStatus('err', 'اكتب رقم موبايل مصري صحيح، مثال: 01012345678');
        return;
      }
      var payload = {
        source: 'allama.online',
        form: 'price_calculator',
        page: D.page || '',
        name: name,
        phone: phone,
        email: email,
        note: note,
        students: Number(get('students')) || 0,
        versionKey: get('versionKey'),
        versionName: get('version'),
        monthlyRent: Number(get('monthlyRent')) || 0,
        buyKey: get('buyKey'),
        buyName: get('buy'),
        buyPrice: Number(get('buyPrice')) || 0,
        currency: (P && P.currency) || '',
        submittedAt: new Date().toISOString(),
        leadId: 'lead-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
        userAgent: navigator.userAgent
      };

      var endpoint = (I.leadWebhookUrl || '').trim();
      var fallback = whatsappUrl(payload);

      if (!endpoint) {
        if (fallback) {
          showStatus('ok', 'مفيش رابط إرسال متظبّط على الموقع، فبنبعت طلبك على واتساب. <a href="' + fallback + '" target="_blank" rel="noopener">افتح واتساب وابعت الطلب</a>');
          window.open(fallback, '_blank', 'noopener');
        } else {
          showStatus('err', 'الفورم مش متظبّط على السيرفر بعد. ابعتلنا على واتساب أو تيليجرام من تحت.');
        }
        return;
      }

      if (submit) {
        submit.disabled = true;
        submit.setAttribute('data-label', submit.textContent || '');
        submit.textContent = 'بنبعت...';
      }
      showStatus('ok', 'بنبعت طلبك...');

      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, Math.max(5, Number(I.leadTimeoutSeconds) || 15) * 1000) : null;

      fetch(endpoint, {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      }).then(function (response) {
        if (timer) clearTimeout(timer);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        showStatus('ok', 'وصلنا طلبك. هنرجعلك على ' + phone + ' في أقرب وقت.');
        form.reset();
        syncHidden();
      }).catch(function () {
        if (timer) clearTimeout(timer);
        if (fallback) {
          showStatus('err', 'الإرسال ماحصلش. <a href="' + fallback + '" target="_blank" rel="noopener">ابعت نفس الطلب على واتساب</a>');
        } else {
          showStatus('err', 'الإرسال ماحصلش. جرّب تاني بعد شوية.');
        }
      }).then(function () {
        if (submit) {
          submit.disabled = false;
          submit.textContent = submit.getAttribute('data-label') || 'ابعت الطلب';
        }
      });
    });
  }

  /* ---------------- recommender ---------------- */
  var recRoot = document.querySelector('[data-rec]');
  if (recRoot && P) {
    var recStudents = recRoot.querySelector('[data-rec-students]');
    var recBudget = recRoot.querySelector('[data-rec-budget]');
    var recOut = recRoot.querySelector('[data-rec-out]');

    // The arithmetic behind a price, so a visitor can check it line by line.
    var bandFormula = function (v, n) {
      var prev = 0;
      for (var i = 0; i < v.tiers.length; i++) {
        var t = v.tiers[i];
        if (t.upTo === 0 || n <= t.upTo) {
          var raw = t.base + (n - prev) * t.perStudent;
          var text =
            t.base > 0
              ? fmt(t.base) + ' + ' + fmt(t.perStudent) + ' × (' + fmt(n) + ' − ' + fmt(prev) + ') = ' + fmt(raw)
              : fmt(t.perStudent) + ' × ' + fmt(n) + ' = ' + fmt(raw);
          if (raw < v.min) text += '، والحد الأدنى للباقة ' + fmt(v.min);
          return text;
        }
        prev = t.upTo;
      }
      return '';
    };

    var monthsWord = function (m) {
      return m >= 3 && m <= 10 ? 'شهور' : 'شهر';
    };

    var cheapestBuy = function (v) {
      var best = null;
      for (var i = 0; i < v.buy.length; i++) {
        if (best === null || v.buy[i].price < best.price) best = v.buy[i];
      }
      return best;
    };

    var maxAffordable = function (v, budget) {
      var best = 0;
      for (var i = 1; i <= 1000; i++) {
        if (rentFor(v, i) <= budget) best = i;
      }
      return best;
    };

    var renderRec = function () {
      var n = Math.max(1, parseInt(recStudents.value, 10) || 0);
      var budget = Math.max(0, parseInt(recBudget.value, 10) || 0);
      var basic = versionByKey('basic');
      var pro = versionByKey('pro');
      if (!basic || !pro) return;
      var basicRent = rentFor(basic, n);
      var proRent = rentFor(pro, n);
      var cur = P.currency || '';
      var html = '';

      html +=
        '<p class="rec-line"><b>عند ' + fmt(n) + ' طالب:</b> الأساسي ' + fmt(basicRent) + ' ' + cur +
        '، وبرو ' + fmt(proRent) + ' ' + cur + ' في الشهر.</p>';

      // Needs come from the pro plan's own feature list, so nothing here is
      // invented: a box only exists if the plan really carries that feature.
      var needBoxes = recRoot.querySelectorAll('[data-rec-need]');
      var needs = [];
      var proTitles = [];
      for (var k = 0; k < needBoxes.length; k++) {
        var title = needBoxes[k].getAttribute('data-need-title') || '';
        proTitles.push(title);
        if (needBoxes[k].checked) needs.push(title);
      }
      var needsText = needs.join('، ');
      var proExtras = proTitles.join('، ');

      // Cheapest plan that covers the count, unless a ticked need exists only in pro.
      var pick = null;
      var reason = 'simple';
      if (budget >= basicRent) {
        pick = basic;
        if (needs.length) {
          if (budget >= proRent) {
            pick = pro;
            reason = 'need';
          } else {
            reason = 'need-pricey';
          }
        }
      }
      var pickRent = pick === pro ? proRent : basicRent;

      if (!pick) {
        var affordable = maxAffordable(basic, budget);
        html +=
          '<p class="rec-verdict bad">متدخلش في التزام دلوقتي. أرخص باقة (الأساسي) ' + fmt(basicRent) + ' ' + cur +
          '، وأنت حددت ' + fmt(budget) + ' ' + cur + '، يعني الفرق ' + fmt(basicRent - budget) + ' ' + cur + ' في الشهر.</p>';
        if (affordable >= 1) {
          html +=
            '<p class="rec-line">بالميزانية دي الأساسي بيمشي لحد ' + fmt(affordable) +
            ' طالب. لو عددك أكبر، إما ترفع الميزانية أو تبدأ بعدد أقل لحد ما تكبر.</p>';
        } else {
          html += '<p class="rec-line">أقل من ' + fmt(basic.min) + ' ' + cur + ' في الشهر مفيش باقة عندنا.</p>';
        }
      } else if (reason === 'need') {
        html +=
          '<p class="rec-verdict good">برو هو اللي فيه ' + needsText + ': ' + fmt(proRent) + ' من ' + fmt(budget) + ' ' + cur + '.</p>';
        html +=
          '<p class="rec-line">الأساسي أرخص بـ' + fmt(proRent - basicRent) + ' ' + cur + ' في الشهر، بس مش فيه ' +
          needsText + '. لو الحاجة دي مش أساسية عندك، الأساسي بـ' + fmt(basicRent) + ' ' + cur + ' بيعمل الشغل.</p>';
      } else if (reason === 'need-pricey') {
        html +=
          '<p class="rec-verdict bad">اللي محتاجه (' + needsText + ') في برو بس، وبرو ' + fmt(proRent) + ' ' + cur +
          '، وأنت حددت ' + fmt(budget) + ' ' + cur + '، يعني الفرق ' + fmt(proRent - budget) + ' ' + cur + ' في الشهر.</p>';
        html +=
          '<p class="rec-line">الأساسي ' + fmt(basicRent) + ' ' + cur + ' بس مش فيه ' + needsText +
          '، فلو الحاجة دي مش قابلة للتنازل، لازم ترفع الميزانية لبرو.</p>';
      } else {
        html +=
          '<p class="rec-verdict good">الأساسي كفاية لعددك: ' + fmt(basicRent) + ' من ' + fmt(budget) + ' ' + cur +
          '. برو بـ' + fmt(proRent) + ' ' + cur + ' مش بيغطي عدد أكبر من الأساسي، الفرق كله في مزايا.</p>';
        html +=
          '<p class="rec-line">برو بيضيف ' + proExtras + '. لو مش محتاج حاجة من دول، الفرق ' +
          fmt(proRent - basicRent) + ' ' + cur + ' في الشهر مش هيفرق معاك.</p>';
      }

      var v = pick || basic;
      var buy = cheapestBuy(v);
      // A purchase is not a one-off: the yearly renewal is what keeps it
      // running, so rent-versus-buy is a comparison of two yearly costs.
      var ren = v.renewal ? v.renewal.perYear + Math.max(0, n - v.renewal.upTo) * v.renewal.perStudent : 0;
      var annualRent = pickRent * 12;
      var gap = annualRent - ren;
      var months = 0;
      if (buy) {
        html +=
          '<p class="rec-line"><b>الشراء مش دفعة واحدة:</b> أرخص نسخة شراء من ' + v.name + ' (' + buy.name + ') بـ' +
          fmt(buy.price) + ' ' + cur + ' مرة واحدة، وبعدها تجديد ' + fmt(ren) + ' ' + cur + ' كل سنة لحد ' +
          fmt(v.renewal.upTo) + ' طالب.</p>';
        html +=
          '<div class="rec-costs">' +
          '<div class="rc"><span>الإيجار في السنة</span><b>' + fmt(annualRent) + '</b><i>' + cur + '</i></div>' +
          '<div class="rc"><span>تجديد الشراء في السنة</span><b>' + fmt(ren) + '</b><i>' + cur + '</i></div>' +
          (gap > 0
            ? '<div class="rc gap"><span>الإيجار أغلى بـ</span><b>' + fmt(gap) + '</b><i>' + cur + ' في السنة</i></div>'
            : '<div class="rc gap"><span>الفرق في السنة</span><b>0</b><i>' + cur + '</i></div>') +
          '</div>';
        if (gap > 0) {
          months = Math.ceil((buy.price / gap) * 12);
          var years = buy.price / gap;
          if (months <= 24) {
            html +=
              '<p class="rec-verdict">الشراء بيسدّ فرقه بعد ' + fmt(months) + ' ' + monthsWord(months) +
              '. لو هتفضل على نفس العدد أكتر من كده، الشراء أوفر؛ أقل من كده، الإيجار أوفر.</p>';
          } else {
            html +=
              '<p class="rec-verdict">الشراء مش بيسدّ فرقه غير بعد ' + fmt(months) + ' ' + monthsWord(months) +
              '، يعني ' + years.toFixed(1) + ' سنة. الإيجار أوفر لو مش متأكد إنك هتفضل بنفس العدد كل ده.</p>';
          }
        } else {
          html +=
            '<p class="rec-verdict">التجديد السنوي مش أقل من إيجار سنة عند العدد ده، فالإيجار أوفر على طول.</p>';
        }
      }

      html += '<details class="rec-math"><summary>الحساب</summary><ul>';
      html += '<li>الأساسي: ' + bandFormula(basic, n) + '</li>';
      html += '<li>برو: ' + bandFormula(pro, n) + '</li>';
      if (buy) {
        html += '<li>إيجار سنة: ' + fmt(pickRent) + ' × 12 = ' + fmt(annualRent) + ' ' + cur + '</li>';
        html += '<li>تجديد سنة: ' + fmt(ren) + ' ' + cur + ' (لحد ' + fmt(v.renewal.upTo) + ' طالب)</li>';
        html += '<li>الفرق في السنة: ' + fmt(annualRent) + ' − ' + fmt(ren) + ' = ' + fmt(gap) + ' ' + cur + '</li>';
        if (gap > 0)
          html +=
            '<li>الشراء ÷ الفرق: ' + fmt(buy.price) + ' ÷ ' + fmt(gap) + ' = ' + (buy.price / gap).toFixed(2) +
            ' سنة = ' + fmt(months) + ' ' + monthsWord(months) + '</li>';
      }
      html += '</ul></details>';

      recOut.innerHTML = html;
    };

    var onRecInput = function () {
      renderRec();
      if (calcRoot && P) update();
      else paintPlans();
    };
    recStudents.addEventListener('input', onRecInput);
    recBudget.addEventListener('input', onRecInput);
    var needInputs = recRoot.querySelectorAll('[data-rec-need]');
    for (var q = 0; q < needInputs.length; q++) needInputs[q].addEventListener('change', onRecInput);
    renderRec();
  }

  /* ---------------- small page behaviour ---------------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.site-nav');
  if (toggle && nav) {
    nav.addEventListener('click', function (event) {
      if (event.target && event.target.tagName === 'A') toggle.checked = false;
    });
  }
  var years = document.querySelectorAll('[data-year]');
  for (var y = 0; y < years.length; y++) years[y].textContent = String(new Date().getFullYear());

  /* ---------------- founders' offer countdown ---------------- */
  var offerBox = document.querySelector('[data-offer-ends]');
  var offerClock = document.querySelector('[data-offer-clock]');
  if (offerBox && offerClock) {
    var offerEnd = Date.parse(offerBox.getAttribute('data-offer-ends') || '');
    var paintOffer = function () {
      if (!isFinite(offerEnd)) return;
      var left = offerEnd - Date.now();
      if (left <= 0) {
        offerClock.textContent = 'انتهى العرض';
        return;
      }
      var days = Math.floor(left / 86400000);
      var hours = Math.floor((left % 86400000) / 3600000);
      var mins = Math.floor((left % 3600000) / 60000);
      var put = function (sel, value) {
        var node = offerClock.querySelector(sel);
        if (node) node.textContent = value;
      };
      put('[data-offer-d]', String(days));
      put('[data-offer-h]', String(hours));
      put('[data-offer-m]', String(mins));
    };
    paintOffer();
    setInterval(paintOffer, 30000);
  }
})();
