---
title: "آموزش Apache Airflow و اجرای Pipeline در ClickHouse"
seoTitle: "آموزش Apache Airflow و اجرای Pipeline در ClickHouse"
description: "در این راهنما، تعریف DAG و اجرای Docker و Postgres Operator در Airflow و نکته‌های ClickHouse مرور می‌شوند."
tags:
  - "Apache Airflow"
  - "ClickHouse"
  - "Data Pipeline"
---
# airflow

ایرفلو ابزاری هست برای ایجاد پایپلاین برای اجرای سرویس ها و مدیریت آنها و زمان بندی کردن اجرای آنها .

چند بخش اصلی ایرفلو:
+ init - اینیت کردن ساختار دیتابیس و فولدر بندی
+ scheduler -  زمان بندی سرویس ها و اجرای تریگر
+ triggerer وظیفه ی فرا خوانی ورکر ها
+ worker - اصلی ترین بخش ایرفلو، وظیفه ی ترجمه ی اپراتور ها و اجرای آن ها را با استفاده از celery دارد
+ webserver - وظیفه ی این سرویس، نمایش گرافیکی و ایجاد رابط کاربر  است
+ postgres اطلاعات درونش ‌خیره می شه
+ redis کش
+ cli رابط کاربری برای ترمینال


حتما در نسخه های داکری از اسلیم یا پایتونی استفاده نشو د و تنها از ایمیج هایی که فقط ایر فلو دارند استفاده شود مانند 

    image: apache/airflow:2.5.3


## تعریف DAG در Airflow
+ schedule_interval زمان بندی اجرای تسک است و با datedelta - crontab می شه تنظیم کنیم

+ start_date تاریخ شروع تسک

ترتیب اجام تسک ها را می تونیم با << نمایش بدیم


### اجرای Docker Operator

یکی از مهم ترین اپراتور ها برای اجرای تسک است

توجه شود داکر اپراتور ، سرویس ها را از داکر کامپوز نمی خونه ،‌بلکه خودش می تونه stand alone یک ایمیج رو ران کنه ، و مانند داکر کامپوز که مقادیر داکر رو میگیره ، به DockerOperator هم باید مقادیر رو بدیم :

+ task_id - هر اپراتور یک شناسه دارد
+ image - نام و تگ ایمیج
+ container_name - نامی که قراره ساخته بشه، بهتره با نام هایی که داکر کامپوز شاید بسازه ، یکی نباشه
+ do_xcom_push پیام ها رو توی یه تیبل میریزه - بولیین
+ command
+ mounts - مانند ، والیوم است ،  سورس و تارگت می گیرد
  ```
          mounts=[Mount(
			source="/usr/local/projects/news_fetcher/config.json",
			target="/app/config.json",
			type="bind")]
    ```
+ network_mode - توجه شود در صورتی که بخوهایم از شبکه ی داکر کامپوز استفاده کنیم ، ابتدا باید لیست نتورک های داکر را گرفت ، سپس اونی که  شبیه به اسم دایرکتوری است را  بزاریم


### اجرای Postgres Operator

ابتدا باید یک کانکشن ساخت :  در صفحه وب سرور - در منوی ادمین - در بخش کانکشن 

توجه شود باید کانکشنی  ست کنیم که در نتورک خود ایرفلو باشد . و در نهایت نام کانکشن باید در اوپراتور داده شود :


	‍‍```
	remove_expire_link = PostgresOperator(
	task_id="news_postgres",
		postgres_conn_id="postgres_default",
	sql="""
	```





# clickhouse

پیش نیاز :

ابتدا باید بدونیم تفاوت oltp , olap و  در صورت نیاز از کلیک هاوس استفاده کنیم

موارد استفاده :

در صورتی که بخواهیم aggrigation یه ستون رو بگیریم و یا داده هامون رو تو بازه های زمانی پارتیشن کنیم و قدیمی ها رو تنها یه خلاصه بگیریم و بزاریم کنار 


## نکته‌های ClickHouse

#### raw events (pre-agg)

یکی از مهم ترین بخش های اسکیمای کلیک هاوس ، پارتیشن ها هست اینجا معموله که بگیم به صورت ماهیانه پارتیشن کنیم ، و هر ماه یه فایل جدا میسازه ، **toYYYYMM(executed_at)** .

حالا میشه از این گزارش ساعتی یا روزان گرفت؟

**جواب** اگه دیتای خام رو نگه نداریم و تنها داده روزانه رو ذخیره کنیم ، نمیشه ازش ساعتی گرفت ، ولی اگه داده  خام رو ذخیره کنیم - یا ثانیه ای بگیریم  در این صورت همه چی رو داریم ولی برای محاسبه aggregated خوب ایندکس نشده

#### ReplacingMergeTree

اگر بخواهیم یه سطر رو آپدیت کنیم باید از این انجین استفاده کنیم ، مثلا اگر یه سطر رو چند تاپیک کافکا یا چند آپدیت ، تکمیلش می کنن ، بهتره از این استفاده کنیم


```
ENGINE = ReplacingMergeTree(version)
ORDER BY id;
```
اینجا میگیم . روی id  ها ، اونی که ورژن بالا تری داره رو نگه دار ، اینجا این ۲ تا ستون مهمه

#### چجوری تو چند استپ × یه سطر طولانی رو پر کنیم؟

فرض کنیم چند تا مسیج از کافکا میاد ، باید هر بار بخشی از یه سطر رو پر کنیم ، می دونیم که کلیک هاوس آپدیت رو بست پرکتیس نیست ، در این حالت ۲ راه داریم
+ هر بار کل قبلی ها رو بفرستیم و ورژن بدیم که این تو همه ی موارد اجرایی نیست

+ **MergeTree + argMax**

هر  سطر ورژن خودشو داره و در مجموع جمع میشه

+ **AggregatingMergeTree**

هر ستون ورژن خودش رو داره ، یعنی  به ازای تک تک ستون ها باید ورژن بدیم

```
CREATE TABLE users_profile_agg
(
    id UInt64,
    col1 AggregateFunction(argMax, String, UInt64),
    col2 AggregateFunction(argMax, String, UInt64),
    col3 AggregateFunction(argMax, String, UInt64),
    col4 AggregateFunction(argMax, String, UInt64),
)
ENGINE = AggregatingMergeTree()
ORDER BY id;

INSERT INTO users_profile_agg 
(id, col1, col2) VALUES 
(
    1,
    argMaxState('val1_1', 1),
    argMaxState('val1_2', 1),
);


INSERT INTO users_profile_agg 
(id, col3, col4) VALUES 
(
    1,
    argMaxState('val1_1', 2),
    argMaxState('val1_2', 2),
);

```



#### آیا می تونیم وسط پروداکشن ، اسکیما چنج بدیم ؟

+ اگه در حد کم و زیاد کردن ستون هست ، میشه
+ اما اگه در حد پارتیشن یا order by  باشه ، سخته

