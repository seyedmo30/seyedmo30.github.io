---
title: "آموزش الگوهای هم‌زمانی در Go؛ Concurrency Patterns2"
seoTitle: "آموزش الگوهای هم‌زمانی در Go؛ Concurrency Patterns"
description: "راهنمای عملی الگوهای هم‌زمانی Go؛ از Generator، Fan-In، Fan-Out، Pipeline و Worker Pool تا Cancellation، Backpressure، مدیریت خطا و طراحی سرویس‌های قابل اطمینان."
tags:
  - "Go"
  - "Concurrency"
  - "Goroutine"
  - "مصاحبه"
---

> [!abstract] خلاصهٔ مطلب
> الگوهای هم‌زمانی صرفاً روش‌های کار با channel نیستند؛ آن‌ها راهکارهایی برای مدیریت جریان داده، تعداد کارهای فعال، چرخهٔ عمر goroutine، خطا و فشار واردشده به منابع هستند.
>
> هدف اصلی، اجرای کارها به‌صورت هم‌زمان همراه با تضمین پایان‌پذیری، کنترل ظرفیت و رفتار مشخص در زمان خطا است.

## مفاهیم پایه؛ قبل از انتخاب پترن

مفهوم **هم‌زمانی (Concurrency)** به سازمان‌دهی چند کار مستقل با امکان پیشرفت هم‌پوشان اشاره دارد. مفهوم **موازی‌سازی (Parallelism)** به اجرای واقعی چند کار در یک لحظه، مثلاً روی چند هستهٔ CPU، اشاره دارد. اجرای چند goroutine الزاماً به معنای اجرای موازی یا سریع‌تر شدن برنامه نیست.

گوروتین (Goroutine) واحد اجرای سبک مدیریت‌شده توسط runtime زبان Go است. چنل (Channel) ابزار ارتباط و همگام‌سازی بین goroutineها است. برای حفاظت از وضعیت مشترک، ابزارهایی مانند `sync.Mutex`، `sync.RWMutex` و `sync/atomic` نیز وجود دارند.

![نقشهٔ مفهومی الگوهای هم‌زمانی](images/concurrency-patterns/pattern-map.svg)

### جهت و مالکیت چنل

| امضای چنل | مفهوم |
| --- | --- |
| `chan T` | ارسال و دریافت |
| `chan<- T` | فقط ارسال |
| `<-chan T` | فقط دریافت |

مالکیت channel یک قرارداد طراحی است و کامپایلر فقط جهت ارسال و دریافت را کنترل می‌کند. قاعدهٔ مناسب این است که مسئول بستن channel کسی باشد که می‌تواند تضمین کند دیگر هیچ ارسال‌کننده‌ای روی آن نمی‌نویسد.

- اگر تنها یک producer وجود دارد، همان producer معمولاً بعد از اتمام کار channel را می‌بندد.
- اگر چند producer وجود دارند، یک coordinator پس از پایان همهٔ آن‌ها channel مشترک را می‌بندد.
- اگر consumer دیگر داده نمی‌خواهد، باید درخواست توقف را از طریق `context` یا سیگنال جداگانه اعلام کند؛ نباید خودسرانه channel دادهٔ producer را ببندد.
- اگر هیچ مصرف‌کننده‌ای منتظر بسته شدن channel نیست و دیگر هیچ ارجاعی به آن باقی نمی‌ماند، بستن آن برای آزاد شدن حافظه الزامی نیست.

### تفاوت وضعیت‌های چنل

| وضعیت | ارسال | دریافت |
| --- | --- | --- |
| چنل بدون بافر | انتظار برای دریافت‌کننده | انتظار برای ارسال‌کننده |
| چنل با بافر غیرپر / غیرخالی | ارسال در صورت ظرفیت | دریافت در صورت وجود داده |
| چنل بسته‌شده | ایجاد panic | دریافت داده‌های باقی‌مانده؛ سپس zero value و `ok == false` |
| چنل nil | انتظار نامحدود | انتظار نامحدود |

> [!warning] تفاوت close با cancel
> فراخوانی چندبارهٔ `close(ch)` باعث panic می‌شود؛ فراخوانی چندبارهٔ `cancel()` مجاز است و پس از اولین فراخوانی اثر اضافه‌ای ندارد. بستن channel داده به معنای پایان ارسال است، نه متوقف کردن خودکار goroutineهای مرتبط.

### قرارداد مثال‌های این مستند

نمونه‌های کد، قطعه‌های مستقل یا توابع قابل ترکیب هستند و برای اختصار بخش `package` و `import` در بیشتر مثال‌ها حذف شده است. نمونه‌های دارای type parameter به Go 1.18 یا بالاتر نیاز دارند. نسخهٔ پیشنهادی برای اجرای همهٔ مثال‌ها Go 1.23 یا بالاتر، به‌همراه نسخهٔ سازگار از ماژول‌های `golang.org/x/sync` و `golang.org/x/time` است.

---

## پترن Generator — تولید جریان داده

الگوی Generator یک منبع داده را پشت رابطی برای مصرف تدریجی قرار می‌دهد. در پیاده‌سازی مبتنی بر channel، تابع معمولاً یک channel فقط‌خواندنی برمی‌گرداند و در goroutine جداگانه داده را تولید می‌کند. در صورت تولید دادهٔ محدود، می‌تواند بدون goroutine نیز پیاده‌سازی شود. در Go 1.23 به بعد، iteratorهای مبتنی بر تابع (`iter.Seq`) نیز برای پیمایش ترتیبی و تنبل گزینهٔ مناسبی هستند.

![جریان داده از Generator به Consumer](images/concurrency-patterns/generator.svg)

```go
func generator[T any](ctx context.Context, input []T) <-chan T {
    out := make(chan T)

    go func() {
        defer close(out)
        for _, item := range input {
            select {
            case <-ctx.Done():
                return
            case out <- item:
            }
        }
    }()
    return out
}
```

نمونهٔ مصرف‌کننده در حالتی که فقط به اولین نتیجه نیاز دارد:

```go
func handler(ctx context.Context) {
    ctx, cancel := context.WithCancel(ctx)
    defer cancel()

    for item := range generator(ctx, []int{1, 2, 3, 4}) {
        fmt.Println(item)
        if item == 1 {
            return
        }
    }
}
```

> [!example] موارد استفاده
> - پیمایش صفحه‌به‌صفحهٔ داده‌های API یا دیتابیس بدون نگه‌داری همهٔ آن‌ها در حافظه.
> - خواندن فایل‌های بزرگ، تولید شمارهٔ بلاک یا job برای workerها.
> - ساخت جریان دادهٔ آزمایشی یا منبع رویداد برای Pipeline.

> [!warning] اشتباه رایج
> اگر consumer زودتر از اتمام جریان خارج شود و producer امکان cancellation نداشته باشد، ممکن است producer برای همیشه در عملیات ارسال بماند. بافر بزرگ فقط احتمال بروز مشکل را کم می‌کند و جایگزین cancellation نیست.

برای داده‌های قابل پردازش در همان goroutine، یک حلقه، callback یا iterator معمولاً ساده‌تر از ساخت channel و goroutine است. برای جریان خطادار نیز می‌توان از `Result[T]` شامل مقدار و خطا یا از یک قرارداد جداگانه برای پایان و خطای نهایی استفاده کرد.

---

## پترن Fan-In — ادغام چند جریان

الگوی Fan-In چند channel ورودی را به یک جریان خروجی تبدیل می‌کند. هر ورودی می‌تواند حاصل یک worker، سرویس مستقل یا مرحلهٔ Pipeline باشد. خروجی معمولاً ترتیب تکمیل کارها را منعکس می‌کند و ترتیب سراسری ورودی‌ها تضمین نمی‌شود.

![ادغام خروجی چند منبع با Fan-In](images/concurrency-patterns/fan-in.svg)

```go
func merge[T any](ctx context.Context, inputs ...<-chan T) <-chan T {
    out := make(chan T)
    var wg sync.WaitGroup

    for _, input := range inputs {
        // Treat a nil input as an absent source.
        if input == nil {
            continue
        }
        wg.Add(1)
        go func(in <-chan T) {
            defer wg.Done()
            for {
                select {
                case <-ctx.Done():
                    return
                case item, ok := <-in:
                    if !ok {
                        return
                    }
                    select {
                    case <-ctx.Done():
                        return
                    case out <- item:
                    }
                }
            }
        }(input)
    }

    go func() {
        wg.Wait()
        close(out)
    }()
    return out
}
```

> [!example] موارد استفاده
> - ادغام نتایج درخواست به چند صرافی، سرویس RPC یا منبع دادهٔ مستقل.
> - جمع‌آوری خروجی چند worker در یک مرحلهٔ ذخیره‌سازی.
> - ادغام رویدادهای چند منبع برای پردازش یا نمایش مشترک.

> [!warning] اشتباه رایج
> هر goroutine واسط فقط مسئول اتمام کار خودش است و نباید channel مشترک را ببندد. بستن خروجی باید پس از اتمام همهٔ senderها انجام شود؛ در غیر این صورت احتمال `send on closed channel` وجود دارد.

اگر ترتیب ورودی‌ها اهمیت دارد، روی هر job شناسه یا sequence number بگذارید و در خروجی نتایج را با ترتیب مورد نیاز بازسازی کنید. برای لغو کامل زنجیره، producerهای ورودی نیز باید همان context یا یک سازوکار توقف سازگار را رعایت کنند.

---

## پترن Fan-Out — توزیع کار بین چند مصرف‌کننده

الگوی Fan-Out در شکل رایج پردازش کارها در Go، یک جریان ورودی را میان چند goroutine تقسیم می‌کند. چند مصرف‌کننده می‌توانند از یک channel مشترک بخوانند و نیازی به dispatcher یا channel مجزا برای هر worker نیست. هر ارسال موفق در این مدل توسط تنها یک دریافت‌کننده مصرف می‌شود.

![مقایسهٔ توزیع کار با انتشار پیام برای همه](images/concurrency-patterns/fan-out-vs-pubsub.svg)

