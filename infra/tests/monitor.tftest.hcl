variables {
  alert_email = "test@example.com"
}

# Uses a fake AWS, so no account is needed and nothing is created.
mock_provider "aws" {
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:eu-central-1:123456789012:test" }
  }

  mock_resource "aws_acm_certificate" {
    defaults = { arn = "arn:aws:acm:eu-central-1:123456789012:certificate/test" }
  }

  mock_resource "aws_acm_certificate_validation" {
    defaults = { certificate_arn = "arn:aws:acm:eu-central-1:123456789012:certificate/test" }
  }

  mock_resource "aws_apigatewayv2_api" {
    defaults = { execution_arn = "arn:aws:execute-api:eu-central-1:123456789012:test" }
  }

  mock_resource "aws_iam_role" {
    defaults = { arn = "arn:aws:iam::123456789012:role/test" }
  }

  mock_resource "aws_lambda_function" {
    defaults = { arn = "arn:aws:lambda:eu-central-1:123456789012:function:test" }
  }

  mock_resource "aws_sqs_queue" {
    defaults = { arn = "arn:aws:sqs:eu-central-1:123456789012:test" }
  }

  mock_resource "aws_dynamodb_table" {
    defaults = { arn = "arn:aws:dynamodb:eu-central-1:123456789012:table/test" }
  }

  mock_resource "aws_cloudwatch_log_group" {
    defaults = { arn = "arn:aws:logs:eu-central-1:123456789012:log-group:test" }
  }
}

# A different ARN from the main queue, so the tests can tell them apart.
override_resource {
  target = aws_sqs_queue.checks_dlq
  values = { arn = "arn:aws:sqs:eu-central-1:123456789012:test-dlq" }
}

run "queue" {
  command = apply

  assert {
    condition     = jsondecode(aws_sqs_queue.checks.redrive_policy).deadLetterTargetArn == aws_sqs_queue.checks_dlq.arn
    error_message = "Failed messages must go to the DLQ."
  }

  assert {
    condition     = jsondecode(aws_sqs_queue.checks.redrive_policy).maxReceiveCount == 3
    error_message = "A message must be tried 3 times."
  }
}

run "table" {
  command = apply

  assert {
    condition     = aws_dynamodb_table.checks.hash_key == "siteId"
    error_message = "The partition key must be siteId."
  }

  assert {
    condition     = aws_dynamodb_table.checks.range_key == "scheduledAt"
    error_message = "The sort key must be scheduledAt."
  }
}

run "functions" {
  command = apply

  assert {
    condition     = contains(aws_lambda_event_source_mapping.worker.function_response_types, "ReportBatchItemFailures")
    error_message = "Without this, SQS ignores the list of failed messages."
  }

  assert {
    condition     = aws_sqs_queue.checks.visibility_timeout_seconds >= 6 * aws_lambda_function.worker.timeout
    error_message = "The queue must hide a message for at least 6 times the worker timeout."
  }

  assert {
    condition     = jsondecode(aws_scheduler_schedule.every_5_minutes.target[0].input).scheduledAt == "<aws.scheduler.scheduled-time>"
    error_message = "dispatch needs the planned time."
  }
}

run "status_page" {
  command = apply

  assert {
    condition     = jsondecode(aws_iam_role_policy.status.policy).Statement[0].Action == "dynamodb:Query"
    error_message = "The public page must only read the table."
  }

  assert {
    condition     = aws_apigatewayv2_stage.live.default_route_settings[0].throttling_rate_limit <= 10
    error_message = "The public page needs a limit on requests."
  }
}
