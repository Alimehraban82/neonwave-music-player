# NeonWave — Modern Desktop Music Player & Online Search

یک موزیک‌پلیر دسکتاپ مدرن، سریع و دو زبانه (فارسی RTL / انگلیسی LTR) برای ویندوز با رابط کاربری **Dark Glassmorphism** و رگه‌های نئونی (`#00f5d4` و `#9b5de5`).

## ساختار پروژه

- `backend/` — سرور FastAPI + Uvicorn، دیتابیس SQLite، اسکنر فایل‌های صوتی (`mutagen`)، پروکسی استریم با پشتیبانی از `Range` (دور زدن CORS)، مدیر دانلود با ثبت خودکار تگ ID3 و کاور، و موتور جستجوی ماژولار (`providers/`).
- `frontend/` — رابط کاربری React + TypeScript + Vite + Tailwind CSS + Framer Motion + Web Audio API (اکولایزر ۱۰ بانده و ویژوالایزر زنده Canvas).
- `desktop/app.py` — پنجره اختصاصی ویندوز با `pywebview` و پشتیبانی از حالت مینی‌پلیر.
- `start.bat` — اجرای سریع و خودکار روی ویندوز.
- `build_exe.bat` — خروجی گرفتن به صورت فایل اجرایی مستقل `NeonWave.exe` با PyInstaller.

## پیش‌نیازها (Windows)
1. **Python 3.10+** (هنگام نصب تیک `Add Python to PATH` را بزنید)
2. **Node.js 18+** (برای بیلد اولیه فرانت‌اند)
3. **FFmpeg** (اختیاری — برای تبدیل فرمت در دانلودهای کمکی `yt-dlp`)

## اجرای سریع روی ویندوز
کافی است روی فایل `start.bat` دوبار کلیک کنید. این اسکریپت به صورت خودکار محیط مجازی پایتون می‌سازد، پکیج‌ها را نصب می‌کند، فرانت‌اند React را بیلد می‌گیرد و برنامه را در پنجره دسکتاپ اجرا می‌کند.

### اجرای حالت توسعه (Dev Mode)
ترمینال اول (بک‌اند):
```bat
.venv\Scripts\activate
uvicorn backend.main:app --reload --port 8765
```
ترمینال دوم (فرانت‌اند):
```bat
cd frontend
npm install
npm run dev
```

## خروجی گرفتن به صورت فایل `.exe` با PyInstaller
برای ساخت یک فایل اجرایی تک‌فایل (`dist\NeonWave.exe`):
1. اسکریپت `build_exe.bat` را اجرا کنید، یا به صورت دستی دستورات زیر را بزنید:
```bat
cd frontend && npm install && npm run build && cd ..
pip install pyinstaller
pyinstaller --noconfirm --clean desktop\neonwave.spec
```
فایل نهایی در مسیر `dist\NeonWave.exe` ساخته می‌شود.
