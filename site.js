'use strict';
(function () {
  const config = window.FARM_CONFIG;
  if (!config || !Array.isArray(config.products) || !window.FARM_SHIPPING) return; // 設定が読めない場合は注文を無効のままにする
  const $ = id => document.getElementById(id);
  const form = $('order-form');
  const shipping = window.FARM_SHIPPING;
  shipping.regions.forEach(region=>{
    const group=document.createElement('optgroup');group.label=region[0];
    region[1].forEach(pref=>group.append(new Option(pref,pref)));$('of-prefecture').append(group);
  });
  function recipientAddress(){const address=value('of-raddr'),pref=value('of-prefecture');return address.startsWith(pref)?address:pref+address;}
  // フォーム・注文文では町名と番地を分け、B2用の住所列では両方を保持する。
  const joinAddress = (town, block) => [town, block].filter(Boolean).join(' ');
  const recipientFullAddress = () => joinAddress(recipientAddress(), value('of-rblock'));
  const senderFullAddress = () => same() ? sender('addr') : joinAddress(sender('addr'), sender('block'));
  function delivery(){const counts={regular:0,dx:0,sp:0};for(const e of entries){const q=quantity(e);if(q===null)return null;counts[e.product.group]+=q;}return shipping.calculate(counts,value('of-prefecture'));}
  function parcelText(parcel,index){return (index+1)+'個口目：'+parcel.contents.map(x=>shipping.labels[x.type]+'×'+x.count).join('＋')+'／'+parcel.size+'サイズ／'+yen(parcel.fee);}
  const names = { regular: 'レギュラーパック', sp: 'SPパック', dx: 'DXパック' };
  const headings = { regular: 'レギュラーパック（10〜15粒・270g以上）', sp: 'SPパック（大粒1段並べ・300g以上）', dx: 'DXパック（12〜15粒）' };
  const timeLabels = { '': '指定なし', '0812': '午前中', '1416': '14〜16時', '1618': '16〜18時', '1820': '18〜20時', '1921': '19〜21時' };
  const payLabels = { bank: '銀行振込（楽天銀行）', cod: '代金引換（現金・クレジットカード・電子マネー）' };
  const yen = n => n.toLocaleString('ja-JP') + '円';
  const value = id => $(id).value.trim();
  const same = () => $('of-same').checked;
  const sender = f => same() ? (config.farmSender[f] || '') : value('of-s' + f);
  const sale = ['selling', 'preorder'].includes(config.salesStatus) ? config.salesStatus : 'paused';
  const isPriced = p => Number.isFinite(p.price) && p.price >= 0;
  const isOrderable = p => isPriced(p) && !p.preparing; // preparing: true は価格を表示したまま「準備中」にして注文を止める
  const allPriced = config.products.every(isOrderable);
  const anyPriced = config.products.some(isOrderable); // 準備中の商品があっても、価格の決まった商品は注文できる
  const anyShippable = config.products.some(p => names[p.group] && isOrderable(p)); // 配送フォームに出る商品の価格があるか（お徳用は直売限定のため数えない）
  const priceText = p => isPriced(p) ? yen(p.price) : '準備中';
  const enabled = () => sale !== 'paused' && anyShippable;
  const allowDate = config.allowDeliveryDate === true;
  const weatherNotice = document.querySelector('.notice').textContent.trim();
  const shippingGuide = allowDate
    ? '日時指定も承ります（ご希望に添えない場合もあります）。ご指定がない場合は、準備ができ次第、最短で発送いたします。'
    : weatherNotice.replace('🍓 ', '');
  const comingSoon = allPriced ? '' : (config.comingSoon || '');
  const stateText = {
    paused: { notice: '🍓 現在、いちごの販売・ご注文受付は休止中です。次回は' + config.reopening, cta: '販売再開のご案内', mail: 'メール注文は休止中', copy: 'DM用コピーは休止中', shipping: '現在は販売・ご注文受付を休止しています。次回は' + config.reopening },
    selling: { notice: (allowDate ? '🍓 いちごの販売を開始しました。直売・配送を承ります。' : weatherNotice) + comingSoon, cta: 'ご注文はこちら', mail: 'メールで注文する', copy: '注文文をコピーする', shipping: shippingGuide },
    preorder: { notice: '🍓 いちごのご予約を受け付けています。' + config.reservationShipping, cta: 'ご予約はこちら', mail: 'メールで予約する', copy: '予約文をコピーする', shipping: config.reservationShipping }
  }[sale];

  if (!anyShippable && sale !== 'paused') {
    Object.assign(stateText, anyPriced
      ? { notice: '🍓 現在は直売所での販売のみです。配送のご注文は準備ができ次第お知らせします。', cta: '配送は準備中', mail: '配送は準備中', copy: '配送は準備中', shipping: '配送のご注文は準備中です。直売所での販売をご利用ください。' }
      : { notice: '🍓 商品価格は準備中です。ご注文受付の再開までお待ちください。', cta: '商品価格は準備中', mail: '価格準備中', copy: '価格準備中', shipping: '商品価格は準備中のため、ご注文受付・発送を休止しています。' });
  }
  document.querySelector('[data-price-notice]').textContent = !anyPriced ? '全商品の価格は準備中です。価格が決まり次第お知らせします。送料は注文フォームでご確認いただけます。' : allPriced ? '表示価格はすべて税込です。ご希望があれば紅白で詰めることもできます。' : '表示価格はすべて税込です。「準備中」の商品は、準備ができ次第販売します。';

  // 商品表とフォームの両方を同じ価格設定から作る
  document.querySelectorAll('[data-price-group]').forEach(table => {
    const body = document.createElement('tbody');
    config.products.filter(p => p.group === table.dataset.priceGroup).forEach(p => {
      const tr = document.createElement('tr');
      const label = document.createElement('td'); label.textContent = p.label + (p.preparing ? '（準備中）' : '');
      const price = document.createElement('td'); price.className = 'yen'; price.textContent = (p.variants.length > 1 && isPriced(p) ? '各 ' : '') + priceText(p);
      tr.append(label, price); body.append(tr);
    });
    table.replaceChildren(body);
  });
  const entries = [];
  Object.keys(names).forEach(group => {
    const fieldset = document.createElement('fieldset'); fieldset.className = 'of-group';
    const legend = document.createElement('legend'); legend.textContent = headings[group]; fieldset.append(legend);
    config.products.filter(p => p.group === group).forEach(p => p.variants.forEach((variant, index) => {
      const id = 'qty-' + p.id + '-' + index;
      const row = document.createElement('div'); row.className = 'of-row';
      const label = document.createElement('label'); label.htmlFor = id; label.textContent = variant + (p.preparing ? '（準備中）' : '');
      const price = document.createElement('span'); price.className = 'of-price'; price.textContent = priceText(p);
      const input = document.createElement('input');
      input.id = id; input.type = 'number'; input.min = '0'; input.max = '30'; input.step = '1'; input.value = '0'; input.inputMode = 'numeric';
      input.setAttribute('aria-label', names[group] + '・' + variant + 'の数量（パック）');
      if (!isOrderable(p)) { input.disabled = true; row.style.opacity = '.55'; } // 準備中の商品は数量を入力できない
      row.append(label, price, input); fieldset.append(row);
      let choice;
      if (p.choices) {
        choice = document.createElement('select'); choice.id = id + '-choice';
        choice.setAttribute('aria-label', variant + 'の品種の組み合わせ');
        p.choices.forEach(text => choice.append(new Option(text, text)));
        choice.style.cssText = 'width:100%;min-height:44px;margin:0 0 14px;font:inherit;font-size:13px';
        if (!isOrderable(p)) { choice.disabled = true; choice.style.opacity = '.55'; }
        fieldset.append(choice);
      }
      entries.push({ input, product: p, get name() { return names[group] + '／' + variant + (choice ? '（' + choice.value + '）' : ''); } });
    }));
    $('of-products').append(fieldset);
  });

  document.querySelector('.notice').textContent = stateText.notice;
  $('sales-notice').textContent = stateText.notice.replace('🍓 ', '');
  document.querySelectorAll('[data-order-cta]').forEach(el => { el.textContent = stateText.cta; });
  document.querySelectorAll('[data-shipping-guide]').forEach(el => { el.textContent = stateText.shipping; });
  $('legal-shipping').textContent = sale === 'selling' && anyShippable ? shippingGuide : stateText.shipping;
  $('flow-title').textContent = sale === 'preorder' ? 'ご予約からお届けまで（配送）' : sale === 'paused' ? '販売再開・ご注文のご案内' : 'ご購入までの流れ（配送）';
  $('order-title').textContent = sale === 'preorder' ? '📝 かんたん予約フォーム' : '📝 かんたん注文フォーム';
  $('order-lead').textContent = enabled() ? '品種ごとに数量とお届け先を入力してください。メールまたはInstagram DMを送信した時点で、農園に内容が届きます。' : stateText.shipping + ' 現在はメール用の注文文作成・DM用コピーをご利用いただけません。';
  $('of-mail').textContent = '✉️ ' + (enabled() ? (sale === 'preorder' ? 'メール用の予約文を作成' : 'メール用の注文文を作成') : stateText.mail);
  $('of-copy').textContent = '📋 ' + stateText.copy;
  $('of-mail').disabled = $('of-copy').disabled = !enabled();
  $('send-help').textContent = enabled()
    ? 'メールの場合は、文面を作成してから「メールアプリを開く」を押してください。メールまたはInstagram DMで送信するまで、農園には届きません。'
    : (sale === 'paused' ? '現在は受付休止中のため、メール・コピーのボタンはご利用いただけません。' : !anyPriced ? '商品価格は準備中です。メール・コピーのボタンはご利用いただけません。' : '配送のご注文は準備中です。メール・コピーのボタンはご利用いただけません。') + (sale === 'paused' ? '次回は' + config.reopening : '');

  // 日本時間の日付（YYYY-MM-DD）。offsetDays日後。日本時間に夏時間はないため24時間単位でずらせる。
  function jstDate(offsetDays) { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offsetDays * 86400000)); }
  const earliestDate = () => jstDate(1); // クール便は当日に届かないため、お届け希望日は明日以降
  $('date-choice').hidden = !allowDate;
  $('of-date').disabled = !allowDate;
  $('shipping-order').hidden = allowDate || !enabled();
  if (allowDate) {
    $('delivery-request').textContent = 'ご希望の配送日時';
    $('of-date').min = earliestDate();
  }
  function quantity(entry) {
    const raw = entry.input.value.trim();
    if (entry.input.validity.badInput) return null;
    if (raw === '') return 0; // 買わない商品の欄を空にしても0パックとして扱う
    if (!/^\d+$/.test(raw)) return null;
    const q = Number(raw); return Number.isInteger(q) && q >= 0 && q <= 30 ? q : null;
  }
  function totals() {
    let total = 0, packs = 0, count = 0, invalid = false;
    entries.forEach(e => { const q = quantity(e); if (q === null) { invalid = true; return; } if (isPriced(e.product)) total += q * e.product.price; packs += q * e.product.packs; count += q; });
    return { total: anyPriced ? total : null, packs, count, invalid };
  }
  // 振込先: site-config.js の bankInfo に書けばフォームと注文文に表示する。空なら確認の連絡で案内する。
  const bankInfo = typeof config.bankInfo === 'string' ? config.bankInfo.trim() : '';
  const bankText = bankInfo ? 'お振込先：' + bankInfo : 'お振込先（楽天銀行）は、農園からのご注文確認のご連絡でお知らせします。';
  $('bank-note').textContent = bankText + '（お振込みは、ご連絡日から7日以内にお願いいたします。振込手数料はご負担ください。）';
  function clearPreview() {
    $('message-preview').hidden = true;
    $('mail-actions').hidden = true;
    $('open-mail').removeAttribute('href');
    $('order-message').value = '';
    $('copy-status').textContent = '';
  }
  function refresh() {
    const result = totals(); $('of-total').textContent = result.invalid ? '数量を確認してください' : anyPriced ? yen(result.total) : '準備中';
    const shipment=delivery();$('shipping-details').replaceChildren();
    if(result.invalid || !result.count || !shipment){
      $('shipping-total').textContent=result.invalid?'数量を確認してください':'都道府県と商品数量を選択してください';$('grand-total').textContent=result.invalid || anyPriced ? '—' : '準備中';
    }else{
      $('shipping-total').textContent=yen(shipment.total);$('grand-total').textContent=anyPriced ? yen(result.total+shipment.total) : '準備中';
      shipment.parcels.forEach((parcel,index)=>{const li=document.createElement('li');li.textContent=parcelText(parcel,index);$('shipping-details').append(li);});
    }
    $('gift-cod-note').hidden = same() || value('of-pay') !== 'cod';
    $('bank-note').hidden = value('of-pay') !== 'bank';
    clearPreview(); $('order-errors').textContent = '';
  }
  function syncSender() {
    $('of-sender').hidden = same();
    $('of-sender').querySelectorAll('input').forEach(el => { el.disabled = same(); el.required = !same() && !('optional' in el.dataset); });
    refresh();
  }
  function normalizeContact(raw) {
    return raw.normalize('NFKC').replace(/[‐‑‒–—―ー−]/g, '-').replace(/[\s()-]/g, '');
  }
  function validate() {
    if (!enabled()) { $('order-errors').textContent = stateText.shipping; return false; }
    if (allowDate) $('of-date').min = earliestDate();
    form.querySelectorAll('input, select, textarea').forEach(el => el.setCustomValidity(''));
    entries.forEach(e => { if (quantity(e) === null) e.input.setCustomValidity('数量は0〜30の整数で入力してください。'); });
    if (!totals().invalid && totals().count === 0) {
      // 入力できない（準備中の）欄はブラウザの検証対象外になるため、入力できる欄にエラーを付ける
      const first = entries.find(e => !e.input.disabled);
      if (!first) { $('order-errors').textContent = '商品を1点以上選んでください。'; return false; }
      first.input.setCustomValidity('商品を1点以上選んでください。');
    }
    ['r', ...(same() ? [] : ['s'])].forEach(prefix => {
      ['name', 'addr', 'block'].forEach(f => { const el = $('of-' + prefix + f); el.value = el.value.trim(); if (!el.value) el.setCustomValidity(f === 'block' ? '丁目・番地・号を入力してください。番地のない住所は「無番地」と入力してください。' : '入力してください。'); });
      $('of-' + prefix + 'bldg').value = $('of-' + prefix + 'bldg').value.trim();
      ['tel', 'zip'].forEach(f => {
        const el = $('of-' + prefix + f); el.value = normalizeContact(el.value);
        if (!(f === 'tel' ? /^0\d{9,10}$/ : /^\d{7}$/).test(el.value)) el.setCustomValidity(f === 'tel' ? '電話番号を0から始まる10〜11桁で入力してください。' : el.value ? '郵便番号を7桁で入力してください。' : '郵便番号を入力してください。分からない場合は、ご住所を町名まで入力すると自動で入力または候補を表示します。');
      });
    });
    const addressPref=shipping.regions.flatMap(r=>r[1]).find(pref=>value('of-raddr').startsWith(pref));
    if(addressPref && addressPref!==value('of-prefecture'))$('of-raddr').setCustomValidity('選択した都道府県と住所の都道府県が一致していません。');
    if(!delivery())$('of-prefecture').setCustomValidity('お届け先の都道府県を選択してください。');
    // 郵便番号から引いた都道府県・市区町村と、入力された住所が食い違っていないか
    const rHit = zipHit('of-rzip');
    if (rHit && rHit.pref !== value('of-prefecture')) $('of-prefecture').setCustomValidity(zipMessage(rHit));
    else if (rHit && !addressMatches(rHit, recipientAddress())) $('of-raddr').setCustomValidity(zipMessage(rHit));
    const sHit = same() ? null : zipHit('of-szip');
    if (sHit && !addressMatches(sHit, sender('addr'), true)) $('of-saddr').setCustomValidity(zipMessage(sHit));
    if (allowDate && value('of-date') && value('of-date') < earliestDate()) $('of-date').setCustomValidity('お届け日は明日以降の日付をお選びください。');
    if (!form.checkValidity()) {
      const field = form.querySelector('input:invalid, select:invalid, textarea:invalid');
      const label = field.getAttribute('aria-label') || field.labels?.[0]?.textContent || '入力内容';
      const section = field.closest('#of-sender') ? 'ご依頼主の' : '';
      $('order-errors').textContent = section + label + 'をご確認ください。' + field.validationMessage;
      form.reportValidity();
      field.scrollIntoView({ block: 'center', behavior: 'instant' });
      return false;
    }
    $('order-errors').textContent = ''; return true;
  }
  function build() {
    const result = totals();
    const date = allowDate ? value('of-date') : '';
    const dateLabel = date ? date.split('-').map((s, i) => i ? Number(s) : s).join('/') : '指定なし';
    const lines = ['いちご兄弟農園 ' + (sale === 'preorder' ? 'ご予約希望' : 'ご注文希望'), '', '【ご注文内容】'];
    entries.forEach(e => { const q = quantity(e); if (q > 0) lines.push('・' + e.name + ' × ' + q + 'パック'); });
    lines.push('商品合計：' + yen(result.total) + '（税込・送料別）', '', '【お届け先】', 'お名前：' + value('of-rname'), 'お電話番号：' + value('of-rtel'), '郵便番号：' + value('of-rzip'), '住所（町名まで）：' + recipientAddress(), '番地：' + value('of-rblock'), '建物名：' + (value('of-rbldg') || 'なし'), '', '【ご依頼主（送り主）】');
    if (same()) lines.push('ご自宅用のため、農園（' + config.farmSender.name + '）から発送します');
    else lines.push('お名前：' + sender('name'), 'お電話番号：' + sender('tel'), '郵便番号：' + sender('zip'), '住所（町名まで）：' + sender('addr'), '番地：' + sender('block'), '建物名：' + (sender('bldg') || 'なし'));
    lines.push('', '【配送のご希望】', allowDate ? 'お届け日：' + dateLabel : '発送：いちごの準備が整い次第、順次発送（日付指定なし）', '時間帯：' + timeLabels[value('of-time')], 'お支払い方法：' + payLabels[value('of-pay')]);
    if (value('of-pay') === 'bank') lines.push(bankInfo ? bankText : '※お振込先（楽天銀行）は、農園からのご注文確認のご連絡でお知らせします。');
    if (!same() && value('of-pay') === 'cod') lines.push('※代金引換のため、お届け先の受取人がお支払いします。');
    if (sale === 'preorder') lines.push('発送時期：' + config.reservationShipping);
    if (value('of-memo')) lines.push('備考：' + value('of-memo'));
    const shipment=delivery();
    lines.push('', '【送料・合計】','送料：'+yen(shipment.total)+'（クール便・箱代・税込）',...shipment.parcels.map(parcelText),'商品代金＋送料：'+yen(result.total+shipment.total),'※代引き手数料・振込手数料は別途。');
    const csv = [date.replace(/-/g, '/'), value('of-time'), value('of-rtel'), value('of-rzip'), recipientFullAddress(), value('of-rbldg'), value('of-rname'), sender('tel'), sender('zip'), senderFullAddress(), sender('bldg'), sender('name'), 'いちご ' + result.packs + 'パック'].map(s => '"' + s.replace(/"/g, '""') + '"').join(',');
    lines.push('', '▼店舗用・ヤマトB2取込データ（お届け日,時間帯ｺｰﾄﾞ,届け先TEL,〒,住所,建物名,氏名,依頼主TEL,〒,住所,建物名,氏名,品名）', csv);
    return lines.join('\n');
  }
  function preview(message) { $('message-preview').hidden = false; $('order-message').value = message; }
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => { if (e.target.setCustomValidity) e.target.setCustomValidity(''); refresh(); });
  form.addEventListener('change', refresh);
  // 郵便番号から住所を自動入力する（日本郵便の公式データを上3桁ごとに分けたファイルを、必要な分だけ読み込む）
  const zipCache = {};
  function loadZipShard(prefix) {
    if (!zipCache[prefix]) zipCache[prefix] = fetch('zipdata/' + prefix + '.json').then(r => { if (!r.ok) throw new Error('zip'); return r.json(); });
    return zipCache[prefix];
  }
  // 郵便番号から引いた住所を入力欄ごとに覚えておき、送信前の照合に使う
  const zipHits = {};
  function zipHit(zipId) { const hit = zipHits[zipId]; return hit && hit.zip === normalizeContact($(zipId).value) ? hit : null; }
  const kana = s => s.normalize('NFKC').replace(/ヶ/g, 'ケ').replace(/\s/g, '');
  // 「下都賀郡壬生町」→「壬生町」、「さいたま市大宮区」→「さいたま市」のように、郡や区を省いた書き方も認める
  function cityCore(city) { const c = city.replace(/^.+?郡/, ''); return (c.match(/^.+?[市町村]/) || [c])[0]; }
  const allPrefs = shipping.regions.flatMap(r => r[1]);
  function addressMatches(hit, address, prefOptional) {
    const a = kana(address);
    // 都道府県が書かれていれば必ず照合する。省略を許すのは、都道府県が書かれていない場合だけ（ご依頼主の住所）。
    const written = allPrefs.find(p => a.startsWith(kana(p)));
    if (written ? written !== hit.pref : !prefOptional) return false;
    return a.includes(kana(cityCore(hit.city)));
  }
  // 郵便番号の住所検索が終わっていないものを待つ（通信が遅いときに、照合前の注文文を作らないため）
  const zipPending = {};
  async function zipWait(timeoutMs) {
    const pending = Object.values(zipPending);
    if (!pending.length) return true;
    let timer;
    try {
      return await Promise.race([
        Promise.allSettled(pending).then(() => true),
        new Promise(resolve => { timer = setTimeout(() => resolve(false), timeoutMs); })
      ]);
    } finally { clearTimeout(timer); }
  }
  function zipMessage(hit) { return '郵便番号（' + hit.zip.slice(0, 3) + '-' + hit.zip.slice(3) + '）は「' + hit.pref + hit.city + '」の住所です。郵便番号またはご住所をご確認ください。'; }
  function setupZipLookup(zipId, addrId, withPrefecture) {
    const zip = $(zipId), addr = $(addrId), block = $(addrId.replace('addr', 'block'));
    const note = document.createElement('small'); note.setAttribute('role', 'status'); note.style.cssText = 'display:block;margin:4px 0 0;font-size:12.5px;color:var(--ink-light)';
    zip.parentElement.append(note);
    let lastAuto = '';
    zip.addEventListener('input', () => {
      const job = lookup();
      zipPending[zipId] = job;
      job.finally(() => { if (zipPending[zipId] === job) delete zipPending[zipId]; });
    });
    async function lookup() {
      const z = normalizeContact(zip.value);
      note.textContent = ''; delete zipHits[zipId];
      if (!/^\d{7}$/.test(z)) return;
      try {
        const hit = (await loadZipShard(z.slice(0, 3)))[z.slice(3)];
        if (normalizeContact(zip.value) !== z) return; // 入力が変わっていたら反映しない
        if (!hit) { note.textContent = '該当する住所が見つかりませんでした。お手数ですが手入力してください。'; return; }
        const [pref, city, town] = hit;
        zipHits[zipId] = { zip: z, pref, city };
        const auto = (withPrefecture ? '' : pref) + city + town;
        const current = addr.value.trim();
        // 自動入力は町名の欄だけ。手入力の町名や、別欄の番地・建物名は書き換えない。
        const replaceAll = !current || current === lastAuto;
        const sel = withPrefecture ? $('of-prefecture') : null;
        if (sel && (replaceAll || !sel.value) && [...sel.options].some(o => o.value === pref) && sel.value !== pref) { sel.value = pref; sel.dispatchEvent(new Event('change', { bubbles: true })); }
        if (replaceAll) {
          const next = auto;
          lastAuto = auto;
          if (next === current) return; // 住所から郵便番号を入れた場合など、変わらないときは何もしない
          addr.value = next; addr.dispatchEvent(new Event('input', { bubbles: true }));
          note.textContent = block.value.trim() ? '郵便番号に合わせて町名までを入力しました。別欄の丁目・番地・号と建物名が正しいかご確認ください。' : '町名までを自動入力しました。続きは「丁目・番地・号」欄に入力してください。';
        } else {
          const full = withPrefecture ? (current.startsWith(sel.value) ? current : sel.value + current) : current;
          const ok = (!sel || sel.value === pref) && addressMatches(zipHits[zipId], full, !withPrefecture);
          note.textContent = ok ? '' : zipMessage(zipHits[zipId]);
          if (!ok) clearPreview(); // 食い違いが分かったら、作成済みの注文文も取り消す
        }
      } catch (e) {
        note.textContent = '住所の自動入力をご利用いただけませんでした。お手数ですが手入力してください。';
      }
    }
  }
  setupZipLookup('of-rzip', 'of-raddr', true);
  setupZipLookup('of-szip', 'of-saddr', false);

  // ご住所から郵便番号を逆引きする（郵便番号が分からないお客様向け）。
  // 日本郵便のデータを都道府県ごとに分けた zipdata/addr/01〜47.json を、必要な分だけ読み込む。
  // 郵便番号欄が空欄か、前回ここで自動入力したままのときだけ入れる（お客様が書いた郵便番号は変えない）。
  const jisPrefs = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
  const addrCache = {};
  function loadAddrIndex(pref) {
    const i = jisPrefs.indexOf(pref); if (i < 0) return Promise.resolve(null);
    const code = String(i + 1).padStart(2, '0');
    if (!addrCache[code]) addrCache[code] = fetch('zipdata/addr/' + code + '.json').then(r => { if (!r.ok) throw new Error('addr'); return r.json(); }).catch(e => { delete addrCache[code]; throw e; });
    return addrCache[code];
  }
  const fmtZip = z => z.slice(0, 3) + '-' + z.slice(3);
  function kanjiNum(k) { const d = '一二三四五六七八九'; let n = 0, cur = 0; for (const ch of k) { if (ch === '十') { n += (cur || 1) * 10; cur = 0; } else cur = d.indexOf(ch) + 1; } return n + cur; }
  function leadingNumber(s) { const m = s.match(/^\d+/); if (m) return Number(m[0]); const k = s.match(/^[一二三四五六七八九十]+/); return k ? kanjiNum(k[0]) : null; }
  // 注記「2〜4丁目」「1・3丁目」「1〜500番地」などを範囲にする。読めない注記は null。
  function noteRange(note) {
    const m = note.match(/^([\d〜・、]+)(?:丁目|番地)$/); if (!m) return null;
    return m[1].split(/[・、]/).map(part => { const [a, b] = part.split('〜').map(Number); return [a, Number.isFinite(b) ? b : a]; });
  }
  // address は都道府県を除いた住所。候補（郵便番号ごとに1件）を返す。
  function findZips(index, address) {
    const a = kana(address);
    let best = 0, cities = [];
    for (const city of Object.keys(index)) {
      const full = kana(city), ward = full.match(/^.+?市(?=.+区$)/); // 郡の省略、政令市の区の省略も認める
      for (const v of new Set([full, full.replace(/^.+?郡/, ''), ward && ward[0]])) {
        if (!v || !a.startsWith(v)) continue;
        if (v.length > best) { best = v.length; cities = [city]; } else if (v.length === best && !cities.includes(city)) cities.push(city);
      }
    }
    if (!best) return [];
    const rest = a.slice(best).replace(/^大?字/, '');
    const items = cities.flatMap(c => index[c].map(([town, zip, note]) => ({ town: kana(town), zip, note, label: c + town })));
    const longest = test => { let hits = [], len = 0; for (const it of items) if (it.town && test(it.town)) { if (it.town.length > len) { len = it.town.length; hits = [it]; } else if (it.town.length === len) hits.push(it); } return hits; };
    let hits = longest(t => rest.startsWith(t));
    if (!hits.length) hits = longest(t => t.length >= 2 && rest.includes(t)); // 京都の通り名など、町名の前に別の語がある住所
    if (!hits.length) return new Set(items.map(it => it.zip)).size === 1 ? items.slice(0, 1) : []; // 市町村全体で郵便番号が1つだけの場合
    const n = leadingNumber(rest.slice(rest.indexOf(hits[0].town) + hits[0].town.length).replace(/^[-\s]+/, ''));
    if (n !== null) { const ranged = hits.filter(it => { const r = noteRange(it.note); return r && r.some(([x, y]) => n >= x && n <= y); }); if (ranged.length) hits = ranged; }
    const seen = new Set(); return hits.filter(it => !seen.has(it.zip) && seen.add(it.zip));
  }
  const reverseRuns = {};
  function setupReverseLookup(zipId, addrId, withPrefecture) {
    const zip = $(zipId), addr = $(addrId), block = $(addrId.replace('addr', 'block'));
    const note = document.createElement('div'); note.className = 'zip-reverse'; note.setAttribute('role', 'status');
    addr.insertAdjacentElement('afterend', note);
    let revAuto = '', timer = null;
    const eligible = () => { const z = normalizeContact(zip.value); return !z || z === revAuto; };
    function setZip(z) {
      if (normalizeContact(zip.value) === z) { revAuto = z; return; }
      revAuto = z; zip.value = z ? fmtZip(z) : ''; zip.dispatchEvent(new Event('input', { bubbles: true }));
    }
    function run(loud) {
      clearTimeout(timer); delete reverseRuns[zipId];
      const job = reverse(loud);
      zipPending['rev-' + zipId] = job;
      job.finally(() => { if (zipPending['rev-' + zipId] === job) delete zipPending['rev-' + zipId]; });
      return job;
    }
    function schedule(loud) {
      clearTimeout(timer);
      if (!eligible()) { note.replaceChildren(); delete reverseRuns[zipId]; return; }
      if (loud) { run(true); return; }
      reverseRuns[zipId] = () => run(true); // 注文ボタンが押されたら待たずに行う
      timer = setTimeout(() => run(false), 600);
    }
    async function reverse(loud) {
      if (!eligible()) return;
      const town = addr.value.trim(), number = block.value.trim();
      const address = town + number;
      const a = kana(address);
      const written = allPrefs.find(p => a.startsWith(kana(p)));
      const pref = written || (withPrefecture ? value('of-prefecture') : '');
      if (!town) { note.replaceChildren(); if (revAuto) setZip(''); return; }
      if (!pref) { note.textContent = withPrefecture ? '都道府県を選ぶと、郵便番号を自動で入力できます。' : '都道府県から入力すると、郵便番号を自動で入力できます。'; return; }
      let hits;
      try { hits = findZips(await loadAddrIndex(pref) || {}, written ? a.slice(kana(written).length) : a); }
      catch (e) { if (loud) note.textContent = '郵便番号の自動入力をご利用いただけませんでした。お手数ですが郵便番号を入力してください。'; return; }
      if (addr.value.trim() !== town || block.value.trim() !== number || !eligible()) return; // 読み込み中に町名・番地が変わった
      note.replaceChildren();
      if (hits.length === 1) { setZip(hits[0].zip); note.textContent = 'ご住所から郵便番号（' + fmtZip(hits[0].zip) + '）を入力しました。'; return; }
      if (revAuto) setZip(''); // 住所が変わって決められなくなったら、前に自動で入れた郵便番号は消す
      if (hits.length > 1 && hits.length <= 8) {
        note.append('郵便番号の候補です。当てはまるものを選んでください。');
        hits.forEach(h => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'zip-choice';
          b.textContent = '〒' + fmtZip(h.zip) + '　' + h.label + (h.note ? '（' + h.note + '）' : '');
          b.addEventListener('click', () => { setZip(h.zip); note.textContent = '郵便番号（' + fmtZip(h.zip) + '）を入力しました。'; });
          note.append(b);
        });
        return;
      }
      if (!loud) return; // 入力途中は「見つからない」を出さない（欄を離れたときに出す）
      const link = document.createElement('a'); link.href = 'https://www.post.japanpost.jp/zipcode/'; link.target = '_blank'; link.rel = 'noopener'; link.textContent = '日本郵便の郵便番号検索';
      note.append(hits.length ? '候補が多いため、町名・番地まで入力するか、' : 'ご住所から郵便番号が見つかりませんでした。町名まで入力するか、', link, 'でお調べください。');
    }
    addr.addEventListener('input', () => schedule(false));
    addr.addEventListener('change', () => schedule(true));
    block.addEventListener('input', () => schedule(false));
    block.addEventListener('change', () => schedule(true));
    zip.addEventListener('input', () => { if (!eligible()) { clearTimeout(timer); delete reverseRuns[zipId]; note.replaceChildren(); } });
    if (withPrefecture) $('of-prefecture').addEventListener('change', () => { if (addr.value.trim()) schedule(true); });
  }
  setupReverseLookup('of-rzip', 'of-raddr', true);
  setupReverseLookup('of-szip', 'of-saddr', false);
  // 注文ボタンを押したときは、待ち時間中の逆引きもすぐ行い、続く郵便番号→住所の照合まで待つ
  const zipBusy = () => Object.keys(reverseRuns).length > 0 || Object.keys(zipPending).length > 0;
  async function settleZip() {
    // 逆引きから住所照合まで、まとめて最大8秒待つ。未完了なら注文処理を中止する。
    const deadline = performance.now() + 8000;
    while (zipBusy()) {
      Object.values(reverseRuns).forEach(fn => fn());
      const remaining = deadline - performance.now();
      if (remaining <= 0 || !(await zipWait(remaining))) {
        clearPreview();
        $('order-errors').textContent = '住所確認が完了しませんでした。通信状況をご確認のうえ、もう一度注文ボタンを押してください。';
        return false;
      }
    }
    return true;
  }
  $('of-same').addEventListener('change', syncSender);
  // 住所検索の完了後に、利用者自身のタップでメールアプリを起動する。
  async function prepareOrder(mail) {
    clearPreview();
    try {
      if (zipBusy()) {
        $('order-errors').textContent = '住所を確認しています。少々お待ちください。';
        if (!(await settleZip())) return;
      }
      if (!validate()) return;
      const msg = build();
      preview(msg);
      if (!mail) return copyMessage(msg, false);
      const subject = 'いちごの' + (sale === 'preorder' ? 'ご予約' : 'ご注文') + '（' + (same() ? value('of-rname') : sender('name')) + '）';
      $('open-mail').href = 'mailto:ichigo.brothers@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(msg);
      $('mail-actions').hidden = false;
      $('copy-status').textContent = '文面ができました。メールアプリで内容を確認し、送信してください。';
      $('open-mail').focus({ preventScroll: true });
      $('message-preview').scrollIntoView({ block: 'start', behavior: 'instant' });
    } catch (error) {
      $('order-errors').textContent = '注文の準備ができませんでした。入力内容を控え、ページを再読み込みするか、下のお問い合わせ先からご連絡ください。';
      $('order-errors').scrollIntoView({ block: 'center' });
    }
  }
  $('of-mail').addEventListener('click', () => prepareOrder(true));
  $('of-copy').addEventListener('click', () => prepareOrder(false));
  $('copy-mail').addEventListener('click', () => copyMessage($('order-message').value, true));
  async function copyMessage(msg, mail) {
    if (!msg) return;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(msg);
      if ($('order-message').value !== msg) return;
      $('copy-status').textContent = mail ? 'コピーしました。メールの本文に貼り付けて送信してください。' : 'コピーしました。「Instagramを開く」からDMに貼り付けて送信してください。';
    } catch (_) {
      if ($('order-message').value !== msg) return;
      $('copy-status').textContent = '自動コピーできませんでした。下の文章を選択し、手動でコピーしてください。';
      $('order-message').focus(); $('order-message').select();
    }
  }
  $('select-message').addEventListener('click', () => { $('order-message').focus(); $('order-message').select(); });
  syncSender();
})();

