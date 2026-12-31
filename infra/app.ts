import { App } from 'aws-cdk-lib'
import { DeployAccessStack } from './deploy-access.ts'
import { BackendStack } from './stack.ts'

const app = new App()
const env = { region: 'us-east-1' }
const databaseUrlParameter = '/pixanga/prod/database-url'

new BackendStack(app, 'PixangaBackendProd', { env, databaseUrlParameter })

new DeployAccessStack(app, 'PixangaBackendDeployAccess', {
  env,
  databaseUrlParameter,
  octopusHost: 'miguel8adev.octopus.app',
  subject: 'space:default:project:pixanga-total-backend:environment:prod',
})
