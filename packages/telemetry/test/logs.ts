export const SESSION = '01234567-89ab-4cde-8f01-23456789abcd'

/** What a page sends for some events, each with the time and one field. */
export const logs = (
  session: unknown,
  events: ReadonlyArray<readonly [at: number, text: string]>
) => ({
  resourceLogs: [
    {
      resource: {
        attributes: [{ key: 'session.id', value: { stringValue: session } }],
      },
      scopeLogs: [
        {
          scope: { name: 'test' },
          logRecords: events.map(([at, text]) => ({
            timeUnixNano: `${at}000000`,
            eventName: 'test.said',
            attributes: [{ key: 'text', value: { stringValue: text } }],
          })),
        },
      ],
    },
  ],
})