/* フィードのURLは既存のものを継続利用。失敗時は手動の画像を残す。 */
(async function () {
  const BEHOLD_FEED_URL = 'https://feeds.behold.so/QarVyzzlJm2PSsWcTt8V';
  function safeUrl(raw, instagramOnly) {
    if (typeof raw !== 'string') return null;
    try {
      const url = new URL(raw);
      if (url.protocol !== 'https:' || url.username || url.password) return null;
      if (instagramOnly && !['instagram.com', 'www.instagram.com'].includes(url.hostname)) return null;
      return url.href;
    } catch (_) { return null; }
  }
  try {
    const response = await fetch(BEHOLD_FEED_URL);
    if (!response.ok) return;
    const data = await response.json();
    const posts = Array.isArray(data) ? data : data && data.posts;
    if (!Array.isArray(posts)) return;
    const fragment = document.createDocumentFragment();
    let count = 0;
    for (const p of posts.slice(0, 30)) {
      if (!p || typeof p !== 'object') continue;
      const src = [p.thumbnailUrl, p.sizes && p.sizes.medium && p.sizes.medium.mediaUrl, p.mediaUrl].map(v => safeUrl(v, false)).find(Boolean);
      const link = p.permalink ? safeUrl(p.permalink, true) : 'https://www.instagram.com/ichigo_brothers/';
      if (!src || !link) continue;
      const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer';
      const img = document.createElement('img'); img.src = src; img.alt = 'いちご兄弟農園のInstagram投稿 ' + (count + 1); img.loading = 'lazy'; img.width = 320; img.height = 320;
      img.addEventListener('error', () => { img.src = 'images/hero.jpg'; }, { once: true });
      a.append(img); fragment.append(a);
      if (++count === 6) break;
    }
    if (count) document.getElementById('insta-grid').replaceChildren(fragment);
  } catch (_) { /* 通信・JSONエラーでも静的なギャラリーを維持 */ }
})();
