import { App } from 'aws-cdk-lib'
import { BackendStack } from './stack.ts'

const app = new App()

new BackendStack(app, 'PixangaBackendProd', {
  env: { region: 'us-east-1' },
  databaseUrlParameter: '/pixanga/prod/database-url',
})
