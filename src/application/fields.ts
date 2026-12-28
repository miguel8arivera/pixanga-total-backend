import { DomainError } from '../domain/errors.js'
import { type Field, moderate, type Registration, register } from '../domain/field.js'
import type { Clock, FieldRepository, IdGenerator } from './ports.js'

/** What anyone may see: no owner data. */
export type PublicField = Pick<Field, 'id' | 'name' | 'type' | 'address' | 'lat' | 'lng'>

export function fieldUseCases(fields: FieldRepository, clock: Clock, ids: IdGenerator) {
  return {
    async registerField(input: Registration): Promise<{ fieldId: string }> {
      const { owner, field } = register(
        input,
        { ownerId: ids.next(), fieldId: ids.next() },
        clock.now(),
      )
      await fields.saveRegistration(owner, field)
      return { fieldId: field.id }
    },

    async listPublicFields(): Promise<PublicField[]> {
      const approved = await fields.findByStatus('approved')
      return approved.map(({ id, name, type, address, lat, lng }) => ({
        id,
        name,
        type,
        address,
        lat,
        lng,
      }))
    },

    async listClients(): Promise<{ name: string }[]> {
      const approved = await fields.findByStatus('approved')
      const owners = await fields.findOwners([...new Set(approved.map((f) => f.ownerId))])
      return [...new Set(owners.map((o) => o.businessName))].map((name) => ({ name }))
    },

    listPendingFields(): Promise<Field[]> {
      return fields.findByStatus('pending')
    },

    async moderateField(id: string, decision: 'approved' | 'rejected'): Promise<void> {
      const field = await fields.findById(id)
      if (!field) throw new DomainError('NOT_FOUND', 'Field not found.')
      await fields.update(moderate(field, decision))
    },
  }
}