تابع `square` در بخش Pipeline تعریف شده است و در اینجا سه نمونه از آن، ورودی یکسانی را مصرف می‌کنند:

```go
input := generator(ctx, []int{1, 2, 3, 4, 5, 6})

out1 := square(ctx, input)
out2 := square(ctx, input)
out3 := square(ctx, input)

for result := range merge(ctx, out1, out2, out3) {
    fmt.Println(result)
}
```

> [!example] موارد استفاده
> - پردازش مستقل فایل‌ها، بلاک‌ها یا پیام‌های صف.
> - اجرای هم‌زمان درخواست‌های شبکه برای کاهش زمان کل پردازش.
> - توزیع کارهای CPU-bound میان goroutineهای قابل اجرا روی چند هسته.

> [!warning] اشتباه رایج
> خواندن چند goroutine از یک channel، پیام را به همهٔ آن‌ها نمی‌رساند. برای رساندن یک رویداد به همهٔ مصرف‌کننده‌ها باید از Broadcast یا Publish–Subscribe استفاده کرد.

توزیع کار میان workerها الزاماً Round Robin نیست و عدالت یا ترتیب تکمیل تضمین نمی‌شود. همچنین اگر هر job به چند مرحله یا مقصد خاص وابسته است، dispatcher اختصاصی یا صف‌های تفکیک‌شده بر اساس کلید ممکن است مناسب‌تر باشند.

---

## پترن Pipeline — زنجیرهٔ مراحل پردازش

الگوی Pipeline جریان داده را به مجموعه‌ای از مراحل مستقل تبدیل می‌کند. هر مرحله داده را دریافت می‌کند، عملیات مشخصی انجام می‌دهد و نتیجه را برای مرحلهٔ بعدی می‌فرستد. مرحلهٔ منبع ورودی channel ندارد و مرحلهٔ مقصد ممکن است خروجی channel نداشته باشد. استفاده از channel و goroutine برای هر مرحله رایج است، اما تعریف Pipeline به آن محدود نمی‌شود.

![زنجیرهٔ پردازش داده و سیگنال توقف مشترک](images/concurrency-patterns/pipeline.svg)

```go
func square(ctx context.Context, in <-chan int) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for {
            select {
            case <-ctx.Done():
                return
            case n, ok := <-in:
                if !ok {
                    return
                }
                select {
                case <-ctx.Done():
                    return
                case out <- n * n:
                }
            }
        }
    }()
    return out
}
```

نمونهٔ ترکیب مراحل:

```go
func runPipeline(ctx context.Context) {
    ctx, cancel := context.WithCancel(ctx)
    defer cancel()

    source := generator(ctx, []int{1, 2, 3, 4})
    transformed := square(ctx, source)
    for n := range transformed {
        fmt.Println(n)
    }
}
```

> [!example] موارد استفاده
> - جریان پردازش بلاک‌چین: دریافت بلاک، استخراج تراکنش، اعتبارسنجی و ثبت واریز.
> - جریان ETL: خواندن داده، تبدیل، اعتبارسنجی و ذخیره‌سازی.
> - پردازش فایل، لاگ، تصاویر یا رویدادهای حجیم به‌صورت streaming.

> [!warning] اشتباه رایج
> دستور `for x := range in` فقط زمانی پایان می‌یابد که channel بسته و داده‌های بافر مصرف شده باشند. اگر upstream بسته نشود، خروج خودکار اتفاق نمی‌افتد؛ در مرحله‌ای که باید مستقل از upstream به cancellation پاسخ بدهد، دریافت را هم داخل `select` قرار دهید.

کندترین مرحله معمولاً ظرفیت کل Pipeline را محدود می‌کند. می‌توان مرحلهٔ کند را با Fan-Out موازی کرد و با Fan-In خروجی را تجمیع کرد. برای Pipeline خطادار، سیاست fail-fast یا ادامهٔ پردازش بعد از خطای یک آیتم را از ابتدا مشخص کنید. برای جریان مرتب، موازی کردن مرحله‌ها ممکن است نیاز به مرتب‌سازی مجدد ایجاد کند.

---

## پترن Worker Pool — مجموعهٔ محدود workerها

الگوی Worker Pool تعداد مشخصی goroutine مصرف‌کننده ایجاد می‌کند که jobهای متعدد را از یک صف می‌گیرند. هدف، استفادهٔ مجدد از workerها و محدود کردن تعداد کارهای هم‌زمان است. این الگو معمولاً Fan-Out را روی ورودی و Fan-In را روی خروجی ترکیب می‌کند.

![صف محدود، مجموعهٔ workerها و خروجی مشترک](images/concurrency-patterns/worker-pool.svg)

نمونهٔ زیر برای هر job یک نتیجه شامل مقدار یا خطا برمی‌گرداند. سیاست خطا از نوع best-effort است؛ خطای یک job باعث توقف سایر jobها نمی‌شود، مگر آنکه caller کل context را لغو کند.

```go
type Result[T any] struct {
    Value T
    Err   error
}

func workerPool[J, R any](
    ctx context.Context,
    jobs <-chan J,
    workers int,
    process func(context.Context, J) (R, error),
) (<-chan Result[R], error) {
    if workers <= 0 {
        return nil, fmt.Errorf("workers must be positive")
    }

    results := make(chan Result[R])
    var wg sync.WaitGroup
    wg.Add(workers)

    for i := 0; i < workers; i++ {
        go func() {
            defer wg.Done()
            for {
                select {
                case <-ctx.Done():
                    return
                case job, ok := <-jobs:
                    if !ok {
                        return
                    }
                    if ctx.Err() != nil {
                        return
                    }
                    value, err := process(ctx, job)
                    select {
                    case <-ctx.Done():
                        return
                    case results <- Result[R]{Value: value, Err: err}:
                    }
                }
            }
        }()
    }

    go func() {
        wg.Wait()
        close(results)
    }()
    return results, nil
}
```

نمونهٔ مصرف:

```go
func runWorkers(ctx context.Context) error {
    ctx, cancel := context.WithCancel(ctx)
    defer cancel()

    jobs := generator(ctx, []int{1, 2, 3, 4, 5})
    results, err := workerPool(ctx, jobs, 3,
        func(ctx context.Context, n int) (int, error) {
            return n * n, ctx.Err()
        },
    )
    if err != nil {
        return err
    }
    for result := range results {
        if result.Err != nil {
            fmt.Println("job failed:", result.Err)
            continue
        }
        fmt.Println(result.Value)
    }
    return ctx.Err()
}
```

> [!example] موارد استفاده
> - پردازش هزاران آدرس یا job بلاک‌چین با تعداد محدود درخواست‌های فعال.
> - اجرای پردازش‌های پس‌زمینه، ارسال اعلان، تولید گزارش و پردازش فایل.
> - محافظت از connection pool دیتابیس یا سرویس خارجی در برابر افزایش ناگهانی کار.

> [!warning] اشتباه رایج
> اگر main ابتدا `wg.Wait()` را اجرا کند و سپس تازه خواندن از `results` را شروع کند، workerها ممکن است برای ارسال نتیجه منتظر بمانند و هیچ‌وقت به `Done()` نرسند. خواندن خروجی باید هم‌زمان با اجرای workerها صورت بگیرد یا طراحی دیگری برای جمع‌آوری نتیجه وجود داشته باشد.

تعداد workerها را با اندازهٔ workload، CPU، latency، ظرفیت دیتابیس و سقف درخواست سرویس خارجی تنظیم کنید. برای CPU-bound، مقدار `runtime.GOMAXPROCS(0)` نقطهٔ شروع آزمایش است؛ برای I/O-bound، تعداد بیشتر می‌تواند مفید باشد، اما معیار نهایی باید benchmark و محدودیت downstream باشد.

برای شناسایی job در صورت خطا یا حفظ ترتیب، بهتر است `Result` دارای شناسهٔ job هم باشد. اگر لازم است همهٔ jobهای پذیرفته‌شده حتماً انجام شوند، cancellation فوری الگوی بالا کافی نیست و باید از shutdown همراه با drain، ثبت وضعیت یا صف پایدار استفاده کرد.

---

## پترن Semaphore — محدودسازی هم‌زمانی

الگوی Semaphore دسترسی هم‌زمان به یک منبع یا اجرای تعداد مشخصی عملیات را با permit محدود می‌کند. یک channel با بافر ثابت می‌تواند نقش سمافور شمارشی را بازی کند؛ ارسال به channel به معنی گرفتن مجوز و دریافت از آن به معنی آزاد کردن مجوز است.

![محدودسازی عملیات فعال با Semaphore](images/concurrency-patterns/semaphore.svg)

```go
func runLimited(
    ctx context.Context,
    jobs []int,
    limit int,
    process func(context.Context, int),
) error {
    if limit <= 0 {
        return fmt.Errorf("limit must be positive")
    }
    sem := make(chan struct{}, limit)
    var wg sync.WaitGroup

    for _, job := range jobs {
        if err := ctx.Err(); err != nil {
            wg.Wait()
            return err
        }
        // Acquire before starting a goroutine.
        select {
        case <-ctx.Done():
            wg.Wait()
            return ctx.Err()
        case sem <- struct{}{}:
        }

        wg.Add(1)
        go func(job int) {
            defer wg.Done()
            defer func() { <-sem }()
            if ctx.Err() == nil {
                process(ctx, job)
            }
        }(job)
    }
    wg.Wait()
    return ctx.Err()
}
```

نمونهٔ بالا صرفاً محدودیت هم‌زمانی را نشان می‌دهد و callback آن خروجی یا خطا ندارد. برای عملیات خطادار می‌توان از `errgroup` یا سازوکار جمع‌آوری نتیجه استفاده کرد.

> [!example] موارد استفاده
> - محدود کردن تعداد HTTP requestهای فعال برای یک provider.
> - محدودسازی تعداد upload، دانلود یا اتصال به یک منبع مشترک.
> - محدودسازی مجموع هزینهٔ عملیات با سمافور وزنی، مثلاً با `golang.org/x/sync/semaphore`.

