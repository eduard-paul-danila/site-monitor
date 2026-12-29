variable "alert_email" {
  description = "Who gets an email when a site goes down or comes back."
  type        = string
}

resource "aws_sns_topic" "alerts" {
  name = "site-monitor-alerts"
}

# AWS sends a confirmation link first. No alert arrives before it is clicked.
resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}
