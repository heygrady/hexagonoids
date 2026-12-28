import {
  createToneSynthWorkletClass,
  type WorkletProcessorLike,
} from '@heygrady/tone-rack-wasm/worklet'

declare class AudioWorkletProcessor implements WorkletProcessorLike {
  readonly port: WorkletProcessorLike['port']
}

declare const sampleRate: number
declare function registerProcessor(
  name: string,
  processorCtor: new () => WorkletProcessorLike
): void

const ToneSynthProcessor = createToneSynthWorkletClass(
  AudioWorkletProcessor,
  sampleRate
)

registerProcessor('tone-synth', ToneSynthProcessor)
