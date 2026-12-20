/**
 * Pure PCM audio conversion helpers for Gemini Live API:
 * - Mic input: 16kHz, 16-bit signed PCM, little-endian, mono
 * - Model output: 24kHz, 16-bit signed PCM, little-endian, mono
 */

export function downsampleFloat32(
  samples: Float32Array,
  fromSampleRate: number,
  toSampleRate: number
): Float32Array {
  if (samples.length === 0) return new Float32Array(0);
  if (fromSampleRate <= 0 || toSampleRate <= 0 || fromSampleRate === toSampleRate) {
    return samples;
  }
  const ratio = fromSampleRate / toSampleRate;
  const outputLength = Math.max(1, Math.round(samples.length / ratio));
  const result = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const position = i * ratio;
    const leftIndex = Math.floor(position);
    const rightIndex = Math.min(leftIndex + 1, samples.length - 1);
    const fraction = position - leftIndex;
    result[i] = samples[leftIndex] * (1 - fraction) + samples[rightIndex] * fraction;
  }

  return result;
}

export function float32ToInt16Pcm(samples: Float32Array): Int16Array {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return pcm;
}

export function int16PcmToFloat32(pcm: Int16Array): Float32Array {
  const float32 = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    const sample = pcm[i];
    float32[i] = sample < 0 ? sample / 0x8000 : sample / 0x7fff;
  }
  return float32;
}

export function int16PcmToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    for (let j = 0; j < slice.length; j++) {
      binary += String.fromCharCode(slice[j]);
    }
  }
  return btoa(binary);
}

export function base64ToInt16Pcm(base64: string): Int16Array {
  if (!base64) return new Int16Array(0);
  const binary = atob(base64);
  const byteLength = binary.length - (binary.length % 2);
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer, bytes.byteOffset, byteLength / 2);
}

export function computeRmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSquares += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSquares / samples.length);
  // Map typical speech RMS (0.0 - 0.35) cleanly to 0 - 1
  return Math.min(1, rms / 0.25);
}

export function encodeMicChunkToBase64(samples: Float32Array, inputSampleRate: number): string {
  const resampled = downsampleFloat32(samples, inputSampleRate, 16000);
  const int16 = float32ToInt16Pcm(resampled);
  return int16PcmToBase64(int16);
}
