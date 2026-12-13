---
title: "راهنمای اتصال به MongoDB با mongosh"
seoTitle: "راهنمای اتصال به MongoDB با mongosh"
description: "در این یادداشت، اتصال به MongoDB با mongosh، ساخت Connection String و پشتیبان‌گیری از داده‌ها توضیح داده می‌شود."
tags:
  - "MongoDB"
  - "mongosh"
  - "Database"
---
محیط cli و کانکشن استرینگ :
mongosh mongodb://user:password@127.0.0.1:27017/db?authSource=admin


## پشتیبان‌گیری از MongoDB
+ dump
  
      mongodump --host=192.168.13.32 --port=27018 --authenticationDatabase="admin" -u="root" -p="root" --db=local --collection=startup_log --gzip


  
