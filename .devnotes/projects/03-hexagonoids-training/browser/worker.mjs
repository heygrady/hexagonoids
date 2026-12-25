import { measure } from './work.mjs'
self.onmessage = ({ data }) => {
  measure(2000, 'warm')
  self.postMessage(measure(data.ms, data.name))
}
