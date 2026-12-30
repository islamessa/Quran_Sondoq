import { openDB, type IDBPDatabase } from 'idb'
import { TABLES, type Backend, type Backup, type Op } from './backend'
import type { Data, Settings } from '../domain/types'

/** حفظ على الجهاز نفسه عبر IndexedDB، مع مزامنة بين التبويبات المفتوحة */
export function localBackend(name = 'quran-sondoq'): Backend {
  let opening: Promise<IDBPDatabase> | null = null
  const db = () =>
    (opening ??= openDB(name, 1, {
      upgrade(database) {
        for (const table of TABLES) database.createObjectStore(table, { keyPath: 'id' })
      },
    }))

  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name)
  const announce = () => channel?.postMessage('changed')

  return {
    async load() {
      const tx = (await db()).transaction(['boxes', 'collections', 'visits', 'members', 'settings', 'audit'])
      const [boxes, collections, visits, members, settings, audit] = await Promise.all([
        tx.objectStore('boxes').getAll(),
        tx.objectStore('collections').getAll(),
        tx.objectStore('visits').getAll(),
        tx.objectStore('members').getAll(),
        tx.objectStore('settings').get('main') as Promise<Settings | undefined>,
        tx.objectStore('audit').getAll(),
      ])
      if (!settings) return null
      return { boxes, collections, visits, members, settings, audit } satisfies Data
    },

    async commit(ops: Op[]) {
      const tables = [...new Set(ops.map((op) => op.table))]
      if (tables.length === 0) return
      const tx = (await db()).transaction(tables, 'readwrite')
      await Promise.all([...ops.map((op) => tx.objectStore(op.table).put(op.doc)), tx.done])
      announce()
    },

    async getPhoto(id) {
      return (await (await db()).get('photos', id)) ?? null
    },

    async replaceAll(tables: Backup['tables']) {
      const tx = (await db()).transaction(TABLES, 'readwrite')
      await Promise.all([
        ...TABLES.flatMap((table) => {
          const store = tx.objectStore(table)
          return [store.clear(), ...tables[table].map((doc) => store.put(doc))]
        }),
        tx.done,
      ])
      announce()
    },

    async dump() {
      const tx = (await db()).transaction(TABLES)
      const entries = await Promise.all(TABLES.map(async (t) => [t, await tx.objectStore(t).getAll()] as const))
      return Object.fromEntries(entries) as Backup['tables']
    },

    subscribe(onChange) {
      if (!channel) return () => {}
      channel.addEventListener('message', onChange)
      return () => channel.removeEventListener('message', onChange)
    },
  }
}
