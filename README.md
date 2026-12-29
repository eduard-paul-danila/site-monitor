# site-monitor

[![CI](https://github.com/eduard-paul-danila/site-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/eduard-paul-danila/site-monitor/actions/workflows/ci.yml)

A small serverless monitor for my demo sites. Every 5 minutes it checks each site and saves the result. It sends an email when a site goes down or comes back, and shows the current state on a public page.

**[See the status page](https://status.eduarddanila.dev)**

**Stack:** TypeScript, Node.js 24 on AWS Lambda, EventBridge Scheduler, SQS, DynamoDB, SNS, API Gateway, Terraform

## How it works

```mermaid
flowchart LR
    T[EventBridge Scheduler<br/>every 5 minutes] --> D[Lambda: dispatch]
    D -- one message per site --> Q[SQS queue]
    Q -- batches of 5 --> W[Lambda: worker]
    Q -- after 3 failed tries --> DLQ[Dead-letter queue]
    W -- visits --> S[Sites]
    W -- saves the result --> DB[(DynamoDB)]
    W -- only on a change --> N[SNS email]
    V[Visitor] --> G[API Gateway] --> P[Lambda: status page]
    P -- last 24 hours --> DB
```

## Decisions

| Question | Answer |
|---|---|
| What if one site in a batch fails? | The worker reports only the failed messages (`ReportBatchItemFailures`), so SQS does not repeat the ones that worked |
| What if SQS delivers a message twice? | The key is `siteId` + `scheduledAt`, the planned time of the check. A conditional write keeps the first result and ignores the copy |
| Is a site that is down an error? | No, it is a result, and it is saved. Only a problem in the monitor itself, such as a failed write, is retried |
| How many emails for a long outage? | Two: one when the site goes down and one when it comes back |
| What if the email cannot be sent? | The alert goes out **before** the result is saved. If it fails, nothing is saved and the message is retried. In rare cases an alert can arrive twice, but it is not lost while retries remain |
| What if the monitor stops? | After 15 minutes without a check, the page says "No recent data" instead of an old "Up" |
| What can the public page do? | Its Lambda can only read the table and write logs. API Gateway limits the number of requests, which also limits the cost |

## A failure that really happened

During one deployment, the new worker code started before its new DynamoDB permission was active. Five of seven messages failed. SQS delivered those five again six minutes later, all of them were saved, and the dead-letter queue stayed empty.

## Run the tests

You need Node.js 22.18 or newer, and Terraform 1.17 or newer for the last step. No AWS account is needed.

```bash
npm ci
npm test
npm run build
terraform -chdir=infra init -backend=false
terraform -chdir=infra test
```

## Deploy your own

1. Put your sites in `src/sites.ts`.
2. Put your own domain in `infra/domain.tf`, or delete that file and use the address that API Gateway gives you.
3. Create `infra/terraform.tfvars` with `alert_email = "you@example.com"`.
4. Sign in to AWS, then run `npm run build`, `terraform -chdir=infra init` and `terraform -chdir=infra apply`.
5. Click the link in the confirmation email from AWS. No alert arrives before that.

With your own domain, first run `terraform -chdir=infra apply -target=aws_acm_certificate.status` and add the DNS record from the `certificate_record` output. The second record, a CNAME to `domain_target`, comes after the full `apply`.

`terraform -chdir=infra destroy` removes everything.

## Limits

- It checks from one AWS region, so a network problem there can look like a site that is down.
- One failed check is enough for an alert.
- Old results are not deleted yet.
- Terraform keeps its state in a local file, which is fine for one person but not for a team.

## About this project

I built it to practise AWS. I wrote the main TypeScript logic: queueing, checking, batch failures, duplicates, alerts and uptime. I worked with Claude Code, which wrote the tests, the Terraform files and the status page.

MIT license.
