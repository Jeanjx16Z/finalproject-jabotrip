import { setupServer } from 'msw/node'

import { handlers } from './handlers'

/** Dipakai oleh test agar memakai handler yang sama dengan mode mock di browser. */
export const server = setupServer(...handlers)
