# Təlimçi Kabineti — Windows desktop tətbiqi

Electron ilə hazırlanmış "qabıq" tətbiqdir: canlı saytı (`https://muradahmadaliyev94.github.io/Trainer-s-Project/`) öz pəncərəsində açır.
Veb versiyanın kodu burada **kopyalanmır** — sayta push edilən hər dəyişiklik tətbiqdə dərhal görünür, yenidən quraşdırma lazım deyil.

| Fayl | Nə edir |
|---|---|
| `main.js` | Pəncərə, giriş sessiyasının saxlanması, təhlükəsizlik, klaviatura, avtomatik yeniləmə |
| `offline.html` | İnternet olmayanda göstərilən səhifə ("Yenidən cəhd et") |
| `build/icon.png` | Tətbiq ikonu (512×512) |
| `package.json` | Ad, versiya, installer ayarları |

## İmkanlar
- Öz pəncərəsi, iş masası və Start menyusu ikonu; ünvan sətri yoxdur.
- Firebase girişi olduğu kimi işləyir; sessiya kompüterdə yadda qalır, "Çıxış" onu silir.
- Yalnız bir pəncərə açılır; ölçü və mövqe yadda qalır.
- Xarici linklər (Zoom, Meet, Drive və s.) adi brauzerdə açılır.
- `F5`/`Ctrl+R` yenilə, `F11` tam ekran, `Ctrl +/-/0` miqyas.
- Təhlükəsizlik: səhifəyə Node.js girişi yoxdur (`contextIsolation`, `sandbox`), yalnız öz saytına keçid edə bilir, icazələr yalnız bildiriş/clipboard/tam ekran.

## Lokal işə salmaq (inkişaf üçün)
```
cd desktop
npm install
npm start
```

## Installer (.exe) yaratmaq
Ən etibarlı yol GitHub Actions-dır ([.github/workflows/desktop.yml](../.github/workflows/desktop.yml)):
1. `desktop/package.json`-da `version`-u artırın (məs. `1.0.1`).
2. Commit + push, sonra tag: `git tag desktop-v1.0.1` → `git push origin desktop-v1.0.1`.
3. Workflow `Telimci-Kabineti-Setup-1.0.1.exe`-ni yığıb **Releases** bölməsinə **prerelease (test)** kimi yükləyir.
4. Test uğurludursa, Releases-də "Edit → Set as the latest release" ilə tam release edin.
   Quraşdırılmış tətbiqlər yalnız tam release-ləri görür: yeni versiyanı özləri tapıb yükləyir və yenidən başladanda quraşdırır.

Lokal build (`npm run dist`) yalnız **Smart App Control söndürülmüş** kompüterdə işləyir.

## ⚠ Kod imzası (Smart App Control)
Windows 11-də **Smart App Control** aktivdirsə, imzasız `.exe` ümumiyyətlə açılmır (bu kompüterdə yoxlanılıb: bloklanır).
Söndürülmüş kompüterlərdə isə "Windows protected your PC" xəbərdarlığı çıxır (More info → Run anyway).
Həll — kod imza sertifikatı:
- **Azure Trusted Signing** (aylıq ödənişli, ən sadə) və ya OV/EV kod imza sertifikatı (.pfx).
- `.pfx` varsa: GitHub → Settings → Secrets → `WIN_CSC_LINK` (pfx faylının base64-ü) və `WIN_CSC_KEY_PASSWORD` əlavə edin — workflow avtomatik imzalayacaq.

Sertifikatın alınması IT/maliyyə qərarıdır.
