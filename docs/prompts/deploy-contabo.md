# Görev: CyberSafe Seniors'ı Contabo'ya kur, sesi ekle, kullanıma hazır teslim et

Bu dosya, Claude Code oturumuna verilen tek ve eksiksiz görevdir. Sormadan, baştan sona çalış. Süre hedefi 1–2 saat. Sahibi Mustafa Biçer (Türkçe konuşur, kısa ve net rapor ister).

## 0. Değişmez kurallar

1. Önce `CLAUDE.md`, `docs/spec.md`, `docs/decisions.md`, `docs/STATUS.md`, `docs/deploy.md`, `docs/audio.md` dosyalarını oku. Bu görev onlarla çelişirse bu görev geçerlidir (kullanıcının kararı), ama farkı `docs/decisions.md`'ye yaz.
2. **Depo herkese açık.** Şunları asla commit etme, loga veya sohbete yazdırma: parolalar, `SESSION_SECRET`, API token'ları, `data/` klasörü, SQLite dosyası, CSV dışa aktarımları, gerçek cevap anahtarı, gerçek katılımcı adları. Token'lar yalnızca ortam değişkenlerinden okunur. Bir token'ı yanlışlıkla ekrana basarsan bunu raporda söyle.
3. **Sunucuda başka siteler/servisler çalışıyor olabilir** (kullanıcının başka projeleri var). Mevcut hiçbir servisi durdurma, silme, yeniden yapılandırma; 80/443'ü ele geçirme. Değiştireceğin her yapılandırma dosyasının önce yedeğini al (`cp -a x x.bak-$(date +%F)`). Geri alınamaz bir şey gerekiyorsa dur ve kullanıcıya sor.
4. Öğrenme modüllerinde (SMS, telefon) kişisel veri toplanmaz; yalnızca A/B test formları ad, soyad, cinsiyet, yaş toplar (karar 2026-12-21). Gerçek katılımcı verisini görmediğin sürece her test verisi **uydurma** olmalı ve işin sonunda silinmelidir.
5. Erişilebilirlik ve içerik kuralları (CLAUDE.md) aynen geçerli: zamanlayıcı yok, sahte kurum/numara/link yok, "dolandırıcılıktan korur" iddiası yok.
6. Çalışmadığını bildiğin bir şeyi "tamam" yazma. Çalıştır, çıktısına bak, sonra işaretle.

## 1. Durum (bildiklerimiz)

