---
title: "آموزش مدیریت Error و Stack Trace در Go"
seoTitle: "آموزش مدیریت Error و Stack Trace در Go"
description: "در این یادداشت، روش خواندن و مدیریت error و stack trace برای عیب‌یابی برنامه‌های Go را مرور می‌کنیم."
tags:
  - "Go"
  - "Error Handling"
  - "عیب‌یابی"
---
# golang error



stack trace error   ردپای خطا

به این معناست که بفهمیم خطا از کجا شروع شده ، یعنی اگر پیام خطا در بیرونی ترین لایه ی برنامه نمایش داده شد ، بتوانیم اولین مرحله بروز خطا را پیدا کنیم

go get github.com/pkg/errors

در گولنگ این پکیج مناسب است امام مشکل اینجاست که برای تعریف ارور باید به روش پکیج ، ارور را تعریف کنیم . اگر خود سازنده ی پکیج هستیم ، می توان این ساختار را رعایت کرد اما اگر استفاده کننده از یه پکیج هستیم ، باید برای رپ کردن ابتدا ارور را به فرمت مورد نظر تبدیل کنیم: 

errors.Errorf("Could not write to file")



### Sentinel Errors (خطای نگهبان)
تعریف خطا از قبل و استفاده از آن برای پیش‌بینی خطاها.  
- **errors.Is**: بررسی می‌کند خطای رخ داده برابر با خطای پیش‌بینی شده است یا خیر، حتی اگر wrapped شده باشد.  
- **errors.As**: تایپ اَسرشن برای خطاها، امکان استفاده از custom error types.


### Custom Error Types تایپ دستی خطا

به این نتیجه رسیدیم تو لایه های ریپازیتوری یا http call ها بهتره علاوه بر کد هم داشته باشیم ، در این صورت فانکشنی که قرار ارور هندل کنه می تونه از این دستور استفاده کنه :

