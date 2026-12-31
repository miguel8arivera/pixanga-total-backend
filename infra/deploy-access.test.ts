import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { expect, it } from 'vitest'
import { DeployAccessStack } from './deploy-access.ts'

it('trusts only the exact Octopus project and environment', () => {
  const template = Template.fromStack(
    new DeployAccessStack(new App(), 'Test', {
      octopusHost: 'example.octopus.app',
      subject: 'space:default:project:backend:environment:prod',
      databaseUrlParameter: '/test/database-url',
    }),
  )
  const roles = Object.values(template.findResources('AWS::IAM::Role'))
  const role = roles.find(({ Properties }) => Properties.RoleName)

  expect(role?.Properties.AssumeRolePolicyDocument.Statement).toEqual([
    expect.objectContaining({
      Action: 'sts:AssumeRoleWithWebIdentity',
      Condition: {
        StringEquals: {
          'example.octopus.app:aud': 'example.octopus.app',
          'example.octopus.app:sub': 'space:default:project:backend:environment:prod',
        },
      },
    }),
  ])
})
