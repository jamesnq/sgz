import { hasRole } from '@/access/hasRoles'
import { noOne } from '@/access/noOne'
import { Users } from '@/collections/Users'
import { managerGroup } from '@/utilities/constants'
import type { Access, CollectionConfig } from 'payload'
import { withAdminAccountCollection } from 'payload-auth-plugin/collection'

const adminOrOwnAccount: Access = async ({ req }) => {
  if (await hasRole(['admin'])({ req })) return true
  if (!req.user?.id) return false
  return { user: { equals: req.user.id } }
}

const baseAccounts = withAdminAccountCollection(
  {
    slug: 'accounts',
    admin: {
      group: managerGroup,
      description: 'User account',
    },
  },
  Users.slug,
)

export const Accounts: CollectionConfig = {
  ...baseAccounts,
  access: {
    admin: hasRole(['admin']),
    read: adminOrOwnAccount,
    create: noOne,
    update: noOne,
    delete: hasRole(['admin']),
  },
}
