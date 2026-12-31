import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib'
import {
  OidcProviderNative,
  PolicyStatement,
  Role,
  WebIdentityPrincipal,
} from 'aws-cdk-lib/aws-iam'
import type { Construct } from 'constructs'

interface DeployAccessStackProps extends StackProps {
  /** Host of the Octopus instance, without https://. */
  octopusHost: string
  /** OIDC subject of the only deployments allowed to use the role. */
  subject: string
  databaseUrlParameter: string
}

/**
 * Lets Octopus deploy with short-lived credentials instead of access keys.
 * An administrator deploys this stack by hand: the pipeline cannot change its own access.
 */
export class DeployAccessStack extends Stack {
  constructor(scope: Construct, id: string, props: DeployAccessStackProps) {
    const { octopusHost, subject, databaseUrlParameter, ...stackProps } = props
    super(scope, id, stackProps)

    // Octopus uses its own host as the token audience.
    const audience = octopusHost
    const octopus = new OidcProviderNative(this, 'Octopus', {
      url: `https://${octopusHost}`,
      clientIds: [audience],
    })
    const role = new Role(this, 'Role', {
      roleName: 'pixanga-backend-octopus-deploy',
      maxSessionDuration: Duration.hours(1),
      assumedBy: new WebIdentityPrincipal(octopus.oidcProviderArn, {
        StringEquals: { [`${octopusHost}:aud`]: audience, [`${octopusHost}:sub`]: subject },
      }),
    })
    // The CDK bootstrap roles do the work: upload the bundle and run CloudFormation.
    const cdkRole = (name: string) =>
      `arn:aws:iam::${this.account}:role/cdk-hnb659fds-${name}-role-${this.account}-${this.region}`
    role.addToPolicy(
      new PolicyStatement({
        actions: ['sts:AssumeRole'],
        resources: [cdkRole('deploy'), cdkRole('file-publishing')],
      }),
    )
    // For the database migrations.
    role.addToPolicy(
      new PolicyStatement({
        actions: ['ssm:GetParameter'],
        resources: [
          this.formatArn({ service: 'ssm', resource: `parameter${databaseUrlParameter}` }),
        ],
      }),
    )

    new CfnOutput(this, 'RoleArn', { value: role.roleArn })
  }
}
