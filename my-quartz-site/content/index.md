---
title: "یادداشت‌های فنی برنامه‌نویسی و تجربه‌های Devlog"
seoTitle: "یادداشت‌های فنی برنامه‌نویسی و تجربه‌های Devlog"
description: "در این وبلاگ، نکته‌ها و تجربه‌هایی درباره برنامه‌نویسی، Go، پایگاه‌داده، معماری نرم‌افزار و مدیریت پروژه می‌خوانید."
tags:
  - "برنامه‌نویسی"
  - "Go"
  - "یادداشت فنی"
---
# کشکول من (devlog)

این کشکول جایی هست برای ثبت تجربیات، نکات و چکیده‌ی مطالعات من در زمینه‌های مختلف فناوری، برنامه‌نویسی و مدیریت پروژه. هدف من از نوشتن این مطالب این است که هم خودم یاد بگیرم و هم همیشه این اطالاعات داشته باشم و در نهایت (اگر کسی تونست اینا رو  پیدا کنه) دانش و تجربیاتم را با دیگران به اشتراک بگذارم.


<a href="https://www.mo30.ir"
   target="_top"
   rel="noopener"
   data-no-swup
   data-turbo="false">
  بازگشت به صفحه اصلی
</a>

---

## فهرست مطالب 


- [Agile Manifest](https://www.mo30.ir/devlog/agile_manifest)
- [Airflow](https://www.mo30.ir/devlog/airflow)
- [Architecture Hexagonal Onion Clean](https://www.mo30.ir/devlog/architecture_hexagonal_onion_clean)
- [Architecture](https://www.mo30.ir/devlog/architecture)
- [Atlas](https://www.mo30.ir/devlog/atlas)
- [Business Experience](https://www.mo30.ir/devlog/business_experience)
- [Cache](https://www.mo30.ir/devlog/cache)
- [Career](https://www.mo30.ir/devlog/career)
- [Clean Architecture Book](https://www.mo30.ir/devlog/clean_architecture_book)
- [Design Pattern](https://www.mo30.ir/devlog/design-pattern)
- [DevOps](https://www.mo30.ir/devlog/devops)
- [Distributed System Communication](https://www.mo30.ir/devlog/distributed-system-communication)
- [Distributed System Design Terms](https://www.mo30.ir/devlog/distributed-system-design-terms)
- [Distributed System Parts](https://www.mo30.ir/devlog/distributed-system-parts)
- [Distributed System Transactions](https://www.mo30.ir/devlog/distributed-system-transactions)
- [Docker](https://www.mo30.ir/devlog/docker)
- [Domain Driven Design](https://www.mo30.ir/devlog/domain-driven-design)
- [Elasticsearch](https://www.mo30.ir/devlog/elasticsearch)
- [ELK Dev Tools](https://www.mo30.ir/devlog/elk_dev_tools)
- [Free](https://www.mo30.ir/devlog/free)
- [Front-End](https://www.mo30.ir/devlog/front-end)
- [Git](https://www.mo30.ir/devlog/git)
- [Golang Goroutines](https://www.mo30.ir/devlog/golang-0-goroutines)
- [Golang Sync](https://www.mo30.ir/devlog/golang-1-sync)
- [Golang Concurrency Pattern](https://www.mo30.ir/devlog/golang-2-concurrency-pattern)
- [Golang Context](https://www.mo30.ir/devlog/golang-3-context)
- [Golang Basic](https://www.mo30.ir/devlog/golang-4-basic)
- [Golang Reflect Runtime](https://www.mo30.ir/devlog/golang-6-reflect-runtime)
- [Golang OOP](https://www.mo30.ir/devlog/golang-7-oop)
- [Golang Pointer](https://www.mo30.ir/devlog/golang-8-pointer)
- [Golang Bytes Buffer Reader Writer](https://www.mo30.ir/devlog/golang-bytes-buffer-reader-writer)
- [Golang Config Envs](https://www.mo30.ir/devlog/golang-config-envs)
- [Golang Conventional Package](https://www.mo30.ir/devlog/golang-conventional-package)
- [Golang Data Structures](https://www.mo30.ir/devlog/golang-data-structures)
- [Golang Encrypt](https://www.mo30.ir/devlog/golang-encrypt)
- [Golang Error](https://www.mo30.ir/devlog/golang-error)
- [Golang GRPC Websocket](https://www.mo30.ir/devlog/golang-grpc-websocket)
- [Golang Interface](https://www.mo30.ir/devlog/golang-interface)
- [Golang Live Code](https://www.mo30.ir/devlog/golang_live_code)
- [Golang Log](https://www.mo30.ir/devlog/golang_log)
- [Golang Makefile](https://www.mo30.ir/devlog/golang_makefile)
- [Golang Models Repository](https://www.mo30.ir/devlog/golang_models_repository)
- [Golang Notes](https://www.mo30.ir/devlog/golang_notes)
- [Golang Organizing Module](https://www.mo30.ir/devlog/golang_organizing_module)
- [Golang Performance Clean Reusable](https://www.mo30.ir/devlog/golang_performance_clean_reusable)
- [Golang Test](https://www.mo30.ir/devlog/golang_test)
- [Init Config Project](https://www.mo30.ir/devlog/init_config_project)
- [Interview Live Code](https://www.mo30.ir/devlog/interview_live_code)
- [Interview](https://www.mo30.ir/devlog/interview)
- [Interview System Design](https://www.mo30.ir/devlog/interview_system_design)
- [Kafka](https://www.mo30.ir/devlog/kafka)
- [Kubernetes](https://www.mo30.ir/devlog/kubernetes)
- [Linux](https://www.mo30.ir/devlog/linux)
- [Minio](https://www.mo30.ir/devlog/minio)
- [Mongo](https://www.mo30.ir/devlog/mongo)
- [Network](https://www.mo30.ir/devlog/network)
- [pg_dump](https://www.mo30.ir/devlog/pg_dump)
- [pgplsql](https://www.mo30.ir/devlog/pgplsql)
- [PGRes Explain Stat Metric Performance](https://www.mo30.ir/devlog/pgres_explain_stat_metric_performance)
- [Postgres Advance](https://www.mo30.ir/devlog/postgres_advance)
- [Postgres Advance (alt)](https://www.mo30.ir/devlog/postgres-advance) <!-- اگر هر دو فایل جدا هستند -->
- [Postgres Basic](https://www.mo30.ir/devlog/postgres_basic)
- [Postgres Replication](https://www.mo30.ir/devlog/postgres_replication)
- [Postgres Roadmap](https://www.mo30.ir/devlog/postgres_roadmap)
- [Postman](https://www.mo30.ir/devlog/postman)
- [Product Methodology / Jira Sprint Document](https://www.mo30.ir/devlog/product_methodology_jira_sprint_document)
- [Resume](https://www.mo30.ir/devlog/resume)
- [Solid](https://www.mo30.ir/devlog/solid)
- [Terminology](https://www.mo30.ir/devlog/terminology)
- [Tmux](https://www.mo30.ir/devlog/tmux)