> [!warning] اشتباه رایج
> اگر ابتدا برای صد هزار job گوروتین بسازید و داخل هر goroutine permit بگیرید، تعداد عملیات فعال محدود می‌شود، اما صد هزار goroutine ممکن است ساخته شوند. برای کنترل تعداد goroutineهای منتظر، مجوز را پیش از شروع goroutine بگیرید یا از Worker Pool استفاده کنید.

سمافور با ظرفیت یک نقش mutual exclusion را ایفا می‌کند، اما از نظر API، رفتار و کاربرد معادل کامل `sync.Mutex` نیست. برای محافظت از یک map یا وضعیت کوچک مشترک، معمولاً Mutex مناسب‌تر و خواناتر است. چنل سمافور در طول استفاده نباید بسته شود؛ هر مجوز گرفته‌شده باید دقیقاً یک بار آزاد شود.

### تفاوت Worker Pool، Semaphore و Rate Limiter

| الگو | محدودیت اصلی | نمونه |
| --- | --- | --- |
| Worker Pool | تعداد workerهای فعال و صف کار | ۱۰ worker برای پردازش بلاک‌ها |
| Semaphore | تعداد یا وزن عملیات فعال | حداکثر ۱۰ درخواست هم‌زمان |
| Rate Limiter | نرخ شروع عملیات در واحد زمان | حداکثر نرخ میانگین ۵ درخواست بر ثانیه با burst مشخص |

سمافور با ظرفیت ۱۰ به معنای ۱۰ درخواست در ثانیه نیست؛ اگر هر درخواست ۱۰ میلی‌ثانیه طول بکشد، نرخ شروع عملیات می‌تواند بسیار بالاتر باشد. اگر provider هم سقف نرخ و هم سقف concurrency دارد، هر دو محدودیت را اعمال کنید و در صورت اشتراک quota میان چند replica، محدودیت محلی هر replica را کافی فرض نکنید.

---

## پترن For-Select-Done — حلقهٔ قابل لغو

الگوی For-Select-Done برای goroutineهایی مناسب است که باید از چند منبع رویداد دریافت کنند و تا زمان بسته شدن ورودی‌ها یا اعلام cancellation به کار ادامه دهند.

```go
func consume(ctx context.Context, ch1, ch2 <-chan int) error {
    for ch1 != nil || ch2 != nil {
        select {
        case <-ctx.Done():
            return ctx.Err()
        case n, ok := <-ch1:
            if !ok {
                ch1 = nil
                continue
            }
            fmt.Println("source 1:", n)
        case n, ok := <-ch2:
            if !ok {
                ch2 = nil
                continue
            }
            fmt.Println("source 2:", n)
        }
    }
    return ctx.Err()
}
```

در این مثال، پس از بسته شدن هر ورودی، متغیر محلی آن `nil` می‌شود تا case مربوط به آن غیرفعال شود. وقتی هر دو ورودی غیرفعال شوند، حلقه پایان می‌یابد.

> [!example] موارد استفاده
> - پردازش رویدادهای چند stream همراه با shutdown.
> - اجرای scheduler با `time.Ticker`، سیگنال پایان و channel فرمان.
> - ساخت event loop برای مدیریت پیام‌های داخلی یک سرویس.

> [!warning] اشتباه رایج
> خواندن از channel بسته‌شده بعد از تخلیهٔ بافر همواره بدون انتظار آماده است. اگر `ok` را بررسی نکنید، حلقه ممکن است پیوسته zero value دریافت کند و CPU مصرف شود.
>
> قرار دادن `ctx.Done()` در اولین case به آن اولویت نمی‌دهد. اگر چند case آماده باشند، انتخاب میان آن‌ها شبه‌تصادفی است. همچنین `break` بدون label داخل `select` فقط از همان `select` خارج می‌شود، نه از حلقهٔ `for`.

اگر قبل از انتخاب لازم است cancellation بررسی شود، می‌توان `ctx.Err()` را قبل از `select` بررسی کرد؛ اما لغو شدن هم‌زمان با ارسال یا دریافت همچنان ممکن است. برای تضمین سخت‌گیرانهٔ عدم پذیرش کار بعد از shutdown، به هماهنگی صریح وضعیت پذیرش کار نیاز است.

---

## پترن Cancellation — توقف مشارکتی goroutine

در Go هیچ API عمومی برای kill کردن مستقیم یک goroutine دیگر وجود ندارد. توقف باید مشارکتی (Cooperative Cancellation) باشد؛ یعنی goroutine پس از دریافت سیگنال توقف، از عملیات خود خارج شود و منابع را آزاد کند.

![تفاوت سیگنال توقف و انتظار برای پایان goroutine](images/concurrency-patterns/cancellation.svg)

```go
func runCancelable(ctx context.Context, jobs <-chan int) error {
    for {
        select {
        case <-ctx.Done():
            return ctx.Err()
        case job, ok := <-jobs:
            if !ok {
                return ctx.Err()
            }
            if err := ctx.Err(); err != nil {
                return err
            }
            fmt.Println(job)
        }
    }
}
```

> [!example] موارد استفاده
> - قطع کار وابسته به HTTP request هنگام قطع اتصال یا پایان deadline.
> - متوقف کردن Pipeline پس از خطا یا خروج زودهنگام consumer.
> - متوقف کردن background worker هنگام shutdown سرویس.

> [!danger] اشتباه رایج
> فراخوانی `cancel()` منتظر پایان goroutineها نمی‌ماند. اگر لازم است مطمئن شوید همهٔ آن‌ها خارج شده‌اند، باید از `WaitGroup`، `errgroup.Wait()` یا سیگنال پایان جداگانه استفاده کنید.

لغو context نمی‌تواند تابعی را که به context توجه نمی‌کند متوقف کند. در فراخوانی‌های شبکه از `http.NewRequestWithContext`، در SQL از `QueryContext` یا `ExecContext` و در gRPC از context درخواست استفاده کنید. در حلقه‌های CPU-bound طولانی نیز در نقاط مناسب cancellation را بررسی کنید.

برای ساخت context فرزند از `context.WithCancel`، `context.WithTimeout` یا `context.WithDeadline` استفاده کنید و تابع cancel برگشتی را در همهٔ مسیرهای خروج فراخوانی کنید. اگر علت لغو مهم است، در Go 1.20 به بعد `context.WithCancelCause` و `context.Cause` در دسترس هستند.

برای توقف سادهٔ داخلی می‌توان یک `done := make(chan struct{})` ساخت و آن را یک بار بست؛ بسته شدن آن سیگنال broadcast برای همهٔ دریافت‌کننده‌ها است. اگر چند نقطه اختیار توقف دارند، `sync.Once` می‌تواند فراخوانی close را یک‌بار اجرا کند، اما جایگزین هماهنگی senderهای channel داده نیست.

---

## پترن Timeout — محدودسازی زمان عملیات

الگوی Timeout سقف زمانی قابل قبول برای یک عملیات یا انتظار برای نتیجه را تعیین می‌کند. در سطح سرویس‌ها معمولاً بهتر است deadline با context به لایهٔ پایین‌تر منتقل شود تا عملیات واقعی نیز فرصت توقف داشته باشد.

```go
func withTimeout[T any](
    ctx context.Context,
    timeout time.Duration,
    operation func(context.Context) (T, error),
) (T, error) {
    ctx, cancel := context.WithTimeout(ctx, timeout)
    defer cancel()
    return operation(ctx)
}
```

نمونهٔ بالا فقط زمانی در موعد مقرر پایان می‌یابد که callback به cancellation پاسخ بدهد. در صورتی که عملیات خارجی اثر جانبی داشته باشد، پایان deadline نیز ثابت نمی‌کند که عملیات انجام نشده است.

برای محدود کردن انتظار دریافت از یک channel بدون اجرای عملیات تازه:

```go
func receiveWithin[T any](
    ctx context.Context,
    ch <-chan T,
    timeout time.Duration,
) (T, error) {
    var zero T
    timer := time.NewTimer(timeout)
    defer timer.Stop()

    select {
    case <-ctx.Done():
        return zero, ctx.Err()
    case <-timer.C:
        return zero, context.DeadlineExceeded
    case value, ok := <-ch:
        if !ok {
            return zero, io.EOF
        }
        return value, nil
    }
}
```

> [!example] موارد استفاده
> - محدود کردن مدت درخواست به سرویس بیرونی، دیتابیس یا RPC.
> - جلوگیری از انتظار نامحدود برای دریافت پاسخ worker.
> - تعریف deadline کلی یک request و بودجهٔ زمانی زیرعملیات آن.

> [!warning] اشتباه رایج
> استفاده از `select` همراه با `time.After` فقط انتظار caller را محدود می‌کند. اگر عملیات اصلی در goroutine جداگانه اجرا شود و سیگنال توقف را رعایت نکند، ممکن است پس از timeout همچنان فعال بماند.

در حلقه‌های پرتکرار، ساخت `time.After` در هر دور به معنی ایجاد تایمر جدید و معمولاً تعریف timeout تازه برای همان دور است. از Go 1.23 به بعد با semantics جدید تایمرها، تایمرهای بدون ارجاع قابل جمع‌آوری توسط GC هستند؛ بنابراین ادعای memory leak همیشگی برای `time.After` درست نیست. اگر هدف timeout کلی یا استفادهٔ مجدد از timer است، از context دارای deadline یا `time.NewTimer` مناسب استفاده کنید. رفتار نسخه‌های قدیمی می‌تواند به نسخهٔ زبان در `go.mod` و تنظیمات `GODEBUG` وابسته باشد.

---

## پترن Backpressure — کنترل فشار تولیدکننده

اگر سرعت تولید داده بیشتر از ظرفیت مصرف‌کننده باشد، باید مشخص شود با داده‌های اضافه چه می‌کنیم. الگوی Backpressure از رشد کنترل‌نشدهٔ صف، مصرف حافظه و افزایش latency جلوگیری می‌کند.

