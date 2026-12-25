import { captureArtifact, expectNoDiagnostics } from '@solidjs/diagnostics'
import { aroundEach } from 'vite-plus/test'

// Solid reports a mistake as a diagnostic with a code. Any of them fails the test that caused it.
aroundEach(async (runTest) => {
  const { artifact } = await captureArtifact(runTest, { attribution: false })
  expectNoDiagnostics(artifact)
})
