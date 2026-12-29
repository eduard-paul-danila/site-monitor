# One row for each check of each site.
resource "aws_dynamodb_table" "checks" {
  name         = "site-monitor-checks"
  billing_mode = "PAY_PER_REQUEST"

  hash_key  = "siteId"      # groups the checks of one site
  range_key = "scheduledAt" # keeps them in order of time

  attribute {
    name = "siteId"
    type = "S"
  }

  attribute {
    name = "scheduledAt"
    type = "S"
  }
}