![رفتار سیستم در زمان پر شدن صف](images/concurrency-patterns/backpressure.svg)

```go
func enqueue[T any](ctx context.Context, queue chan<- T, job T) error {
    select {
    case <-ctx.Done():
        return ctx.Err()
    case queue <- job:
        return nil
    }
}
```

| سیاست | رفتار در زمان پر شدن صف | کاربرد |
| --- | --- | --- |
| Block | انتظار تا آزاد شدن ظرفیت یا cancellation | کارهایی که نباید بی‌صدا حذف شوند |
| Reject | رد درخواست با خطای مشخص | کنترل overload در API |
| Drop | حذف عمدی داده طبق قرارداد | داده‌های نمونه‌برداری یا telemetry |
| Coalesce | ادغام داده‌ها یا نگه‌داری آخرین وضعیت برای هر کلید | تازه‌سازی snapshot قیمت |
| Durable Queue | انتقال مسئولیت نگه‌داری به صف یا ذخیره‌ساز پایدار | ثبت واریز، سفارش و jobهای حساس |

> [!example] موارد استفاده
> - محافظت از سرویس مقصد هنگامی که تولیدکننده سریع‌تر از مصرف‌کننده است.
> - محدود کردن حجم صف workerها، جلوگیری از OOM و کنترل latency.
> - ایجاد سیاست صریح overload برای API و background jobها.

> [!warning] اشتباه رایج
> افزایش `buffer` بدون محدودیت، مشکل ظرفیت سیستم را حل نمی‌کند؛ صرفاً زمان رسیدن به اشباع را تغییر می‌دهد. بافر channel نیز داده را روی دیسک ذخیره نمی‌کند و پس از crash از بین می‌رود.

برای مثال اگر به‌صورت پایدار ۱۰۰ job در ثانیه تولید شود و ظرفیت مصرف‌کننده ۸۰ job در ثانیه باشد، صف تقریباً ۲۰ job در هر ثانیه بزرگ‌تر می‌شود تا زمانی که سیاست overload اعمال شود. برای تخمین اندازهٔ صف، نرخ ورود، زمان انتظار هدف، اندازهٔ پیام و burst واقعی را بررسی کنید.

---

## پترن Drop — ارسال غیرمسدودکننده

الگوی Drop اجازه می‌دهد اگر ارسال فوری ممکن نبود، داده عمداً کنار گذاشته شود. این رفتار با `select` و شاخهٔ `default` قابل پیاده‌سازی است.

```go
func trySend[T any](queue chan<- T, value T) bool {
    select {
    case queue <- value:
        return true
    default:
        return false
    }
}
```

> [!example] موارد استفاده
> - حذف نمونه‌های قدیمی یا اضافی telemetry در سامانه‌ای با تحمل از دست رفتن داده.
> - تازه‌سازی best-effort رابط کاربری یا اعلان‌های غیرضروری.
> - محافظت از مسیر اصلی سرویس در برابر یک خروجی غیرحیاتی و کند.

> [!danger] اشتباه رایج
> برای رویدادهای مالی، واریز بلاک‌چین، سفارش‌ها یا هر داده‌ای که از دست رفتن آن باعث نقض قرارداد کسب‌وکار می‌شود، حذف بی‌صدای پیام انتخاب مناسبی نیست.

الگوی بالا دادهٔ جدید را حذف می‌کند، نه قدیمی‌ترین دادهٔ صف را. اگر آخرین وضعیت اهمیت بیشتری دارد، الگوی latest-value یا coalescing با یک مالک مشخص برای state طراحی کنید. برای channel بدون بافر، ارسال غیرمسدودکننده فقط در صورت آماده بودن receiver موفق می‌شود.

فراخوانی `trySend` روی channel بسته ممکن است panic ایجاد کند؛ وجود `default` از ارسال به channel بسته محافظت نمی‌کند. برای صف‌هایی که داده را حذف می‌کنند، تعداد پیام‌های dropped را ثبت کنید و دربارهٔ رفتار در شرایط overload تصمیم صریح بگیرید.

---

## پترن Publish–Subscribe و Tee — انتشار یک رویداد برای چند مقصد

در Publish–Subscribe، تولیدکننده رویداد را منتشر می‌کند و هر subscriber واجد شرایط می‌تواند نسخهٔ منطقی آن را دریافت کند. الگوی Tee نمونهٔ ساده‌ای از تکثیر جریان به دو خروجی است؛ در مقابل Fan-Out مبتنی بر صف کار، هر job تنها توسط یک مصرف‌کننده برداشته می‌شود.

```go
func tee[T any](ctx context.Context, in <-chan T) (<-chan T, <-chan T) {
    left := make(chan T)
    right := make(chan T)
    go func() {
        defer close(left)
        defer close(right)
        for {
            select {
            case <-ctx.Done():
                return
            case value, ok := <-in:
                if !ok {
                    return
                }
                a, b := left, right
                for i := 0; i < 2; i++ {
                    select {
                    case <-ctx.Done():
                        return
                    case a <- value:
                        a = nil
                    case b <- value:
                        b = nil
                    }
                }
            }
        }
    }()
    return left, right
}
```

> [!example] موارد استفاده
> - رساندن رویداد تغییر قیمت به دو مصرف‌کنندهٔ مستقل، مانند dashboard و سیستم هشدار.
> - انتشار رویدادهای دامنه برای چند ماژول یا سرویس مستقل.
> - تکثیر جریان داده برای دو مرحلهٔ پردازش یا تحلیل متفاوت.

> [!warning] اشتباه رایج
> نمونهٔ Tee بالا منتظر هر دو مصرف‌کننده می‌ماند؛ اگر یکی کند یا غیرفعال شود، جریان متوقف خواهد شد. هر دو خروجی باید هم‌زمان مصرف شوند یا سیاست cancellation، بافر، حذف و قطع اشتراک صریح باشد. اگر cancellation بین دو ارسال رخ دهد، ممکن است فقط یک subscriber پیام را دریافت کند؛ این انتشار اتمیک نیست.

ارسال یک pointer، map یا slice به چند مصرف‌کننده باعث کپی عمیق داده نمی‌شود. اگر subscriberها داده را تغییر می‌دهند، باید مالکیت، immutable بودن یا کپی مناسب را تضمین کنید.

برای Pub/Sub واقعی با subscriber پویا، مدیریت subscribe و unsubscribe، بستن صف هر subscriber، رفتار subscriber کند و ظرفیت صف را در نظر بگیرید. برای انتشار بین سرویس‌ها یا نیاز به replay، acknowledgment و پایداری داده، از یک message broker متناسب با نیاز استفاده کنید؛ channel داخلی Go به‌تنهایی این تضمین‌ها را ندارد.

---

## پترن Errgroup — مدیریت گروهی خطا و چرخهٔ عمر

بستهٔ `golang.org/x/sync/errgroup` برای اجرای چند زیرعملیات مرتبط و انتظار برای پایان همهٔ آن‌ها کاربرد دارد. در حالت `WithContext`، اولین خطای غیرnil باعث لغو context گروه می‌شود و `Wait` پس از خروج تمام goroutineهای ثبت‌شده، اولین خطای دریافتی را برمی‌گرداند.

```go
func fetchAll[T any](
    ctx context.Context,
    ids []int,
    limit int,
    fetch func(context.Context, int) (T, error),
) ([]T, error) {
    if limit <= 0 {
        return nil, fmt.Errorf("limit must be positive")
    }
    g, groupCtx := errgroup.WithContext(ctx)
    g.SetLimit(limit)
    results := make([]T, len(ids))

    for i, id := range ids {
        if groupCtx.Err() != nil {
            break
        }
        i, id := i, id
        g.Go(func() error {
            if err := groupCtx.Err(); err != nil {
                return err
            }
            value, err := fetch(groupCtx, id)
            if err != nil {
                return fmt.Errorf("fetch %d: %w", id, err)
            }
            results[i] = value
            return nil
        })
    }

    if err := g.Wait(); err != nil {
        return nil, err
    }
    if err := ctx.Err(); err != nil {
        return nil, err
    }
    return results, nil
}
```

در این مثال، هر goroutine روی index جداگانهٔ یک slice از قبل تخصیص‌یافته می‌نویسد و خواندن نتیجه پس از `Wait` انجام می‌شود. این روش بدون channel خروجی، ترتیب نتیجه‌ها را نیز مطابق ورودی حفظ می‌کند؛ به شرط آنکه callbackها وضعیت مشترک ناایمن نداشته باشند.

> [!example] موارد استفاده
> - اجرای هم‌زمان چند RPC که موفقیت همهٔ آن‌ها برای پاسخ نهایی ضروری است.
> - اجرای زیرعملیات وابسته به یک request و توقف کارهای باقی‌مانده در اولین خطا.
> - جایگزینی کد دستی `WaitGroup` به‌همراه channel خطا و cancellation در سناریوی fail-fast.

> [!warning] اشتباه رایج
> فراخوانی `g.Go` پس از رسیدن به سقف `SetLimit` منتظر آزاد شدن ظرفیت می‌ماند و این انتظار ذاتاً context-aware نیست. اگر taskهای فعال برای انجام کار به taskهای هنوز شروع‌نشده وابسته باشند، امکان deadlock وجود دارد.
>
> پس از `g.Wait()`، حتی در مسیر موفق نیز context ساخته‌شده توسط `WithContext` لغو می‌شود. برای مرحلهٔ بعدی، context اصلی یا context تازهٔ مناسب را استفاده کنید.

برای جمع‌آوری همهٔ خطاها یا partial result، الگوی fail-fast همیشه مناسب نیست؛ می‌توان از `Result` برای هر job و در صورت نیاز `errors.Join` برای تجمیع خطاها استفاده کرد. برای کارهای بدون خطا، یک `sync.WaitGroup` ساده کفایت می‌کند. بستهٔ errgroup نیز جایگزین panic recovery نیست.

---

## پترن Rate Limiter — محدودسازی نرخ شروع عملیات

