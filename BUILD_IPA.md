# Pydroid 3 for iPhone & iPad — دليل التشغيل والتثبيت

## الطريقة 1: تثبيت مباشر على الآيفون (PWA — لا يحتاج كمبيوتر أو متجر)
1. ارفع مجلد `pydroid3-ios` إلى **GitHub Pages** أو **Netlify** أو **Vercel** (مجاني وخلال دقيقة).
2. افتح الرابط في متصفح **Safari** على الآيفون.
3. اضغط زر **المشاركة (Share ⬆︎)** → **إضافة إلى الشاشة الرئيسية (Add to Home Screen)**.
4. اضغط **إضافة (Add)** — سيعمل التطبيق بملء الشاشة بأيقونته الأصلية وأوفلاين بالكامل!

> لتشغيل **CPython 3.12 WebAssembly + `pip` الحقيقي** (`numpy`, `matplotlib`, `pandas`, `scipy`) افتح القائمة الجانبية (☰) واضغط **Enable CPython WebAssembly**.

## الطريقة 2: تحويله إلى ملف `.ipa` أصلي للآيفون (Capacitor + Xcode)
على جهاز Mac مثبت عليه Xcode:
```bash
cd pydroid3-ios
npm run ios:init
npm run ios:open
```
ثم من Xcode اختر **Product → Archive** أو ثبته مباشرة على الآيفون أو عبر **AltStore / Sideloadly**.
