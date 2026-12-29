# Connects the page to our own address. The DNS records are added by hand in Cloudflare:
# first the one from "certificate_record", then a CNAME from the name to "domain_target".
locals {
  status_domain = "status.eduarddanila.dev"
}

resource "aws_acm_certificate" "status" {
  domain_name       = local.status_domain
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

# Waits until AWS sees the DNS record that proves the domain is ours.
resource "aws_acm_certificate_validation" "status" {
  certificate_arn = aws_acm_certificate.status.arn
}

resource "aws_apigatewayv2_domain_name" "status" {
  domain_name = local.status_domain

  domain_name_configuration {
    certificate_arn = aws_acm_certificate_validation.status.certificate_arn
    endpoint_type   = "REGIONAL"
    security_policy = "TLS_1_2"
  }
}

resource "aws_apigatewayv2_api_mapping" "status" {
  api_id      = aws_apigatewayv2_api.status.id
  domain_name = aws_apigatewayv2_domain_name.status.id
  stage       = aws_apigatewayv2_stage.live.id
}

output "certificate_record" {
  value = [for r in aws_acm_certificate.status.domain_validation_options : "${r.resource_record_name} ${r.resource_record_type} ${r.resource_record_value}"]
}

output "domain_target" {
  value = aws_apigatewayv2_domain_name.status.domain_name_configuration[0].target_domain_name
}