الگوی Rate Limiter کنترل می‌کند در هر بازهٔ زمانی با چه نرخی عملیات آغاز شود. پکیج `golang.org/x/time/rate` از الگوریتم token bucket استفاده می‌کند؛ پارامتر burst اجازه می‌دهد تا سقف ظرفیت موجود، چند عملیات در فاصلهٔ کوتاه مجاز باشند.

```go
// Create once and share between callers of the same provider.
var providerLimiter = rate.NewLimiter(rate.Limit(5), 1)

func callLimited(ctx context.Context, operation func(context.Context) error) error {
    if err := providerLimiter.Wait(ctx); err != nil {
        return err
    }
    return operation(ctx)
}
```

در این نمونه، نرخ بلندمدت ۵ permit در ثانیه با burst برابر یک تنظیم شده است. این تنظیم الزاماً معادل سهمیهٔ دقیق یک provider با پنجرهٔ زمانی ثابت نیست. تابع `operation` نمایندهٔ فراخوانی سرویس واقعی است.

> [!example] موارد استفاده
> - رعایت سقف API صرافی، سرویس بلاک‌چین یا سرویس ارسال پیام.
> - کاهش احتمال HTTP 429 و جلوگیری از burst بیش‌ازحد درخواست‌ها.
> - اعمال سهمیهٔ مجزا برای هر provider یا tenant.

> [!warning] اشتباه رایج
> اگر به ازای هر درخواست یک limiter تازه بسازید، سهمیهٔ مشترک ایجاد نمی‌شود. همچنین اگر نرخ provider برحسب وزن یا credit است، باید وزن درخواست را لحاظ کنید؛ شمارش سادهٔ درخواست کافی نیست.

برای سقف مشترک بین چند replica، از limiter توزیع‌شده یا تقسیم بودجهٔ معتبر استفاده کنید. برای جلوگیری از اشباع connectionها نیز ممکن است علاوه بر rate limiting به semaphore نیاز باشد.

---

## پترن Retry — تلاش مجدد کنترل‌شده

الگوی Retry به معنی اجرای مجدد عملیات در صورت خطای قابل بازیابی است. این الگو معمولاً با exponential backoff، jitter، تعداد تلاش محدود و deadline کلی ترکیب می‌شود تا سیستم در زمان خطا فشار مضاعف به سرویس مقصد وارد نکند.

```go
func retry(
    ctx context.Context,
    attempts int,
    base, maxDelay time.Duration,
    retryable func(error) bool,
    operation func(context.Context) error,
) error {
    if attempts < 1 || base <= 0 || maxDelay < base {
        return fmt.Errorf("invalid retry policy")
    }
    delay := base
    for i := 0; i < attempts; i++ {
        if err := ctx.Err(); err != nil {
            return err
        }
        err := operation(ctx)
        if err == nil {
            return nil
        }
        if i == attempts-1 || !retryable(err) {
            return err
        }
        // Full jitter: random wait between zero and delay.
        wait := time.Duration(rand.Int63n(int64(delay)))
        timer := time.NewTimer(wait)
        select {
        case <-ctx.Done():
            timer.Stop()
            return ctx.Err()
        case <-timer.C:
        }
        if delay > maxDelay/2 {
            delay = maxDelay
        } else {
            delay *= 2
        }
    }
    return nil // Unreachable for a valid retry policy.
}
```

در نمونهٔ بالا از `math/rand` برای jitter استفاده شده است. تعداد `attempts` شامل تلاش اول است. سیاست retryable باید بر اساس معنای خطا در سرویس مقصد تعریف شود؛ برای HTTP، در صورت دریافت `Retry-After` معتبر، زمان اعلام‌شدهٔ سرور را نیز رعایت کنید. نمونهٔ بالا پردازش header را پیاده‌سازی نمی‌کند.

> [!example] موارد استفاده
> - خطاهای موقت شبکه، پاسخ 429 یا برخی پاسخ‌های 5xx در عملیات قابل تکرار.
> - اجرای دوبارهٔ درخواست خواندن داده از provider بعد از قطعی کوتاه‌مدت.
> - retry تراکنش دیتابیس در خطاهای خاص serialization یا deadlock، با اجرای مجدد کل تراکنش.

> [!danger] اشتباه رایج
> انجام retry روی عملیات دارای اثر جانبی بدون idempotency خطرناک است. برای مثال اگر درخواست برداشت یا ثبت سفارش timeout شود، ممکن است عملیات در سرویس مقصد موفق شده باشد و تکرار آن موجب ثبت دوباره شود.

برای عملیات حساس از idempotency key، شناسهٔ یکتا، کنترل وضعیت و deduplication مناسب استفاده کنید. الگوی Retry به‌تنهایی تضمین exactly-once نمی‌دهد. همچنین از چند لایهٔ retry مستقل بدون بودجهٔ مشترک پرهیز کنید؛ حاصل‌ضرب تلاش‌های آن‌ها می‌تواند فشار زیادی ایجاد کند.

---

## پترن Singleflight — جلوگیری از اجرای هم‌زمان درخواست تکراری

الگوی Singleflight درخواست‌های هم‌زمان با کلید یکسان را در محدودهٔ یک `Group` تجمیع می‌کند تا فقط یک اجرای مشترک انجام شود. سایر callerها همان نتیجه یا خطا را دریافت می‌کنند.

```go
var group singleflight.Group

func loadPrice(
    ctx context.Context,
    sharedCtx context.Context,
    key string,
    fetch func(context.Context, string) (any, error),
) (any, error) {
    if err := ctx.Err(); err != nil {
        return nil, err
    }
    result := group.DoChan(key, func() (any, error) {
        workCtx, cancel := context.WithTimeout(sharedCtx, 2*time.Second)
        defer cancel()
        return fetch(workCtx, key)
    })
    select {
    case <-ctx.Done():
        return nil, ctx.Err()
    case r := <-result:
        return r.Val, r.Err
    }
}
```

پارامتر `sharedCtx` باید به چرخهٔ عمر عملیات مشترک یا سرویس مربوط باشد، نه به context مختص اولین caller. برای کلید یکسان، قرارداد fetch، سطح مجوز و محدودهٔ داده نیز باید یکسان باشند.

> [!example] موارد استفاده
> - جلوگیری از cache stampede هنگام منقضی شدن یک کلید Redis یا cache داخلی.
> - دریافت یک snapshot قیمت یکسان برای چند درخواست هم‌زمان.
> - جلوگیری از RPCهای تکراری برای یک کلید مشخص در یک instance.

> [!warning] اشتباه رایج
> الگوی Singleflight یک cache نیست؛ بعد از اتمام اجرای مشترک، درخواست بعدی می‌تواند دوباره fetch انجام دهد. همچنین channel برگشتی از `DoChan` بسته نمی‌شود و نباید با `range` تا زمان بسته شدن خوانده شود.

لغو انتظار یک caller در نمونهٔ بالا، عملیات مشترک را لغو نمی‌کند. عملیات مشترک بودجهٔ زمانی خودش را دارد و بعد از خروج همهٔ callerها نیز ممکن است تا پایان همان بودجه ادامه پیدا کند. برای حذف درخواست تکراری بین چند instance، singleflight محلی کافی نیست.

---

## پترن Resource Pool — استفادهٔ مجدد از منابع

الگوی Resource Pool منابعی با هزینهٔ ساخت یا محدودیت ظرفیت را مدیریت می‌کند تا عملیات مختلف بتوانند از آن‌ها استفادهٔ مجدد کنند. برخلاف Worker Pool که مجموعه‌ای از اجراکننده‌های job است، Resource Pool معمولاً منابعی مانند connection یا buffer را در اختیار caller قرار می‌دهد.

> [!example] موارد استفاده
> - استفاده از connection pool دیتابیس با `database/sql`.
> - استفاده از connectionهای HTTP با `http.Transport` و یک client مشترک.
> - استفادهٔ مجدد از objectهای موقت با `sync.Pool` در مسیرهای حساس به allocation.

> [!warning] اشتباه رایج
> بستهٔ `sync.Pool` یک pool با ظرفیت ثابت، سازوکار lease یا تضمین باقی ماندن object نیست؛ runtime می‌تواند آیتم‌های آن را حذف کند. برای محدود کردن تعداد connectionها از pool مخصوص منبع یا semaphore استفاده کنید، نه از `sync.Pool`.

در `database/sql` یک `*sql.DB` معمولاً نمایندهٔ pool است و برای استفادهٔ هم‌زمان طراحی شده است. ظرفیت را با تنظیماتی مانند `SetMaxOpenConns` و `SetMaxIdleConns` کنترل کنید؛ باز کردن `sql.DB` تازه برای هر درخواست معمولاً اشتباه است. در HTTP نیز client و transport را در صورت سازگاری تنظیمات به اشتراک بگذارید و lifecycle بدنهٔ پاسخ را درست مدیریت کنید.

---

## الگوهای تکمیلی برای سیستم‌های واقعی

### پترن First Successful Result — اولین نتیجهٔ موفق

الگوی First Successful Result چند عملیات جایگزین را برای یک هدف مشترک اجرا می‌کند و پس از رسیدن اولین نتیجهٔ معتبر، باقی عملیات را لغو می‌کند. در نسخهٔ Hedged Request معمولاً درخواست دوم فقط پس از تأخیری مشخص شروع می‌شود تا از فشار اضافی جلوگیری شود.

> [!example] موارد استفاده
> - دریافت دادهٔ یکسان از replicaها یا providerهای معتبر جایگزین برای کاهش tail latency.
> - جست‌وجوی چند منبع مستقل هنگامی که تنها یک پاسخ معتبر کافی است.

> [!warning] اشتباه رایج
> اولین پاسخ الزاماً اولین پاسخ موفق یا معتبر نیست. اگر اولین پاسخ خطا باشد، باید تا رسیدن پاسخ موفق، اتمام همهٔ عملیات یا پایان deadline منتظر ماند. برای داده‌های بلاک‌چین نیز network، block identity و نهایی‌شدن داده باید اعتبارسنجی شود.

