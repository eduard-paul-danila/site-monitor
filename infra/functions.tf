# "npm run build" puts the code in dist/. These blocks make the zip files that AWS needs.
data "archive_file" "dispatch" {
  type        = "zip"
  source_file = "${path.module}/../dist/dispatch/index.js"
  output_path = "${path.module}/../dist/dispatch.zip"
}

data "archive_file" "worker" {
  type        = "zip"
  source_file = "${path.module}/../dist/worker/index.js"
  output_path = "${path.module}/../dist/worker.zip"
}

# Puts one message in the queue for each site.
resource "aws_lambda_function" "dispatch" {
  function_name    = "site-monitor-dispatch"
  role             = aws_iam_role.dispatch.arn
  filename         = data.archive_file.dispatch.output_path
  source_code_hash = data.archive_file.dispatch.output_base64sha256
  handler          = "index.handler"
  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  timeout          = 10

  environment {
    variables = { QUEUE_URL = aws_sqs_queue.checks.url }
  }

  depends_on = [aws_cloudwatch_log_group.dispatch]
}

# Visits the sites and saves the results.
resource "aws_lambda_function" "worker" {
  function_name    = "site-monitor-worker"
  role             = aws_iam_role.worker.arn
  filename         = data.archive_file.worker.output_path
  source_code_hash = data.archive_file.worker.output_base64sha256
  handler          = "index.handler"
  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  memory_size      = 256
  timeout          = 60

  environment {
    variables = {
      TABLE_NAME = aws_dynamodb_table.checks.name
      TOPIC_ARN  = aws_sns_topic.alerts.arn
    }
  }

  depends_on = [aws_cloudwatch_log_group.worker]
}

# Runs the worker when there are messages in the queue.
resource "aws_lambda_event_source_mapping" "worker" {
  event_source_arn        = aws_sqs_queue.checks.arn
  function_name           = aws_lambda_function.worker.arn
  batch_size              = 5 # 5 slow sites x 10 seconds still fit in the 60-second timeout
  function_response_types = ["ReportBatchItemFailures"]
}

# Runs dispatch every 5 minutes and tells it the planned time.
resource "aws_scheduler_schedule" "every_5_minutes" {
  name                = "site-monitor-every-5-minutes"
  schedule_expression = "rate(5 minutes)"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_lambda_function.dispatch.arn
    role_arn = aws_iam_role.scheduler.arn
    input    = "{\"scheduledAt\":\"<aws.scheduler.scheduled-time>\"}"

    # A late check is useless: the next one comes in 5 minutes.
    retry_policy {
      maximum_event_age_in_seconds = 300
      maximum_retry_attempts       = 2
    }
  }
}

# Logs are deleted after 14 days, so they do not collect forever.
resource "aws_cloudwatch_log_group" "dispatch" {
  name              = "/aws/lambda/site-monitor-dispatch"
  retention_in_days = 14
}

resource "aws_cloudwatch_log_group" "worker" {
  name              = "/aws/lambda/site-monitor-worker"
  retention_in_days = 14
}
