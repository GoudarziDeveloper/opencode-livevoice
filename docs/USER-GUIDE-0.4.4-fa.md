> مرجع تاریخی تنظیمات و رفتار پایه 0.4.4. در نسخه 0.5.0 اصلاحیه Native Draft یکپارچه است؛ برای نصب، rollback و GPU جدید README نسخه جدید مقدم است. دستور نصب hotfix قبلی را روی 0.5.0 اجرا نکنید.

# OpenCode LiveVoice
## راهنمای جامع نصب، استفاده، شخصی‌سازی و عیب‌یابی — نسخه 0.4.4 + Native Draft Fix

**نام بسته:** opencode-livevoice | **نسخه:** 0.4.4 + Native Draft Fix | **تاریخ مستند:** ۲۳ دسامبر ۲۰۲۶

این راهنما برای کاربران جدید و توسعه‌دهندگان افزونه تهیه شده است. به پروژه یا مدیر منابع خصوصی هیچ کاربری وابسته نیست. جدول تنظیمات نسخه 0.4.3 حفظ و با قابلیت‌های 0.4.4 تکمیل شده است. اصلاحیه Native Draft مخصوص Build منطبق است؛ بخش ۱۳ را برای محدودیت نصب و رفتار اولین نوبت بخوانید. مسیرهای نمونه با HOME هر کاربر جایگزین می‌شوند. مقادیر پیش‌فرض به معنی تنظیم بهینه برای تمام سخت‌افزارها نیستند.

> **سازگاری مهم:** این انتشار متعلق به OpenCode Desktop روی Linux و قرارداد قدیمی Electron GUI (بسته @opencode/plugin/gui) است؛ محیط عملی آزمون OpenCode Desktop 2.4.5 بوده است. راهنمای رسمی جدید OpenCode قرارداد GUI مبتنی بر plugin.toml را معرفی کرده که جایگزین افزونه‌های قدیمی Electron شده است. بنابراین این بسته را یک افزونه عمومی قابل نصب بر هر نسخه OpenCode در نظر نگیرید. برای میزبان جدید باید پورت و تست مستقل انجام شود. Windows، macOS، TUI تنها و نصب کامل روی ماشین مستقل جدید تأیید نشده‌اند.

