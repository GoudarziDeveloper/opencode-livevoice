# OpenCode LiveVoice — نسخه 0.5.0

گفتگوی صوتی محلی، فارسی و انگلیسی، برای ایجنت فعلی OpenCode Desktop. بدون جایگزینی ایجنت، پروژه، فایل‌ها و ابزارهای آن. مجوز MIT.

**مهم:** این نسخه برای Linux و قرارداد قدیمی GUI Electron (`@opencode/plugin/gui`) ساخته شده و میزبان اصلی آزمون OpenCode Desktop 2.4.5 بوده است. میزبان‌های جدید با plugin.toml، Windows و macOS به پورت و تست مستقل نیاز دارند. Adaptive و Full Resident آزمایشی‌اند؛ GPU پرظرفیت واقعی هنوز تست نشده است.

[English README](README.md) · [تاریخچه](CHANGELOG.md) · [تست سخت‌افزار](docs/HARDWARE-TESTS.md)

## قابلیت‌ها

- گفتار به متن، ارسال خودکار یا تأیید متن، پاسخ صوتی و صف پخش تدریجی در حالت‌های سازگار.
- آغاز مستقیم از صفحه خالی بدون انتخاب دوباره مدل یا پروژه؛ نخستین پیام از فرم اصلی OpenCode ارسال می‌شود.
- Speaker / Headphone، قطع صوت در حالت هدفون با صحبت، انتخاب میکروفون و بلندگو، تنظیم حساسیت/سکوت/اکو.
- فیلتر زبان، تلفظ فارسی و انگلیسی و اعداد بر اساس زبان، حذف emoji و بلوک کد از صوت بدون تغییر متن اصلی، صدای مرجع، instruction و seed.
- موتور صوتی مستقل، CPU/CUDA، پنل تنظیمات/تشخیص، پنج معماری منابع.

## نصب و ارتقا

