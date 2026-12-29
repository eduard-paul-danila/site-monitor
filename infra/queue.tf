# Messages that failed too many times wait here for a person to look at them.
resource "aws_sqs_queue" "checks_dlq" {
  name                      = "site-monitor-checks-dlq"
  message_retention_seconds = 1209600 # 14 days, the maximum
}

# One message for each site that has to be checked.
resource "aws_sqs_queue" "checks" {
  name                       = "site-monitor-checks"
  visibility_timeout_seconds = 360 # 6 times the Lambda timeout, as AWS recommends

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.checks_dlq.arn,
    maxReceiveCount     = 3
  })
}