## فهرست
1. [معرفی و امکانات](#intro)
2. [معماری و چرخه گفتگو](#architecture)
3. [پیش‌نیازها و مدل‌ها](#requirements)
4. [نصب و ارتقا](#install)
5. [آموزش استفاده و کنترل‌ها](#usage)
6. [مرجع تمام تنظیمات](#settings)
7. [پروفایل‌های سخت‌افزاری و چرخش GPU](#profiles)
8. [فارسی، انگلیسی و صدای مرجع](#language)
9. [آزمون‌ها و عملکرد](#tests)
10. [عیب‌یابی و تشخیص](#troubleshooting)
11. [حریم خصوصی، محدودیت‌ها و توزیع](#privacy)
12. [نگهداری و توسعه](#development)
13. [شروع مستقیم گفتگوی خالی بدون انتخاب مجدد](#native-draft)
14. [مرورگر بیرونی Browse (اختیاری)](#external-browse)

<a id="intro"></a>
## ۱. LiveVoice چیست؟

LiveVoice یک لایه گفتگوی صوتی محلی برای ایجنت OpenCode است. کاربر به جای تایپ دستور، صحبت می‌کند؛ افزونه گفتار را به متن تبدیل می‌کند، با همان مدل و جلسه انتخاب‌شده OpenCode می‌فرستد، پاسخ متنی ایجنت را دریافت و با مدل تولید صوت می‌خواند. کار اصلی ایجنت، دسترسی به ابزارها، فایل‌ها و مرورگر، انتخاب LLM، اجازه اجرای عملیات، تاریخچه، شبکه و APIهای سرویس AI همچنان متعلق به OpenCode است.

| قابلیت | شرح |
|---|---|
| گفتگوی بدون دست | تشخیص شروع و پایان صحبت، تبدیل به متن، ارسال خودکار، خواندن پاسخ؛ بدون تأیید اجباری در حالت auto (به جز موارد مشکوک/رد زبان) |
| مرور فرمان | حالت review برای مشاهده/تأیید متن تشخیص‌داده‌شده قبل از ارسال |
| گفتگوی دوطرفه | حالت بلندگو با حفاظت در برابر صدای خود سیستم؛ حالت هدفون با قطع پخش هنگام صحبت کاربر |
| پاسخ تدریجی | تبدیل بخش‌های آماده پاسخ به صوت، پیش‌تولید قطعه بعد هنگام پخش؛ در Parallel و Hybrid با دریافت متن تدریجی از میزبان (به‌جز اولین نوبت Native Draft) |
| ورودی/خروجی مستقل | انتخاب میکروفون و دستگاه پخش، gain، آزمون، کاهش نویز و echo cancellation |
| چندزبانه | بررسی زبان خروجی ASR؛ کدهای قابل تنظیم، پیش‌فرض fa,en؛ گفتار فارسی و انگلیسی با تشخیص زبان قطعه |
| صدای قابل شخصی‌سازی | فایل مرجع WAV، transcript، instruction معتبر، seed و پارامترهای OmniVoice |
| نرمال‌سازی | گفتن اعداد به زبان همان قطعه، حذف ایموجی و code fence از خروجی صوتی، بدون تغییر متن اصلی |
| اجرا روی CPU یا NVIDIA GPU | انتخاب مستقل ASR/TTS، حالت Auto، fallback قابل تنظیم |
| مدیریت منابع صوتی | بارگذاری تنبل مدل، حداکثر یک مدل صوتی در موتور، آزادسازی در بیکاری، توقف child process متعلق به افزونه |
| Hybrid GPU | نگه‌داشت مدل اصلی، انتخاب CUDA/CPU مستقل برای ASR و TTS بر اساس VRAM؛ بدون unload خارجی در Hybrid محلی |
| چرخش اختیاری GPU | جابه‌جایی ASR، LLM محلی و TTS روی GPU با API امن Unsloth؛ به‌صورت آزمایشی |
| تشخیص و تست مستقل | پنل diagnostics، آزمون دستگاه، پیش‌نمایش متن صوتی و تست TTS بدون درخواست ایجنت |
| همگام‌سازی مدل و جلسه | آغاز صوت از Composer صفحه خالی بدون انتخاب مجدد پروژه/مدل در Native Draft Fix؛ ارسال نخست از فرم بومی OpenCode، سپس انتقال به Session واقعی |
| حفظ تنظیمات | تنظیمات مستقل JSON، نصب ارتقایی همراه backup، بازگشت فایل‌های نسخه قبلی |

**LiveVoice چه نیست؟** مدل مکالمه جدا، جایگزین OpenCode، ابزار مدیریت عمومی GPU، ابزار تولید تصویر، موتور جستجوی وب، ضبط دائمی مکالمات، افزونه Open WebUI یا سرویس ابری STT/TTS نیست. ASR و TTS جدا از LLM هستند. اگر LLM انتخابی ابری باشد متن دستور به همان ارائه‌دهنده طبق رفتار عادی OpenCode ارسال خواهد شد.

<a id="architecture"></a>
## ۲. معماری و چرخه اجرا

~~~text
میکروفون -> Web Audio + VAD -> WAV موقت 16 kHz
                                 |
                           ASR: Qwen3-ASR
                                 |
                         فیلتر زبان / مرور متن
                                 |
          جلسه فعال + مدل انتخاب‌شده OpenCode -> ایجنت و ابزارهای خودش
                                 |
                          پاسخ متنی دستیار
                                 |
         حذف بخش‌های غیرگفتاری + قطعه‌بندی + تشخیص زبان + اعداد
                                 |
                           TTS: OmniVoice
                                 |
                    صف صوت + پیش‌خوانی -> دستگاه خروجی
~~~

- **Renderer:** رابط OpenCode و کنترل‌های میکروفون، VAD (تشخیص فعالیت گفتار از RMS)، Web Audio، ارسال فرمان به جلسه، رصد متن پاسخ و زمان‌بندی پخش. ضبط نوبتی است، نه استریم پیوسته فریم صوت به LLM.
- **Main / IPC:** ارتباط خصوصی افزونه بین رابط و فرایند backend، اعتبارسنجی تنظیمات، اجرای موتور، مدل‌های صوتی و کنترل منابع؛ افزونه IPC خودش را ارائه می‌دهد و سرویس عمومی audio میزبان را جایگزین نمی‌کند.
- **Audio.cpp:** child process محلی روی loopback و پورت موقت، فایل config موقت، اجرای جدا از OpenCode؛ مدل native GGUF مربوط به هر وظیفه. حداکثر یک مدل صوتی در هر موتور؛ در صورت تغییر ASR به TTS مدل قبلی آزاد می‌شود. در نتیجه ASR و TTS لزوماً با هم در حافظه نیستند.
- **OpenCode:** همان جلسه و provider کاربر؛ درخواست از API میزبان (نه ساخت prompt عامل جدید). پس از پایان ضبط، متن با فیلتر زبان بررسی می‌شود و به ایجنت می‌رود. اگر مدل انتخاب‌شده تغییر کند، همگام‌سازی ضروری است؛ در صورت خطای API، ارسال متوقف می‌شود تا به مدل اشتباه نرود.
- **پاسخ تدریجی:** وقتی streamReply فعال باشد، قطعه مناسب متن آماده و به صف TTS می‌رود. قطعه‌های بعد با پخش قطعه قبلی پیش‌تولید می‌شوند؛ درخواست‌های تولید صوت سریالی‌اند. خروجی هر قطعه WAV کامل است، نه TTS استریم نمونه‌به‌نمونه. اگر TTS کندتر از سرعت پخش باشد باز هم مکث ممکن است. فکر خصوصی مدل، استدلال داخلی و خروجی خام ابزارها قرار نیست به عنوان پاسخ دستیار خوانده شوند.
- **Interrupt:** در حالت headphone با صدای کافی و بازه onset، صوت جاری و صف پخش همان پاسخ قطع می‌شود؛ ایجنت لغو نمی‌شود. به محض امکان، نوبت جدید از گفتار کاربر پردازش می‌شود. در speaker میکروفون حین پاسخ و guard پس از پخش نادیده گرفته می‌شود تا اکو به فرمان تبدیل نشود.
- **Stop:** ضبط/پخش/صف صوتی LiveVoice متوقف می‌شود و موتور متعلق به افزونه آزاد می‌شود. Stop یا Mute به معنی متوقف کردن کار ایجنت یا unload سیستم‌های دیگر نیست.
- **زمان انتظار:** صوت و درخواست ایجنت timeout جداگانه دارند. انتظار ایجنت از ۹۰۰ ثانیه به بالاست؛ پاسخ سنگین همچنان می‌تواند دیر آماده شود.

<a id="requirements"></a>
## ۳. پیش‌نیازها

### ۳.۱ نرم‌افزار و سخت‌افزار

- Linux x86_64 با OpenCode Desktop دارای قرارداد قدیمی GUI. پیش از نصب از سازگاری همان build اطمینان حاصل کنید.
- Python 3 برای اسکریپت نصب/ارتقا؛ Node.js برای تست مستقل و syntax check (اختیاری برای خود installer).
- دسترسی کاربر به میکروفون و دستگاه صوتی، پشتیبانی Web Audio در میزبان؛ برای انتخاب خروجی خاص Chromium AudioContext.setSinkId لازم است و در صورت عدم پشتیبانی، مسیر صوتی پیش‌فرض سیستم استفاده می‌شود.
- موتور اجرایی سازگار audio.cpp، دو مدل native GGUF صوتی و امکان خواندن فایل‌ها. Unsloth Studio اجباری نیست؛ فقط در صورت نیاز به API آزادسازی LLM استفاده می‌شود.
- CPU برای اجرای مدل‌های صوتی قابل استفاده است؛ NVIDIA CUDA backend، درایور سازگار و کتابخانه‌های runtime برای GPU لازم‌اند. شناسایی VRAM افزونه مبتنی بر nvidia-smi است؛ اجرای GPU روی AMD/Intel در این نسخه تأیید نشده است.
- فضای دیسک دست‌کم برای حدود ۴.۱ GB فایل مدل پیش‌فرض، به‌علاوه موتور، cache و فضای موقت. RAM و VRAM دقیق تابع مدل و تنظیمات است. نمونه GPU شش گیگابایتی با جایگزینی مدل‌ها تست شده است؛ این عدد حداقل رسمی نیست.
- شبکه برای دانلود اولیه و در صورت انتخاب LLM آنلاین. بعد از آماده بودن مدل‌ها، پردازش صوت محلی است.

### ۳.۲ موتور آزموده‌شده

نسخه واقعی آزمون: audio.cpp v0.9.8-mr3-acemusic-unsloth.1، git d6b1e19، Linux x86_64 Release gcc 13.4.0، backends: cpu,cuda. مسیر پیش‌فرض:

~~~bash
AUDIO="$HOME/.unsloth/audio.cpp/audiocpp_server"
"$AUDIO" --version
"$AUDIO" --help
ldd "$AUDIO" | grep -E 'not found|cuda|cublas|cufft'
nvidia-smi
~~~

اگر موتور نصب‌شده ندارید، طبق راهنمای upstream audio.cpp یک build سازگار سرور (CPU یا CUDA) تهیه کنید؛ گزینه ساخت CUDA در upstream برابر ENGINE_ENABLE_CUDA=ON است. قابلیت‌های مورد نیاز مدل‌ها و HTTP API را در build خود بررسی کنید. نسخه‌های upstream/باینری‌های دیگر لزوماً با افزونه تست نشده‌اند. مسیر executable را بعداً به افزونه بدهید؛ نیازی به قرار دادن آن در مسیر Unsloth نیست.

اگر باینری CUDA-linked حتی در CPU به خطای libcublas.so.12 / libcudart.so.12 / libcufft.so.11 برسد، runtime درست همان نسخه را نصب یا مسیر پوشه‌های موجود را از طریق Additional library paths معرفی کنید. از symlink کردن کتابخانه نامرتبط یا دانلود کتابخانه مجهول خودداری کنید. مسیرهای متداول NVIDIA/torch/Unsloth نیز به‌صورت اختیاری جستجو می‌شوند. CPU-only build سازگار جایگزین ممکن است؛ نیاز به تست دارد.

### ۳.۳ مدل‌های توصیه‌شده و آزموده‌شده

| وظیفه | فایل در مخزن audio-cpp/audio.cpp-gguf | خانواده | حجم تقریبی دانلود |
|---|---|---|---|
| ASR | Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf | qwen3_asr | 2.47 GB |
| TTS | OmniVoice-GGUF/omnivoice-bf16.gguf | omnivoice | 1.64 GB |

توجه: مدل GGUF مشابه از مخزن دیگر ممکن است معماری/metadata متفاوتی داشته باشد. تنها پسوند GGUF کافی نیست. در آزمایش، فایل‌های native audio.cpp جایگزین دو فایل GGUF غیرهمسان شدند و هر دو CPU/CUDA کار کردند. قبل از حذف دانلود قبلی، سازگاری فایل جدید را بررسی کنید. محدودیت‌های مجوز مدل‌ها در بخش ۱۱ آمده است.

دانلود مستقل (بدون نیاز به محیط Python Unsloth):

~~~bash
python3 -m venv "$HOME/.local/share/livevoice-download"
"$HOME/.local/share/livevoice-download/bin/python" -m pip install huggingface_hub
"$HOME/.local/share/livevoice-download/bin/python" - <<'PY'
from pathlib import Path
from huggingface_hub import hf_hub_download

target = Path.home() / "LocalAI" / "voice-models"
for filename in [
    "Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf",
    "OmniVoice-GGUF/omnivoice-bf16.gguf",
]:
    print(hf_hub_download(
        repo_id="audio-cpp/audio.cpp-gguf",
        filename=filename, local_dir=target
    ))
PY
~~~

پوشه فوق فقط نمونه است و با پیش‌فرض کد هماهنگ؛ هر مسیر مطلق دیگری قابل استفاده است. فایل‌ها به توکن HF اجباری برای مخزن عمومی نیاز ندارند، اما محدودیت نرخ دانلود ممکن است برقرار باشد. در صورت درخواست مجوز مدل، شرایط آن را رعایت کنید. افزونه خودش مدل دانلود نمی‌کند، موتور نصب نمی‌کند و در نبود مدل، به صورت خودکار سراغ مدل ابری نمی‌رود.

<a id="install"></a>
## ۴. نصب، ارتقا، بازگشت

### ۴.۱ محتویات آرشیو پایه LiveVoice-0.4.4.zip

اصلاحیه Native Draft یک hotfix جداگانه با محدودیت تطابق سورس است؛ برای رفتار نهایی صفحه خالی بخش ۱۳ را مطالعه کنید.

| فایل | نقش |
|---|---|
| gui-experimental.cjs | پیاده‌سازی افزونه (CommonJS) شامل GUI، موتور، IPC و منطق صوت |
| package.json | نام، نسخه و export مسیر GUI |
| README-fa.md | توضیح مختصر و تغییرات |
| upgrade.py | نصب فایل‌ها، ارتقا و rollback |
| test.cjs | تست‌های واحد/Mock |

مدل‌ها، باینری موتور، صدای مرجع و API token در آرشیو نیستند. فایل LICENSE نیز در آرشیو فعلی موجود نیست؛ پیش از انتشار عمومی، مالک افزونه باید مجوز توزیع کد را مشخص کند.

### ۴.۲ نصب تازه

۱. OpenCode Desktop را ببندید و آرشیو را استخراج کنید. در همان پوشه Terminal باز کنید.

~~~bash
python3 upgrade.py --fresh --target "$HOME/.local/share/opencode-plugins/LiveVoice"
~~~

۲. مقصد باید جدید یا خالی باشد. اسکریپت چهار فایل موردنیاز افزونه را کپی می‌کند؛ نصب وابستگی‌های سیستم یا ثبت افزونه در OpenCode را انجام نمی‌دهد.

۳. مسیر پوشه نصب‌شده را در مکانیزم ثبت افزونه محلی میزبان سازگار معرفی کنید. در صورت استفاده از CLI، ابتدا راهنمای نسخه نصب‌شده را بخوانید:

~~~bash
opencode --version
opencode plugin add --help
~~~

اگر فایل CLI داخل پوشه نصب Desktop است، همان executable را به جای opencode فراخوانی کنید. فقط اگر help آن build صریحاً نصب package/directory محلی را پشتیبانی می‌کند، دستور مناسب همان build را استفاده کنید. نحو ثبت محلی یکسان برای همه نسخه‌ها تأیید نشده و اسکریپت عمداً به تنظیمات OpenCode دست نمی‌زند. نصب دستی کامل روی دستگاه مستقل جدید هنوز نیازمند تست است؛ اگر میزبان فقط plugin.toml می‌پذیرد، این بسته بدون پورت سازگار نیست.

۴. OpenCode را باز کنید. وجود Settings → LiveVoice یا آیکون چرخ‌دنده LiveVoice را بررسی کنید. اگر هیچ‌کدام نیست، ثبت افزونه، خطاهای load و قرارداد میزبان را بررسی کنید؛ ارسال عبارت «LiveVoice: Check session API» به ایجنت جایگزین ثبت نیست.

۵. در Settings → LiveVoice، Audio.cpp executable، ASR GGUF path، TTS GGUF path و خانواده‌ها را وارد کنید. ابتدا CPU را برای smoke test انتخاب کنید. تنظیمات را ذخیره کنید و Engine diagnostics و Device and engine tests را اجرا کنید. پس از تأیید، پروفایل دلخواه را فعال کنید.

### ۴.۳ ارتقای نسخه موجود

اگر افزونه از قبل ثبت شده است و مسیر نصب آن را می‌دانید، پس از بستن میزبان:

~~~bash
python3 upgrade.py --target "/PATH/TO/EXISTING/LIVEVOICE"
~~~

اسکریپت نام package را بررسی می‌کند؛ backup-before-0.4.4-* شامل فایل‌های موجود و یک نسخه پشتیبان از settings.json می‌سازد. تنظیمات را بازنویسی نمی‌کند؛ کلید جدید در زمان خواندن با پیش‌فرض ادغام می‌شود. OpenCode را دوباره راه‌اندازی کنید. ثبت دوباره لازم نیست اگر مسیر قبلی حفظ شده باشد.

### ۴.۴ بازگشت

~~~bash
python3 upgrade.py --rollback --target "/PATH/TO/EXISTING/LIVEVOICE"
~~~

آخرین backup فایل‌های افزونه را برمی‌گرداند؛ تنظیمات را دست نمی‌زند. اگر بازگرداندن settings نیز لازم است، پس از توقف افزونه و تهیه نسخه پشتیبان جداگانه از تنظیمات فعلی، به شکل آگاهانه از backup خصوصی استفاده کنید. حذف افزونه: از مدیر افزونه همان میزبان unregister/remove کنید؛ سپس در صورت نیاز فایل‌های خود افزونه را پاک کنید. مدل‌ها و تنظیمات را فقط اگر خواستید حذف کنید. اسکریپت، حذف OpenCode یا Unsloth را انجام نمی‌دهد.

### ۴.۵ محل تنظیم و نگهداری

پیش‌فرض Linux: HOME/.config/opencode-livevoice/settings.json؛ اگر XDG_CONFIG_HOME تعیین شده باشد زیر آن مسیر قرار می‌گیرد. مدیریت اصلی از GUI بهتر است. تنظیمات خصوصی هستند؛ قبل از ویرایش دستی LiveVoice را متوقف و نسخه پشتیبان تهیه کنید. مسیرها مطلق و JSON options باید object معتبر باشند. از Save settings برای اعمال تغییرات استفاده کنید؛ Reload مقدار ذخیره‌شده را برمی‌گرداند و Restore defaults پس از تأیید، تمام تنظیمات را به پیش‌فرض می‌برد (از جمله صدای مرجع، دستگاه‌ها و مسیرها). تغییرات برای شروع جلسه بعد اعمال می‌شوند.

<a id="usage"></a>
## ۵. کار با افزونه

### اولین گفتگو
- در OpenCode پروژه/جلسه و مدل دلخواه را انتخاب کنید. از Live voice روی Composer یا نوار عنوان استفاده کنید. در نسخه Native Draft Fix، از صفحه خالی با انتخاب فعلی مدل، پروژه و Agent شروع کنید؛ نیازی به پیام صوری، انتخاب مجدد پروژه یا تأیید مدل نیست. نسخه پایه قدیمی رفتار متفاوتی داشت (بخش ۱۳).
- برای شروع پیشنهاد می‌شود Send automatically خاموش باشد. یک فرمان ساده بگویید؛ سکوت کنید؛ متن در پنجره مرور ظاهر می‌شود. بعد از اطمینان ارسال را تأیید کنید. با autoSend روشن، متن مجاز به شکل خودکار ارسال می‌شود.
- Speak replies روشن باشد تا پاسخ شنیده شود. روی Speaker یا Headphones متناسب با دستگاه واقعی کلیک کنید. آیکون هدفون فقط رفتار اکو را عوض می‌کند؛ انتخاب سخت‌افزار از تنظیمات Audio devices انجام می‌شود.
- در وضعیت listening حرف بزنید؛ سپس ASR، انتظار ایجنت و speaking انجام می‌شوند. نوبت بعد آغاز می‌شود. در حالت headphone و bargeIn فعال، حین پخش صحبت کنید؛ صدای پاسخ قطع می‌شود ولی عملیات ایجنت لغو نمی‌شود.
- برای بی‌صدا کردن پاسخ جاری Mute reply و برای پایان کل گفتگوی صوتی Start / stop را استفاده کنید. اگر ایجنت عملیات ناخواسته انجام می‌دهد، از کنترل Stop/Cancel خود OpenCode استفاده کنید.

### کنترل‌های رابط و Command Palette

| کنترل | اثر |
|---|---|
| Live voice | آغاز/توقف گفتگوی جلسه فعال |
| Speaker / Headphone | جابه‌جایی محافظ اکو/حالت interruption |
| Live voice settings (چرخ‌دنده) | باز کردن Settings LiveVoice یا منوی دستگاه در میزبان فاقد SettingsPage |
| Mute reply | توقف فقط صوت پاسخ جاری |
| Titlebar Live voice | ورود به گفتگوی صوتی حتی قبل از پیام نخست در میزبان سازگار |

در Command Palette خود OpenCode (نه کادر متنی ایجنت) عبارت LiveVoice را جستجو کنید:

| دستور | عمل |
|---|---|
| LiveVoice: Start / stop | شروع/پایان |
| LiveVoice: Select CPU / GPU / Auto | سیاست پیش‌فرض backend |
| LiveVoice: ASR model path | مسیر مطلق مدل ASR |
| LiveVoice: TTS model path | مسیر مطلق مدل TTS |
| LiveVoice: Sending mode | review در برابر ارسال خودکار |
| LiveVoice: Interrupt playback | اجازه قطع صدا در هدفون |
| LiveVoice: Speaker / headphones | نوع محافظ اکو |
| LiveVoice: Skip spoken reply | توقف صوت جاری |
| LiveVoice: Check session API | نمایش مدل، provider و قابلیت prompt/switchModel/wait و ساختار پیام‌ها؛ بدون ارسال درخواست ایجنت |

### ابزارهای Device and engine tests

- Refresh audio devices: اجازه میکروفون می‌گیرد، ورودی/خروجی‌ها را فهرست می‌کند و probe را می‌بندد؛ سپس انتخاب و Save.
- Test saved microphone: میکروفون ذخیره‌شده را آزمایش می‌کند؛ سطح سیگنال را بررسی کنید.
- Test saved output: صدای کوتاه ۴۴۰ هرتز پخش می‌کند.
- Preview spoken text (no audio): زبان و متن نرمال‌شده قطعه‌هایی که به TTS می‌روند، بدون بارگذاری مدل یا درخواست ایجنت.
- Test saved voice / numbers: متن نمونه را با موتور واقعی و تنظیمات ذخیره‌شده تولید و پخش می‌کند، بدون درخواست ایجنت یا unload خارجی؛ باید LiveVoice متوقف باشد. تنظیمات قبل از Save در این تست لحاظ نمی‌شوند.
- Engine diagnostics: نسخه موتور، فایل‌ها، GPU/RAM آزاد، مرحله، provider، backend، releaseStatus و زمان‌ها؛ بدون درخواست ایجنت.

<a id="settings"></a>
## ۶. مرجع کامل تنظیمات

گزینه‌های 0.4.3 و تغییرات 0.4.4 در جدول‌های زیر هستند. ستون UI نام انگلیسی دقیق روی پنل است؛ JSON نام کلید در فایل settings است. اعداد ستون پیش‌فرض از سورس است، نه تنظیمات شخصی هیچ کاربری. مقدار empty یعنی رشته خالی، {} یعنی JSON object خالی. مقادیر true/false به‌صورت checkbox نمایش داده می‌شوند.

### Conversation

| UI | JSON | پیش‌فرض | دامنه / گزینه‌ها | عملکرد |
|---|---|---|---|---|
| Send automatically | `autoSend` | `true` | true / false | روشن: ارسال خودکار متن مجاز. خاموش: مرور و تأیید هر فرمان؛ زبان مشکوک حتی در حالت روشن ممکن است review شود. |
| Speak replies | `readReply` | `true` | true / false | اگر خاموش باشد فقط فرمان صوتی به ایجنت می‌رسد؛ پاسخ متن باقی می‌ماند. |
| Speak as text arrives | `streamReply` | `true` | true / false | خواندن قطعات آماده حین تولید متن؛ خاموش: انتظار پاسخ نهایی. در Sequential و اولین Native Draft پاسخ کامل انتظار می‌رود؛ در Hybrid قابل استفاده است. |
| Skip fenced code | `skipCode` | `true` | true / false | عدم خواندن code fence؛ متن و کد در گفتگو حذف نمی‌شوند. |
| Playback mode | `echoMode` | `speaker` | speaker / headphones | speaker: محافظ اکو و نادیده گرفتن میکروفون حین پاسخ؛ headphones: مناسب هدفون و interruption. |
| Allow headphone interruption | `bargeIn` | `true` | true / false | در هدفون امکان قطع صوت با صحبت کاربر، نه لغو ایجنت. |

### Audio devices

| UI | JSON | پیش‌فرض | دامنه / گزینه‌ها | عملکرد |
|---|---|---|---|---|
| Microphone | `micDevice` | `default` | متن / فهرست / مسیر مطابق توضیح | ID دستگاه ورودی؛ default یعنی مسیر OS. Refresh و Save برای انتخاب. |
| Output device | `outputDevice` | `default` | متن / فهرست / مسیر مطابق توضیح | ID خروجی از setSinkId؛ اگر پشتیبانی نشود مسیر پیش‌فرض سیستم. |
| Echo cancellation | `echoCancellation` | `true` | true / false | حذف اکو توسط Web Audio/میزبان تا حد پشتیبانی دستگاه. |
| Noise suppression | `noiseSuppression` | `true` | true / false | کاهش نویز میکروفون؛ ممکن است روی گفتار ضعیف اثر بگذارد. |
| Automatic gain control | `autoGainControl` | `auto` | auto / on / off | auto در هدفون روشن و اسپیکر خاموش؛ on/off اجباری. |
| Playback volume | `volume` | `1` | 0 تا 2؛ گام 0.05 | gain پخش، 1 عادی، 0 بی‌صدا، بالاتر احتمال distortion. |

### Speech recognition (ASR)

| UI | JSON | پیش‌فرض | دامنه / گزینه‌ها | عملکرد |
|---|---|---|---|---|
| ASR GGUF path | `asr` | `$HOME/LocalAI/voice-models/Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf` | متن / فهرست / مسیر مطابق توضیح | مسیر مطلق فایل native GGUF شناخت گفتار؛ تغییر از جلسه بعد. |
| Model family | `asrFamily` | `qwen3_asr` | متن / فهرست / مسیر مطابق توضیح | خانواده سازگار موتور؛ مدل تست‌شده qwen3_asr. نام اشتباه موجب خطای load. |
| Maximum tokens | `asrMaxTokens` | `512` | 1 تا 4096؛ گام 1 | حداکثر توکن ASR Qwen؛ افزایش ممکن است زمان/حافظه بیشتر مصرف کند. |
| Recognition context | `asrPrompt` | `empty` | متن / فهرست / مسیر مطابق توضیح | متن راهنمای شناخت واژگان، در صورت پشتیبانی مدل؛ فرمان LLM نیست. |
| Extra ASR options (JSON) | `asrOptions` | `{}` | متن / فهرست / مسیر مطابق توضیح | JSON object گزینه‌های اختصاصی خانواده؛ فیلدهای استاندارد مستقل اولویت دارند. |

### Languages

| UI | JSON | پیش‌فرض | دامنه / گزینه‌ها | عملکرد |
|---|---|---|---|---|
| Allowed language codes | `allowedLanguages` | `fa,en` | متن / فهرست / مسیر مطابق توضیح | فهرست کدها با کاما؛ خالی = فیلتر خاموش. روش مبتنی بر metadata و script تقریبی است. |
| Preferred retry language | `preferredLanguage` | `fa` | متن / فهرست / مسیر مطابق توضیح | زبان retry و fallback؛ برای اعداد بدون متن نیز استفاده می‌شود. |
| Force recognition language | `asrLanguage` | `auto` | متن / فهرست / مسیر مطابق توضیح | auto یا یک کد زبان (مانند fa/en). اجباری برای تک‌زبانه؛ auto برای دوزبانه. |
| Retry rejected recognition | `retryLanguage` | `true` | true / false | اگر زبان غیرمجاز تشخیص داده شد، یک بار با زبان ترجیحی دوباره تشخیص بده؛ سپس review در صورت نیاز. |
| Require detected language | `strictLanguage` | `false` | true / false | اگر metadata زبان وجود نداشته باشد هم review؛ ممکن است تأیید بیشتری لازم شود. |

### Speech synthesis (TTS)

| UI | JSON | پیش‌فرض | دامنه / گزینه‌ها | عملکرد |
|---|---|---|---|---|
| TTS GGUF path | `tts` | `$HOME/LocalAI/voice-models/OmniVoice-GGUF/omnivoice-bf16.gguf` | متن / فهرست / مسیر مطابق توضیح | مسیر مطلق مدل native GGUF تولید گفتار. |
| Model family | `ttsFamily` | `omnivoice` | متن / فهرست / مسیر مطابق توضیح | خانواده TTS؛ omnivoice آزموده؛ گزینه‌های مدل‌خاص فقط در خانواده پشتیبان. |
| Language hint | `ttsLanguage` | `auto` | متن / فهرست / مسیر مطابق توضیح | auto تشخیص زبان قطعه fa/en و ارسال hint؛ یا کد زبان اجباری. fa برای تمام متن فارسی، en برای انگلیسی. |
| Normalize Persian and English numbers | `ttsNormalizeNumbers` | `true` | true / false | تبدیل ارقام به کلمات فارسی یا انگلیسی متناظر؛ اگر خاموش، اعداد خام. |
| Skip emojis in voice | `ttsSkipEmoji` | `true` | true / false | حذف ایموجی، پرچم، keycap و نشانه‌های تصویری از صوت؛ متن گفتگو بدون تغییر. |
| Reference WAV path | `ttsVoiceRef` | `empty` | متن / فهرست / مسیر مطابق توضیح | مسیر مطلق WAV مرجع محلی اختیاری؛ صدای مورد استفاده با رضایت صاحب صدا. |
| Reference transcript | `ttsReferenceText` | `empty` | متن / فهرست / مسیر مطابق توضیح | رونوشت دقیق همان WAV مرجع؛ نه دستور جدید یا متن دلخواه. |
| Voice instruction (Persian / other) | `ttsInstruct` | `empty` | متن / فهرست / مسیر مطابق توضیح | دستور معتبر سبک برای فارسی/غیرانگلیسی؛ آیتم‌های مجاز به نسخه موتور وابسته‌اند. |
| English voice instruction | `ttsEnglishInstruct` | `empty` | متن / فهرست / مسیر مطابق توضیح | دستور معتبر مخصوص انگلیسی؛ در حالت عادی خالی بماند. دستور آزاد می‌تواند HTTP 500 بدهد. |
| Speed | `ttsSpeed` | `1` | 0.5 تا 2؛ گام 0.05 | سرعت ادای صوت؛ تغییر زیاد می‌تواند کیفیت را کم کند. |
| Inference steps | `ttsSteps` | `32` | 1 تا 100؛ گام 1 | تعداد مراحل inference؛ کمتر ممکن است سریع‌تر با افت کیفیت باشد. |
| Guidance scale | `ttsGuidance` | `2` | 0 تا 10؛ گام 0.1 | guidance_scale مدل؛ شدت راهنمایی؛ بر کیفیت و ثبات اثر دارد. |
| Generation seed | `ttsSeed` | `-1` | -1 تا 4294967295؛ گام 1 | -1 تصادفی؛ 0 تا سقف seed ثابت برای تکرارپذیری نسبی، نه صدای تضمین‌شده یکسان. |
| Denoise reference | `ttsDenoise` | `true` | true / false | پاکسازی نویز مرجع در مدل پشتیبان. |
| Postprocess output | `ttsPostprocess` | `true` | true / false | پردازش پس از تولید برای کیفیت خروجی در مدل پشتیبان. |
| Extra TTS options (JSON) | `ttsOptions` | `{}` | متن / فهرست / مسیر مطابق توضیح | JSON object گزینه‌های اختصاصی TTS؛ فیلدهای استاندارد اولویت دارند. |

### Audio engine & resources

| UI | JSON | پیش‌فرض | دامنه / گزینه‌ها | عملکرد |
|---|---|---|---|---|
| Audio.cpp executable | `engine` | `$HOME/.unsloth/audio.cpp/audiocpp_server` | متن / فهرست / مسیر مطابق توضیح | مسیر مطلق executable سرور audio.cpp سازگار. |
| Additional library paths | `libraryPaths` | `empty` | متن / فهرست / مسیر مطابق توضیح | پوشه‌های اضافه runtime به صورت colon-separated یا newline؛ شناسایی اختیاری کتابخانه‌ها. |
| Default voice backend | `backend` | `auto` | auto / cpu / cuda | auto: سیاست براساس provider و VRAM؛ cpu: اجرای صوت CPU؛ cuda: GPU در صورت امکان. |
| Local voice GPU strategy | `localVoiceMode` | `parallel` | parallel / sequential / hybrid | parallel: سیاست قبلی؛ sequential: گردش GPU؛ hybrid: LLM بدون unload و انتخاب مستقل CPU/CUDA صوت، فقط برای provider محلی تنظیم‌شده. |
| Sequential / Hybrid local provider IDs | `sequentialProviders` | `localai` | متن / فهرست / مسیر مطابق توضیح | ID دقیق providerهای محلی با کاما؛ provider عضو remoteProviders وارد Sequential/Hybrid محلی نمی‌شود. |
| Other providers' voice backend | `localBackend` | `cpu` | auto / cpu / cuda | سیاست صوت برای provider خارج از remoteProviders در Auto/Parallel؛ Sequential و Hybrid محلی سیاست مستقل دارند. |
| ASR backend override | `asrBackend` | `inherit` | inherit / auto / cpu / cuda | سیاست مستقل ASR؛ inherit یعنی سیاست عمومی؛ Sequential اجبار CUDA و Hybrid تصمیم مستقل بر اساس بودجه GPU. |
| TTS backend override | `ttsBackend` | `inherit` | inherit / auto / cpu / cuda | سیاست مستقل TTS؛ inherit یعنی سیاست عمومی؛ Sequential اجبار CUDA و Hybrid تصمیم مستقل بر اساس بودجه GPU. |
| Remote provider IDs | `remoteProviders` | `opencode, opencode-free, openai, anthropic, google, openrouter, groq, mistral, deepseek, cerebras, github-copilot, xai, zai, minimax, togetherai, fireworks-ai, amazon-bedrock, azure` | متن / فهرست / مسیر مطابق توضیح | فهرست دقیق ID ارائه‌دهندگان آنلاین برای تعیین سیاست Auto؛ قابل ویرایش (کاما در UI، array در JSON). |
| CPU fallback | `cpuFallback` | `true` | true / false | در CUDA کمبود حافظه یا خطای موتور ممکن است CPU جایگزین شود؛ Sequential موقتاً false؛ در Hybrid fallback مستقل برای هر عمل. |
| CPU threads | `threads` | `6` | 1 تا 128؛ گام 1 | تعداد thread CPU موتور صوتی، نه تنظیم LLM. |
| CUDA GPU index | `gpuDevice` | `0` | 0 تا 31؛ گام 1 | شماره GPU NVIDIA مطابق nvidia-smi و CUDA ordering. |
| Minimum GPU free before start (MiB) | `gpuFreeMiB` | `4500` | 0 تا 262144؛ گام 1 | حداقل VRAM آزاد پیش از انتخاب/راه‌اندازی GPU در Parallel/Sequential؛ Hybrid بودجه جدا بر اساس اندازه مدل دارد. |
| Audio.cpp free memory reserve (MiB) | `gpuReserveMiB` | `512` | 0 تا 32768؛ گام 1 | فضای حافظه رزرو در audio.cpp برای CUDA؛ از کاهش بی‌دلیل بپرهیزید. |
| Unload idle audio model (seconds) | `idleSeconds` | `120` | 0 تا 3600؛ گام 1 | ثانیه تا unload مدل صوتی بیکار؛ 0 غیرفعال. |
| Stop idle audio process (seconds) | `engineIdleSeconds` | `180` | 0 تا 3600؛ گام 1 | ثانیه تا توقف child process موتور بیکار؛ 0 غیرفعال. |
| Audio request timeout (seconds) | `timeoutSeconds` | `180` | 15 تا 600؛ گام 1 | مهلت هر درخواست موتور صوت، جدا از انتظار ایجنت. |
| Agent response timeout (seconds) | `agentWaitSeconds` | `900` | 900 تا 7200؛ گام 1 | انتظار پاسخ ایجنت؛ 900 یعنی 15 دقیقه حداقل، برای کار سنگین قابل افزایش. |
| Release idle local LLM before cloud voice | `releaseMode` | `off` | off / unsloth | off: بدون مدیریت LLM؛ unsloth: آزادسازی امن مدل بیکار برای صوت آنلاین و گردش محلی. |
| Unsloth base URL | `releaseUrl` | `http://127.0.0.1:8888` | متن / فهرست / مسیر مطابق توضیح | base URL محلی API Unsloth؛ فقط loopback. |
| Unsloth credential file | `releaseTokenFile` | `empty` | متن / فهرست / مسیر مطابق توضیح | مسیر مطلق فایل توکن خصوصی یا JSON دارای unsloth_api_key (با URL سازگار)؛ در diagnostics توکن چاپ نمی‌شود. |
| Model IDs allowed to unload | `releaseModelAllowlist` | `empty` | متن / فهرست / مسیر مطابق توضیح | فهرست ID دقیق مجاز unload؛ خالی در آنلاین می‌تواند هر مدل بیکار شناسایی‌شده را مجاز کند، در sequential فقط ID انتخابی. بهتر است صریح پر شود. |
| GPU release wait (seconds) | `releaseWaitSeconds` | `90` | 15 تا 180؛ گام 1 | زمان انتظار idle و تأیید unload/VRAM؛ بدون force kill. |

### Voice activity & playback

| UI | JSON | پیش‌فرض | دامنه / گزینه‌ها | عملکرد |
|---|---|---|---|---|
| Speaker speech threshold | `vadThreshold` | `0.018` | 0.001 تا 0.2؛ گام 0.001 | RMS در speaker؛ مقدار کمتر حساسیت بیشتر و احتمال نویز بالاتر. |
| Headphone speech threshold | `headsetThreshold` | `0.009` | 0.001 تا 0.2؛ گام 0.001 | RMS در headphone؛ آستانه کمتر برای شروع صحبت و interruption. |
| Speech onset (ms) | `onsetMs` | `160` | 60 تا 500؛ گام 10 | مدت گفتار پیوسته لازم تا آغاز تشخیص. |
| Pre-roll (ms) | `preRollMs` | `300` | 100 تا 1000؛ گام 10 | صدای پیش از onset برای جلوگیری از حذف ابتدای جمله. |
| End-of-speech silence (ms) | `silenceMs` | `750` | 250 تا 3000؛ گام 10 | سکوت پایان نوبت؛ افزایش برای گفتار با مکث طولانی، کاهش برای پاسخ سریع‌تر. |
| Minimum speech (ms) | `minSpeechMs` | `260` | 60 تا 1000؛ گام 10 | صدای کوتاه‌تر از این در speaker رد می‌شود. |
| Minimum headphone speech (ms) | `minHeadsetMs` | `200` | 60 تا 1000؛ گام 10 | صدای کوتاه‌تر از این در headphone رد می‌شود. |
| Maximum utterance (ms) | `maxRecordMs` | `29000` | 1000 تا 30000؛ گام 100 | حداکثر مدت یک نوبت؛ جمله طولانی‌تر را به چند فرمان تقسیم کنید. |
| Post-reply echo guard (ms) | `echoGuardMs` | `550` | 0 تا 2000؛ گام 10 | مکث محافظ پس از آخرین صوت تا اکو دوباره فرمان تشخیص داده نشود. |
| Audio prefetch (seconds) | `prefetchSec` | `12` | 1 تا 30؛ گام 1 | سقف پیش‌خوانی بر اساس زمان پخش؛ بیشتر ممکن است صف/حافظه بیشتر شود. |
| Max speech chunk (characters) | `chunkChars` | `240` | 80 تا 400؛ گام 10 | حداکثر طول قطعه TTS؛ کمتر ممکن است صوت اول سریع‌تر و تعداد قطعات بیشتر شود. |

**پوشش مرجع:** 72 کلید تنظیمات در 7 گروه؛ هیچ کلید پیش‌فرضی جا نیفتاده است.

<a id="profiles"></a>
## ۷. انتخاب پروفایل پردازش و مدیریت GPU

### ۷.۱ سه پروفایل پایه پیشنهادی

پروفایل چهارم Hybrid در بخش ۷.۴ اضافه شده است.

| گزینه | A: CPU فقط (تست یا بدون GPU) | B: موازی / Auto | C: چرخشی GPU برای LLM محلی |
|---|---|---|---|
| Default voice backend | CPU | Automatic | Automatic |
| Local voice GPU strategy | Parallel | Parallel | Sequential GPU only (experimental) |
| Other providers' voice backend | CPU | CPU | CPU (در sequential نادیده گرفته می‌شود) |
| ASR / TTS backend override | Inherit | Inherit | Inherit (در sequential هر دو CUDA) |
| CPU fallback | On | On | On در تنظیم ذخیره‌شده؛ برای نوبت چرخشی موقتاً Off |
| Release idle local LLM before cloud voice | off | off یا unsloth اختیاری | unsloth |
| Speak as text arrives | On در صورت تمایل | On | با نوبت محلی موقتاً Off |
| CPU threads | براساس CPU، آغاز 6 | آغاز 6 | برای providerهای دیگر، آغاز 6 |
| Minimum GPU free before start | بی‌اثر در CPU | آغاز 4500 MiB در کارت 6GB آزموده‌شده | آغاز 4500 MiB در کارت 6GB آزموده‌شده |
| Audio.cpp free memory reserve | بی‌اثر در CPU | 512 MiB پیش‌فرض | 512 MiB پیش‌فرض |

**A — پردازش صوت روی CPU:** مدل گفتار و LLM روی منابع مستقل‌تر اجرا می‌شوند. مناسب اولین تست، GPU اشغال، یا سیستم بدون CUDA. ضعف: latency صوتی زیاد و فشار به CPU. اگر خود LLM هم روی CPU باشد، رقابت پردازشی بیشتر می‌شود.

**B — موازی / Auto:** اگر ID ارائه‌دهنده در remoteProviders باشد و حافظه کافی باشد، GPU برای گفتار انتخاب می‌شود. در صورت انتخاب ارائه‌دهنده خارج آن فهرست، localBackend تعیین‌کننده است؛ پیش‌فرض CPU. override مستقل ASR و TTS بر این سیاست تقدم دارد. به عنوان نمونه ASR=CUDA و TTS=CPU قابل انتخاب است؛ موتور هنگام تغییر سخت‌افزار باید بازراه‌اندازی شود و ممکن است زمان بیشتری بگیرد.
- Auto حتی با خاموش کردن CPU fallback ممکن است هنگام VRAM کم CPU را انتخاب کند؛ برای اجبار GPU در حالت موازی CUDA صریح و CPU fallback خاموش لازم است. اگر VRAM کم/نامعلوم باشد، در حالت اجبار خطا می‌دهد.
- CPU fallback اجازه می‌دهد هنگام خطای آغاز موتور CUDA یا برخی خطاهای inference روی CPU تلاش مجدد شود. خطای درخواست 4xx لزوماً با fallback قابل حل نیست. fallback یک جلسه می‌تواند تا پایان آن روی CPU باقی بماند.
- اگر releaseMode=off باشد افزونه هیچ مدل LLM را unload نمی‌کند. اگر unsloth فعال شده و برای provider آنلاین VRAM کافی نباشد، تلاش امن برای آزادسازی مدل بیکار انجام می‌شود؛ بعد GPU یا CPU مطابق سیاست انتخاب می‌شود.
- Auto از روی نام مدل یا URL به شکل قطعی تشخیص نمی‌دهد که provider محلی است؛ حتماً ID واقعی providerها را تنظیم کنید.

**C — چرخش GPU:** مناسب وقتی یک کارت محدود نمی‌تواند هم LLM محلی و هم مدل صوتی را نگه دارد. افزونه LLM را خودش load نمی‌کند؛ backend ارائه‌دهنده OpenCode باید در آغاز درخواست مدل خود را load کند. در این حالت برای صدای سریع با GPU، شروع خواندن پاسخ تا پایان تولید متن LLM عقب می‌افتد.

~~~text
شروع / نوبت صوتی
  -> بررسی وضعیت GPU و Unsloth
  -> unload مدل محلی بیکار مجاز
  -> ASR روی CUDA: صوت به متن
  -> آزادکردن مدل صوتی + توقف موتور قبل از ارسال به LLM
  -> OpenCode فرمان را به provider محلی می‌فرستد
  -> provider مدل اصلی را بارگذاری می‌کند و پاسخ تولید می‌کند
  -> انتظار پایان کار + بررسی نبود generation فعال
  -> unload امن LLM مجاز + تأیید VRAM آزاد
  -> TTS روی CUDA: تولید و پخش قطعات با پیش‌خوانی
  -> نوبت بعد
~~~

مزیت: ASR/TTS سریع‌تر روی GPU، حافظه رقابتی کمتر. هزینه: بارگذاری/خارج کردن مدل‌ها، نبود خواندن همزمان با تولید متن LLM، وابستگی به API و مدت load مدل اصلی. ممکن است روی سخت‌افزار و مدل دیگر موازی سریع‌تر باشد؛ انتخاب را بر اساس زمان واقعی اولین صوت و کل نوبت انجام دهید.

### ۷.۲ پیش‌نیاز دقیق چرخش و آزادسازی اختیاری

این قابلیت فقط برای API Unsloth سازگار پیاده شده است، نه API عمومی همهٔ LLM serverها. Default voice backend Auto و overrideها Inherit را برای شروع حفظ کنید.

1. LiveVoice را متوقف کنید. مدل محلی را در OpenCode انتخاب کنید. از Command Palette → LiveVoice: Check session API شناسه واقعی provider و model را بردارید. برای نمونه اگر شناسه provider شما localai است آن را در Sequential local provider IDs وارد کنید؛ در غیر این صورت مقدار واقعی خودتان را جایگزین کنید. نباید همان ID در Remote provider IDs باشد.
2. Local voice GPU strategy = Sequential GPU only (experimental).
3. Release idle local LLM before cloud voice = unsloth. نام UI اشاره به cloud دارد ولی برای sequential محلی هم استفاده می‌شود.
4. Unsloth base URL = آدرس محلی سرویس واقعی، مثلاً http://127.0.0.1:8888. فقط localhost، 127.0.0.1 یا ::1 با HTTP(S) و بدون path/credential در URL مجاز است.
5. Unsloth credential file = مسیر مطلق فایل توکن محلی خصوصی (متن ساده) یا JSON دارای unsloth_api_key و در صورت وجود unsloth_url مطابق URL. همچنین متغیر محیط LIVEVOICE_UNSLOTH_TOKEN به شکل اختیاری قابل استفاده است؛ فایل مشخص‌شده اولویت دارد. در صورت API بدون احراز هویت، توکن ممکن است خالی باشد ولی دسترسی محلی و قرارداد امن لازم است. کلید را در چت یا issue عمومی قرار ندهید. فایل با دسترسی محدود 0600 نگه دارید.
6. **Model IDs allowed to unload** = شناسه دقیق مدل یا مدل‌های LLM که مالک اجازه خروج آنها را داده است؛ با کاما جدا کنید. این مقدار ID مدل بارگذاری‌شده در Unsloth است، نه نام provider یا مسیر فایل GGUF. خالی بودن در sequential فقط مدل انتخاب‌شده را مجاز می‌کند (اگر ID مشخص باشد)، اما در حالت آنلاین می‌تواند هر مدل بیکار همین Unsloth را مجاز کند. پیش از استفاده عمومی بهتر است فهرست صریح، کوتاه و محدود باشد.
7. GPU release wait = 90 ثانیه برای شروع، Minimum GPU free before start = 4500 MiB در نمونه کارت آزموده‌شده، reserve = 512. Save settings و شروع دوباره.
8. ابتدا فقط یک جلسه و بدون برنامه دیگر سنگین GPU تست کنید. اگر LLM هنوز مشغول است، برنامه دیگر VRAM گرفته یا allowlist اشتباه است، نوبت چرخشی ممکن است آغاز نشود. برای ادامه کار به Parallel برگردید؛ force cancel یا kill سرویس دیگری راه‌حل افزونه نیست.

رفتار ایمنی: افزونه OpenAPI محلی را برای مسیرها و فیلد force_cancel_active بررسی می‌کند. با GET /api/inference/active-generations و GET /api/inference/loaded-models وضعیت را می‌سنجد؛ فقط با POST /v1/unload و model_path مجاز و force_cancel_active=false درخواست unload می‌فرستد. پاسخ نامعتبر، API غیرسازگار، generation فعال یا VRAM ناکافی منجر به رد یا توقف آزادسازی می‌شود. در sequential منتظر idle می‌ماند؛ هیچ kill روی پردازش خارجی انجام نمی‌دهد. این تضمین ایمنی به رفتار صحیح API backend وابسته است؛ قفل GPU سراسری برای سایر اپ‌ها وجود ندارد.

### ۷.۳ جابه‌جایی از مدل محلی به مدل آنلاین

مدل جدید را در Composer انتخاب و بعد Live voice را آغاز کنید. نسخه 0.4.2 به بعد session.switchModel را پیش از شروع/ارسال با مدل و variant شناخته‌شده همگام می‌کند؛ دیگر به ارسال پیام تایپی آزمایشی برای تغییر مدل نیاز طراحی‌شده ندارد. اگر API میزبان قابلیت لازم را نداشته یا در همگام‌سازی خطا کند، ارسال متوقف می‌شود. برای provider آنلاین در remoteProviders:
- Auto + VRAM کافی: CUDA.
- Auto + VRAM ناکافی + releaseMode off: CPU.
- releaseMode unsloth و اجازه معتبر: تلاش unload بیکار قبل از CUDA.
- در صورت busy یا کمبود VRAM بعد از unload، Auto می‌تواند CPU را انتخاب کند؛ در اجبار CUDA بدون fallback خطا می‌دهد.
- اگر هر دو backend صریح CPU هستند، تلاش release انجام نمی‌شود.

مدل محلی هنگام انتخاب دوباره توسط provider خودش load می‌شود. افزونه به config مدیر منابع یا سرویس مدیریت LLM دست نمی‌زند. در سیستم دارای مدیر منابع دیگر، Parallel با releaseMode off کم‌ریسک‌ترین شروع است؛ فعال کردن release/Sequential نیازمند هماهنگی سیاست‌های دو سیستم است.


<a id="hybrid-044"></a>
### ۷.۴. حالت Hybrid GPU — افزوده‌شده در 0.4.4

هدف این حالت کاهش تأخیر و جلوگیری از load/unload مکرر LLM کوچک است؛ LiveVoice برای LLM قفل یا تضمین اقامت ایجاد نمی‌کند و مدل اصلی همچنان تحت کنترل provider خود است. تنظیمات سایر نوع گفتگو و مدل‌های آنلاین دست‌نخورده هستند.

| سیاست | Parallel (existing policy) | Sequential GPU only (experimental) | Hybrid GPU (keep local LLM) |
|---|---|---|---|
| اقامت LLM | به رفتار provider بستگی دارد | unload امن در مراحل صوت؛ reload توسط provider | افزونه هرگز LLM را unload نمی‌کند |
| ASR/TTS | تنظیمات مستقل CPU/GPU، معمولا CPU برای local | CUDA اجباری در نوبت محلی؛ بدون fallback | تصمیم جداگانه برای هر عمل بر اساس VRAM؛ CPU در صورت مجاز بودن fallback |
| آغاز TTS | در صورت فعال بودن streaming و رویداد میزبان، حین پاسخ | پس از پایان پاسخ و آزادسازی GPU | در صورت فعال بودن streaming و رویداد میزبان، حین پاسخ |
| هزینه | امکان رقابت CPU/GPU | هزینه unload/load و تأخیر آغاز صوت | امکان CPU fallback، بدون هزینه unload LLM از سوی افزونه |
| نیاز به API unload خارجی | اختیاری فقط برای سیاست آنلاین | لازم، Unsloth سازگار | خیر؛ حتی در صورت تنظیم releaseMode=unsloth |
| آستانه | gpuFreeMiB (پیش‌فرض 4500 MiB) | gpuFreeMiB (پیش‌فرض 4500 MiB) | تخمین مستقل اندازه GGUF + سربار + reserve |

**فعال‌سازی:** Stop → Settings → LiveVoice → Audio engine & resources → Local voice GPU strategy → Hybrid GPU (keep local LLM) → Save settings. در Sequential / Hybrid local provider IDs شناسه دقیق provider محلی (مثلاً localai) را وارد کنید؛ اگر در Remote provider IDs باشد، به عنوان remote در نظر گرفته می‌شود. هیچ نیازی به تعویض مدل گفتاری یا نصب مدیر منابع خاص نیست. CPU fallback را برای اجرای CPU هنگام ظرفیت کم روشن نگه دارید؛ Speak as text arrives برای پخش تدریجی باید روشن باشد. بعد از هر تغییر جلسه را از نو شروع کنید. انتخاب Parallel یا Sequential با Save، رفتار پیشین را بازمی‌گرداند.

**چرخه داخلی (پس از تشکیل Session، نه مسیر ویژه نخستین فرمان در ۱۳):**
1. با Start در Hybrid موتور صوتی هنوز راه‌اندازی نمی‌شود؛ هنگام ASR ظرفیت آزاد GPU خوانده می‌شود و engine فقط مدل ASR را ثبت می‌کند.
2. پس از ASR، پیش از ارسال فرمان به LLM، `prepareAgent` فقط child process صوتی را متوقف و خروج آن را تأیید می‌کند. در Hybrid منتظر آستانه 4500 MiB نمی‌ماند و هیچ unload خارجی ارسال نمی‌کند.
3. به محض دریافت متن قابل گفتار، برای TTS ظرفیت دوباره بررسی می‌شود؛ engine فقط model TTS را ثبت می‌کند. موتور در قطعات پشت‌سرهم TTS قابل استفاده مجدد است. در نوبت بعد TTS قبل از سنجش ASR متوقف می‌شود تا VRAM مصرف خود موتور به حساب مدل‌های خارجی گذاشته نشود.
4. زمان موتور، ASR/TTS و تصمیم GPU مستقل ثبت می‌شود. اگر CUDA ناکام شود، با CPU fallback روشن برای عمل مربوط به آن مدل تلاش مجدد روی CPU ممکن است؛ شکست اعتبارسنجی مانند unsupported OmniVoice Instruct Items روی CPU تکرار نمی‌شود. fallback ASR به TTS سرایت نمی‌کند. اگر CPU fallback خاموش باشد و فضا/telemetry کافی نباشد خطای روشن گزارش می‌شود.
5. idle/stop فقط engine متعلق به LiveVoice را متوقف می‌کند؛ engine توقف‌یافته نباید مالک پردازش خارجی تلقی شود. هیچ API unload LLM در Hybrid صدا زده نمی‌شود.

**فرمول تخمین:** اندازه واقعی فایل GGUF روی دیسک (ceil bytes/1048576) + overhead + gpuReserveMiB. برای Qwen3-ASR سربار max(512 MiB, ceil(0.35 × sizeMiB))؛ OmniVoice max(256 MiB, ceil(0.15 × sizeMiB))؛ خانواده‌های دیگر max(1024 MiB, ceil(0.40 × sizeMiB)). اگر freeMiB > 0 و به حد تخمینی برسد CUDA، در غیر این صورت CPU (در صورت مجاز بودن). این تخمین است نه مقدار اندازه‌گیری‌شده یا رزرو اتمی؛ GPU همزمان می‌تواند تغییر کند.

مثال روی کارت 6GB با همان ASR حدود 2.47 GB و TTS حدود 1.64 GB و reserve=512 MiB: ASR حدود 3690 MiB (3.6 GiB) و TTS حدود 2330 MiB (2.3 GiB) فضای آزاد لازم دارد. LLM کوچک 4B Q5_K_M با KV و buffer نیز می‌تواند بیش از 4 GiB VRAM اشغال کند. بنابراین جا شدن هر دو صوت کنار آن حتی با تعویض نوبتی ASR/TTS تضمین نمی‌شود. اگر VRAM آزاد واقعی کمتر از تخمین هر دو باشد، CPU fallback طبیعی است؛ پایین آوردن مصنوعی reserve راه‌حل تضمین‌شده نیست. در این شرایط Sequential غالباً انتخاب مناسب‌تر برای کاربر خواهان پردازش صوت GPU است، البته با انتظار پایان پاسخ LLM.

**تنظیمات و تقدم:** در نشست Hybrid محلی، backend/localBackend/asrBackend/ttsBackend موقتاً تحت سیاست Hybrid قرار می‌گیرند؛ مقادیر ذخیره‌شده تغییر نمی‌کنند. gpuFreeMiB مخصوص Parallel/Sequential است؛ reserve و اندازه فایل برای Hybrid مهم‌اند. cpuFallback و streamReply باقی می‌مانند. Provider آنلاین همان سیاست قبلی دارد. تنظیمات دوزبانه، صدای مرجع، دستگاه‌ها، VAD و عدد/emoji ثابت‌اند.

**مقایسه عملی:** یک متن و LLM و context و صدای مرجع ثابت؛ یک نوبت سرد و حداقل دو نوبت گرم در هر حالت؛ زمان پایان گفتار تا ASR و اولین متن، اولین صوت و آخرین صوت را ثبت کنید. همزمان با برنامه دیگر درخواست GPU نفرستید. Engine diagnostics → metrics.hybrid.asr و metrics.hybrid.tts شامل modelMiB, overheadMiB, reserveMiB, requiredMiB, freeMiB, backend, reason, ms؛ metrics.asr/tts زمان inference، metrics.turn شامل asrMs, agentMs, ttsMs, ttsChunks, firstAudioMs, totalMs؛ comparison.hybrid نتیجه آخرین نوبت ثبت‌شده است. داده‌ها در حافظه سرویس‌اند و ممکن است پس از restart از دست بروند. اولین فرمان native draft با مسیر ویژه، معیار مناسب مقایسه steady-state نیست؛ نوبت‌های بعد را مبنا قرار دهید. ادعای کاهش قطعی latency نسبت به Sequential برای همه سخت‌افزارها صحیح نیست.


<a id="language"></a>
## ۸. کیفیت زبان و شخصی‌سازی صدا

### ۸.۱ تنظیم پیشنهادی فارسی و انگلیسی

| گزینه | مقدار پیشنهادی |
|---|---|
| Allowed language codes | fa,en |
| Preferred retry language | fa (یا en برای کاربر انگلیسی‌زبان) |
| Force recognition language | auto |
| Retry rejected recognition | On |
| Require detected language | Off برای تجربه روان؛ On برای بازبینی سخت‌تر |
| Language hint | auto |
| Normalize Persian and English numbers | On |
| Skip emojis in voice | On |
| Skip fenced code | On |
| English voice instruction | خالی در شروع |
| Voice instruction (Persian / other) | خالی یا فقط آیتم معتبر موتور |
| Speed / Inference steps / Guidance scale | 1 / 32 / 2 |
| Generation seed | در شروع -1؛ برای ثبات بیشتر یک عدد ثابت آزمایش کنید |

فیلتر ASR مانع قطعی تولید زبان دیگر درون مدل نیست. تشخیص با metadata موتور و script انجام می‌شود؛ خط فارسی با عربی، اردو یا برخی زبان‌ها مشترک است و متن مختلط ممکن است مبهم باشد. اگر خروجی مثلاً Hindi باشد یک retry با fa یا en ترجیحی و در صورت نیاز review انجام می‌شود. اگر همیشه فارسی صحبت می‌کنید، Force recognition language=fa را نیز آزمون کنید. اگر زبان سوم می‌خواهید، کد مجاز و پشتیبانی مدل را بررسی کنید؛ اضافه کردن کد به فهرست تضمین تولید یا نرمال‌سازی حرفه‌ای زبان سوم نیست.

### ۸.۲ اعداد و ایموجی

از نسخه 0.4.3 تشخیص زبان TTS در سطح جمله/بند با قواعد script انجام می‌شود. در حالت auto قطعه فارسی با hint fa و متن انگلیسی با hint en به OmniVoice ارسال می‌شود. ارقام فارسی، عربی و لاتین با همان زبان خوانده می‌شوند.

| ورودی نمونه | انتظار از متن آماده صوت |
|---|---|
| نسخه ۰.۴.۳ | نسخه با صفر، چهار، سه و جداکننده مناسب فارسی |
| ۱۲۳۴ مگابایت و ۲۵ درصد | هزار و دویست و سی و چهار، بیست و پنج |
| English: 1,234 MB and 3.14 percent | one thousand two hundred thirty-four و three point one four (ممکن است واژه and در قالب‌بندی متفاوت باشد) |
| version 0.4.3 | zero / four / three با جداکننده مناسب انگلیسی |
| ✅ و 🚀 و پرچم‌ها | نشانه تصویری در صوت حذف می‌شود، متن چت باقی |
| پاسخ فقط ایموجی | درخواست TTS یا بارگذاری مدل صوتی ایجاد نمی‌شود |

منفی، درصد، اعشار، هزارگان، بازه، نسخه نقطه‌دار، صفر ابتدایی و برخی ordinal انگلیسی پوشش داده می‌شوند. تاریخ، شماره تلفن، URL، IP و شناسه‌ها به شکل عدد/جداکننده و نه همیشه مطابق معنای انسانی خوانده می‌شوند. در متن کاملاً عددی، زبان قطعه قبلی، سپس زبان فرمان کاربر و زبان ترجیحی نقش دارند. زبان‌های دیگر در normalization عددی همین سطح پوشش را ندارند. برای مشاهده عبارت دقیق موتور قبل از تولید صوت، Preview spoken text را اجرا کنید. در هیچ‌یک، پیام متنی OpenCode تغییر نمی‌کند.

### ۸.۳ صدای مرجع ثابت و لهجه

۱. از فایل WAV محلی واضح، بدون موسیقی/نویز/صدای دیگر و با یک گوینده، که اجازه استفاده از صدایش را دارید استفاده کنید. حدود ۱۰ ثانیه جمله روان نمونه مناسبی برای آزمون است؛ الزام یا تضمین موتور نیست.
۲. برای لهجه فارسی ایرانی/تهرانی، مرجع با همان لهجه تهیه کنید. مسیر مطلق را در Reference WAV path و متن دقیق گفتار را در Reference transcript قرار دهید.
۳. seed ثابت (مثلاً 12345 به عنوان آزمایش)، سرعت 1، steps و guidance ثابت نگه دارید. اگر هر تست کیفیت خوبی دارد همان ترکیب را حفظ کنید؛ seed ثابت تضمین wave یکسان یا لهجه بی‌نقص نیست.
۴. هر دو زبان را با Test saved voice / numbers آزمایش کنید. یک reference واحد ممکن است روی طبیعی بودن انگلیسی اثر بگذارد؛ instruction فارسی/غیرانگلیسی به قطعه انگلیسی اعمال نمی‌شود. مرجع و seed مشترک‌اند.
۵. **دستورهای سبکی آزاد لزوماً پشتیبانی نمی‌شوند.** عبارت Natural clear English pronunciation در موتور آزموده‌شده به خطای 500 با unsupported OmniVoice Instruct Items منجر شد. English voice instruction را خالی بگذارید مگر syntax و آیتم معتبر همان موتور را عملاً تست کرده باشید. در صورت بروز همین خطا در فارسی، instruction فارسی را هم بررسی یا خالی کنید. تغییر دادن متن مرجع برای رفع خطای instruction راه‌حل نیست.
۶. تغییر TTS family یا مدل دیگر ممکن است شیوه reference، زبان یا تنظیمات خاص را عوض کند. افزونه از هر GGUF دلخواه پشتیبانی تضمینی نمی‌کند؛ پس از تعویض خانواده، مستندات audio.cpp را بررسی و هر دو زبان را مجدداً تست کنید.

### ۸.۴ بهینه‌سازی VAD و صوت

- اسپیکر: echoCancellation و noiseSuppression روشن، Playback mode=Speaker. اگر صدای محیط trigger می‌سازد، vadThreshold یا onsetMs را کمی افزایش دهید. echoGuardMs را اگر اکو بعد از پاسخ باقی می‌ماند افزایش دهید.
- هدفون: اول device درست را انتخاب و Test saved microphone کنید. Playback mode=Headphones و Allow headphone interruption=On. اگر صدای آرام قطع نمی‌کند، headsetThreshold را اندکی کم کنید؛ اگر نویز قطع می‌کند، بالا ببرید یا onsetMs/minHeadsetMs را بیشتر کنید.
- اگر انتهای جمله قطع می‌شود silenceMs را زیاد کنید؛ اگر پایان نوبت خیلی دیر تشخیص داده می‌شود کمتر کنید. Pre-roll بیشتر می‌تواند حروف ابتدای جمله را حفظ کند. maxRecordMs در این نسخه حداکثر ۳۰ ثانیه است.
- برای latency پاسخ صوتی در Parallel، chunkChars کوچک‌تر و prefetchSec مناسب را آزمایش کنید؛ اگر لحن بین قطعه‌ها تغییر می‌کند، chunk طولانی‌تر ممکن است مفید باشد. کاهش steps می‌تواند سرعت تولید را بالا ببرد ولی کیفیت را بسنجید. تنها یک پارامتر را هر بار تغییر دهید.

<a id="tests"></a>
## ۹. آزمون و بنچمارک

### ۹.۱ چک‌لیست تست نصب

| تست | اقدام | معیار موفقیت |
|---|---|---|
| فایل‌ها | Engine diagnostics | files=OK، version معتبر |
| Microphone | Refresh، انتخاب، Save، Test saved microphone | سیگنال قابل مشاهده از ورودی صحیح |
| Output | Test saved output | بوق کوتاه از دستگاه انتخابی |
| متن صوتی | Preview spoken text | قطعه fa/en، عدد درست، ایموجی حذف‌شده |
| TTS CPU | تست جمله کوتاه | WAV قابل شنیدن، بدون درخواست ایجنت |
| ASR CPU | یک فرمان ساده در review | متن متناظر، بدون ارسال اشتباه |
| گفتگو | ارسال فرمان و Speak replies | همان Session پاسخ و پخش دارد |
| CUDA | VRAM کافی، GPU یا Auto | backend در metrics برابر cuda |
| Speaker | پخش پاسخ | صدای خودش فرمان نسازد |
| Headphone | صحبت حین پخش | توقف پخش در صورت VAD مناسب؛ کار عامل ادامه دارد |
| نشست خالی | OpenCode جدید، Live voice از Titlebar | ایجاد جلسه واقعی و انتخاب مدل |
| تغییر provider | از محلی به آنلاین، بدون تایپ | همگام‌سازی مدل و گفتگوی صوتی |
| چرخش | تست محلی با allowlist معتبر | ASR GPU → handoff → پایان LLM → TTS GPU |
| عدد و زبان | فارسی، انگلیسی و مختلط | تلفظ قابل قبول و سازگار با زبان قطعه |
| انتظار طولانی | کاری بیش از چند دقیقه | عدم timeout صوتیِ زودهنگام ایجنت |
| Stop | توقف گفتگوی صوتی | عدم دریافت صوت جدید؛ آزادسازی موتور متعلق به افزونه |

نمونه گفتار و متن تست:
- «لطفاً فقط سلام بگو.»
- «نسخه صفر چهار سه را بررسی کن و فقط گزارش بده.»
- “Answer with one sentence: the system uses 1,234 megabytes and 3.14 percent.”
- «نسخه ۰.۴.۳ آماده است؛ ۱۲۳۴ مگابایت و ۲۵ درصد. ✅ English: version 0.4.3, 1,234 megabytes and 3.14 percent. 🚀»

آزمون auto-send را بعد از موفقیت review انجام دهید، نه هنگام کار روی داده‌های حساس.

### ۹.۲ نتایج واقعی مقدماتی موتور

اندازه‌گیری دو اجرای هر مدل روی RTX 3060 Laptop 6GB، Ryzen 9 5900HS، RAM حدود 38 GiB و شش thread صوتی، با فایل‌های native معرفی‌شده. این داده‌ها smoke test خود مدل‌ها هستند، پیش از benchmark کامل GUI و نه زمان کل گفتگو.

| آزمون | CPU، ثانیه (دو اجرا) | CUDA، ثانیه (دو اجرا) |
|---|---:|---:|
| ASR نمونه فارسی | 20.641 / 18.917 | 2.974 / 1.781 |
| TTS | 31.137 / 29.814 | 2.721 / 1.551 |
| طول WAV تولیدشده | 5.59 / 5.23 | 5.07 / 5.29 |
| RTF = زمان تولید / طول صوت | 5.57 / 5.70 | 0.537 / 0.293 |

RTF کمتر از ۱ یعنی تولید قطعه سریع‌تر از زمان شنیدن آن؛ RTF بیشتر از ۱ یعنی تولید کندتر از real time. میانگین این دو اجرای ASR تقریباً 19.78 در CPU و 2.38 در GPU، و TTS حدود 30.48 در CPU و 2.14 در GPU بوده است. این اختلاف نشان می‌دهد چرا چرخش GPU می‌تواند در سخت‌افزار کم‌حافظه جذاب باشد. اختلاف زمان load، حجم context LLM، شبکه، نویز، طول متن و تعداد قطعات را پوشش نمی‌دهد؛ نتیجه عمومی همه سیستم‌ها نیست. در استفاده عملی همان سیستم، حالت چرخشی از نظر کاربر بسیار سریع و قابل قبول بود، اما زمان end-to-end مقایسه‌شده ثبت نشده است.

### ۹.۳ مقایسه واقعی Parallel و Sequential روی دستگاه خودتان

1. یک مدل و context ثابت، یک جمله صوتی ثابت، صدای مرجع ثابت، تنظیمات steps/chunk یکسان و یک جلسه بدون بار GPU خارجی داشته باشید.
2. سه نوبت Parallel و سه نوبت Sequential انجام دهید؛ اجرای اول معمولاً cold start است، جدا بنویسید.
3. بعد از هر نوبت Engine diagnostics را ذخیره کنید و comparison را قبل از restart بردارید.
4. asrMs، agentMs، firstAudioMs، totalMs، ttsMs، ttsChunks، startupMs، gpuYieldMs، lastReleaseMs و backendها را مقایسه کنید. firstAudioMs زمان برنامه‌ریزی اولین صوت پس از آغاز زمان‌سنج نوبت است، نه measurement دقیق خروجی فیزیکی بلندگو. totalMs مدت نوبت ثبت‌شده تا پایان پخش است؛ ttsMs مجموع پردازش TTS. زمان‌ها ممکن است overlap داشته باشند؛ جمع ساده لزوماً totalMs نیست.
5. اگر latency اولین صوت برایتان مهم‌تر است، Parallel ممکن است بهتر باشد. اگر CPU بسیار کند است، sequential ممکن است زمان کل را کمتر کند.

<a id="troubleshooting"></a>
## ۱۰. عیب‌یابی

### ۱۰.۱ خواندن Engine diagnostics

| فیلد | معنا |
|---|---|
| version | خروجی نسخه executable یا خطا |
| files | بررسی فایل اجرایی، magic GGUF و فایل صدای مرجع؛ OK تضمین بارگذاری همه مدل‌ها نیست |
| gpuFreeMiB | VRAM آزاد از telemetry، مقدار نامعلوم/صفر می‌تواند گزارش ناموفق باشد |
| ramFreeMiB | RAM آزاد گزارش‌شده |
| active | وجود مالک فعال گفتگوی صوتی |
| mode | حالت runtime؛ وقتی inactive است ممکن است parallel نشان دهد حتی اگر تنظیم sequential ذخیره باشد |
| stage | مرحله جاری، مانند voice، agent یا stopped |
| backend | backend واقعی موتور جاری یا stopped |
| provider | ID provider جاری یا آخرین مقدار |
| releaseStatus | نتیجه/علت انجام نشدن آزادسازی؛ not requested لزوماً خطا نیست |
| busy | درخواست در حال پردازش توسط افزونه |
| metrics | زمان ASR/TTS، startup، gpuYield، release، turn در صورت ثبت |
| comparison | آخرین نتیجه هر حالت در حافظه سرویس؛ بعد از restart قابل از دست رفتن |
| configFile | محل فایل تنظیمات؛ ممکن است نام کاربری شخصی داشته باشد |

### ۱۰.۲ جدول خطاها

| نشانه | مسیر بررسی/راه‌حل |
|---|---|
| LiveVoice در Settings یا Titlebar نیست | ثبت افزونه و build میزبان را بررسی کنید؛ plugin.toml جدید با CJS قدیمی یکی نیست؛ OpenCode را پس از نصب restart کنید. |
| دکمه فقط بعد از اولین پیام | Native Draft Fix و hash نسخه نصب را بررسی کنید (۱۳.۵)؛ نسخه پایه قدیمی فقط Titlebar fallback داشت. |
| LiveVoice فرمان را می‌شنود اما ارسال نمی‌کند | Send automatically، allowedLanguages و review را بررسی کنید؛ Check session API و انتخاب model/provider؛ خطای همگام‌سازی مانع ارسال به مدل اشتباه می‌شود. |
| پیام chat به جای اجرای Command Palette | Command Palette رابط خود OpenCode را باز کنید؛ نام دستور را به ایجنت تایپ نکنید. |
| Microphone یا Headphone نامشخص | اجازه میکروفون، OS routing، دستگاه Bluetooth profile، Refresh audio devices سپس Save و تست‌های مستقل؛ آیکون هدفون device را انتخاب نمی‌کند. |
| صدای خود سیستم تشخیص داده و پخش قطع می‌شود | Speaker + echoCancellation + noiseSuppression، guard بیشتر؛ هدفون واقعی برای interruption. |
| interruption در هدفون عمل نمی‌کند | Headphones، bargeIn=On، دستگاه ورودی صحیح، سطح میکروفون و threshold/onset/minHeadset. |
| نصف جمله ضبط می‌شود | silenceMs/preRollMs یا maxRecordMs را بررسی کنید؛ یک نوبت حداکثر ۳۰ ثانیه. |
| Audio engine not found / Invalid GGUF | مسیر قابل خواندن و فایل موتور executable و خانوادۀ native GGUF را بررسی کنید؛ فایل ناقص یا معماری دیگر کافی نیست. |
| shared libraries not found | ldd و مسیر runtime سازگار؛ Additional library paths؛ حتی باینری CUDA-linked در CPU به runtime نیاز دارد. |
| CPU به کندی صوت تولید می‌کند | تست CUDA با VRAM آزاد؛ threads، steps و قطعه‌بندی را با کیفیت بسنجید. |
| Insufficient free VRAM after safe release | GPU telemetry، برنامه‌های دیگر، API Unsloth، credential، allowlist، generation فعال و حداقل حافظه آزاد را بررسی کنید. اگر sequential قابل اجرا نیست به parallel برگردید. |
| CUDA ظاهر می‌شود ولی CPU انتخاب می‌شود | backend واقعی metrics، provider دقیق، remoteProviders، localBackend، overrides و fallback را بخوانید؛ ممکن است حافظه کافی نباشد یا CUDA خطا دهد. |
| HTTP 401/403 در release | اعتبار توکن، endpoint loopback و URL داخل credential JSON را بررسی کنید، محرمانه نگه دارید. |
| Unsloth unload safety contract not recognized | API سازگار OpenAPI و force_cancel_active لازم است؛ راه‌حل امن استفاده از mode=off/Parallel، نه دور زدن بررسی. |
| LLM هنوز در حال generation است | صبر یا توقف از ابزار خود provider؛ افزونه به‌زور آن را unload نمی‌کند. اگر دیگری مشغول است از چرخش استفاده نکنید. |
| Timeout بعد از پاسخ طولانی | agentWaitSeconds را از 900 به 1800 یا مقدار لازم افزایش دهید؛ timeoutSeconds صوت مستقل است. گیر LLM لزوماً مشکل افزونه نیست. |
| متن پاسخ آماده است ولی صوت شروع نمی‌شود | Speak replies، backend و خطای TTS، فایل صوت مرجع، mute، خالی/فقط emoji، stage و در sequential پایان generation/unload را بررسی کنید. |
| بین قطعه‌های صوت مکث هست | تولید صوت ممکن است کندتر از پخش باشد؛ CUDA، chunk/steps/prefetch و RTF را آزمون کنید. در sequential جواب قبل از پایان تولید متن شروع نمی‌شود. |
| اعداد عجیب تلفظ می‌شوند | Language hint=auto، Normalize Persian and English numbers=On، Preview spoken text، کد fa/en و مدل نسخه مناسب؛ عددهای تنها ممکن است مبهم باشند. |
| 500 unsupported OmniVoice Instruct Items | دستور نامعتبر را پاک کنید؛ خصوصاً English voice instruction را خالی بگذارید؛ مجوز و syntax همان engine را ببینید. |
| لهجه/صدای متفاوت | WAV و transcript دقیق، seed ثابت، instruction معتبر، زبان صحیح و قطعه مناسب؛ تضمین یکسانی وجود ندارد. |
| تغییر محلی به آنلاین گیر می‌کند | انتخاب واقعی Composer و Check session API، session.switchModel، Remote provider IDs و releaseStatus؛ session را باز کنید/LiveVoice را restart کنید، بدون ارسال dummy. |
| CPU یا GPU LLM پس از اتمام کار هنوز درگیر است | این لزوماً ASR/TTS نیست. نام پردازش و وضعیت active-generations سرویس LLM را بررسی کنید؛ اگر با LiveVoice خاموش و چت تایپی نیز رخ می‌دهد، OpenCode و provider/کارهای پس‌زمینه را جداگانه عیب‌یابی کنید. |

### ۱۰.۳ دستورهای امن تشخیص Linux

~~~bash
nvidia-smi
top -b -n 2 -d 2 -o %CPU | head -40
# مسیر AUDIO را مطابق تنظیمات واقعی خودتان بدهید.
ldd "$AUDIO" | grep 'not found'
# بررسی JSON تنظیمات بدون چاپ محتوای کلیدها:
python3 -m json.tool "${XDG_CONFIG_HOME:-$HOME/.config}/opencode-livevoice/settings.json" >/dev/null
~~~

در صورت گزارش مشکل، نسخه OpenCode و audio.cpp، نسخه افزونه، سیستم عامل، GPU/VRAM و RAM، حالت و backend، مراحل بازتولید، متن خطا و diagnostics مرتبط را ارائه کنید. مسیر home، model ID خصوصی، متن گفتگو، token، reference transcript و فایل WAV خصوصی را پیش از اشتراک‌گذاری بررسی/محو کنید. هیچ‌وقت settings.json کامل یا فایل credential را عمومی نکنید.

<a id="privacy"></a>
## ۱۱. حریم خصوصی، کنترل و مجوز انتشار

- میکروفون تنها با اجازه سیستم/میزبان و در هنگام استفاده/آزمون دستگاه مورد استفاده قرار می‌گیرد. مدل صوت و WAV در دستگاه کاربر پردازش می‌شوند؛ مسیر موتور loopback است. محیط موتور برای دسترسی offline به مدل تنظیم می‌شود؛ فایل‌های مدل باید از قبل موجود باشند.
- WAV ورودی در پوشه موقت محلی با مجوز محدود ایجاد و در finally حذف می‌شود. هنگام قطع ناگهانی برنامه/سیستم ممکن است فایل موقت باقی بماند. متن اصلی درخواست و پاسخ طبق سازوکار عادی OpenCode در تاریخچه جلسه می‌ماند. افزونه یک آرشیو جداگانه ضبط دائمی گفتگو ایجاد نمی‌کند.
- OpenCode و LLM منتخب می‌توانند متن درخواست و ابزارهای مربوط به کار ایجنت را خارج از دستگاه پردازش کنند. local ASR/TTS به معنی کاملاً offline بودن مکالمه با مدل ابری نیست.
- Send automatically ممکن است متن اشتباه ASR را به agent بدهد. برای دستورات حساس و ویرایش سیستم از review و اجازه‌های معمول OpenCode استفاده کنید. افزونه اجازه‌های agent و محدودیت ابزارها را دور نمی‌زند؛ Mute یا barge-in جایگزین Cancel عامل نیست.
- آزادسازی خارجی خاموش است مگر کاربر آن را فعال کند. افزونه فقط process صوتی خود را متوقف می‌کند؛ unload خارجی درخواست API با force_cancel_active=false و بررسی وضعیت است. race بین برنامه‌های مستقل ممکن است رخ دهد.
- استفاده از صدای مرجع تنها با اجازه صاحب صدا یا صدای مجاز خودتان. صدای شبیه‌سازی‌شده را برای جعل هویت یا فریب دیگران به کار نبرید.

### مجوزهای جداگانه

| جزء | وضعیت |
|---|---|
| LiveVoice 0.4.4 | آرشیو فعلی فایل LICENSE ندارد. قبل از انتشار عمومی، مالک مجوز استفاده، توزیع، تغییر و شرایط پشتیبانی را صریحاً تعیین و فایل LICENSE را اضافه کند. نبود فایل مجوز به معنای متن‌باز بودن نیست. |
| Qwen3-ASR-1.7B | مدل اصلی و فایل GGUF ذکرشده تحت Apache-2.0 طبق کارت مدل؛ حقوق و اعلان‌های نسخه فایل دانلودی را رعایت کنید. |
| OmniVoice pretrained weights | وزن‌ها طبق کارت رسمی CC BY-NC 4.0 و برای استفاده غیرتجاری؛ کد مدل Apache-2.0 است. مجوز کد با وزن مدل یکسان نیست. برای استفاده تجاری از وزن‌ها نیاز به مجوز مناسب یا مدل جایگزین سازگار و آزموده‌شده دارید. |
| audio.cpp / Unsloth build | مجوز و اعلان‌های وابستگی همان build را جداگانه بررسی کنید؛ بسته افزونه آنها را بازتوزیع نمی‌کند. |
| OpenCode | نرم‌افزار میزبان مستقل؛ شرایط رسمی نسخه نصب‌شده و ارائه‌دهنده LLM را رعایت کنید. |

مدل‌ها را از منبع معرفی‌شده دریافت کنید؛ فایل‌های اصلی و اعلان‌های مجوز را همراه بازتوزیع احتمالی مطابق شرایطشان حفظ کنید. این بخش معرفی وضعیت مجوزهای مدل است، نه اعطای مجوز توزیع افزونه یا مشاوره حقوقی.

### چک‌لیست انتشار برای عموم

- آرشیو افزونه + همین راهنما؛ نسخه و تاریخ.
- انتخاب مجوز خود افزونه و افزودن LICENSE؛ اعلام جدا بودن مجوز مدل‌ها؛ بدون بسته‌بندی توکن/صدای مرجع خصوصی/مدیر منابع شخصی.
- درج صریح Linux legacy GUI و compatibility matrix؛ تست fresh install، ثبت واقعی افزونه در نسخه هدف، عملکرد هر device و CPU/CUDA روی سیستم مستقل؛ کاربر نباید برای نصب به تنظیمات دستگاه توسعه‌دهنده نیاز داشته باشد.
- در صورت هدف نسخه جدید OpenCode، پورت GUI مبتنی بر plugin.toml و بررسی مجدد APIها؛ قبل از تکمیل پورت، آن نسخه را پشتیبانی‌شده اعلام نکنید.
- انتشار checksum آرشیو واقعی، روش گزارش issue با حذف اطلاعات خصوصی و محدودیت‌های صریح کیفیت.
- ارائه پروفایل موازی بدون release به عنوان شروع ساده و مدل چرخشی فقط برای backend سازگار.

<a id="development"></a>
## ۱۲. مرجع توسعه و نگهداری

### نقاط مهم کد (gui-experimental.cjs)

| بخش | کارکرد |
|---|---|
| defaults / NUMBERS / ENUMS / normalizeConfig / GROUPS | منبع حقیقت پیش‌فرض‌ها، validation، نوع و محدوده، UI و persistence |
| languageResult | metadata زبان، قواعد script و نیاز review |
| backendPolicy / chooseBackend | انتخاب backend و fallback |
| sequentialMode / sessionRuntimeConfig | تعیین گردش براساس provider و override موقت بدون تغییر settings ذخیره |
| loopbackUrl / activeCount / loadedIDs / releaseIdleModels | کنترل API خارجی و محدودیت unload |
| speechRequest / cleanVoice / stripEmoji / speechPlan / voiceLanguage / normalizeSpokenNumbers | آماده‌سازی متن، تشخیص زبان، نرمال‌سازی و payload TTS |
| wav16 / splitSpeech / speechBuffer / makeReply | تبدیل صوت، قطعه‌بندی و صف تولید/پخش |
| main | فایل settings، اجرای engine و IPC؛ متریک‌ها، مدیریت owner و lifecycle |
| setup / renderSettings | رابط، برخورد با جلسه، دستگاه‌ها، دکمه‌ها و صفحه تنظیمات |
| activeSession / syncSelectedModel / waitForAgent | انتخاب جلسه، provider/model و انتظار پاسخ |

مسیرهای صوتی HTTP داخلی: /v1/audio/transcriptions/details، fallback /v1/audio/transcriptions در صورت endpoint پشتیبانی‌نشده، و /v1/audio/speech برای WAV. موتور child process با --config و --no-ui اجرا می‌شود. قرارداد ASR text و قرارداد WAV خروجی اعتبارسنجی می‌شوند. برای API میزبان، prompt، switchModel، wait در صورت وجود و ساختار پیام‌ها را در build هدف بررسی کنید. مالکیت جلسه و cleanup باید در هر پورت حفظ شود.

### اجرای تست‌های خودکار از پوشه بسته

~~~bash
node --check gui-experimental.cjs
node test.cjs
python3 upgrade.py --help
~~~

در نسخه 0.4.3، 161 assertion mock پاس شدند و fresh/upgrade/rollback به صورت آزمایشی در پوشه جدا بررسی شدند. این تست‌ها پوشش منطقی دارند، نه شبیه‌سازی کامل GPU، صوت واقعی، GUI، میکروفون یا شبکه و مدل‌های هر کاربر. رفتار صوتی روی سیستم توسعه‌دهنده پذیرفته شده اما ادعای تضمین عمومی ندارد.

### تغییرات نسخه‌های اخیر

- پیش‌پرواز 0.1: بررسی موتور/کتابخانه‌ها، سازگاری native مدل و smoke test CPU/CUDA.
- توسعه اولیه: افزودن کنترل گفتگو، ارسال و خواندن پاسخ، حفاظت اکو، پیش‌خوانی، interruption هدفون و انتخاب device؛ سپس پنل کامل تنظیمات مستقل.
- 0.4.1: تمرکز بر استقلال تنظیمات، timeout طولانی و آزادسازی اختیاری منابع؛ رفتار میزبان/مدیر LLM خارج از محدوده افزونه بود.
- 0.4.2: Titlebar حتی قبل از پیام اول، همگام‌سازی مدل، mode sequential GPU، اجازه unload هدفمند، diagnostics مقایسه، فارسی‌سازی اعداد و تست صوت ذخیره‌شده.
- 0.4.3: تشخیص زبان fa/en در سطح قطعه، اعداد زبان‌محور، حذف ایموجی از صوت، instruction جدا برای انگلیسی، پیش‌نمایش متن گفتاری بی‌صدا؛ حفظ تنظیمات قبلی، صدای مرجع و گردش GPU.
- محدودیت‌های شناخته‌شده: ASR نوبتی و نه استریم realtime؛ interruption گوش دادن/صوت بدون لغو agent؛ عملکرد VAD و لهجه وابسته به دستگاه/مدل؛ زمان بارگذاری در GPU rotation؛ سازگاری GUI جدید نیازمند پورت؛ API unload مختص backend سازگار؛ زمینه/سرعت مدل LLM مستقل و خارج از این افزونه.

### منابع رسمی برای بررسی نسخه و نصب وابستگی‌ها

- OpenCode GUI plugins (قرارداد جدید و وضعیت legacy): https://opencode.ai/docs/build/plugins/gui
- OpenCode Plugins: https://opencode.ai/docs/plugins/
- audio.cpp repository: https://github.com/0xShug0/audio.cpp
- audio.cpp server documentation: https://github.com/0xShug0/audio.cpp/blob/main/app/server/README.md
- مدل‌های native audio.cpp: https://huggingface.co/audio-cpp/audio.cpp-gguf
- Qwen3-ASR-1.7B official model: https://huggingface.co/Qwen/Qwen3-ASR-1.7B
- OmniVoice official model: https://huggingface.co/k2-fsa/OmniVoice

**مبنای سند:** سورس بسته 0.4.3، سورس 0.4.4، فایل GUI نصب‌شده پیش از hotfix، سورس Native Draft Fix و گزارش آزمون‌ها. تنظیمات قدیمی حفظ شده‌اند. در این به‌روزرسانی مستندات هیچ کد، تنظیمات یا مدل میزبان تغییر نکرده است.

**تغییرات بعد از 0.4.3:** 0.4.4 = Hybrid GPU؛ Native Draft Fix = کنترل صفحه خالی و ارسال اولین فرمان با انتخاب‌های فعلی. تست 250 assertion در ۱۳.۶، در کنار تست تاریخی 161 assertion.


<a id="native-draft"></a>
## ۱۳. تکمیل صفحه شروع گفتگوی جدید — Native Draft Fix (برای 0.4.4)

### ۱۳.۱. وضعیت نسخه و سازگاری
نسخه package همچنان **0.4.4** است؛ اصلاحیه Native Draft Fix یک hotfix محلی برای سورس دقیق نصب‌شده و OpenCode Desktop 2.4.5 / Electron است، نه نسخه semver جدید یا انتشار عمومی تأییدشده برای همه نسخه‌ها. در 0.4.3/0.4.4 پایه، ComposerPill تنها پس از ایجاد Session نمایش داده می‌شد؛ TitlebarItem در صفحه اولیه از مکانیزم ساخت Session خالی همراه directory picker و تأیید مدل استفاده می‌کرد. سپس کنترل‌ها به DOM صفحه new-session نیز اضافه شدند تا قبل از اولین پیام دیده شوند. در hotfix نهایی پرسیدن دوباره مسیر و مدل حذف شد؛ کاربر در محیط واقعی گزارش رضایت از نتیجه داده است. نصب عمومی روی دستگاه/Build دیگر همچنان نیازمند آزمون است.

### ۱۳.۲. کنترل‌ها و استفاده
در صفحه اول (بدون پیام قبلی)، همان پروژه و مسیر، worktree/branch، مدل، provider، Agent مثل Build/Plan و variant/Reasoning را در Composer بومی انتخاب کنید. اگر draft آماده و متن آن خالی است، روی Live voice بزنید؛ میکروفون و شنیدن فعال می‌شود. اولین فرمان صوتی پس از ASR (و مرور در شرایط تنظیم‌شده) از همان فرم اصلی OpenCode ارسال می‌شود. نیازی به پیام آزمایشی، انتخاب دوباره پروژه، انتخاب مجدد مدل یا تأیید اجباری مدل نیست. بعد از تشکیل Session، دکمه Composer معمولی و حالت‌های صوتی قبلی به کار ادامه می‌دهند.

کنترل‌های صفحه اولیه و نوار عنوان: Live voice، Speaker یا Headphone برای محافظ اکو/وقفه، Live voice settings برای دستگاه‌ها/پروفایل‌ها. تغییر Speaker/Headphone انتخاب میکروفون فیزیکی نیست؛ Audio devices را جداگانه تنظیم کنید. اگر متن قبلی در draft وجود دارد، ابتدا آن را بفرستید یا پاک کنید؛ افزونه متن قبلی را خودکار جایگزین نمی‌کند. اگر autoSend خاموش یا خروجی ASR نیازمند review است، همچنان مرور و تأیید متن لازم است؛ حذف تأیید **مدل** به معنی دور زدن بررسی زبان یا اجازه‌های ایجنت نیست.

### ۱۳.۳. دلیل تغییر و مسیر نخستین پیام
GUI SDK legacy در صفحه draft هنوز session ID و Composer API عمومی ندارد. به جای ایجاد session خالی با حدس مسیر و model، hotfix از Composer بومی این build استفاده می‌کند. مراحل:
- `findDraftTarget`: پیدا کردن یک صفحه visible یکتا با selectors نسخه 2.4.5: `[data-component="new-session"] [data-slot="new-session-composer"]`، `form[data-component="composer"]`، `[data-component="composer-editor"]` که isContentEditable باشد. کنترل‌های DOM با MutationObserver نصب می‌شوند؛ در صورت وجود ComposerPill تکراری درج نمی‌شود و با unmount حذف می‌شوند. Titlebar و دکمه draft به launchVoice متصل‌اند.
- `start(draft)` و IPC `startDraft`: ASR با تنظیم موقت بی‌خطر به نام `__livevoice_draft__`، بدون مدل/پروژه حدسی و بدون unload خارجی. engine در اولین ASR lazy راه‌اندازی می‌شود. draftRuntimeConfig سیاست Auto و releaseMode=off اعمال می‌کند و CPU صریح ASR یا CPU پیش‌فرض با inherit را رعایت می‌کند. سایر سیاست‌ها در اولین ASR مثل mode عادی اعمال نمی‌شوند. GPU طبق gpuFreeMiB و ظرفیت در صورت آزاد بودن؛ اگر فضا کم است CPU ممکن است انتخاب شود (حتی در حال Sequential معمولی). settings.json تغییر نمی‌کند.
- `turn` و `submitDraft`: قبل از ارسال native، engine متعلق به افزونه آزاد می‌شود. متن فقط به editor اصلی با insertText وارد می‌شود؛ یکتا بودن همان فرم و متن، focus و تغییر route بررسی می‌شوند؛ تنها یک click دکمه submit یا requestSubmit. نتیجه نامعلوم **تکرار خودکار نمی‌شود**. در صورت شکست، متن ممکن است برای بررسی دستی در editor بماند.
- انتظار برای session واقعی (حداکثر 120 ثانیه برای handoff و در محدوده timeout کل agent)، تأیید دقیق پیام user با `userMessageText` و `sameDraftText`، رد session نامرتبط یا تغییر selection. مدل و مسیر انتخاب‌شده توسط جریان native باقی می‌مانند؛ افزونه برای اولین پیام model ID را حدس نمی‌زند یا درخواست دوم نمی‌فرستد.
- انتظار پایان پاسخ با waitForAgent، سپس Stop مرحله draft و `start(null, first)` با Session و مدل حقیقی. پاسخ اول با همان تنظیمات TTS خوانده می‌شود و مابقی چرخه معمولی ادامه پیدا می‌کند. در اولین نوبت streaming صوت پیش از تکمیل پاسخ LLM انجام نمی‌شود، حتی اگر streamReply روشن باشد؛ از نوبت دوم Streaming مطابق Parallel/Hybrid یا پایان کامل مطابق Sequential انجام می‌شود. stop، timeout و تغییر session نباید پیام دوباره ارسال کنند و لغو ایجنت به‌صورت ضمنی انجام نمی‌شود.

این رفتار deliberate است: جلوگیری از ارسال به پروژه/مدل اشتباه و از unload ناخواسته در زمانی که provider هنوز در دسترس API عمومی نیست. مصرف CPU برای اولین ASR با VRAM کم و انتظار کامل اولین پاسخ محدودیت این مسیر است؛ نشانه خرابی Hybrid یا Sequential نیست.

### ۱۳.۴. نصب نسخه و hotfix
برای کاربران بسته 0.4.3، ارتقا به انتشار پایه 0.4.4 از پوشه استخراج‌شده بسته، همان روش upgrade.py در بخش ۴ با backup-before-0.4.4-* است. بسته پایه شامل package.json, gui-experimental.cjs, README-fa.md, test.cjs, upgrade.py است. **Native Draft Fix جایگزین installer عمومی یا بسته پایه نیست.** اسکریپت LiveVoice-Native-Draft-Fix.py تنها نسخه دقیق سورس 0.4.4 دریافت‌شده پس از اضافه کردن کنترل‌های صفحه جدید را می‌پذیرد. نصب آن روی 0.4.3 یا روی 0.4.4 پایه بدون وصله‌های رابط کاربری عمداً رد می‌شود. کاربر دیگر باید سورس و نسخه منطبق یا پورت آماده تأییدشده را دریافت کند؛ تغییر hash با ویرایش یا کپی دستی ممکن است رخ دهد.

پس از توقف LiveVoice و بستن Desktop:
~~~bash
python3 ~/Downloads/LiveVoice-Native-Draft-Fix.py --plugin-dir "/PATH/TO/INSTALLED/LIVEVOICE"
~~~
پیش‌فرض installer مسیر $HOME/LocalAI/OpenCode-LiveVoice-0.2.0 است، ولی مسیر واقعی نصب را برای دستگاه‌های دیگر مشخص کنید. installer hash فایل موجود را با نسخه مرجع مقایسه می‌کند، symlink را رد می‌کند، backup جداگانه gui-experimental.cjs.before-native-draft می‌سازد، payload و hash را بررسی می‌کند، در صورت وجود Node syntax-check و سپس جایگزینی atomic، و اگر از قبل نصب باشد بدون تغییر خارج می‌شود. settings.json، package.json، Manager، provider، مدل‌ها، Chrome و سرویس‌ها تغییر نمی‌کنند. برگشت:
~~~bash
python3 ~/Downloads/LiveVoice-Native-Draft-Fix.py --plugin-dir "/PATH/TO/INSTALLED/LIVEVOICE" --rollback
~~~
فقط فایل GUI به hash اصلی برمی‌گردد؛ rollback نسخه 0.4.4 کامل یا settings نیست. در هر دو جهت اگر فایل مقصد از زمان نصب تغییر کرده باشد، installer تغییر عمدی دیگری را overwrite نمی‌کند. بعد از نصب یا rollback Desktop را دوباره باز کنید. source و hash دقیق در سند توسعه پروژه، پیوست M ثبت شده‌اند.

### ۱۳.۵. تشخیص مشکلات صفحه اول
| نشانه | مسیر بررسی |
|---|---|
| دکمه قبل از پیام اول نیست | ثبت افزونه، نسخه میزبان، عنوان‌ها، selectors draft و خطاهای GUI؛ Titlebar fallback؛ نسخه 0.4.3 فقط Titlebar داشت. |
| دوباره پروژه/مدل می‌پرسد | GUI قدیمی یا build دیگری load شده؛ مسیر plugin list و hash فایل را مقایسه کنید؛ backup نسخه قبل همین رفتار را داشت. |
| Open a new conversation with a ready composer | صفحه draft آماده/visible نیست یا selector نسخه میزبان تغییر کرده؛ دوباره صفحه جدید را باز کنید؛ پورت مورد نیاز است. |
| The new conversation already has text / The draft changed | متن قبلی/تعویض draft؛ بررسی دستی و شروع در صفحه خالی؛ ارسال ناخواسته صورت نمی‌گیرد. |
| Native Send is unavailable / Native send could not be verified | وضعیت Send، مجوز، آماده بودن project و error میزبان را بررسی کنید؛ متن یا پیام موجود را ببینید؛ **دوباره خودکار ارسال نکنید**. |
| New session message did not match the voice transcript / Conversation changed | تغییر tab یا قالب message API غیرمنتظره؛ خواندن و ارسال اضافی متوقف می‌شود؛ نمونه message metadata بدون محتوای خصوصی ثبت شود. |
| اولین ASR روی CPU انجام شد | رفتار draft safe mode: provider ناشناخته و VRAM کم؛ نوبت دوم و metrics واقعی را بررسی کنید. |
| فقط پاسخ اول پس از تکمیل شنیده می‌شود | محدودیت طراحی native draft؛ نوبت‌های بعد و streamReply را بررسی کنید. |
| Stop وسط انتظار first reply | ضبط/صوت متوقف می‌شود، عملیات ایجنت ممکن است ادامه یابد؛ با کنترل خود OpenCode لغو کنید. |
| Installed GUI differs from the uploaded source | فایل دقیق نصب‌شده متفاوت است؛ هیچ چیز overwrite نشده. فایل فعلی را backup و برای اصلاح منطبق ارائه کنید. |

### ۱۳.۶. آزمون پذیرش و توسعه
- از صفحه کاملاً خالی، با پروژه A و مدل محلی شروع کنید و بدون ارسال دستی فرمان فارسی کوتاه بگویید؛ در UI پروژه، مدل، Agent و variant را چک کنید. فقط یک user message واقعی باید دیده شود؛ پاسخ متنی و سپس صوتی. نوبت دوم را نیز بررسی کنید. با پروژه B و مدل آنلاین، تغییر مدل از محلی به آنلاین، English و هدفون/بلندگو تکرار کنید.
- AutoSend روشن/خاموش، زبان مشکوک، draft دارای متن، Stop در زمان ASR/پاسخ، تغییر tab یا model هنگام انتقال، ناکافی بودن VRAM و دستگاه قطع‌شده را تست کنید؛ هیچ prompt اضافه یا unload خارجی غیرمجاز نباید رخ دهد.
- موفقیت گزارش‌شده کاربر و تست‌های محلی توسعه: syntax-check و **250 assertion** با SDK، audio.cpp و native composer شبیه‌سازی‌شده، شامل عدم unload در draft، حفظ تنظیمات، ASR CPU fallback، یک native submit، آزادسازی engine قبل از send، عدم duplicate prompt و انتقال به Session. نصب/نصب مجدد بدون تغییر/rollback در پوشه تست hash-match تأیید شدند. تست واقعی روی همه مدل‌ها و همه پیکربندی‌ها یا GPU واقعی با mocks اثبات نمی‌شود.
- نقاط توسعه: `draftRuntimeConfig`, `startDraft`, `findDraftTarget`, `launchVoice`, `submitDraft`, `sameDraftText`, `userMessageText`, `start`, `stop`, `waitForAgent`, `unmountDraftControls`. از هماهنگی epoch، heartbeat مالک و بررسی session جدید نگهداری کنید. UI legacy وابسته به DOM است، در نسخه‌های plugin.toml/Psychoscript باید پورت شود، نه تزریق بدون بررسی.
- در Hybrid: `hybridMode`, `hybridBudget`, `hybridDecision`, `hybridCanRetry`, `stopHybridEngine`, `ensureHybridEngine`, `prepareAgent`, `agentFinished`؛ برای race بین idle shutdown و درخواست جدید صبر خروج child لازم است. `main(ctx)` backend/IPC/فایل‌های تنظیمات و `setup(ctx)` renderer/device/session است. 

<a id="external-browse"></a>
## ۱۴. کنترل مرورگر واقعی کاربر با OpenCode Browse (اختیاری و مستقل)

LiveVoice فقط فرمان صوتی را به ایجنت می‌رساند. مرورگر خارجی محصول مستقل **OpenCode Browse 0.5.1**، شامل CLI/relay و Chrome extension و MCP است؛ بخشی از افزونه LiveVoice نیست. داشتن Chrome extension به تنهایی برای اتصال کافی نیست و وجود Browse در `opencode plugin list` انتظار نمی‌رود (این دستور افزونه‌های package را نشان می‌دهد، نه MCP). مرورگر داخلی OpenCode (`browser` در Code Mode) جدا از Chrome شخصی و login های آن است. `browse` نام MCP خارجی است. webfetch و websearch نیز با کنترل تب واقعی فرق دارند. MCP خارجی باید با رضایت کاربر به Chrome متصل باشد و اجازه‌های OpenCode/مرورگر همچنان برقرارند.

معماری: Voice یا text → OpenCode agent → execute/Code Mode (پیش‌فرض) → browse MCP → localhost relay (معمولاً 19988، به خروجی status توجه کنید) → extension → تب‌های Chrome واقعی. استفاده از مرورگر خارجی ممکن است از جلسات واردشده کاربر استفاده کند؛ صرفِ دیدن صفحه login در مرورگر داخلی اثبات logout Chrome نیست. دسترسی را محدود به کار مورد درخواست و تب/سایت مجاز کنید، login، پرداخت و کار حساس را بدون اجازه کاربر انجام ندهید. token pairing یا کلید API را در logs و گفتگو منتشر نکنید.

### ۱۴.۱ نصب و تشخیص
اگر از قبل متصل است نصب مجدد لازم نیست. برای نصب تازه فقط از منابع رسمی استفاده کنید و نسخه سازگار را بررسی کنید:
- https://opencode.ai/product/browse
- https://github.com/anomalyco/browse
- https://chromewebstore.google.com/detail/opencode-browse/mfnicocicmmlkpjnaffgihfjhdgjkdjg
- https://opencode.ai/docs/mcp-servers/
- https://opencode.ai/docs/tools/
- https://opencode.ai/docs/instructions/

~~~bash
command -v browse
browse --version
browse status
browse pair --list
opencode mcp list
~~~
اگر opencode در PATH نیست، CLI واقعی Desktop را اجرا کنید. در نسخه مورد آزمون 2.4.5، `browse status` می‌تواند opencode: not found ولی Agents: OpenCode، Extension: connected و MCP: connected بدهد؛ تفاوت PATH با وضعیت اتصال را در نظر بگیرید. اگر pairing قدیمی قطع شده است وضعیت Options افزونه و relay را بررسی کنید؛ برای pair مجدد مطابق مستندات رسمی `browse pair`، کد یک‌بارمصرف را فقط داخل مرورگر وارد کنید. بدون دلیل تنظیمات یا کلیدها را تغییر ندهید.

تست مستقیم روی سایت عمومی با رضایت کاربر:
~~~bash
browse navigate https://example.com/
~~~
اگر خروجی navigated:true و browser ID مرورگر خارجی و status مناسب را دیدید، CLI و relay عملیاتی‌اند. در OpenCode بگویید: «از سرور MCP با نام browse برای Chrome خارجی استفاده کن؛ ابتدا status را بررسی کن، با navigate وارد example.com شو و snapshot بگیر. از browser داخلی، webfetch یا websearch استفاده نکن و قبل از مشاهده زنده صفحه نتیجه‌گیری نکن.» اگر این فرمان موفق شد ولی درخواست کلی نه، مشکل انتخاب ابزار توسط مدل است، نه مدیریت منابع/ASR.

### ۱۴.۲ سیاست سراسری (اختیاری)
در OpenCode سازگار با global AGENTS.md فایل `$HOME/.config/opencode/AGENTS.md` را پس از backup فقط با یک عنوان یکتا تکمیل کنید؛ فایل موجود را پاک نکنید:
~~~markdown
## Browser selection policy

- Prefer the external Chrome browser through the MCP server named `browse` for browser automation.
- Use the `browse` MCP tools for navigation, interaction, screenshots, and authenticated browser sessions.
- Use the internal OpenCode `browser` only when explicitly requested or when the user approves a fallback.
- Do not silently substitute webfetch or websearch for browser interaction.
- Verify the current page before making claims about login status.
- If external browser access fails, check the Browse connection and report the actual error.
~~~
در گفتگوی جدید بدون نام ابزار تست کنید. سیاست فوق راهنمای مدل است نه تضمین اجباری انتخاب ابزار. وجود فقط ابزار execute در لیست ابزارهای native لزوماً غیبت MCP نیست؛ Code Mode ممکن است ابزارهای MCP را زیر namespace سرور ارائه کند. تغییر `codemode: false` می‌تواند ابزارهای سرور را مستقیم در اختیار مدل قرار دهد ولی هزینه توکن اضافی دارد؛ در محیط آزموده‌شده لازم نشد و اعمال نشده است. ابزار browser داخلی موجود باقی می‌ماند.

### ۱۴.۳ جداسازی خطاها
اگر CLI واقعی Chrome را باز می‌کند و MCP connected است اما مدل پنل داخلی را باز می‌کند، با prompt صریح و policy فوق بررسی کنید. اگر ابزار فراخوانی نشده، tool support / capability مدل و permissions / Code Mode را بررسی کنید. اگر CLI نمی‌تواند navigate، مشکل relay/extension/browser/network است. اگر صفحه واقعی نیاز به login دارد، کاربر در Chrome شخصی login می‌کند؛ از حدس بر اساس تاریخچه و افشای نشست اجتناب کنید. LiveVoice را برای این مشکل تغییر ندهید. در مدل‌های کوچک، حجم schema ابزارها و history ممکن است باعث رد context شود؛ این خطا از provider/guard است نه عیب TTS. برای آزمون از متن کوتاه یا context معتبر استفاده کنید.