موتور [audio.cpp](https://github.com/0xShug0/audio.cpp) و دو فایل [GGUF سازگار](https://huggingface.co/audio-cpp/audio.cpp-gguf) را جدا داشته باشید. فایل‌های تست‌شده:
- `Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf`
- `OmniVoice-GGUF/omnivoice-bf16.gguf`

بسته مدل‌ها یا باینری را داخل خود ندارد. نسخه CUDA نیازمند driver، runtime و nvidia-smi است. Unsloth و مدیر منابع خارجی برای حالت‌های عادی لازم نیستند.

OpenCode را کامل ببندید و از پوشه استخراج‌شده اجرا کنید (مسیر مثال نصب قبلی):

```bash
python3 upgrade.py --target "$HOME/LocalAI/OpenCode-LiveVoice-0.2.0"
```

تنظیمات فعلی بازنویسی نمی‌شوند. backup-before-0.5.0-* شامل نسخه قبلی فایل‌ها/هش و نسخه خصوصی settings است. اگر تازه نصب می‌کنید:

```bash
python3 upgrade.py --fresh --target "$HOME/.local/share/opencode-plugins/LiveVoice"
opencode plugin add --help
```

در میزبان دارای GUI قدیمی، مسیر محلی را با روش ثبت همان Build معرفی کنید؛ CLI بسته‌بندی‌شده Desktop را در صورت نیاز استفاده کنید. دستور عمومی تضمین‌شده برای ثبت محلی همه نسخه‌ها وجود ندارد. این installer config را تغییر نمی‌دهد.

OpenCode را باز کنید → Settings → LiveVoice؛ مسیر موتور، ASR و TTS و خانواده‌ها را تنظیم کنید. اولین test روی Parallel/CPU با overrideهای Inherit، سپس Engine diagnostics، آزمون متن و صدای مرجع و دستگاه‌ها. بعد از هر تغییر اصلی Save و Stop/Start. قبل از شروع صوت از صفحه خالی پروژه و مدل خود را انتخاب کنید.

## منابع GPU

| حالت | رفتار |
|---|---|
| Parallel | رفتار قبلی، یک مدل صوتی حاضر، CPU/CUDA طبق تنظیمات |
| Sequential | گردش LLM و صوت بر GPU، تنها با Unsloth API اختیاری؛ انتظار تا پایان پاسخ |
| Hybrid | گردش مدل صوتی فقط؛ LLM خارج نمی‌شود؛ تصمیم CPU/GPU جداگانه |
| Adaptive GPU | تلاش برای دو مدل صوتی همزمان در CUDA؛ هنگام کمبود به Hybrid می‌رود؛ بدون unload خارجی |
| Full Resident GPU | هر دو مدل صوتی در CUDA باقی می‌مانند اگر ظرفیت کافی باشد؛ در کمبود خطا می‌دهد |

دو حالت جدید انتخابی و آزمایشی هستند و برای تمام providerها فعال می‌شوند؛ سه حالت قبلی و پیش‌فرض‌ها بدون تغییرند. Sequential خودکار اجرا نمی‌شود؛ تخلیه LLM خارجی نیاز به انتخاب صریح کاربر دارد.

### تنظیمات جدید

| تنظیم | پیش‌فرض | اثر |
|---|---|---|
| Local voice GPU strategy | parallel | Adaptive یا Full Resident را انتخاب کنید |
| Keep resident audio models warm | روشن | هنگام resident، idle unload و idle stop را غیرفعال می‌کند؛ Stop همه منابع موتور صوتی را آزاد می‌کند |
| Extra local LLM headroom (MiB) | 2048 | فضای اضافه به‌جز reserve برای provider غیرآنلاین؛ اگر LLM هنوز لود نشده، مقدار متناسب با مصرف واقعی LLM/KV تنظیم شود |
| Audio.cpp free memory reserve | 512 | فضای ایمن پایه |
| CPU fallback | روشن | Adaptive می‌تواند در Hybrid به CPU برود؛ Full Resident سخت‌گیر است |

اندازه GGUF + سربار تخمینی + reserve + فضای اضافه LLM مبنای تصمیم است؛ VRAM آزاد رزرو قطعی نیست. Adaptive به محض کمبود/خطای حافظه به Hybrid تنزل پیدا می‌کند و تا Stop/Start مجدد به resident بازنمی‌گردد تا از نوسان بارگذاری جلوگیری شود. تعیین CPU صریح در override در Adaptive رعایت می‌شود؛ Full Resident آن را رد می‌کند. GPU threshold قدیمی در دو حالت جدید ملاک نیست. در نخستین فرمان صفحه خالی، مسیر ایمن قبلی بدون تشخیص حدسی provider به کار می‌رود؛ از نوبت دوم معیار سرعت resident بگیرید.

برای سیستم 6GB که روی Sequential رضایت دارید **هیچ تنظیمی را تغییر ندهید**. Adaptive تضمین نمی‌کند بر روی سیستم کم‌حافظه از حالت گردشی شما سریع‌تر باشد. برای کارت قوی پس از بررسی ظرفیت واقعی Adaptive را امتحان کنید. اگر از Full Resident استفاده می‌کنید باید قابلیت تنظیم تعداد مدل resident در Build موتور تأیید شود.

## بازگشت

ابتدا در صورت امکان حالت قبلی را دوباره انتخاب و ذخیره کنید و OpenCode را ببندید:

```bash
python3 upgrade.py --rollback --target "$HOME/LocalAI/OpenCode-LiveVoice-0.2.0"
```

فقط فایل‌های افزونه بازمی‌گردند. تنظیمات خودکار دستکاری نمی‌شوند. اگر فایل نصب‌شده دستکاری شده، installer برای محافظت از تغییرات آن را overwrite نمی‌کند. نسخه پشتیبان settings خصوصی است و نباید منتشر شود.

## تست و عیب‌یابی

```bash
node --check gui-experimental.cjs
node test.cjs
python3 docs/test-installer.py
```

تست mock شامل موتور و SDK شبیه‌سازی‌شده است؛ جای تست واقعی GPU، میکروفون و OpenCode را نمی‌گیرد. برای گزارش خطا Engine diagnostics، نسخه موتور و OpenCode، GPU/VRAM و حالت منابع را ذکر کنید؛ مسیرهای خصوصی، لاگ محرمانه، کلید و صدای مرجع منتشر نشوند.

README انگلیسی توضیحات بیشتر دارد. فایل `docs/HARDWARE-TESTS.md` چک‌لیست تست سخت‌افزار است. مدل‌های صوتی و dependencyهای خارجی مجوز مستقل دارند و در این بسته توزیع نمی‌شوند.

[راهنمای جامع تنظیمات قبلی 0.4.4 (تاریخی)](docs/USER-GUIDE-0.4.4-fa.md) برای کنترل‌های حفظ‌شده در سورس بسته موجود است. راهنمای نصب و منابع این README جدیدتر و مقدم است؛ docs در بسته سورس هستند، نه پوشه نصب حداقلی.
