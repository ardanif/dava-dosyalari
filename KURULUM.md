# Dava Dosyaları: kurulum

Bir kez yapılır, yaklaşık 10 dakika sürer. Hepsi telefondan da yapılabilir ama bilgisayarda daha rahattır.

## 1. Firebase projesi

1. https://console.firebase.google.com adresine Google hesabınla gir.
2. **Proje oluştur** → ad olarak `dava-dosyalari` yaz → Google Analytics'i **kapat** → Oluştur.

## 2. Giriş hesapları

1. Sol menü: **Derleme (Build) → Authentication → Başlayın**.
2. **Oturum açma yöntemi** sekmesi → **E-posta/Şifre** → Etkinleştir → Kaydet.
3. **Kullanıcılar** sekmesi → **Kullanıcı ekle**: kendi e-postan ve bir şifre. Sonra aynısını sevgilin için yap.
   Bu şifreler uygulamaya giriş şifreleridir; Google şifrenizle aynı olmak zorunda değil, olmasın da.

## 3. Veritabanı

1. Sol menü: **Derleme → Firestore Database → Veritabanı oluştur**.
2. Konum: `eur3 (europe-west)` → **Üretim modunda başlat** → Oluştur.
3. **Kurallar** sekmesindeki her şeyi sil, bu depodaki `firestore.rules` dosyasının içeriğini yapıştır.
4. İçindeki `SENIN@gmail.com` ve `SEVGILIN@gmail.com` yerine 2. adımda eklediğin iki e-postayı yaz → **Yayınla**.

## 4. Web uygulaması ayarları

1. Sol üstte dişli simgesi → **Proje ayarları → Genel**.
2. Aşağıda **Uygulamalarınız** → `</>` (Web) simgesi → takma ad `dava` → Uygulamayı kaydet. (Firebase Hosting kutusunu işaretleme.)
3. Ekranda `firebaseConfig` adlı bir blok çıkar. İçindeki `apiKey`, `authDomain`, `projectId`, `appId` değerlerini Claude'a gönder.
   Bu değerler gizli değildir; erişimi 3. adımdaki kurallar korur.

## 5. Telefona ekleme

Claude linki verdikten sonra:

- **iPhone (Safari):** linki aç → Paylaş simgesi → **Ana Ekrana Ekle**.
- **Android (Chrome):** linki aç → sağ üstteki üç nokta → **Uygulamayı yükle** ya da **Ana ekrana ekle**.

İlk açılışta giriş yapın. Oyun şifresini ikinizden biri bir kez girer; sonra ikiniz için de saklanır.

## Yeni dava

Bu depoya bağlı bir Claude Code oturumunda "yeni dava yaz, sıraya koy" demen yeter. Claude oyun şifresini sorar (ya da bu oturumda zaten biliyordur), davayı şifreleyip ekler. Bir iki dakika içinde uygulamada **Arka oda**'da görünür.
