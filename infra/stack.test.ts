import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { BackendStack } from './stack.ts'

// Skips the Lambda bundling, which these tests do not need.
const app = new App({ context: { 'aws:cdk:bundling-stacks': [] } })
const template = Template.fromStack(
  new BackendStack(app, 'Test', { databaseUrlParameter: '/test/database-url' }),
)

describe('BackendStack', () => {
  it('requires a token on admin routes and only there', () => {
    const routes = Object.values(template.findResources('AWS::ApiGatewayV2::Route')).map(
      ({ Properties }) => [Properties.RouteKey, Properties.AuthorizationType],
    )

    expect(Object.fromEntries(routes)).toEqual({
      'GET /health': 'NONE',
      'GET /fields': 'NONE',
      'GET /clients': 'NONE',
      'POST /registrations': 'NONE',
      'POST /bookings': 'NONE',
      'GET /admin/{proxy+}': 'JWT',
      'PATCH /admin/{proxy+}': 'JWT',
    })
  })

  it('does not let anyone sign up as administrator', () => {
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      AdminCreateUserConfig: { AllowAdminCreateUserOnly: true },
    })
  })

  it('gives the function the parameter name, never the database URL', () => {
    template.hasResourceProperties('AWS::Lambda::Function', {
      Environment: { Variables: { DATABASE_URL_PARAMETER: '/test/database-url' } },
    })
  })

  it('limits the request rate', () => {
    template.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      DefaultRouteSettings: { ThrottlingRateLimit: 10, ThrottlingBurstLimit: 20 },
    })
  })
})
