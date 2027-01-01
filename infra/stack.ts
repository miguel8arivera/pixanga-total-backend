import {
  CfnOutput,
  CfnParameter,
  Duration,
  RemovalPolicy,
  Stack,
  type StackProps,
} from 'aws-cdk-lib'
import { CorsHttpMethod, HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2'
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers'
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations'
import { AccountRecovery, UserPool } from 'aws-cdk-lib/aws-cognito'
import { Runtime } from 'aws-cdk-lib/aws-lambda'
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import { StringParameter } from 'aws-cdk-lib/aws-ssm'
import type { Construct } from 'constructs'

interface BackendStackProps extends StackProps {
  /** Name of the SSM SecureString that holds the database URL. It is created by hand. */
  databaseUrlParameter: string
}

export class BackendStack extends Stack {
  constructor(scope: Construct, id: string, { databaseUrlParameter, ...props }: BackendStackProps) {
    super(scope, id, props)

    // A deploy-time parameter, so the same build artifact works in any environment.
    const frontendOrigin = new CfnParameter(this, 'FrontendOrigin', {
      description: 'Origin allowed by CORS, for example https://d111111abcdef8.cloudfront.net',
      allowedPattern: '^https://[^/*]+$',
    })

    const handler = new NodejsFunction(this, 'Api', {
      entry: 'src/lambda.ts',
      runtime: Runtime.NODEJS_24_X,
      memorySize: 512,
      timeout: Duration.seconds(20),
      environment: { DATABASE_URL_PARAMETER: databaseUrlParameter },
      // Ship the SDK version from the lockfile instead of the one in the Lambda runtime.
      bundling: { externalModules: [], minify: true },
      logGroup: new LogGroup(this, 'ApiLogs', {
        retention: RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
    })
    StringParameter.fromSecureStringParameterAttributes(this, 'DatabaseUrl', {
      parameterName: databaseUrlParameter,
    }).grantRead(handler)

    // Every user in this pool is an administrator, so nobody can sign up on their own.
    const admins = new UserPool(this, 'Admins', {
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      passwordPolicy: { minLength: 12 },
      // A forgotten password is replaced with a one-time code sent to the verified email.
      accountRecovery: AccountRecovery.EMAIL_ONLY,
      deletionProtection: true,
      removalPolicy: RemovalPolicy.RETAIN,
    })
    const adminClient = admins.addClient('AdminWeb', {
      authFlows: { userSrp: true },
      disableOAuth: true,
      preventUserExistenceErrors: true,
      // A sign-in lasts 24 hours at most: the last access token can be issued at hour 23 and
      // lives one more. Renewing tokens does not extend it.
      refreshTokenValidity: Duration.hours(23),
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
    })

    const api = new HttpApi(this, 'HttpApi', {
      createDefaultStage: false,
      corsPreflight: {
        allowOrigins: [frontendOrigin.valueAsString],
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.PATCH],
        allowHeaders: ['content-type', 'authorization'],
        maxAge: Duration.hours(1),
      },
    })
    api.addStage('Stage', {
      stageName: '$default',
      autoDeploy: true,
      throttle: { rateLimit: 10, burstLimit: 20 },
    })

    // Methods are explicit: an ANY route would also send CORS preflights to the authorizer.
    const integration = new HttpLambdaIntegration('Lambda', handler)
    for (const path of ['/health', '/fields', '/clients']) {
      api.addRoutes({ path, methods: [HttpMethod.GET], integration })
    }
    for (const path of ['/registrations', '/bookings']) {
      api.addRoutes({ path, methods: [HttpMethod.POST], integration })
    }
    api.addRoutes({
      path: '/admin/{proxy+}',
      methods: [HttpMethod.GET, HttpMethod.PATCH],
      integration,
      authorizer: new HttpUserPoolAuthorizer('AdminAuthorizer', admins, {
        userPoolClients: [adminClient],
      }),
    })

    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint })
    new CfnOutput(this, 'UserPoolId', { value: admins.userPoolId })
    new CfnOutput(this, 'UserPoolClientId', { value: adminClient.userPoolClientId })
  }
}