این الگو هزینهٔ اضافی ایجاد می‌کند و برای عملیات غیرقابل تکرار یا دارای اثر جانبی بدون idempotency مناسب نیست. بعد از رسیدن نتیجهٔ معتبر، عملیات بازمانده را cancel کنید و در صورت نیاز به تضمین پایان آن‌ها، join انجام دهید.

### پترن Batching — پردازش گروهی داده‌ها

الگوی Batching چند پیام را جمع می‌کند و هنگامی که اندازهٔ batch به سقف تعیین‌شده رسید یا تایمر flush منقضی شد، آن‌ها را به‌صورت گروهی پردازش می‌کند.

> [!example] موارد استفاده
> - اجرای bulk insert دیتابیس، جمع‌آوری لاگ یا فراخوانی batch RPC.
> - کاهش overhead شبکه و تعداد رفت‌وبرگشت‌های دیتابیس.

> [!warning] اشتباه رایج
> اگر flush فقط به تعداد پیام وابسته باشد، آخرین batch کوچک ممکن است هرگز ارسال نشود. برای close ورودی و shutdown، رفتار flush، retry و ثبت پیام‌های پردازش‌نشده را مشخص کنید. اگر slice بافر دوباره استفاده می‌شود، مالکیت آن را هنگام ارسال به goroutine دیگر مدیریت کنید.

### پترن Keyed Serialization — پردازش ترتیبی برای هر کلید

الگوی Keyed Serialization کارها را بر اساس کلید، مانند `walletID` یا `orderID`، گروه‌بندی می‌کند تا عملیات مربوط به یک کلید به‌ترتیب اجرا شوند، اما کلیدهای مستقل بتوانند هم‌زمان پردازش شوند. یک پیاده‌سازی رایج استفاده از چند صف ثابت و مسیریابی بر اساس hash کلید است.

> [!example] موارد استفاده
> - پردازش ترتیبی تغییرات یک سفارش یا وضعیت یک حساب.
> - جلوگیری از تداخل هم‌زمان به‌روزرسانی state مربوط به یک asset یا wallet.

> [!warning] اشتباه رایج
> ترتیب در یک instance به معنی تضمین ترتیب بین replicaهای مختلف نیست. برای دادهٔ پایدار و چند instance، باید partitioning سازگار، کنترل ترتیب در storage یا تراکنش مناسب وجود داشته باشد. همچنین کلیدهای پرترافیک می‌توانند یک shard را به گلوگاه تبدیل کنند.

### پترن Actor-style — مالک واحد وضعیت

الگوی Actor-style یک goroutine را مسئول state مشخص می‌کند و سایر بخش‌ها از طریق ارسال پیام با آن ارتباط می‌گیرند. این سبک به‌ویژه برای stateهای پیچیده‌ای که عملیات روی آن‌ها باید سریالی شود مفید است.

> [!example] موارد استفاده
> - مدیریت session، state ماشین وضعیت یا وضعیت داخلی order book.
> - پیاده‌سازی یک dispatcher دارای state که پیام‌های فرمان دریافت می‌کند.

> [!warning] اشتباه رایج
> اگر state از طریق pointer یا map در اختیار goroutineهای دیگر قرار بگیرد و آن‌ها بتوانند هم‌زمان آن را تغییر دهند، مالکیت انحصاری نقض می‌شود. برای یک counter ساده یا map کوچک، mutex یا atomic ممکن است بسیار ساده‌تر باشد.

---

## انتخاب ابزار همگام‌سازی مناسب

همهٔ مسئله‌های هم‌زمانی نیازمند channel نیستند. اگر هدف، محافظت از وضعیت مشترک است، ابزارهای `sync` اغلب انتخاب ساده‌تری هستند. اگر هدف، انتقال کار، جریان داده یا سیگنال بین goroutineها است، channel معمولاً انتخاب مناسبی است.

| ابزار | کاربرد | اشتباه رایج |
| --- | --- | --- |
| `sync.Mutex` | محافظت از بخش بحرانی و وضعیت مشترک | نگه داشتن lock هنگام I/O طولانی یا ورود دوباره به همان lock |
| `sync.RWMutex` | خواندن هم‌زمان با نوشتن انحصاری | تصور سریع‌تر بودن همیشگی یا تلاش برای upgrade کردن RLock به Lock |
| `sync/atomic` | عملیات اتمیک روی مقادیر ساده | استفاده برای چند فیلد مرتبط بدون حفاظت از invariant مشترک |
| `sync.WaitGroup` | انتظار برای پایان گروهی از کارها | افزایش شمارنده دیرهنگام یا فراموش کردن `Done()` |
| `sync.Once` | راه‌اندازی یا اجرای یک‌باره | استفاده به‌عنوان retry یا هماهنگ‌کنندهٔ تمام senderهای channel |
| `sync.Cond` | انتظار برای برقرار شدن شرطی روی state | بررسی نکردن مجدد شرط در حلقه پس از بیدار شدن |
| `channel` | انتقال داده، توزیع کار، همگام‌سازی و سیگنال | استفاده برای هر map یا counter، حتی در جایی که mutex ساده‌تر است |
| `context.Context` | deadline، cancellation و مقادیر مختص درخواست | استفاده به‌عنوان جایگزین `WaitGroup`، مخزن تنظیمات یا کانال نتیجه |

مدل حافظهٔ Go روابط مشخصی بین عملیات synchronization تعریف می‌کند. ارسال و دریافت متناظر channel، و همچنین مشاهدهٔ بسته شدن آن، می‌توانند ترتیب مشاهدهٔ تغییرات حافظه را برقرار کنند؛ اما ارسال یک reference از طریق channel، دسترسی‌های بعدی به object را به‌طور خودکار thread-safe نمی‌کند.

> [!tip] اصل انتخاب ابزار
> برای مالکیت وضعیت مشترک، ابتدا Mutex یا ابزار سادهٔ مناسب را در نظر بگیرید. برای هماهنگی جریان کار و پیام میان goroutineها، به channel فکر کنید. برای انتظار پایان کار، از WaitGroup یا errgroup استفاده کنید.

---

## طراحی Clean Architecture و استفاده از Channel در Go

هدف Clean Architecture مستقل نگه داشتن سیاست‌های کسب‌وکار از جزئیات اجرای برنامه، زیرساخت و framework است. از این اصل نمی‌توان نتیجه گرفت که هرگونه استفاده از goroutine یا channel در Domain و Use Case ممنوع است. با این حال، در بسیاری از سرویس‌های backend، جداسازی orchestration هم‌زمانی از منطق اصلی باعث کاهش پیچیدگی و افزایش تست‌پذیری می‌شود.

![جایگاه هم‌زمانی در معماری سرویس](images/concurrency-patterns/clean-architecture.svg)

### مسئولیت لایه‌ها

| لایه | مسئولیت | راهنمای استفاده از هم‌زمانی |
| --- | --- | --- |
| لایهٔ Presentation / Transport | دریافت HTTP، gRPC یا پیام ورودی و تبدیل درخواست | مدیریت context درخواست؛ واگذاری پردازش به Application |
| لایهٔ Application / Use Case | اجرای سناریوی کسب‌وکار، هماهنگی عملیات، transaction boundary | محل طبیعی orchestration زمانی که به رفتار use case مربوط است |
| لایهٔ Domain | قوانین و invariantهای کسب‌وکار، entity و value object | ترجیح منطق خالص و مستقل؛ استفاده از هم‌زمانی تنها اگر ماهیت مسئله آن را توجیه کند |
| لایهٔ Infrastructure / Adapter | پیاده‌سازی repository، RPC client، broker و storage | مدیریت connection pool، I/O، محدودیت provider و هم‌زمانی داخلی مطابق قرارداد |

در بسیاری از تعریف‌های Clean Architecture، لایهٔ Use Case همان Application Layer است. اگر پروژه به‌صورت قراردادی `app` و `usecase` را دو لایهٔ جدا تعریف کرده است، می‌توان `app` را هماهنگ‌کنندهٔ چند use case و مالک background jobها در نظر گرفت؛ اما این جداسازی برای همهٔ پروژه‌ها الزامی نیست.

### قانون وابستگی و مرز قراردادها

قراردادهای repository و سرویس‌ها را در سمت لایهٔ مصرف‌کننده تعریف کنید و پیاده‌سازی زیرساخت را در زمان ساخت سرویس تزریق کنید. ترجیح دهید رابط‌های معمولی مانند `Fetch(ctx, id) (T, error)` را به بیرون ارائه دهید، حتی اگر در پیاده‌سازی داخلی چند goroutine وجود داشته باشد. اگر جریان پیوسته واقعاً بخشی از قرارداد است، بازگرداندن `<-chan T` یا iterator قابل توجیه است، مشروط بر آنکه پایان جریان، خطا، cancellation و backpressure مستند شوند.

برای توابع I/O و عملیات قابل لغو، `context.Context` را به‌عنوان پارامتر اول منتقل کنید. برای محاسبات خالص و کوتاه، عبور دادن context صرفاً به‌صورت تشریفاتی ضرورتی ندارد. هنگام اجرای کار وابسته به درخواست، از context همان درخواست استفاده کنید و برای background job مستقل، چرخهٔ عمر و deadline جداگانه تعریف کنید.

### مثال واقعی؛ پردازش اطلاعات شبکهٔ بلاک‌چین

فرض کنید باید اطلاعات چند بلاک را از RPC دریافت کنید، تراکنش‌ها را اعتبارسنجی کنید و واریزهای معتبر را در دیتابیس ثبت کنید.

![ترکیب الگوها در پردازش واریزهای بلاک‌چین](images/concurrency-patterns/blockchain-pipeline.svg)

برای این سناریو، طراحی زیر قابل استفاده است:

