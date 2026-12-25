Here is the log from last night's outage of our checkout service. Please turn it into an incident timeline for the post-mortem, and point out the key moment and how long customers were affected.

```
2026-03-11 21:58:04 INFO  deploy: checkout-api v2.31.0 rolled out to 100% of pods
2026-03-11 22:03:47 WARN  db-pool: 17 of 20 connections in use (checkout-api)
2026-03-11 22:09:12 ERROR db-pool: pool exhausted, 0 of 20 free, 41 requests waiting
2026-03-11 22:09:15 ERROR checkout-api: POST /orders 504 after 30000ms (x212 in 60s)
2026-03-11 22:10:01 ALERT pagerduty: "checkout error rate > 5%" triggered, paged Dana (on call)
2026-03-11 22:14:30 INFO  Dana acknowledged the page, started investigating
2026-03-11 22:26:18 INFO  Dana found the new version leaves connections open after a failed payment call
2026-03-11 22:31:02 INFO  rollback started: checkout-api v2.30.4
2026-03-11 22:38:40 INFO  rollback finished, all pods on v2.30.4
2026-03-11 22:41:15 INFO  db-pool: 6 of 20 connections in use, error rate back to 0.2%
2026-03-11 22:52:00 INFO  Dana resolved the page; support reports 38 customers emailed about lost carts
2026-03-12 08:30:00 INFO  decision: add a pool-usage alert at 80% and a canary step to deploys
```
