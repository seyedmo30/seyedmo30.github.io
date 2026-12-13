# Project Agent Instructions

## Persian Markdown writing rule

When creating or editing Persian Markdown documentation:

- Every sentence, paragraph, heading, and list item containing Persian prose MUST begin with a Persian word.
- Apply this to each sentence individually, including sentences within the same paragraph or list item.
- Ignore Markdown syntax when checking the first word: heading markers, bullet markers, numbering, blockquote markers, and emphasis delimiters do not count.
- Never start mixed Persian-English prose with an English word, inline code, a command, a file path, a URL, or a technical identifier. Introduce it naturally with an appropriate Persian word, such as «برای»، «دستور»، «فایل»، «تابع»، «سرویس»، or «پارامتر».
- Preserve technical names, identifiers, paths, URLs, and code exactly.
- Exempt fenced code blocks, indented code blocks, standalone commands, and entirely English sections or text.
- Before finishing, review the Markdown you created or modified and rewrite any mixed-language sentence that violates this rule.
- Use this rule for all future Persian Markdown documentation in this project.

Examples:

- Incorrect: `Redis` برای کش استفاده می‌شود.
- Correct: سرویس `Redis` برای کش استفاده می‌شود.
- Incorrect: - `DB_HOST` آدرس دیتابیس است.
- Correct: - پارامتر `DB_HOST` آدرس دیتابیس است.
- Incorrect: ## API برداشت
- Correct: ## رابط API برداشت

## راهنمای کلیدواژه‌های SEO

- برای مقاله‌هایی که مخاطب فارسی‌زبان در ایران دارند، عبارت‌های جست‌وجوی فارسی و انگلیسی مرتبط با موضوع را در `seoTitle`، `description` و `tags` به‌صورت طبیعی در نظر بگیر.
- عبارت‌هایی مانند «آموزش»، «مصاحبه»، «گولنگ»، `Go`، `Golang`، `tutorial` و `interview` را فقط وقتی به محتوای همان صفحه مربوط‌اند به کار ببر.
- عبارت‌های ترکیبی فارسی و انگلیسی را هم در نظر بگیر، چون کاربران ایرانی ممکن است عبارتی مثل «آموزش Golang»، «مصاحبه PostgreSQL»، «سوالات مصاحبه Go» یا «آموزش goroutine در Go» جست‌وجو کنند.
- ترکیب واژه‌ها و ترتیب فارسی و انگلیسی را با موضوع صفحه هماهنگ کن؛ برای نمونه، `مصاحبه‌ی PostgreSQL` و `PostgreSQL interview` دو عبارت متفاوت‌اند و فقط شکل‌های مرتبط را طبیعی در فراداده بیاور.
- کلیدواژه‌ها را متناسب با نیت جست‌وجوی همان مقاله انتخاب کن؛ همه‌ی عبارت‌های نمونه را به هر صفحه اضافه نکن و از تکرار غیرطبیعی بپرهیز.
- اگر کاربر خواست کلیدواژه‌ها بررسی شوند، عبارت‌های رایج در جست‌وجوی فارسی را بررسی کن و بدون داده‌ی معتبر ادعای حجم جست‌وجو نکن.
- برای فراداده فقط از فیلدهای پشتیبانی‌شده در `SEO.md` استفاده کن؛ فیلد frontmatter جداگانه‌ای به نام `keywords` تعریف نشده است.
- مقدار `seoTitle` برای عنوان HTML و شبکه‌های اجتماعی است و نباید تیترهای Markdown را تغییر دهد.

## هماهنگی تیترهای مقاله با فرادادهٔ SEO

- هر بار که فایل محتوایی تغییر می‌کند یا فرادادهٔ SEO آن بازبینی می‌شود، تیترهای سطح دوم و سوم مقاله (`##` و `###`) را بررسی کن.
- موضوع همهٔ این تیترها را به‌شکل طبیعی و خوانا در `description` پوشش بده تا توضیح صفحه بازتاب‌دهندهٔ بخش‌های مقاله باشد.
- اگر موضوع یکی از این تیترها برای موضوع اصلی مقاله یا هدف جست‌وجوی آن مهم است، آن را به‌شکل طبیعی در `seoTitle` یا `title` نیز بیاور.
- پس از تغییر، مطمئن شو `description`، `seoTitle` و `title` با تیترهای فعلی مقاله هماهنگ‌اند و عبارت‌ها صرفاً برای تکرار کلیدواژه کنار هم قرار نگرفته‌اند.