- در Application، شمارهٔ بلاک‌ها تولید و میان workerهای محدود توزیع شوند؛ خطای provider و cancellation نیز در همین جریان هماهنگ شوند.
- در Adapter مربوط به RPC، محدودیت نرخ، timeout، retry و سقف هم‌زمانی متناسب با provider اعمال شوند.
- در Domain، اعتبارسنجی انتقال، مبلغ، شبکه، آدرس و قواعد ثبت واریز بدون وابستگی غیرضروری به سازوکار queue انجام شود.
- در Application، مرز تراکنش مشخص شود و در Infrastructure، عملیات دیتابیس با repository و سازوکار transaction پیاده‌سازی شوند.
- در مسیر ثبت، شناسهٔ یکتا و deduplication وجود داشته باشد و پیشرفت checkpoint تنها بعد از ثبت پایدار یا تضمین قابل اتکای عدم از دست رفتن کار جلو برود.

نمونهٔ اعتبارسنجی همگام و orchestration هم‌زمان:

```go
// Domain contract: ordinary synchronous business logic.
type Block struct {
    Number int
    // Transactions and other fields omitted.
}

type BlockReader interface {
    Fetch(ctx context.Context, number int) (Block, error)
}

type DepositValidator interface {
    Validate(block Block) error
}

// Application: owns the lifetime and concurrency of this batch.
func validateBlocks(
    ctx context.Context,
    reader BlockReader,
    validator DepositValidator,
    numbers []int,
) ([]Block, error) {
    return fetchAll(ctx, numbers, 8,
        func(ctx context.Context, number int) (Block, error) {
            block, err := reader.Fetch(ctx, number)
            if err != nil {
                return Block{}, err
            }
            if err := validator.Validate(block); err != nil {
                return Block{}, err
            }
            return block, nil
        },
    )
}
```

نمونهٔ بالا فقط مرزبندی و اعتبارسنجی یک batch را نشان می‌دهد و parser واقعی یا ثبت واریز را پیاده‌سازی نمی‌کند. قرارداد `reader` و `validator` باید استفادهٔ هم‌زمان را پشتیبانی کنند؛ در غیر این صورت، آن‌ها را سریالی کنید یا state مشترک را ایمن سازید.

### مرز تراکنش دیتابیس

معمولاً Application یا Use Case مشخص می‌کند کدام عملیات کسب‌وکار باید اتمیک باشند، در حالی که جزئیات `BeginTx`، `Commit` و `Rollback` در یک adapter یا abstraction مانند Unit of Work پیاده‌سازی می‌شوند. باز کردن تراکنش در لایهٔ app بالاتر از use case تنها یکی از انتخاب‌های ممکن است، نه یک قانون عمومی.

> [!warning] هم‌زمانی داخل تراکنش
> تراکنش دیتابیس را بی‌دلیل میان goroutineهای متعدد به اشتراک نگذارید و انتظار موازی‌سازی واقعی روی یک connection را نداشته باشید. کارهای مستقل شبکه‌ای را در صورت امکان پیش از باز کردن تراکنش انجام دهید تا lockها و connection بی‌جهت اشغال نشوند. برای جلوگیری از race و lost update در دیتابیس، از isolation، constraint، lock و عملیات اتمیک مناسب استفاده کنید؛ mutex داخلی Go جایگزین آن‌ها در چند replica نیست.

### مدیریت Panic در goroutine

در HTTP server استاندارد Go، panicی که از اجرای `ServeHTTP` خارج شود توسط سرور recover می‌شود؛ اما این حفاظت به goroutineهای مستقلی که handler یا use case ایجاد کرده است سرایت نمی‌کند. تابع `recover()` فقط در اجرای deferred function مناسب در همان goroutine مؤثر است. در نتیجه، panic بدون recover در یک worker ممکن است کل process را متوقف کند.

برای workerهای دارای مرز ایزوله، در صورت تصمیم آگاهانهٔ تیم به بازیابی، می‌توان panic را همراه با stack trace به خطا تبدیل کرد:

```go
func guarded(fn func() error) (err error) {
    defer func() {
        if p := recover(); p != nil {
            err = fmt.Errorf("worker panic: %v\n%s", p, debug.Stack())
        }
    }()
    return fn()
}
```

نمونهٔ استفاده با errgroup:

```go
g.Go(func() error {
    return guarded(func() error {
        return processJob(ctx, job)
    })
})
```

تابع `processJob` نمایندهٔ عملیات واقعی است. بستهٔ `runtime/debug` برای ثبت stack trace در مثال اول لازم است.

> [!danger] پنهان کردن Panic ممنوع
> بازیابی panic بدون ثبت خطا، آزادسازی منابع یا بررسی سلامت state می‌تواند خرابی پنهان ایجاد کند. اگر invariantهای مهم نقض شده‌اند یا سلامت state مشخص نیست، ادامهٔ اجرای process ممکن است نامناسب باشد؛ در چنین شرایطی fail-fast و restart کنترل‌شده می‌تواند انتخاب درست‌تری باشد. همچنین panicهای غیرقابل recover و برخی خطاهای fatal runtime با این wrapper مدیریت نمی‌شوند.

برای goroutineهای مرتبط با HTTP request، پیش از پایان handler نتیجه را جمع‌آوری کنید. بعد از برگشت handler، استفاده از `http.ResponseWriter` یا خواندن request body معتبر نیست؛ برای کار مستقل طولانی، job را به سازوکار lifecycle مناسب یا صف پایدار تحویل دهید.

---

## پترن Graceful Shutdown — پایان کنترل‌شدهٔ سرویس

الگوی Graceful Shutdown مشخص می‌کند در زمان توقف سرویس چه زمانی پذیرش کار جدید قطع می‌شود، با کارهای پذیرفته‌شده چه اتفاقی می‌افتد و تا چه زمانی برای پایان آن‌ها منتظر می‌مانیم.

![مراحل توقف کنترل‌شده و تخلیهٔ صف](images/concurrency-patterns/graceful-shutdown.svg)

برای سرویسی که باید کارهای پذیرفته‌شده را تا حد ممکن تکمیل کند، ترتیب متداول به این شکل است:

1. ابتدا پذیرش درخواست یا job جدید را متوقف کنید.
2. پس از پایان producerها، channel ورودی workerها را ببندید تا دیگر داده‌ای ارسال نشود.
3. اجازه دهید workerها داده‌های بافرشده و jobهای فعال را پردازش کنند؛ برای این مرحله context کاری را بی‌درنگ لغو نکنید.
4. پس از drain و پایان تمام workerها، خروجی را ببندید و منابع را آزاد کنید.
5. اگر deadline مربوط به shutdown تمام شد، عملیات باقی‌مانده را cancel کنید و jobهای ناتمام را طبق قرارداد ثبت، requeue یا بازیابی کنید.

> [!example] موارد استفاده
> - توقف یا deploy سرویس HTTP، consumer پیام و worker پردازش بلاک.
> - جلوگیری از قطع ناگهانی عملیات در جریان هنگام جایگزینی یک instance.

> [!warning] اشتباه رایج
> فراخوانی فوری `cancel()` با drain کردن صف یکسان نیست؛ cancellation ممکن است workerها را قبل از مصرف همهٔ jobها متوقف کند. همچنین `http.Server.Shutdown` به‌تنهایی منتظر همهٔ goroutineهای background یا کارهای خارج از lifecycle HTTP نمی‌ماند.

برای سیگنال‌های سیستم‌عامل می‌توان از `signal.NotifyContext` استفاده کرد. هنگام shutdown سرور HTTP، context دارای timeout تازه‌ای بسازید؛ استفاده از contextی که با دریافت سیگنال قبلاً لغو شده است برای بودجهٔ انتظار shutdown مناسب نیست.

---

## روش‌های دریافت از Channel و طراحی API

### دریافت ساده، select و range

دریافت ساده برای دریافت یک مقدار مناسب است. اگر احتمال بسته شدن channel وجود دارد، از فرم دو مقداری استفاده کنید:

```go
value, ok := <-ch
if !ok {
    // The channel is closed and drained.
    return
}
fmt.Println(value)
```

دستور `select` برای انتظار روی چند عملیات channel، cancellation یا timer مناسب است. مثال کامل در بخش For-Select-Done آمده است.

حلقهٔ `range` زمانی مناسب است که producer مسئول بستن channel باشد و consumer قصد داشته باشد همهٔ داده‌ها را مصرف کند:

```go
for item := range ch {
    fmt.Println(item)
}
```

برای دریافت غیرمسدودکننده، از `select` با `default` استفاده کنید؛ اما آن را بدون انتظار یا محدودکننده در یک حلقهٔ بی‌پایان قرار ندهید، زیرا می‌تواند busy loop ایجاد کند.

### بازگرداندن Channel یا دریافت آن به‌عنوان پارامتر

| روش | قرارداد مناسب |
| --- | --- |
| بازگرداندن `<-chan T` | تابع تولیدکننده معمولاً جریان و مسئولیت پایان آن را مدیریت می‌کند؛ caller جریان را مصرف یا cancel می‌کند. |
| دریافت `<-chan T` | تابع مصرف‌کننده فقط داده می‌خواند و نباید channel ورودی را ببندد. |
| دریافت `chan<- T` | تابع داده را به مقصدی که caller مشخص کرده ارسال می‌کند؛ مالکیت close باید صریح باشد. |
| بازگرداندن `(T, error)` | تابع نتیجهٔ یک عملیات را همگام برمی‌گرداند؛ پیاده‌سازی داخلی همچنان می‌تواند concurrent باشد. |

بازگرداندن channel به معنی عمر طولانی آن نیست و دریافت channel به‌عنوان پارامتر نیز به معنی مالکیت قطعی caller نیست. قرارداد lifecycle باید مشخص کند چه کسی تولید می‌کند، چه کسی close می‌کند، چه کسی cancel می‌کند و چه کسی منتظر اتمام می‌ماند.

### چرا Peek کردن Channel با دریافت و ارسال مجدد اشتباه است؟

کد زیر یک peek واقعی انجام نمی‌دهد:

```go
res := <-workQueue
workQueue <- res
```