if errors.As(err, &customErr) {
با این روش تایپ اسرشن میکنیم به اون استراکت و از کد خطا استفاده میکنیم


یادمون باشه تست فقط کافی نیست ، تست میگه کار میکنه یا نه ولی نیاز به metric هم داریم تا بتونیم ببینیم با چه سرعتی کار میکنه



در این روش می توانیم با توجه با اینترفیس ارور ، علاوه بر پیام ارور ، مقدار های دیگری هم به استراکت بیفزاییم ( یعنی ساختار خطا را تغییر دهیم) . 

حال در صورت رخ دادن ارور ، با استفاده از errors.As چک کنیم ساختار ارور ، با ساختار پیش بینی شده یکسان است یا خیر .

در این روش هم می بایست تایپ های ارور را پابلیک کرد و در تمامی کد باید فراخوانی شود و این خود مشکل است .

https://earthly.dev/blog/golang-errors/


بهتره ارور ساختار زیر رو داشته باشه :

```go
// built-in interface
type error interface {
	Error() string
}

// custom struct error
type AppError struct {  
	Code        int  
	Description string  
	Message     string  
}  
```

دلایل :

+ گاهی در یک لایه امکان دارد چندیدن حالت از خطا رخ دهد و در لایه بالا تر باید تشخیص دهیم چه اکشنی نشان دهیم مثال ها :

+ +  در ریپو امکان داره getItem  بزنیم و پاسخ نیاد ، حال می تونیم یا خطا در سینتکس بخوریم ، امکان داره اون مورد در تیبل نباشه ، شایدم اون لحظه کانکشن قطع شده باشه ،* باید ۳ اکشن متفاوت داشته باشیم

+ + در apiCall ها حالت های مختلفی از خطا داشته باشیم

پس بهتره در لایه ی بیزینس لاجیک بدونیم هر لایه که خطا داره دلیلش چیه



### Error wrapping بسته بندی خطا

در این روش ، می توانیم هر جا که به ارور خوردیم در پیام آن ، یک لایه متن ، رپ کنیم و به مرحله بعد دهیم ، هر موقع کاربر خواست می تواند لایه های خطا را ببیند 


 یکی از خوبی های رپ کردن اینه که میشه با استفاده از  **Sentinel** و متد **errors.Is** وجود ارور رو دید

```go
err := MyError{Code: 404}
wrapped := fmt.Errorf("failed request: %w", err)

// Is → only works with exact error or wrapped errors
fmt.Println(errors.Is(wrapped, err)) // true

```

### تعیین سطح لاگ با خطای نگهبان


### تعیین سطح لاگ با خطای نگهبان (Sentinel Error) {#sentinel-error-log-level}

وقتی لاگ فقط در لایه بالا ثبت می شود ، لایه پایین نمی تواند سطح لاگ را مشخص کند . اما می تواند یک خطای نگهبان را با `%w` رپ کند تا لایه بالا آن را تشخیص دهد و سطح لاگ را انتخاب کند . با این روش ساختار پروژه تغییر نمی کند .

لایه پایین ، تعریف و برگرداندن خطا :

```go
var ErrKeysCoolingDown = errors.New("all TronGrid API keys are cooling down")

func getBlock(earliest time.Time) error {
	return fmt.Errorf("%w until at least %s", ErrKeysCoolingDown, earliest.UTC().Format(time.RFC3339))
}
```

لایه سرویس یا بالاتر ، انتخاب سطح لاگ با لاگروس :

```go
if err := getBlock(earliest); err != nil {
	level := logrus.ErrorLevel
	if errors.Is(err, ErrKeysCoolingDown) {
		level = logrus.InfoLevel
	}
	logrus.WithError(err).Log(level, "failed to get block data")
	return
}
```

نکته ها :

+ در لایه های میانی هم باید با `%w` رپ کنیم ، اگر از `%v` استفاده شود `errors.Is` دیگر خطا را تشخیص نمی دهد
+ اگر خطا از سرویس دیگری (مثلا با HTTP یا gRPC) بیاید ، باید نوع خطا را با یک کد در پاسخ منتقل کنیم

### 1402.3.18

 به بهترین ارور هندل تو گولنگ  - البته تا اینجای کار - رسیدیم ، به طوری که توی هر لایه - ریپوزیتوری یا درخواست از بانک - همون جا ارور کامل میشه - متن فارسی - استتوس - دیسکریپشن که می تونه یا بادی پاسخ باشه و یا خطای پستگرس باشه - و در نهایت استک که از ران تایم میزاریم توش - و همچنین در موارد استسنا از لایه درونی مانند ریپازیتوری تا یوز کیس اگر خطا این بود که در مخزن یافت نشد - باید در لایه پایانی **overwrite** شه به خطای داخلی 500 رخ داده ، اما استک و دیسکریپشن تغییری نکنه
  

### انواع خطا در گولنگ

+ Runtime error 

خطا هایی که بعد از کامپایل شدن برنامه رخ می دهند یعنی مشکل سینتکسی یا غیر در شروع نبوده و متداول ترین ها ش : 

+ Undefined variable/function

متغیر یا فانکشنی اطتفاده شود در حالی که تعریف نشده

+ Multiple-value  in single-value 

اصولا زمانی که خروجی یک فانکشن درون یک متغییر ریخته شود و تعداد خروجی های فانکشن بیش از ظرفیت متغیر باشد

+ Undefined reference

زمانی که فانکشن پیدا نشود یا ایمپورت نشود

+ syntax error: unexpected علامت
زمانی که اشتباه سینتکسی تو کد باشه

+ Panic: runtime error: index out of range

زمانی که ایندکس مورد نظر در رشته نباشد


**github.com/pkg/errors**

```go
import "github.com/pkg/errors"

var ErrS1 = errors.New("operation failed due to a bad request")   // باید اول اسم حتما Err باشه
 
 	if err := riskyOperation(); err != nil {
		return errors.Wrap(err, "failed to do something") // wrapper
	}


    if errors.Is(err, ErrGG) { // Unwrap the error 
        fmt.Println("salam") // حتی اگه خطا رپ شده هم باشد باز هم خروجی میده
    }

```

![Description of the image](images/1_CcZQx10nlxPi2YD3x5fUpg.png)

## tips

###