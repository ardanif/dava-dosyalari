# Dava Dosyaları

İki kişilik, özel bir dedektif oyunu (kutu dedektif oyunları tarzında). Statik web uygulaması (GitHub Pages), sunucu yok. Giriş kapısı oyun şifresidir: davalar şifreli, şifre olmadan hiçbir içerik görünmez. İlerleme, defter ve masa/sıra durumu her cihazın localStorage'ında. Arayüz ve tüm metinler Türkçe.

## Yapı

- `index.html`, `style.css`, `app.js`: uygulama. `sw.js` çevrimdışı önbellek (kabuk dosyaları değişince sürüm adını artır).
- `kripto.js`: AES-GCM + PBKDF2. Tarayıcı ve Node ortak kullanır.
- `cases/index.json`: dava listesi (opak kod, dosya, sıra, ilk durum). `cases/<kod>.json`: şifreli dava.
- `_plain/`: şifresiz dava JSON'ları. **Git'e girmez** (.gitignore). Yeni bir oturumda boş olabilir; gerekirse oyun şifresiyle `cases/` dosyalarından çözülerek geri üretilir.
- localStorage anahtarları: `dava:durum` {kod: {status, order}}, `dava:ilerleme`, `dava:defter`, `dava:ayar` (hatırlanan şifre).

## Yeni dava ekleme (kullanıcı "yeni dava yaz" dediğinde)

1. Oyun şifresini kullanıcıdan iste (bilmiyorsan). Şifreyi hiçbir dosyaya yazma, commit'leme.
2. Davayı `_plain/<id>.json` olarak yaz. Şema: `_plain` içindeki herhangi bir dava ya da aşağıdaki özet.
   `id` (küçük harf-tire), `title`, `tagline`, `difficulty` (Kolay|Orta|Zor), `briefing`, `victim{name,age,info}`,
   `suspects[{id,name,age,role,info}]`, `envelopes[{title,intro,docs[{kind,title,body}],gate{question,options[],answers[],hint}}]`
   (son zarfta gate yok), `final{killer,questions[{q,options[4],answer:index}]}`, `solution{confession,explanation}`.
   `kind`: otopsi|ifade|gazete|mesaj|not|rapor|fotograf|kayit|belge. `mesaj` gövdesi satır satır `İsim: metin`.
3. Kalite: 3 zarf, 9-14 belge, 4-5 şüpheli, en az iki yanıltıcı iz, katili gösteren en az üç bağımsız ipucu, tutarlı saatler. Özgün olsun; gerçek kişi, marka ya da var olan bir eser kullanma. Şiddet ayrıntısı ölçülü; zehir, silah vb. için gerçek, uygulanabilir yöntem ayrıntısı verme. Doğru seçeneklerin yerini dağıt.
4. `DAVA_SIFRE='...' node tools/sifrele.mjs _plain/<id>.json` → doğrulama hatası varsa düzelt.
5. `python3 -m http.server` ile yerelde aç, davayı baştan sona oyna (zarf soruları, suçlama).
6. Commit + push. Yeni dava "sirada" olarak düşer; kullanıcılar uygulamadan masaya koyar.

## Kurallar

- Kullanıcılara çözümü ya da sıradaki davaların içeriğini sohbette söyleme (sürpriz).
- Var olan bir davayı güncellerken aynı `id` ile yeniden şifrele; kod ve ilerleme korunur.
