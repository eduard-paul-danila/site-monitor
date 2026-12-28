# site-monitor

A small serverless uptime monitor for my demo sites. **Work in progress:** nothing is deployed yet.

Planned flow: EventBridge schedule → Lambda (dispatch) → SQS, with a dead-letter queue → Lambda (check) → DynamoDB.
SNS sends an email when a site goes down. API Gateway and a static page in S3 show the current state and the history.
Infrastructure will be written in Terraform.

Run the tests with `npm test` (Node 22.18 or newer, no dependencies).
