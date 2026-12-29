# The public status page: API Gateway receives the request, a Lambda answers with the page.
data "archive_file" "status" {
  type        = "zip"
  source_file = "${path.module}/../dist/status/index.js"
  output_path = "${path.module}/../dist/status.zip"
}

resource "aws_lambda_function" "status" {
  function_name    = "site-monitor-status"
  role             = aws_iam_role.status.arn
  filename         = data.archive_file.status.output_path
  source_code_hash = data.archive_file.status.output_base64sha256
  handler          = "index.handler"
  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  memory_size      = 256
  timeout          = 10

  environment {
    variables = { TABLE_NAME = aws_dynamodb_table.checks.name }
  }

  depends_on = [aws_cloudwatch_log_group.status]
}

resource "aws_cloudwatch_log_group" "status" {
  name              = "/aws/lambda/site-monitor-status"
  retention_in_days = 14
}

# status: only read the table and write logs. It is public, so it can change nothing.
resource "aws_iam_role" "status" {
  name               = "site-monitor-status"
  assume_role_policy = local.lambda_can_use_role
}

resource "aws_iam_role_policy" "status" {
  name = "status"
  role = aws_iam_role.status.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "dynamodb:Query"
        Resource = aws_dynamodb_table.checks.arn
      },
      {
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.status.arn}:*"
      },
    ]
  })
}

resource "aws_apigatewayv2_api" "status" {
  name          = "site-monitor-status"
  protocol_type = "HTTP"
}

resource "aws_apigatewayv2_integration" "status" {
  api_id                 = aws_apigatewayv2_api.status.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.status.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "home" {
  api_id    = aws_apigatewayv2_api.status.id
  route_key = "GET /"
  target    = "integrations/${aws_apigatewayv2_integration.status.id}"
}

resource "aws_apigatewayv2_stage" "live" {
  api_id      = aws_apigatewayv2_api.status.id
  name        = "$default"
  auto_deploy = true

  # A limit on requests is also a limit on costs, because anyone can open the page.
  default_route_settings {
    throttling_rate_limit  = 5
    throttling_burst_limit = 10
  }
}

# Lets this API start the function, and no one else.
resource "aws_lambda_permission" "status" {
  statement_id  = "api-gateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.status.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.status.execution_arn}/*"
}

output "status_url" {
  value = aws_apigatewayv2_stage.live.invoke_url
}