- Depo: `https://github.com/MustafaBicerr/glb300`. `main` yalnızca belgeleri içerir. Ürün **`feature/data-voice`** dalında (Node 22.13+ sunucu + yerleşik `node:sqlite` + Vite sitesi + `/admin` paneli + sesli arama modülü + Docker/Caddy kiti). `npm test` (50 test), `tsc`, tam e2e (`scripts/e2e.mjs`) yerelde geçti.
- Eski adres `https://cybersafe-seniors.pages.dev/` bazı Türk operatörlerinde engelli (25 Kasım 2025 kararı). Yalnızca statik, sonuç kaydedemez. **Kullanılmayacak.**
- Yeni adres: **`cybersafe.mbicer.com.tr`** (alan adı `mbicer.com.tr` kullanıcıya ait, aktif; Google Workspace kullanıyor, MX kayıtlarına dokunma). Alt alan adı doluysa `cybersafe-seniors` dene ve raporla.
- Cloudflare API erişimi var (token ortam değişkeninde, örn. `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; adlar farklıysa `env | cut -d= -f1 | grep -i -E 'cloudflare|cf_'` ile bul, **değerleri yazdırma**).
- Contabo sunucuda uzaktan kontrol oturumu var. Sana gerekli olan kanal hangisiyse onu kullan: doğrudan o makinede çalışıyorsan komutları yerelde çalıştır; sunucudaki Claude oturumuyla/SSH ile konuşuyorsan ona **tek tek, açık, kopyala-çalıştır komutlar** gönder, çıktıyı iste ve kendin doğrula. Hangisinin elinde olduğunu ilk adımda belirle ve raporda yaz.

## 2. Ortamı tanı (değiştirmeden önce, salt okunur)

Sunucuda şunları topla ve kısaca özetle: işletim sistemi, CPU çekirdeği, RAM, boş disk, Docker/Compose sürümü, `docker ps`, `ss -tlnp` (80/443/3000 kim dinliyor), mevcut ters vekil (nginx/Caddy/Traefik/Apache) ve yapılandırma yeri, güvenlik duvarı (`ufw status`), kullanıcının diğer siteleri, `node -v`, `git --version`, `ffmpeg -version`. Sonucu kendine plan olarak yaz:

- 80/443 **boşsa**: repodaki `docker-compose.yml` (app + Caddy) aynen kullanılır.
- 80/443 **başka bir ters vekil tarafından kullanılıyorsa**: ikinci bir Caddy **başlatma**. `docker-compose.yml`'yi (yalnızca bu proje için) uyarla: Caddy servisini kaldır, `app` servisini `127.0.0.1:3000`'e (veya boş bir porta) bağla ve mevcut vekile `cybersafe.mbicer.com.tr` için sanal host/sertifika ekle (`X-Forwarded-For` ve `X-Forwarded-Proto` iletilmeli, `TRUST_PROXY=1` kalır). Bu değişikliği `docs/deploy.md`'ye ve commit'e işle.
- Docker yoksa `docs/deploy.md` "Without Docker" yolunu veya Docker kurulumunu seç; kurulum mevcut hiçbir şeyi bozmayacaksa Docker'ı resmi yöntemle kur.

## 3. Kodu `main`'e al

1. Depoyu sunucuda `/opt/cybersafe-seniors` (veya uygun, root olmayan bir klasör) altına klonla.
2. `feature/data-voice` dalını `main`'e birleştir (`main` yalnızca docs; çatışma çıkarsa docs'ta `feature/data-voice` sürümünü al, içeriği kaybetme) ve `main`'i push et. Bu push için GitHub kimlik bilgisi gerekirse kullanıcıdaki mevcut yetkiyi kullan; yoksa PR aç ve nedenini raporla, sunucu `feature/data-voice`'tan çalışsın.
3. `CLAUDE.md` içindeki "Technical direction"/hosting maddelerini yeni gerçeğe uyduracak şekilde kısaca güncelle (artık sunucu + SQLite + Contabo; Cloudflare Pages kullanılmıyor; alan adı belli). `docs/decisions.md`'de "Open" altındaki alan adı/hosting sorularını kapat.

## 4. DNS (Cloudflare API)

1. `dig +short NS mbicer.com.tr` ile DNS'in nerede olduğunu bul.
2. **Cloudflare'daysa**: API ile `mbicer.com.tr` bölgesini bul ve `cybersafe` için **A kaydı** oluştur/güncelle: içerik = Contabo sunucusunun genel IPv4 adresi, `proxied: false` (**DNS only, gri bulut** — Cloudflare proxy'si kullanılmayacak, sebep: engel/ara katman sorunlarından kaçınmak ve Caddy'nin sertifikayı kendi alması), TTL otomatik. Sunucunun IPv6'sı varsa ve gerçekten dinliyorsa AAAA ekle, yoksa ekleme. Mevcut diğer kayıtlara (MX, TXT, SPF, DKIM, diğer A kayıtları) dokunma.
3. **Başka sağlayıcıdaysa** (örn. Turhost): API ile yapamazsın. Kullanıcıya tam olarak hangi kaydı eklemesi gerektiğini 2 satırda yaz (tip A, ad `cybersafe`, değer IP) ve diğer adımlara DNS yayılmasını beklemeden devam et; bitince `dig` ile tekrar kontrol et.
4. Doğrula: `dig +short cybersafe.mbicer.com.tr @1.1.1.1`, `@8.8.8.8`, `@9.9.9.9` aynı IP'yi dönmeli.

## 5. Dağıtım

1. `deploy/.env` oluştur (`deploy/env.example`'dan), `chmod 600`: `SITE_DOMAIN=cybersafe.mbicer.com.tr`, `SESSION_SECRET=$(openssl rand -hex 32)`, `ADMIN_PASSWORD` = güçlü rastgele (en az 20 karakter, okunabilir: `openssl rand -base64 18 | tr -d '/+=' | cut -c1-20`). **Parolayı yalnızca final raporda kullanıcıya bir kez göster**; dosya dışında hiçbir yere (git, log, docs) yazma.
2. `mkdir -p data` (git'te yok). Cevap anahtarını **uydurma**: PSY henüz vermedi; `data/answer-keys.json` yoksa sunucu örnek anahtarı ve panelde kırmızı uyarı bandını kullanır. Bu bilinçli bir durumdur.
3. Güvenlik duvarı: yalnızca gerekiyorsa 80/443 aç (`ufw` aktifse `ufw allow 80,443/tcp`); SSH kuralına dokunma.
4. `docker compose --env-file deploy/.env up -d --build`. Hata olursa logları oku, kök nedeni düzelt (kodu gerekiyorsa düzelt, test et, commit et).
5. Sertifikanın alındığını doğrula (`curl -sI https://cybersafe.mbicer.com.tr`, `openssl s_client` ile geçerlilik ve zincir). Let's Encrypt hız sınırına takılmamak için başarısız denemeleri art arda tekrarlama.

## 6. Doğrulama (canlı adreste, dışarıdan)

Hepsini gerçekten çalıştır ve çıktıyı kontrol et:

1. HTTPS 200; `http://` → `https://` yönlendirmesi; güvenlik başlıkları (CSP, `Referrer-Policy: no-referrer`, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, `Permissions-Policy`); `/` ve `/admin` yükleniyor; `/api/admin/submissions` giriş olmadan **401**.
2. Tarayıcıyla (Playwright, sunucuda veya yerelde; `npm run e2e` değil, canlı URL'ye karşı) şu akışı çalıştır: Türkçe ana sayfa → SMS modülü birkaç mesaj → telefon modülü (ses düğmesi görünür) → A formu: **uydurma** kişi (ör. "Deneme Katılımcı", kadın, 70) bilgileri + 10 soru → "kaydedildi" mesajı → `/admin` giriş (yanlış parola reddedilir, doğru parola girer) → kayıt listede görünür → filtre/sıralama çalışır → analiz kartı görünür. Ekran görüntülerini `docs/status/m9/` altına koy, **bakıp doğrula**.
3. Birden çok çözümleyici/ağ: DNS 1.1.1.1, 8.8.8.8, 9.9.9.9; mümkünse `curl --resolve` ve IPv4/IPv6 ayrı. Sunucunun IP'sinin Türkiye'den engelli olup olmadığını buradan kanıtlayamazsın; bunu raporda dürüstçe yaz ve kullanıcıdan farklı ağlarda deneme listesi iste (aşağıda).
4. Test verisini **sil**: panelden (veya API `DELETE`) bu işlemde oluşturduğun tüm uydurma kayıtları kaldır; sonunda veritabanı boş olsun (`GET /api/admin/submissions` → 0 kayıt). Veritabanını silip yeniden oluşturma; yalnızca senin eklediğin kayıtları kaldır.

## 7. Yedekleme ve işletme

- `deploy/backup.sh` yaz (git'e girer, parola içermez): `data/cybersafe.sqlite` için tutarlı yedek (`sqlite3 .backup` veya Node `node:sqlite` ile `VACUUM INTO`), hedef `/root/backups/cybersafe/` (veya kullanıcı klasörü), `chmod 700`, 14 günlük saklama. Günlük cron/systemd timer kur ve bir kez çalıştırıp dosyanın oluştuğunu doğrula. Yedekler repoya girmez.
- `deploy/update.sh` yaz: `git pull --ff-only && docker compose --env-file deploy/.env up -d --build` (+ yedek al).
- `restart: unless-stopped` olduğunu, sunucu yeniden başlatılınca servislerin kalktığını doğrula (mümkünse `docker compose down && up` ile; tüm sunucuyu yeniden başlatma).
- Docker log boyutu sınırı (`json-file`, `max-size: 10m`, `max-file: 3`) ekle.

## 8. Ses: "Ceyda" (akıcı Türkçe, lisans sorunsuz)

Önce 1–7'yi bitir ve canlıya al; ses işi dağıtımı **bekletmesin**. Sonra:

**Ses kaynağı (kullanıcının onayladığı ses):** özel depo `MustafaBicerr/fatih-yildiz.com`, dal `claude/relaxed-heisenberg-9hh38s` (commit `4c0f53e`), klasör `tools/promo/`:
- `voices/kadin-a.wav` (9,1 sn, 48 kHz mono referans kayıt) ve `voices/kadin-a.txt` (kayıtta okunan metin). **İkisi birlikte** kullanılmalı.
- `tts.py` (VoxCPM2 + Whisper ile geri dinleme; `Voice` sınıfı, `say()`), `setup.sh` (VoxCPM2 sabit sürümüyle kurulum, `~/promo-stack`, ~7 GB), `README.md`.
- Ses gerçek bir kişiye ait değil; VoxCPM2'nin "ses tasarımı" özelliğiyle bir tariften üretildi (VoxCPM2: Apache-2.0, kod + model). Böylece lisans sorunu yok. Bu bilgiyi `docs/audio.md` ve `docs/decisions.md`'ye yaz (kaynak, motor, lisans, "gerçek kişi değil").
- Depoya erişimin yoksa: `gh auth status` / mevcut git kimliğiyle klonlamayı dene (`git clone --depth 1 --branch claude/relaxed-heisenberg-9hh38s --single-branch https://github.com/MustafaBicerr/fatih-yildiz.com`). Olmazsa kullanıcıdan `kadin-a.wav`, `kadin-a.txt` ve `tts.py` dosyalarını sunucuya koymasını iste ve ses işini "bekliyor" bırakıp raporla; diğer her şeyi bitir.
- Özel depodaki dosyaları **genel** `glb300` deposuna koyma. Yalnızca üretilen MP3'ler commit edilir. İstersen `tts.py`'yi çalıştırıp çıktı alan küçük bir sarmalayıcı betiği (`scripts/make-call-audio.py`, referans dosyaların yolunu argüman olarak alır, sır içermez) depoya ekleyebilirsin.

**Kaynak kontrolü (yük/kaynak):** `free -m` ve `nproc`'a bak. VoxCPM2 + Whisper `medium` birkaç GB RAM ve uzun CPU süresi ister (15 sn ses ≈ 4 dk). Üretimi **canlı siteyi yavaşlatmadan** yap: `nice -n 15`, gerekirse `--threads` sınırı, başka siteleri etkilemeyecek şekilde. RAM yetmezse Whisper'ı `small`'a düşür (`asr="small"`); hâlâ olmazsa dur, nedenini yaz, tarayıcı sesi (otomatik yedek) kalsın. `setup.sh`'ı çalıştırmadan önce boş disk ≥ 12 GB olduğunu doğrula; yoksa kullanıcıya sor.

**Üretilecek dosyalar:** `content/call.json` içindeki her `speaker: "caller"` düğümü için Türkçe metin → `public/audio/call-01/<düğüm>.tr.mp3` (şu an n1…n5; `npm run audio:list` tam listeyi verir). İngilizce ses üretme (uygulama İngilizcede tarayıcı sesine/yazıya düşer; bunu belgele).
- Üretim: `Voice(engine="voxcpm", asr="medium")`, `v.say(metin, voice="…/kadin-a.wav", seed=…)` (her cümle Whisper ile geri dinlenir, CER ≤ 0,02 hedef; `tts.py` bunu kendisi yapar), metni **`content/call.json`'dan olduğu gibi** al (uydurma/kısaltma yok), cümleler arası 0,35 sn, `loudnorm` −16 LUFS.
- Çıktıyı `ffmpeg` ile mono, 64–96 kbps MP3'e çevir (`-ac 1 -b:a 80k`), her dosya ~300 KB altı olsun.
- **Dinleme kontrolü:** Her MP3'ü Whisper ile geri yazdır, `content/call.json` metniyle karşılaştır (kelime yutma/uydurma yok), süreleri ölç, sessiz/kırpık dosya olmadığını doğrula. Duyamadığın bir dosyayı "doğal" diye övme; ölçülebilen şeyleri raporla (CER, süre, tepe seviyesi). Kullanıcıya sesi kendi kulağıyla dinlemesini söyle.
- Ses tonu "arayan dolandırıcı" gibi tehdit edici/korkutucu olmamalı; sakin, ikna edici, aceleci bir telefon dili yeterli. Gerçek banka/kişi taklidi yok (metin zaten kurgusal).
- Dosyaları `public/audio/call-01/` altına koy, `npm run audio:list` hepsini "OK" göstermeli, `npm run build` + `docker compose … up -d --build`. Canlıda Playwright ile ses düğmesine tıkla: `audio` öğesinin gerçekten `.mp3` yüklediğini (HTTP 200, `Content-Type: audio/mpeg`), oynatmanın başladığını ve CSP ihlali olmadığını doğrula. Sunucunun `Range` isteklerine (Safari/iOS ses için gerekir) doğru yanıt verdiğini `curl -H "Range: bytes=0-99"` ile kontrol et; `206`/`Accept-Ranges` yoksa `server/app.mjs` statik sunumuna Range desteği ekle ve test yaz.
- `docs/audio.md`, `docs/decisions.md`, `docs/STATUS.md` güncelle.

## 9. Belgeler ve commit

- `docs/STATUS.md`: canlı URL, ne yapıldı/ne açık (dürüst), ekran görüntüleri `docs/status/m9/`.
- `docs/deploy.md`: sunucuya özgü gerçek durum (vekil seçimi, yollar, yedek, güncelleme komutu), sır yok.
- `README.md`: canlı adres.
- Küçük, açık commit mesajlarıyla `main`'e push et. `git status`/`git diff --cached --name-only` ile `.env`, `data/`, `*.sqlite`, anahtar dosyası, token, gerçek ad **olmadığını** her commit öncesi kontrol et.

## 10. Bitti sayılması için

1. `https://cybersafe.mbicer.com.tr` HTTPS ile açılıyor; `/admin` şifreyle giriliyor; uydurma test kaydı kaydedildi, panelde göründü ve **silindi**.
2. Sunucu yeniden başlayınca da ayakta (restart policy), günlük yedek çalışıyor ve bir yedek dosyası doğrulandı.
3. Kod `main`'de; depoda sır yok.
4. Ses MP3'leri canlıda çalışıyor (veya ses işi nedeniyle açıkça "bekliyor" olarak raporlandı) ve metin her zaman ekranda.
5. `npm test`, `tsc` yeşil; canlı akış testi geçti.

## 11. Takılırsan

- Aynı hatayı 3 kez tekrar deneme; kök neden bul. Çözemezsen o adımı atla, geri kalanını bitir, raporda "Kullanıcının yapması gerekenler" altında net yaz.
- Geri alınamaz veya başka servisleri etkileyecek bir karar gerekirse dur ve sor (sunucuda ne olduğunu özetleyerek).

## 12. Final raporun (Türkçe, telefonda okunur, en fazla ~25 satır)

1. Canlı adres ve ne çalışıyor (tek cümle).
2. Panel girişi: adres ve **parola (bir kez)**; "hemen değiştir/not al" uyarısı.
3. Yapılanlar (kısa madde), yapılamayanlar ve nedenleri.
4. **Kullanıcının yapması gerekenler**: (a) farklı ağlarda (kendi mobil verisi, iki üç farklı Wi‑Fi, daha önce açamayan arkadaşların telefonu) adresi denemek; açılmayan olursa operatör adını ve hata mesajını not etmek; (b) PSY'den gerçek A/B formları + doğru cevap anahtarı → `data/answer-keys.json`; (c) PSY ve ders sorumlusundan onam metni/KVKK onayı; (d) Safari'de (iPad/Mac) deneme (EEE); (e) kaydı kendi kulağıyla dinleyip onaylamak; (f) repoyu özel yapma kararı.
5. Ses kaynağı ve lisans özeti (tek satır).
