/* =========================================================
   money-kit.js — real Thai money for the bank + shop houses (thai_money.html, pay_money.html)
   Classic script:  <script src="money-kit.js?v=3.2"></script>  →  window.MoneyKit(THREE, kit)
     M.MONEY[v]        info for every coin / note: th name, colour, size word, kind 'coin' | 'note', picture files
     M.coin(v, scale)  a 3D coin with the real coin photo on both faces (lying flat, face up; rotate .x by π/2 to stand it up)
     M.note(v, width)  a 3D banknote (front on +z, back on −z) — width in world units, height follows the real note
     M.img(v, side)    picture url for HTML buttons ('f' front / 'b' back)
     M.change(n, use)  split n baht into the fewest notes + coins (biggest first) → [100, 20, 5, 2, ...]
   Pictures live in money/ (cropped from the specimen ตัวอย่าง sheets the family gave us).
   ========================================================= */
(function () {
  window.MoneyKit = function (THREE, kit) {
    const M = {};
    // real sizes (mm) so coins and notes keep their true proportions
    M.MONEY = {
      0.25: { kind: 'coin', en: '25 satang coin', colorEn: 'copper', sizeEn: 'tiny', th: 'เหรียญยี่สิบห้าสตางค์', say: 'ยี่สิบห้าสตางค์', label: '25 สต.', mm: 16,    rim: '#b8673f', color: 'สีทองแดง', size: 'เล็กจิ๋ว', file: 's25' },
      0.5:  { kind: 'coin', en: '50 satang coin', colorEn: 'copper', sizeEn: 'small', th: 'เหรียญห้าสิบสตางค์',  say: 'ห้าสิบสตางค์',  label: '50 สต.', mm: 18,    rim: '#b8673f', color: 'สีทองแดง', size: 'เล็ก', file: 's50' },
      1:    { kind: 'coin', en: '1 baht coin', colorEn: 'silver', sizeEn: 'small', th: 'เหรียญหนึ่งบาท',     say: 'หนึ่งบาท',     label: '1 บาท',  mm: 20,    rim: '#c9cdd3', color: 'สีเงิน',   size: 'เล็ก', file: 'c1' },
      2:    { kind: 'coin', en: '2 baht coin', colorEn: 'gold', sizeEn: 'middle-sized', th: 'เหรียญสองบาท',      say: 'สองบาท',      label: '2 บาท',  mm: 21.75, rim: '#d9b44a', color: 'สีทอง',    size: 'กลาง', file: 'c2' },
      5:    { kind: 'coin', en: '5 baht coin', colorEn: 'silver', sizeEn: 'big', th: 'เหรียญห้าบาท',      say: 'ห้าบาท',      label: '5 บาท',  mm: 24,    rim: '#c9cdd3', color: 'สีเงิน มีเหลี่ยม', size: 'ใหญ่', file: 'c5' },
      10:   { kind: 'coin', en: '10 baht coin', colorEn: 'two colours, gold in the middle and silver round the edge', sizeEn: 'the biggest', th: 'เหรียญสิบบาท',      say: 'สิบบาท',      label: '10 บาท', mm: 26,    rim: '#c9cdd3', color: 'สองสี ทองตรงกลาง ขอบเงิน', size: 'ใหญ่ที่สุด', file: 'c10' },
      20:   { kind: 'note', en: '20 baht note', colorEn: 'green', sizeEn: '', th: 'ธนบัตรยี่สิบบาท',    say: 'ยี่สิบบาท',    label: '20 บาท',   mm: 138, edge: '#a9d48c', color: 'สีเขียว',   file: 'n20' },
      50:   { kind: 'note', en: '50 baht note', colorEn: 'blue', sizeEn: '', th: 'ธนบัตรห้าสิบบาท',    say: 'ห้าสิบบาท',    label: '50 บาท',   mm: 144, edge: '#9cc4ea', color: 'สีฟ้า',     file: 'n50' },
      100:  { kind: 'note', en: '100 baht note', colorEn: 'red', sizeEn: '', th: 'ธนบัตรหนึ่งร้อยบาท',  say: 'หนึ่งร้อยบาท',  label: '100 บาท',  mm: 150, edge: '#f09aa6', color: 'สีแดง',     file: 'n100' },
      500:  { kind: 'note', en: '500 baht note', colorEn: 'purple', sizeEn: '', th: 'ธนบัตรห้าร้อยบาท',   say: 'ห้าร้อยบาท',   label: '500 บาท',  mm: 156, edge: '#c9a3e6', color: 'สีม่วง',    file: 'n500' },
      1000: { kind: 'note', en: '1000 baht note', colorEn: 'brown', sizeEn: '', th: 'ธนบัตรหนึ่งพันบาท',  say: 'หนึ่งพันบาท',  label: '1000 บาท', mm: 162, edge: '#e2b98d', color: 'สีน้ำตาล',  file: 'n1000' },
    };
    M.COIN_VALUES = [0.25, 0.5, 1, 2, 5, 10];
    M.NOTE_VALUES = [20, 50, 100, 500, 1000];
    const NOTE_H = 72;   // every Thai note is 72 mm tall; only the length changes

    M.img = (v, side = 'f') => {
      const m = M.MONEY[v];
      return `money/${m.file}_${side}.${m.kind === 'note' ? 'jpg' : 'webp'}?v=3.2`;
    };

    // ── textures ──
    const cache = {};
    function loadImg(url, cb) {
      const im = new Image(); im.onload = () => cb(im); im.src = url;
    }
    // coin face: the photo drawn on the coin's metal colour (fills the corners of the 5-baht / 50-satang shape),
    // turned 90° because the cylinder cap maps the canvas sideways (same as kit.makeCoin)
    function coinTex(v, side) {
      const key = 'c' + v + side;
      if (cache[key]) return cache[key];
      const C = M.MONEY[v], c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = C.rim; g.fillRect(0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      loadImg(M.img(v, side), im => {
        g.save(); g.translate(128, 128); g.rotate(side === 'f' ? -Math.PI / 2 : Math.PI / 2);
        if (side === 'b') g.scale(-1, 1);   // the bottom cap is seen from below: mirror so the writing reads
        g.drawImage(im, -128, -128, 256, 256); g.restore();
        tex.needsUpdate = true;
      });
      return (cache[key] = tex);
    }
    function noteTex(v, side) {
      const key = 'n' + v + side;
      if (cache[key]) return cache[key];
      const tex = new THREE.TextureLoader().load(M.img(v, side));
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      return (cache[key] = tex);
    }

    // ── 3D money ──
    // coin radius: 1 baht = .55 at scale 1 (same as kit.COINS), others by their real size
    M.coinR = (v, scale = 1) => .55 * scale * M.MONEY[v].mm / 20;
    const coinMats = {};
    M.coin = function (v, scale = 1) {
      const C = M.MONEY[v], r = M.coinR(v, scale);
      const mats = coinMats[v] || (coinMats[v] = [
        new THREE.MeshLambertMaterial({ color: C.rim }),
        new THREE.MeshBasicMaterial({ map: coinTex(v, 'f') }),   // unlit: the face stays shiny and readable
        new THREE.MeshBasicMaterial({ map: coinTex(v, 'b') }),
      ]);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .1 * scale, 44), mats);
      m.castShadow = true;
      m.userData.money = v; m.userData.coin = v;
      return m;
    };
    const noteMats = {};
    M.noteH = (v, width) => width * NOTE_H / M.MONEY[v].mm;
    M.note = function (v, width = 3) {
      const N = M.MONEY[v];
      const mats = noteMats[v] || (noteMats[v] = (() => {
        const edge = new THREE.MeshLambertMaterial({ color: N.edge });
        return [edge, edge, edge, edge,
          new THREE.MeshBasicMaterial({ map: noteTex(v, 'f') }),
          new THREE.MeshBasicMaterial({ map: noteTex(v, 'b') })];
      })());
      const m = new THREE.Mesh(new THREE.BoxGeometry(width, M.noteH(v, width), .012 * width), mats);
      m.castShadow = true;
      m.userData.money = v;
      return m;
    };
    M.make = (v, size) => M.MONEY[v].kind === 'note' ? M.note(v, size * 3) : M.coin(v, size);

    // fewest notes + coins for n baht, biggest first
    M.change = function (n, use = [1000, 500, 100, 50, 20, 10, 5, 2, 1]) {
      const out = [];
      use.forEach(v => { while (n >= v - 1e-9) { n -= v; out.push(v); } });
      return out;
    };
    M.preload = () => { Object.keys(M.MONEY).forEach(v => ['f', 'b'].forEach(s => { const i = new Image(); i.src = M.img(+v, s); })); };
    return M;
  };
})();