با دریافت، پیام از صف خارج می‌شود و ارسال مجدد یک عملیات مستقل است. در فاصلهٔ میان این دو عملیات، goroutineهای دیگر می‌توانند صف را تغییر دهند. در نتیجه ممکن است ترتیب داده‌ها عوض شود، پیام دوباره مصرف شود، ارسال مجدد مسدود شود یا در صورت بسته شدن channel، panic رخ دهد.

برای peek واقعی، از queue اختصاصی دارای mutex یا یک goroutine مالک صف استفاده کنید. برای خواندن آخرین وضعیت بدون مصرف کردن پیام، snapshot همگام‌شده یا ساختار latest-value مناسب‌تر است. تابع `len(ch)` نیز صرفاً تعداد فعلی آیتم‌های بافرشده را نشان می‌دهد و به معنی رزرو ظرفیت یا تضمین موفقیت ارسال و دریافت بعدی نیست.

---

## اشتباهات رایج در سطح Production

### تفاوت Goroutine Leak، Deadlock، Data Race و Livelock

| مشکل | تعریف | مثال |
| --- | --- | --- |
| نشتی Goroutine | گوروتین دیگر کاری برای سیستم انجام نمی‌دهد اما پایان نمی‌یابد. | ارسال روی channel بدون consumer پس از خروج زودهنگام caller |
| بن‌بست یا Deadlock | کارها منتظر یکدیگر یا رویدادی هستند که امکان وقوع ندارد. | اجرای Wait قبل از خواندن نتایج workerها |
| رقابت داده یا Data Race | دسترسی هم‌زمان ناسازگار به حافظهٔ مشترک، حداقل شامل یک نوشتن | تغییر هم‌زمان map بدون synchronization |
| رقابت منطقی یا Race Condition | نتیجه به ترتیب غیرقابل کنترل رخدادها وابسته است، حتی بدون data race | بررسی موجودی و سپس کسر جداگانه بدون حفاظت از کل عملیات |
| قفل زنده یا Livelock | کارها فعال هستند اما پیشرفت مفیدی حاصل نمی‌شود. | retryهای هماهنگ و مکرر چند worker بدون backoff |
| گرسنگی یا Starvation | یک کار به‌طور مداوم از دسترسی به منبع محروم می‌شود. | صف یا scheduling بدون تضمین عدالت |

گزارش `fatal error: all goroutines are asleep - deadlock!` فقط برخی بن‌بست‌های سراسری قابل تشخیص توسط runtime را نشان می‌دهد. یک سرویس HTTP می‌تواند همچنان فعال باشد و در یک بخش داخلی deadlock داشته باشد، بدون آنکه runtime کل process را متوقف کند.

### نکات Memory Safety و Lifecycle

- ارسال map، slice یا pointer از طریق channel باعث deep copy نمی‌شود؛ داده را immutable کنید، مالکیت منتقل کنید یا به‌درستی همگام‌سازی کنید.
- فراخوانی `WaitGroup.Add` را برای ثبت کارهای جدید پیش از شروع goroutine و پیش از انتظار نهایی انجام دهید؛ از `defer wg.Done()` استفاده کنید.
- در Go 1.22، semantics متغیرهای تعریف‌شده با `:=` در حلقه‌ها تغییر کرده است؛ اما متغیرهای بیرونی که با `=` دوباره مقداردهی می‌شوند همچنان مشترک‌اند. برای سازگاری با نسخه‌های قدیمی، متغیر مورد نیاز را به‌عنوان آرگومان به goroutine بدهید.
- برای تک‌نتیجه‌ای که caller ممکن است دیگر منتظر آن نباشد، channel با ظرفیت یک در صورت وجود تنها یک ارسال می‌تواند از مسدود شدن فرستنده جلوگیری کند؛ اما عملیات اصلی را cancel نمی‌کند.
- اگر عملیات I/O به context پاسخ نمی‌دهد، صرف قرار دادن آن در goroutine و انتخاب `ctx.Done()` تضمین توقف یا آزاد شدن منابع نیست.
- اگر callback یا worker نتیجه برمی‌گرداند، از policy صریح fail-fast، best-effort یا partial result استفاده کنید؛ خطا را بی‌صدا حذف نکنید.

---

## تست و مشاهده‌پذیری الگوهای هم‌زمانی

برای هم‌زمانی، تست مسیر موفق کافی نیست. باید حالت خروج زودهنگام، ورودی بسته، صف پر، خطای یکی از workerها و cancellation هنگام ارسال یا دریافت نیز آزمایش شود.

### مثال تست خروج زودهنگام Generator

```go
func TestGeneratorCancellation(t *testing.T) {
    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()

    out := generator(ctx, []int{1, 2, 3, 4})
    <-out
    cancel()

    timer := time.NewTimer(time.Second)
    defer timer.Stop()
    for {
        select {
        case _, ok := <-out:
            if !ok {
                return
            }
        case <-timer.C:
            t.Fatal("generator did not stop after cancellation")
        }
    }
}
```

این تست بسته شدن خروجی را پس از cancellation بررسی می‌کند. به دلیل رفتار انتخاب `select`، ممکن است در رقابت میان ارسال و cancellation چند مقدار دیگر نیز دریافت شود؛ بنابراین تست فرض نمی‌کند که اولین دریافت بعد از cancel حتماً نشان‌دهندهٔ بسته شدن channel است.

### دستورهای مفید برای بررسی

```bash
go test -race ./...
go test -race -count=50 ./...
go vet ./...
go test -blockprofile=block.out ./path/to/package
go tool pprof block.out
```

برای مشاهدهٔ goroutineهای معطل در سرویس، می‌توان از goroutine profile در `net/http/pprof` یا `runtime/pprof` استفاده کرد. endpointهای debug باید فقط در شبکهٔ مدیریتی یا با کنترل دسترسی مناسب در دسترس باشند. برای بررسی نشتی در تست‌ها نیز ابزار `go.uber.org/goleak` مفید است.

> [!warning] محدودیت ابزارها
> ابزار Race Detector فقط raceهایی را گزارش می‌کند که در مسیرهای اجراشده رخ داده باشند. موفقیت تست با `-race` به معنی نبود قطعی deadlock، leak یا race condition منطقی نیست.

### چک‌لیست تست و Production

- آیا با ورودی خالی، ورودی بسته یا تعداد worker نامعتبر رفتار مشخصی داریم؟
- آیا پس از cancellation یا خطا، همهٔ goroutineهای متعلق به عملیات نهایتاً خارج می‌شوند؟
- آیا اگر consumer دیگر نتیجه نخواهد، producer یا worker در send باقی نمی‌ماند؟
- آیا هیچ senderی بعد از close کردن channel اقدام به ارسال نمی‌کند؟
- آیا تعداد کارهای فعال، طول صف، زمان انتظار و استفادهٔ حافظه محدود است؟
- آیا ترتیب خروجی، duplicate handling و idempotency متناسب با کسب‌وکار مشخص شده‌اند؟
- آیا shutdown هنگام پر بودن صف و وجود عملیات فعال آزمایش شده است؟

شاخص‌های مهم برای مانیتورینگ شامل تعداد goroutineها، تعداد jobهای فعال، طول و ظرفیت صف، زمان انتظار صف، latency پردازش، نرخ خطا، تعداد dropped/rejected، تعداد retry و timeout هستند. برای سرویس‌های حساس به محدودیت API، نرخ 429 و میزان مصرف quota نیز اهمیت دارند.

---

## جدول انتخاب پترن بر اساس مسئله

| مسئله | الگوی پیشنهادی |
| --- | --- |
| نیاز به تولید تدریجی داده | الگوی Generator یا Iterator |
| نیاز به ترکیب خروجی چند منبع | الگوی Fan-In |
| نیاز به تقسیم jobهای مستقل | الگوی Fan-Out |
| نیاز به مراحل متوالی با جریان داده | الگوی Pipeline |
| نیاز به مصرف‌کننده‌های ثابت و محدود | الگوی Worker Pool |
| نیاز به محدود کردن عملیات فعال | الگوی Semaphore |
| نیاز به مدیریت چند stream و توقف | الگوی For-Select-Done |
| نیاز به توقف زیرعملیات وابسته به درخواست | الگوی Cancellation با Context |
| نیاز به محدودسازی زمان | الگوی Timeout / Deadline |
| نیاز به کنترل صف اشباع‌شده | الگوی Backpressure |
| نیاز به حذف دادهٔ غیرحیاتی هنگام اشباع | الگوی Drop |
| نیاز به رساندن رویداد به چند مصرف‌کننده | الگوی Pub/Sub یا Tee |
| نیاز به مدیریت گروهی خطا و join | الگوی Errgroup |
| نیاز به محدودسازی نرخ درخواست | الگوی Rate Limiter |
| نیاز به تلاش مجدد در خطای موقت | الگوی Retry |
| نیاز به حذف اجرای هم‌زمان تکراری | الگوی Singleflight |
| نیاز به استفادهٔ مجدد از connection یا object | الگوی Resource Pool |
| نیاز به اولین پاسخ معتبر از منابع جایگزین | الگوی First Successful Result |
| نیاز به کاهش overhead با کار گروهی | الگوی Batching |
| نیاز به حفظ ترتیب پردازش برای هر کلید | الگوی Keyed Serialization |
| نیاز به مالک واحد state | الگوی Actor-style |
| نیاز به پایان کنترل‌شدهٔ سرویس | الگوی Graceful Shutdown |

> [!success] جمع‌بندی
> برای طراحی یک سیستم concurrent در Go، قبل از نوشتن `go func()` باید مشخص کنید کار چگونه شروع می‌شود، چه کسی مالک آن است، چگونه پایان می‌یابد، خطا به کجا منتقل می‌شود و در زمان overload چه اتفاقی می‌افتد.
>
> پترن مناسب ممکن است ترکیبی از چند الگو باشد؛ برای مثال یک Pipeline با Worker Pool، Semaphore، Rate Limiter، Retry و Graceful Shutdown. پیچیده‌ترین طراحی الزاماً بهترین طراحی نیست؛ ساده‌ترین طراحی‌ای را انتخاب کنید که تضمین‌های مورد نیاز کسب‌وکار را برآورده کند.
